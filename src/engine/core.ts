/** Shared rules for every game. Money is always whole cents. */

export const START = 500_00;
export const MIN_BET = 1_00;

/** Returns an unbiased integer in [0, n). */
export type Rand = (n: number) => number;

export class GameError extends Error {}

export interface Day {
  day: string;
  balance: number;
  rounds: number;
  biggestWin: number;
  /** Winnings moved to the bank today. They still count towards the score. */
  cashed?: number;
  /** The highest score reached today. Missing until the first bet. */
  peak?: number;
  /** Slot spins so far today, which decide the daily rewards. */
  spins?: number;
  /** The one unfinished round, if any. Holds hidden cards: never send it to a client as is. */
  table: any | null;
}

export interface Round {
  game: string;
  staked: number;
  payout: number;
  net: number;
  [detail: string]: unknown;
}

export const newDay = (day: string): Day => ({ day, balance: START, rounds: 0, biggestWin: 0, table: null });

export const isBust = (d: Day) => d.balance < MIN_BET && !d.table;

/** Checks a bet and takes it from the balance. */
export function stake(d: Day, amount: unknown, max = d.balance): number {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount)) throw new GameError('That bet is not a valid amount.');
  if (amount < MIN_BET) throw new GameError('The minimum bet is $1.');
  if (amount > d.balance) throw new GameError('You do not have enough money for that bet.');
  if (amount > max) throw new GameError(`The most you can bet here is $${(max / 100).toFixed(2)}.`);
  d.balance -= amount;
  return amount;
}

/** Pays a finished round. `payout` includes any returned stake. */
export function settle(d: Day, game: string, staked: number, payout: number, detail: object): Round {
  payout = Math.floor(payout + 1e-6);
  d.balance += payout;
  d.rounds++;
  const net = payout - staked;
  d.biggestWin = Math.max(d.biggestWin, net);
  return { ...detail, game, staked, payout, net };
}

/* Cards are 0..51: rank = c % 13 (0 is a two, 12 an ace), suit = c / 13 (spades, hearts, diamonds, clubs). */
export const rank = (c: number) => c % 13;
export const suit = (c: number) => Math.floor(c / 13);

/** Deals `n` cards from a freshly shuffled shoe. */
export function deal(rand: Rand, n: number, decks = 1): number[] {
  const shoe = Array.from({ length: decks * 52 }, (_, i) => i % 52);
  for (let i = 0; i < n; i++) {
    const j = i + rand(shoe.length - i);
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe.slice(0, n);
}
