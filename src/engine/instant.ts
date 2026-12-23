/** Games decided in a single step. */
import { type Day, GameError, type Rand, type Round, deal, rank, settle, stake } from './core.ts';

/* ---------- Slots: three reels, one line, 96.4% return ---------- */
export const SYMBOLS = ['diamond', 'seven', 'bell', 'bar', 'lemon', 'cherry'] as const;
export const REEL = [1, 2, 3, 4, 5, 5]; // stops per symbol, 20 in all
export const SLOT_PAYS = [1000, 100, 40, 15, 8, 5]; // three of a kind
export const TWO_CHERRIES = 2;

export function slotMultiplier(line: number[]): number {
  if (line[0] === line[1] && line[1] === line[2]) return SLOT_PAYS[line[0]];
  return line.filter(s => s === 5).length === 2 ? TWO_CHERRIES : 0;
}

export function slots(d: Day, req: any, rand: Rand): Round {
  const bet = stake(d, req.bet);
  const line = [0, 0, 0].map(() => {
    let n = rand(20), s = 0;
    while (n >= REEL[s]) n -= REEL[s++];
    return s;
  });
  const mult = slotMultiplier(line);
  return settle(d, 'slots', bet, bet * mult, { line: line.map(s => SYMBOLS[s]), mult });
}

/* ---------- Roulette: single zero ---------- */
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const spots: Record<string, [pays: number, min: number, max: number, wins: (n: number, v: number) => boolean]> = {
  number: [36, 0, 36, (n, v) => n === v],
  red: [2, 0, 0, n => REDS.has(n)],
  black: [2, 0, 0, n => n > 0 && !REDS.has(n)],
  odd: [2, 0, 0, n => n % 2 === 1],
  even: [2, 0, 0, n => n > 0 && n % 2 === 0],
  low: [2, 0, 0, n => n >= 1 && n <= 18],
  high: [2, 0, 0, n => n >= 19],
  dozen: [3, 1, 3, (n, v) => Math.ceil(n / 12) === v],
  column: [3, 1, 3, (n, v) => n > 0 && (n - 1) % 3 + 1 === v],
};

export function roulette(d: Day, req: any, rand: Rand): Round {
  const bets = req.bets;
  if (!Array.isArray(bets) || !bets.length || bets.length > 60) throw new GameError('Place at least one bet on the table.');
  let staked = 0;
  const placed = bets.map((b: any) => {
    const spot = typeof b?.on === 'string' && Object.hasOwn(spots, b.on) ? spots[b.on] : null;
    const value = b?.value ?? 0;
    if (!spot || !Number.isInteger(value) || value < spot[1] || value > spot[2]) throw new GameError('That is not a spot on the table.');
    staked += stake(d, b.amount);
    return { on: b.on as string, value: value as number, amount: b.amount as number };
  });
  const number = rand(37);
  let payout = 0;
  const wins = placed.filter(b => spots[b.on][3](number, b.value));
  for (const b of wins) payout += b.amount * spots[b.on][0];
  const color = number === 0 ? 'green' : REDS.has(number) ? 'red' : 'black';
  return settle(d, 'roulette', staked, payout, { number, color, wins });
}

/* ---------- Baccarat: eight decks, 5% commission on banker ---------- */
export const baccaratTotal = (cards: number[]) => cards.reduce((t, c) => t + (rank(c) === 12 ? 1 : rank(c) >= 8 ? 0 : rank(c) + 2), 0) % 10;

/** Plays out a coup from six dealt cards using the standard third-card rules. */
export function coup(c: number[]) {
  const player = [c[0], c[2]], banker = [c[1], c[3]];
  let next = 4;
  const p = baccaratTotal(player), b = baccaratTotal(banker);
  if (p < 8 && b < 8) {
    if (p <= 5) {
      const third = c[next++];
      player.push(third);
      const t = baccaratTotal([third]);
      const draws = b <= 2 || (b === 3 && t !== 8) || (b === 4 && t >= 2 && t <= 7) || (b === 5 && t >= 4 && t <= 7) || (b === 6 && (t === 6 || t === 7));
      if (draws) banker.push(c[next++]);
    } else if (b <= 5) banker.push(c[next++]);
  }
  const totals = [baccaratTotal(player), baccaratTotal(banker)];
  return { player, banker, totals, winner: totals[0] > totals[1] ? 'player' : totals[0] < totals[1] ? 'banker' : 'tie' };
}

export function baccarat(d: Day, req: any, rand: Rand): Round {
  if (!['player', 'banker', 'tie'].includes(req.on)) throw new GameError('Bet on player, banker or tie.');
  const bet = stake(d, req.bet);
  const result = coup(deal(rand, 6, 8));
  let payout = 0;
  if (req.on === result.winner) payout = req.on === 'tie' ? bet * 9 : req.on === 'banker' ? bet + bet * 0.95 : bet * 2;
  else if (result.winner === 'tie') payout = bet;
  return settle(d, 'baccarat', bet, payout, { ...result, on: req.on });
}

/* ---------- Plinko: twelve rows, about 99% return at every risk ---------- */
const mirror = (half: number[]) => [...half, ...half.slice(0, -1).reverse()];
export const PLINKO: Record<string, number[]> = {
  low: mirror([10, 3, 1.6, 1.4, 1.1, 1, 0.5]),
  medium: mirror([33, 11, 4, 2, 1.1, 0.6, 0.3]),
  high: mirror([170, 24, 8.1, 2, 0.7, 0.2, 0.2]),
};

export function plinko(d: Day, req: any, rand: Rand): Round {
  if (typeof req.risk !== 'string' || !Object.hasOwn(PLINKO, req.risk)) throw new GameError('Choose a low, medium or high risk board.');
  const bet = stake(d, req.bet);
  const path = Array.from({ length: 12 }, () => rand(2));
  const slot = path.reduce((a, b) => a + b, 0);
  const mult = PLINKO[req.risk][slot];
  return settle(d, 'plinko', bet, bet * mult, { path, slot, mult, risk: req.risk });
}
