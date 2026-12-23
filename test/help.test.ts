import { describe, expect, it } from 'vitest';
import { HELP } from '../public/help.js';
import { PLINKO, SLOT_PAYS, TWO_CHERRIES } from '../src/engine/instant.ts';
import { ANTE_PAYS, ONE_ROLL, VP_PAYS } from '../src/engine/tables.ts';

const rows = (id: keyof typeof HELP) => HELP[id].pays.rows as string[][];
const col = (id: keyof typeof HELP, i = 1) => rows(id).map(r => parseFloat(r[i].replace(',', '')));

describe('the instructions match the rules the server plays by', () => {
  it('slots', () => expect(col('slots')).toEqual([...SLOT_PAYS, TWO_CHERRIES]));
  it('video poker', () => expect(col('videopoker')).toEqual(VP_PAYS.slice(1).reverse()));
  it("hold'em", () => expect(col('holdem')).toEqual([...ANTE_PAYS].reverse()));
  it('plinko', () => ['low', 'medium', 'high'].forEach((risk, i) => expect(col('plinko', i + 1)).toEqual(PLINKO[risk].slice(0, 7))));
  it('craps one-roll bets', () => {
    const pays = (name: string) => parseFloat(rows('craps').find(r => r[0].startsWith(name))![1]) + 1;
    for (const n of [3, 4, 9, 10, 11]) expect(ONE_ROLL.field(n)).toBe(pays('Field: 3'));
    expect(ONE_ROLL.field(2)).toBe(pays('Field: 2'));
    expect(ONE_ROLL.field(12)).toBe(pays('Field: 12'));
    expect(ONE_ROLL.seven(7)).toBe(pays('Any 7'));
    for (const n of [2, 3, 12]) expect(ONE_ROLL.craps(n)).toBe(pays('Any craps'));
    expect(ONE_ROLL.yo(11)).toBe(pays('Eleven'));
  });
});
