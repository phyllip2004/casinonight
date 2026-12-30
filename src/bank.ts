/** The bank: winnings that outlive the day, spent only on avatar items. Used by the server and the offline preview. */
import { bill } from '../public/avatar.js';
import { type Day, GameError, START, newDay } from './engine/index.ts';

export interface Bank {
  money: number;
  /** Avatar items bought, such as "hat:6". */
  owned: string[];
  /** What the last finished day added by itself. */
  last?: { day: string; amount: number };
  /** Each pet's saved look, by its letter. A pet in here is owned. */
  pets: Record<string, string>;
  /** The pet that stands for the player everywhere, or nothing when they show their own face. */
  lead?: string;
}
export const emptyBank = (): Bank => ({ money: 0, owned: [], pets: {} });

/** Winnings still in play. Only money above the daily $500 can ever be banked. */
export const winnings = (d: Day) => Math.max(0, d.balance - START);
/** What ranks a player: cashing out must never cost a place on the leaderboard. */
export const score = (d: Day) => d.balance + (d.cashed ?? 0);
/** The highest score of the day. Everyone starts it at $500, so it is never less. */
export const peak = (d: Day) => Math.max(START, d.peak ?? 0, score(d));

/** Ends an earlier day by banking what was won and not cashed out. The caller stores both parts together, so it happens once. */
export function nextDay(bank: Bank, old: Day, today: string): { bank: Bank; day: Day } {
  const amount = winnings(old);
  return { bank: { ...bank, money: bank.money + amount, last: { day: old.day, amount } }, day: newDay(today) };
}

export function cashOut(bank: Bank, day: Day, amount: unknown): { bank: Bank; day: Day } {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 1) throw new GameError('That is not a valid amount.');
  if (day.table) throw new GameError('Finish your open round first.');
  if (amount > winnings(day)) throw new GameError('You can only cash out what you have won above $500.');
  return { bank: { ...bank, money: bank.money + amount }, day: { ...day, balance: day.balance - amount, cashed: (day.cashed ?? 0) + amount } };
}

/**
 * Saves the look of the player or of a pet, buying what is in it and not owned yet. `pay` is the price the player
 * agreed to. With `lead` set to true, this becomes the face others see.
 */
export function dress(bank: Bank, look: string, pay: unknown, lead: unknown): Bank {
  const { items, total } = bill(look, bank.owned, bank.pets);
  if (total && pay !== total) throw new GameError('That look has something you do not own yet.');
  if (total > bank.money) throw new GameError('You do not have enough in the bank for that.');
  const pet = /^[A-Z]/.test(look) ? look[0] : undefined;
  return {
    ...bank, money: bank.money - total, owned: [...bank.owned, ...items.map((i: { id: string }) => i.id)],
    pets: pet ? { ...bank.pets, [pet]: look } : bank.pets,
    lead: lead === true ? pet : bank.lead,
  };
}

/** The face others see. */
export const face = (b: Bank, own: string) => (b.lead && b.pets[b.lead]) || own;

export const publicBank = (b: Bank) => ({ bank: b.money, owned: b.owned, banked: b.last ?? null, pets: b.pets, lead: b.lead ?? null });
