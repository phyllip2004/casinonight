import { describe, expect, it } from 'vitest';
import { newDay, play, publicDay, type Day } from '../src/engine/index.ts';
import { PLINKO, REWARDS, SLOTS, coup, slotLines, slotWins } from '../src/engine/instant.ts';
import { ONE_ROLL, bjTotal } from '../src/engine/tables.ts';
import { HANDS, best, eval5 } from '../src/engine/poker.ts';

/** "As Kh 10d" to card numbers. */
const cards = (s: string) => s.split(' ').map(x => 'SHDC'.indexOf(x.at(-1)!.toUpperCase()) * 13 + '2 3 4 5 6 7 8 9 10 J Q K A'.split(' ').indexOf(x.slice(0, -1)));
const zero = () => 0;
/** Feeds fixed values to the engine in place of randomness. */
const fixed = (...v: number[]) => () => v.shift()!;
const at = (table: any, balance = 100_00): Day => ({ ...newDay('d'), balance, table });
const bj = (hand: string, dealer: string, shoe = '', bet = 10_00) =>
  at({ game: 'blackjack', shoe: shoe ? cards(shoe).reverse() : [], dealer: cards(dealer), hands: [{ cards: cards(hand), bet, done: false }], active: 0, split: false });
const holdem = (player: string, dealer: string, board: string) => at({ game: 'holdem', ante: 10_00, player: cards(player), dealer: cards(dealer), board: cards(board) });
const dice = (day: Day, a: number, b: number, bets = {}) => play(day, { game: 'craps', action: 'roll', bets }, fixed(a - 1, b - 1));

describe('betting', () => {
  const spin = (bet: unknown, d = newDay('d')) => play(d, { game: 'slots', bet }, zero);
  it('starts everyone with $500', () => expect(newDay('d').balance).toBe(500_00));
  it('rejects bad bets', () => {
    for (const b of [0, -100, 99, 1.5, NaN, Infinity, '500', null, 500_01, 2 ** 60]) expect(() => spin(b)).toThrow();
  });
  it('stops a bankrupt player', () => expect(() => spin(100, { ...newDay('d'), balance: 99 })).toThrow(/out of money/));
  it('keeps a player to one open table', () => expect(() => spin(100, bj('10s 6h', '9d 7c'))).toThrow(/open hand/));
  it('leaves the state alone when a later part of a bet fails', () => {
    const d = newDay('d');
    expect(() => play(d, { game: 'roulette', bets: [{ on: 'red', amount: 400_00 }, { on: 'black', amount: 200_00 }] }, zero)).toThrow();
    expect(d.balance).toBe(500_00);
  });
  it('refuses inherited property names', () => {
    expect(() => play(newDay('d'), { game: 'constructor' }, zero)).toThrow(/not on the floor/);
    expect(() => play(newDay('d'), { game: 'plinko', risk: 'toString', bet: 100 }, zero)).toThrow();
    expect(() => play(newDay('d'), { game: 'roulette', bets: [{ on: 'valueOf', amount: 100 }] }, zero)).toThrow();
  });
});

describe('exact returns', () => {
  it('slots return 96.4% on 3x3 and 97.5% on 5x5', () => {
    // Every line has the same odds, so work out one exactly and multiply. The other places hold symbols that never match.
    for (const [n, rtp] of [[3, .9637], [5, .9750]] as const) {
      const { weights } = SLOTS[n], total = weights.reduce((a, b) => a + b);
      let line = 0;
      const walk = (cells: number[], chance: number) => {
        if (cells.length < n) return weights.forEach((w, s) => walk([...cells, s], chance * w / total));
        const grid = Array.from({ length: n * n }, (_, i) => cells[i] ?? -i);
        line += chance * slotWins(n, grid).reduce((t, w) => t + w.pays, 0);
      };
      walk([], 1);
      expect(line * slotLines(n).length, `${n}x${n}`).toBeCloseTo(rtp, 3);
    }
  });
  it('slots pay every line, and only runs of neighbours', () => {
    expect(slotLines(3)).toHaveLength(8);
    expect(slotLines(5)).toHaveLength(12);
    expect(slotWins(3, Array(9).fill(7))).toHaveLength(8);
    expect(slotWins(5, [7, 7, 7, 7, 6, ...Array.from({ length: 20 }, (_, i) => -i - 1)])).toMatchObject([{ cells: [0, 1, 2, 3], symbol: 'cherry', pays: 2 }]);
    expect(slotWins(5, [7, 7, 6, 7, 7, ...Array.from({ length: 20 }, (_, i) => -i - 1)])).toEqual([]);
  });
  it('gives the daily slot rewards once each, whatever the bet or machine', () => {
    let d = newDay('d'), v = 0;
    const got: [number, number][] = [];
    const never = () => [0, 3, 6, 12][v++ % 4]; // no luck needed: only the reward is looked at
    for (let i = 1; i <= 130; i++) {
      d.balance = 500_00;
      const r = play(d, { game: 'slots', bet: i % 2 ? 1_00 : 50_00, size: i % 3 ? 3 : 5 }, never);
      d = r.day;
      const { reward, won, staked, net } = r.round as any;
      expect(net).toBe(won + reward - staked);
      if (reward) got.push([i, reward]);
    }
    expect(got).toEqual(REWARDS.map(r => [r.spin, r.amount]));
    expect(newDay('e').spins).toBeUndefined();
    expect(() => play(newDay('d'), { game: 'slots', bet: 100, size: 4 }, zero)).toThrow(/3x3/);
  });
  it('plinko returns about 99%', () => {
    const ways = [1, 12, 66, 220, 495, 792, 924, 792, 495, 220, 66, 12, 1];
    for (const m of Object.values(PLINKO)) {
      const rtp = m.reduce((t, x, i) => t + x * ways[i], 0) / 4096;
      expect(rtp).toBeGreaterThan(0.985);
      expect(rtp).toBeLessThan(0.995);
    }
  });
  it('roulette returns 36/37 on every kind of bet', () => {
    for (const [on, value] of [['number', 17], ['number', 0], ['red', 0], ['black', 0], ['odd', 0], ['even', 0], ['low', 0], ['high', 0], ['dozen', 2], ['column', 3]]) {
      let paid = 0;
      for (let n = 0; n < 37; n++) paid += play(newDay('d'), { game: 'roulette', bets: [{ on, value, amount: 100 }] }, () => n).round!.payout;
      expect(paid, String(on)).toBe(3600);
    }
  });
  it('one-roll craps bets always favour the house', () => {
    for (const [k, f] of Object.entries(ONE_ROLL)) {
      let t = 0;
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) t += f(a + b);
      expect(t / 36, k).toBeLessThan(1);
      expect(t / 36, k).toBeGreaterThan(0.8);
    }
  });
});

describe('poker hands', () => {
  it('counts every category across all 2,598,960 hands', () => {
    const seen = new Array(10).fill(0);
    for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++) for (let e = d + 1; e < 52; e++) seen[eval5([a, b, c, d, e]).cat]++;
    expect(seen).toEqual([1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 36, 4]);
  }, 60_000);
  it('compares kickers and wheels', () => {
    expect(eval5(cards('As Ah 9d 5c 3s')).score).toBeGreaterThan(eval5(cards('Ad Ac 8d 7c 6s')).score);
    expect(eval5(cards('As 2h 3d 4c 5s')).score).toBeLessThan(eval5(cards('2s 3h 4d 5c 6s')).score);
    expect(HANDS[best(cards('10s Js Qs Ks As 2d 2h')).cat]).toBe('Royal flush');
  });
});

describe('blackjack', () => {
  it('counts aces', () => {
    expect(bjTotal(cards('As 6h'))).toEqual({ total: 17, soft: true });
    expect(bjTotal(cards('As 6h 10d'))).toEqual({ total: 17, soft: false });
    expect(bjTotal(cards('As Ah 9d'))).toEqual({ total: 21, soft: true });
  });
  it('pays a win, a push and a loss', () => {
    const stand = { game: 'blackjack', action: 'stand' };
    expect(play(bj('10s 9h', '10d 8c'), stand, zero).day.balance).toBe(120_00);
    expect(play(bj('10s 8h', '10d 8c'), stand, zero).day.balance).toBe(110_00);
    expect(play(bj('10s 7h', '10d 8c'), stand, zero).day.balance).toBe(100_00);
    expect(play(bj('10s 7h', '10d 6c', '10h'), stand, zero).round).toMatchObject({ net: 10_00, dealerTotal: 26 });
  });
  it('doubles', () => {
    const r = play(bj('6s 5h', '10d 8c', '10h'), { game: 'blackjack', action: 'double' }, zero);
    expect(r.round).toMatchObject({ staked: 20_00, payout: 40_00 });
    expect(r.day.balance).toBe(130_00);
  });
  it('splits aces with one card each, and 21 is not a blackjack', () => {
    const r = play(bj('As Ah', '10d 8c', 'Kh 5c'), { game: 'blackjack', action: 'split' }, zero);
    expect(r.round).toMatchObject({ staked: 20_00, payout: 20_00 });
    expect((r.round!.hands as any[]).map(h => h.outcome)).toEqual(['win', 'lose']);
  });
  it('refuses to split unlike cards or double without the money', () => {
    expect(() => play(bj('9s 10h', '10d 8c'), { game: 'blackjack', action: 'split' }, zero)).toThrow();
    expect(() => play({ ...bj('6s 5h', '10d 8c'), balance: 5_00 }, { game: 'blackjack', action: 'double' }, zero)).toThrow();
  });
  it('hides the hole card', () => {
    const shown = JSON.stringify(publicDay(bj('10s 6h', '9d 7c', '2h')));
    expect(shown).not.toContain('shoe');
    expect(shown).not.toContain('dealer');
  });
  it('pays a dealt blackjack 3 to 2', () => {
    // Shuffle picks: player ace of spades, dealer 9, player king, dealer 8.
    const want = cards('As 9h Ks 8h');
    let i = 0;
    const r = play(newDay('d'), { game: 'blackjack', action: 'deal', bet: 5_01 }, () => (i < 4 ? want[i] - i++ : 0));
    expect(r.round).toMatchObject({ payout: 12_52, net: 7_51 });
  });
});

describe("hold'em", () => {
  const call = { game: 'holdem', action: 'call' };
  it('pays ante and call on a win', () => expect(play(holdem('As Ah', '10d 10c', '2s 7h 9d 3c 5s'), call, zero).round).toMatchObject({ outcome: 'win', net: 30_00 }));
  it('pays only the ante when the dealer does not qualify', () => expect(play(holdem('As Kh', 'Qd Jc', '2s 7h 9d 3c 5s'), call, zero).round).toMatchObject({ outcome: 'noqualify', net: 10_00 }));
  it('treats threes as too low and fours as enough', () => {
    expect(play(holdem('As Ah', '3d Jc', '3s 7h 9d Kc 5s'), call, zero).round!.outcome).toBe('noqualify');
    expect(play(holdem('As Ah', '4d Jc', '4s 7h 9d Kc 6s'), call, zero).round!.outcome).toBe('win');
  });
  it('pushes ties and loses both bets', () => {
    expect(play(holdem('2s 3h', '2d 3c', '10s Jh Qd Kc As'), call, zero).round).toMatchObject({ outcome: 'push', net: 0 });
    expect(play(holdem('2s 3h', 'Ad Ac', '10s 10h 8d 6c 9s'), call, zero).round).toMatchObject({ outcome: 'lose', net: -30_00 });
  });
  it('limits the ante so a call is always affordable', () => {
    expect(() => play({ ...newDay('d'), balance: 30_00 }, { game: 'holdem', action: 'deal', bet: 10_01 }, zero)).toThrow();
    const d = play({ ...newDay('d'), balance: 30_00 }, { game: 'holdem', action: 'deal', bet: 10_00 }, zero).day;
    expect(JSON.stringify(publicDay(d))).not.toContain('dealer');
    expect((publicDay(d).table as any).flop).toHaveLength(3);
    play(d, call, zero);
  });
});

describe('video poker', () => {
  const draw = (hand: string, next: string, hold: number[]) => play(at({ game: 'videopoker', bet: 10_00, cards: cards(hand), next: cards(next) }), { game: 'videopoker', action: 'draw', hold }, zero).round!;
  it('pays jacks but not tens', () => {
    expect(draw('Js Jh 2d 5c 9s', '3s 3h 3d 3c 4s', [0, 1, 2, 3, 4]).net).toBe(0);
    expect(draw('10s 10h 2d 5c 9s', '3s 3h 3d 3c 4s', [0, 1, 2, 3, 4]).net).toBe(-10_00);
  });
  it('replaces only what is not held', () => expect(draw('As Ks Qs Js 2d', '3h 4h 5h 6h 10s', [0, 1, 2, 3])).toMatchObject({ hand: 'Royal flush', payout: 8000_00 }));
});

describe('craps', () => {
  it('settles the come-out roll', () => {
    expect(dice(newDay('d'), 3, 4, { pass: 10_00 }).day.balance).toBe(510_00);
    expect(dice(newDay('d'), 1, 1, { pass: 10_00 }).day.balance).toBe(490_00);
    expect(dice(newDay('d'), 6, 6, { dont: 10_00 }).day.balance).toBe(500_00);
    expect(dice(newDay('d'), 1, 2, { dont: 10_00 }).day.balance).toBe(510_00);
  });
  it('plays a point with true odds', () => {
    let d = dice(newDay('d'), 2, 2, { pass: 10_00 }).day;
    expect(d.balance).toBe(490_00);
    expect(() => dice(d, 1, 1, { odds: 30_01 })).toThrow();
    d = dice(d, 1, 1, { odds: 20_00 }).day;
    expect(d.table.point).toBe(4);
    const r = dice(d, 3, 1);
    expect(r.day.balance).toBe(550_00); // +10 line, +40 odds
    expect(r.day.table).toBeNull();
    expect(dice(d, 3, 4).day.balance).toBe(470_00);
  });
  it("pays don't pass odds the right way round", () => {
    const d = dice(newDay('d'), 2, 2, { dont: 10_00 }).day;
    expect(dice(d, 3, 4, { odds: 20_00 }).day.balance).toBe(520_00);
  });
  it('pays the field', () => {
    expect(dice(newDay('d'), 6, 6, { field: 10_00 }).round!.net).toBe(30_00);
    expect(dice(newDay('d'), 3, 4, { field: 10_00 }).round!.net).toBe(-10_00);
  });
});

describe('baccarat third cards', () => {
  it('stands on naturals and draws by the table', () => {
    expect(coup(cards('9s 2h Ks 5h 4d 4c'))).toMatchObject({ winner: 'player', totals: [9, 7] });
    // Player 5 draws an 8; banker on 3 must stand.
    expect(coup(cards('2s Kh 3s 3h 8d 9c')).banker).toHaveLength(2);
    // Player 5 draws a 7; banker on 3 draws.
    expect(coup(cards('2s Kh 3s 3h 7d 9c')).banker).toHaveLength(3);
    // Player stands on 6; banker on 5 draws.
    expect(coup(cards('2s 2h 4s 3h 7d 9c'))).toMatchObject({ player: cards('2s 4s'), banker: cards('2h 3h 7d') });
  });
});
