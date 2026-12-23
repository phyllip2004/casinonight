/** Simulates each game with sensible play and prints the long-run return. Usage: npm run rtp [rounds] [game] */
import { randomInt } from 'node:crypto';
import { type Day, newDay, play } from '../src/engine/index.ts';
import { rank, suit } from '../src/engine/core.ts';
import { bjTotal } from '../src/engine/tables.ts';
import { best, eval5, pairRank } from '../src/engine/poker.ts';

const N = Number(process.argv[2] ?? 200_000);
const only = process.argv[3];
// A fast generator is fine for simulation; the live game uses crypto.
let s = randomInt(2 ** 31);
const rand = (n: number) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * n); };
const BET = 1000;

function bj(d: any) {
  const t = d.table, h = t.hands[t.active], up = Math.min(rank(t.dealer[0]) + 2, 10) + (rank(t.dealer[0]) === 12 ? 1 : 0);
  const { total, soft } = bjTotal(h.cards);
  const v = h.cards.map((c: number) => (rank(c) === 12 ? 11 : Math.min(rank(c) + 2, 10)));
  if (h.cards.length === 2 && v[0] === v[1] && t.hands.length < 4) {
    const p = v[0];
    if (p === 11 || p === 8 || (p === 9 && up !== 7 && up < 10) || ((p === 2 || p === 3 || p === 7) && up <= 7) || (p === 6 && up <= 6)) return 'split';
  }
  const two = h.cards.length === 2;
  if (soft) {
    if (two && total >= 13 && total <= 18 && up >= (total <= 14 ? 5 : total <= 16 ? 4 : 3) && up <= 6) return 'double';
    return total >= 19 || (total === 18 && up <= 8) ? 'stand' : 'hit';
  }
  if (two && ((total === 11 && up < 11) || (total === 10 && up < 10) || (total === 9 && up >= 3 && up <= 6))) return 'double';
  return total >= 17 || (total >= 13 && up <= 6) || (total === 12 && up >= 4 && up <= 6) ? 'stand' : 'hit';
}

function hold(cards: number[]): number[] {
  const all = [0, 1, 2, 3, 4], e = eval5(cards);
  if (e.cat >= 4) return all;
  const by = (f: (c: number) => number) => all.filter(i => all.some(j => j !== i && f(cards[i]) === f(cards[j])));
  if (e.cat >= 2 || (e.cat === 1 && pairRank(e) >= 9)) return by(rank);
  const suited = [0, 1, 2, 3].map(x => all.filter(i => suit(cards[i]) === x)).find(x => x.length === 4);
  if (suited) return suited;
  if (e.cat === 1) return by(rank);
  return all.filter(i => rank(cards[i]) >= 9).slice(0, 2);
}

const games: Record<string, (d: Day) => any> = {
  slots: () => ({ bet: BET, size: 3 }),
  slots5: () => ({ game: 'slots', bet: BET, size: 5 }),
  roulette: () => ({ bets: [{ on: 'red', amount: BET }, { on: 'number', value: 7, amount: BET }, { on: 'dozen', value: 2, amount: BET }] }),
  baccarat: () => ({ on: 'banker', bet: BET }),
  plinko: () => ({ risk: 'high', bet: BET }),
  blackjack: d => (d.table ? { action: bj(d) } : { action: 'deal', bet: BET }),
  videopoker: d => (d.table ? { action: 'draw', hold: hold(d.table.cards) } : { action: 'deal', bet: BET }),
  holdem: d => {
    if (!d.table) return { action: 'deal', bet: BET };
    const seven = [...d.table.player, ...d.table.board.slice(0, 3)];
    const drawing = [0, 1, 2, 3].some(x => seven.filter(c => suit(c) === x).length === 4);
    const high = Math.max(...d.table.player.map(rank)), overs = d.table.player.filter((c: number) => rank(c) > Math.max(...d.table.board.slice(0, 3).map(rank))).length;
    return { action: best(seven).cat > 0 || drawing || high >= 10 || overs > 0 ? 'call' : 'fold' };
  },
  craps: d => ({ action: 'roll', bets: d.table ? {} : { pass: BET } }),
};
for (const [game, move] of Object.entries(games)) {
  if (only && only !== game) continue;
  let day = newDay('sim'), staked = 0, net = 0, initial = 0;
  for (let i = 0; i < N;) {
    day.balance = 1e9;
    const opening = !day.table;
    const r = play(day, { game, ...move(day) }, rand);
    day = r.day;
    if (opening) initial += game === 'roulette' ? 3 * BET : BET;
    if (r.round) { staked += r.round.staked; net += r.round.net; if (!day.table) i++; }
  }
  console.log(game.padEnd(11), `house edge on opening bet ${((-net / initial) * 100).toFixed(2)}%`.padEnd(38), `return on all money bet ${((1 + net / staked) * 100).toFixed(2)}%`);
}
