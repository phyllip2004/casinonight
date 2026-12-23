/** Games played over several steps. The open round is kept in `day.table`. */
import { type Day, GameError, MIN_BET, type Rand, type Round, deal, rank, settle, stake } from './core.ts';
import { HANDS, best, eval5, pairRank } from './poker.ts';

/* ---------- Blackjack: six decks, dealer stands on 17, blackjack pays 3 to 2 ---------- */
interface BJHand { cards: number[]; bet: number; done: boolean }
interface BJ { game: 'blackjack'; shoe: number[]; dealer: number[]; hands: BJHand[]; active: number; split: boolean }

const bjValue = (c: number) => (rank(c) === 12 ? 11 : Math.min(rank(c) + 2, 10));
export function bjTotal(cards: number[]) {
  let total = cards.reduce((t, c) => t + bjValue(c), 0);
  let aces = cards.filter(c => rank(c) === 12).length;
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
const natural = (cards: number[]) => cards.length === 2 && bjTotal(cards).total === 21;

function bjFinish(d: Day, t: BJ): Round {
  const live = t.hands.some(h => bjTotal(h.cards).total <= 21);
  const playerNatural = !t.split && natural(t.hands[0].cards);
  if (live && !playerNatural) while (bjTotal(t.dealer).total < 17) t.dealer.push(t.shoe.pop()!);
  const dealer = bjTotal(t.dealer).total;
  const dealerNatural = natural(t.dealer);
  let staked = 0, payout = 0;
  const hands = t.hands.map(h => {
    const { total } = bjTotal(h.cards);
    let outcome: string, pays: number;
    if (total > 21) [outcome, pays] = ['bust', 0];
    else if (playerNatural && !dealerNatural) [outcome, pays] = ['blackjack', h.bet * 2.5];
    else if (dealerNatural && !playerNatural) [outcome, pays] = ['lose', 0];
    else if (dealer > 21 || total > dealer) [outcome, pays] = ['win', h.bet * 2];
    else if (total === dealer) [outcome, pays] = ['push', h.bet];
    else [outcome, pays] = ['lose', 0];
    staked += h.bet;
    payout += Math.floor(pays);
    return { cards: h.cards, bet: h.bet, total, outcome };
  });
  d.table = null;
  return settle(d, 'blackjack', staked, payout, { hands, dealer: t.dealer, dealerTotal: dealer });
}

export function blackjack(d: Day, req: any, rand: Rand): Round | null {
  if (req.action === 'deal') {
    if (d.table) throw new GameError('Finish this hand first.');
    const bet = stake(d, req.bet);
    const shoe = deal(rand, 120, 6);
    const [a, x, b, y] = shoe.splice(0, 4);
    const t: BJ = { game: 'blackjack', shoe, dealer: [x, y], hands: [{ cards: [a, b], bet, done: false }], active: 0, split: false };
    d.table = t;
    return natural([a, b]) || natural([x, y]) ? bjFinish(d, t) : null;
  }
  const t = d.table as BJ;
  if (!t) throw new GameError('Place a bet to be dealt in.');
  const h = t.hands[t.active];
  const draw = () => { h.cards.push(t.shoe.pop()!); if (bjTotal(h.cards).total >= 21) h.done = true; };
  switch (req.action) {
    case 'hit': draw(); break;
    case 'stand': h.done = true; break;
    case 'double':
      if (h.cards.length !== 2) throw new GameError('You can only double on your first two cards.');
      stake(d, h.bet);
      h.bet *= 2;
      draw();
      h.done = true;
      break;
    case 'split': {
      if (h.cards.length !== 2 || bjValue(h.cards[0]) !== bjValue(h.cards[1])) throw new GameError('You can only split a pair.');
      if (t.hands.length >= 4) throw new GameError('Four hands is the most you can play.');
      stake(d, h.bet);
      const aces = rank(h.cards[0]) === 12;
      const other: BJHand = { cards: [h.cards.pop()!], bet: h.bet, done: false };
      t.hands.splice(t.active + 1, 0, other);
      t.split = true;
      for (const x of [h, other]) {
        x.cards.push(t.shoe.pop()!);
        x.done = aces || bjTotal(x.cards).total === 21;
      }
      break;
    }
    default: throw new GameError('That is not a blackjack move.');
  }
  while (t.active < t.hands.length && t.hands[t.active].done) t.active++;
  return t.active === t.hands.length ? bjFinish(d, t) : null;
}

/* ---------- Video poker: 9/6 Jacks or Better ---------- */
/** Total returned per unit bet, by hand category. A pair pays only from jacks up. */
export const VP_PAYS = [0, 1, 2, 3, 4, 6, 9, 25, 50, 800];

export function videoPoker(d: Day, req: any, rand: Rand): Round | null {
  if (req.action === 'deal') {
    if (d.table) throw new GameError('Finish this hand first.');
    const bet = stake(d, req.bet);
    const cards = deal(rand, 10);
    d.table = { game: 'videopoker', bet, cards: cards.slice(0, 5), next: cards.slice(5) };
    return null;
  }
  const t = d.table;
  if (!t) throw new GameError('Place a bet to be dealt in.');
  if (req.action !== 'draw' || !Array.isArray(req.hold)) throw new GameError('Choose the cards to hold, then draw.');
  const cards = t.cards.map((c: number, i: number) => (req.hold.includes(i) ? c : t.next[i]));
  const e = eval5(cards);
  const pays = e.cat === 1 && pairRank(e) < 9 ? 0 : VP_PAYS[e.cat];
  d.table = null;
  return settle(d, 'videopoker', t.bet, t.bet * pays, { cards, hand: e.cat === 1 && pays ? 'Jacks or better' : HANDS[e.cat], mult: pays });
}

/* ---------- Texas hold'em against the dealer ---------- */
/** Ante winnings per unit, by hand category. */
export const ANTE_PAYS = [1, 1, 1, 1, 1, 2, 3, 10, 20, 100];

export function holdem(d: Day, req: any, rand: Rand): Round | null {
  if (req.action === 'deal') {
    if (d.table) throw new GameError('Finish this hand first.');
    // Calling costs twice the ante, so the ante has to leave room for it.
    const max = Math.floor(d.balance / 3);
    if (max < MIN_BET) throw new GameError("You need at least $3 to play hold'em.");
    const ante = stake(d, req.bet, max);
    const c = deal(rand, 9);
    d.table = { game: 'holdem', ante, player: c.slice(0, 2), dealer: c.slice(2, 4), board: c.slice(4) };
    return null;
  }
  const t = d.table;
  if (!t) throw new GameError('Place an ante to be dealt in.');
  const shown = { player: t.player, dealer: t.dealer, board: t.board };
  if (req.action === 'fold') {
    d.table = null;
    return settle(d, 'holdem', t.ante, 0, { ...shown, outcome: 'fold' });
  }
  if (req.action !== 'call') throw new GameError('Call or fold.');
  const call = stake(d, t.ante * 2);
  d.table = null;
  const mine = best([...t.player, ...t.board]), theirs = best([...t.dealer, ...t.board]);
  const qualifies = theirs.cat > 1 || (theirs.cat === 1 && pairRank(theirs) >= 2); // pair of fours
  const anteWin = t.ante * (1 + ANTE_PAYS[mine.cat]);
  let outcome: string, payout: number;
  if (!qualifies) [outcome, payout] = ['noqualify', anteWin + call];
  else if (mine.score > theirs.score) [outcome, payout] = ['win', anteWin + call * 2];
  else if (mine.score === theirs.score) [outcome, payout] = ['push', t.ante + call];
  else [outcome, payout] = ['lose', 0];
  return settle(d, 'holdem', t.ante + call, payout, {
    ...shown, outcome, hand: HANDS[mine.cat], dealerHand: HANDS[theirs.cat], best: mine.cards,
  });
}

/* ---------- Craps ---------- */
interface Craps { game: 'craps'; line: 'pass' | 'dont'; bet: number; point: number; odds: number }
/** One-roll bets: total returned per unit for a given sum. */
export const ONE_ROLL: Record<string, (n: number) => number> = {
  field: n => (n === 2 ? 3 : n === 12 ? 4 : [3, 4, 9, 10, 11].includes(n) ? 2 : 0),
  seven: n => (n === 7 ? 5 : 0),
  craps: n => (n === 2 || n === 3 || n === 12 ? 8 : 0),
  yo: n => (n === 11 ? 16 : 0),
};
const TRUE_ODDS: Record<number, number> = { 4: 2, 5: 1.5, 6: 1.2, 8: 1.2, 9: 1.5, 10: 2 };

export function craps(d: Day, req: any, rand: Rand): Round | null {
  if (req.action !== 'roll') throw new GameError('Roll the dice.');
  let t = d.table as Craps | null;
  const bets = req.bets ?? {};
  let staked = 0, payout = 0;
  if (bets.pass && bets.dont) throw new GameError("Back pass or don't pass, not both.");
  const line = bets.pass ? 'pass' : bets.dont ? 'dont' : null;
  if (line && t) throw new GameError('The point is already set. Wait for the next come-out roll.');
  if (line) t = { game: 'craps', line, bet: stake(d, bets[line]), point: 0, odds: 0 };
  if (bets.odds) {
    if (!t?.point) throw new GameError('Odds need a point first.');
    t.odds += stake(d, bets.odds, t.bet * 3 - t.odds);
  }
  const side = Object.keys(ONE_ROLL).filter(k => bets[k]);
  for (const k of side) staked += stake(d, bets[k]);
  if (!t && !side.length) throw new GameError('Place a bet before you roll.');

  const dice = [1 + rand(6), 1 + rand(6)];
  const n = dice[0] + dice[1];
  const wins: string[] = [];
  for (const k of side) {
    const m = ONE_ROLL[k](n);
    if (m) { payout += bets[k] * m; wins.push(k); }
  }

  let call = '';
  if (t) {
    let result: 'win' | 'lose' | 'push' | null = null;
    if (!t.point) {
      if (n === 7 || n === 11) result = t.line === 'pass' ? 'win' : 'lose';
      else if (n === 2 || n === 3) result = t.line === 'pass' ? 'lose' : 'win';
      else if (n === 12) result = t.line === 'pass' ? 'lose' : 'push';
      else { t.point = n; call = 'point'; }
    } else if (n === t.point) result = t.line === 'pass' ? 'win' : 'lose';
    else if (n === 7) result = t.line === 'pass' ? 'lose' : 'win';
    if (result) {
      staked += t.bet + t.odds;
      if (result === 'push') payout += t.bet + t.odds;
      if (result === 'win') {
        const odds = t.odds ? t.odds * (t.line === 'pass' ? TRUE_ODDS[t.point] : 1 / TRUE_ODDS[t.point]) : 0;
        payout += t.bet * 2 + t.odds + odds;
        wins.push(t.line);
      }
      call = result;
      t = null;
    }
  }
  d.table = t;
  // With the line bet still riding this settles only the one-roll bets, possibly for nothing.
  if (!staked) return { game: 'craps', staked: 0, payout: 0, net: 0, dice, call, wins };
  return settle(d, 'craps', staked, payout, { dice, call, wins });
}
