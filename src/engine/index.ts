import { type Day, GameError, type Rand, type Round, isBust } from './core.ts';
import { baccarat, plinko, roulette, slots } from './instant.ts';
import { blackjack, bjTotal, craps, holdem, videoPoker } from './tables.ts';
import { HANDS, best } from './poker.ts';

export { GameError, isBust, newDay, START, MIN_BET, type Day, type Rand, type Round } from './core.ts';

const games: Record<string, (d: Day, req: any, rand: Rand) => Round | null> = {
  slots, roulette, baccarat, plinko, blackjack, videopoker: videoPoker, holdem, craps,
};

export const GAMES = Object.keys(games);

/** Applies one move to a copy of the day, so a rejected move changes nothing. */
export function play(day: Day, req: any, rand: Rand): { day: Day; round: Round | null } {
  const name = req?.game;
  if (typeof name !== 'string' || !Object.hasOwn(games, name)) throw new GameError('That game is not on the floor.');
  if (isBust(day)) throw new GameError('You are out of money. Come back after the reset.');
  if (day.table && day.table.game !== name) throw new GameError('Finish your open hand at the other table first.');
  const next = structuredClone(day);
  const round = games[name](next, req, rand);
  return { day: next, round };
}

/** What the player may see of an unfinished round: no hole cards, no upcoming cards. */
export function publicTable(t: any) {
  switch (t?.game) {
    case 'blackjack':
      return { game: t.game, up: t.dealer[0], active: t.active, hands: t.hands.map((h: any) => ({ cards: h.cards, bet: h.bet, ...bjTotal(h.cards) })) };
    case 'videopoker': return { game: t.game, bet: t.bet, cards: t.cards };
    case 'holdem': {
      const flop = t.board.slice(0, 3);
      return { game: t.game, ante: t.ante, player: t.player, flop, hand: HANDS[best([...t.player, ...flop]).cat] };
    }
    case 'craps': return { ...t };
    default: return null;
  }
}

export function publicDay(d: Day) {
  return { day: d.day, balance: d.balance, cashed: d.cashed ?? 0, rounds: d.rounds, biggestWin: d.biggestWin, spins: d.spins ?? 0, bust: isBust(d), table: publicTable(d.table) };
}
