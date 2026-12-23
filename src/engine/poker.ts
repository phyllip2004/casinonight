import { rank, suit } from './core.ts';

export const HANDS = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];

export interface Eval { cat: number; score: number; cards: number[] }

/** Ranks five cards. A higher score is a better hand; equal scores tie. */
export function eval5(cards: number[]): Eval {
  const count = new Array(13).fill(0);
  for (const c of cards) count[rank(c)]++;
  const ranks = [...new Set(cards.map(rank))].sort((a, b) => count[b] - count[a] || b - a);
  const flush = cards.every(c => suit(c) === suit(cards[0]));
  let high = -1;
  if (ranks.length === 5) {
    if (ranks[0] - ranks[4] === 4) high = ranks[0];
    else if (ranks[0] === 12 && ranks[1] === 3) high = 3; // A-2-3-4-5
  }
  const [a, b] = [count[ranks[0]], count[ranks[1]]];
  const cat = high >= 0 && flush ? (high === 12 ? 9 : 8)
    : a === 4 ? 7 : a === 3 && b === 2 ? 6 : flush ? 5 : high >= 0 ? 4
    : a === 3 ? 3 : a === 2 && b === 2 ? 2 : a === 2 ? 1 : 0;
  const order = high >= 0 ? [high] : ranks;
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 13 + (order[i] ?? 0);
  return { cat, score, cards };
}

/** Best five of six or seven cards. */
export function best(cards: number[]): Eval {
  let top: Eval | null = null;
  const pick = (from: number, chosen: number[]) => {
    if (chosen.length === 5) {
      const e = eval5(chosen);
      if (!top || e.score > top.score) top = e;
      return;
    }
    for (let i = from; i <= cards.length - (5 - chosen.length); i++) pick(i + 1, [...chosen, cards[i]]);
  };
  pick(0, []);
  return top!;
}

/** Rank of the (highest) pair in a hand whose category is Pair. */
export const pairRank = (e: Eval) => Math.floor((e.score % 13 ** 5) / 13 ** 4);
