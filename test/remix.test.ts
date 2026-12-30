import { expect, it } from 'vitest';
import format from '../hilow/creations.json';
import { FIELDS, WORDS, fit } from '../public/remix.js';
import { nameProblem } from '../src/names.ts';
import { look, setLook, setTheme, slotSymbol, wear } from '../public/themes.js';

it('offers exactly the pieces and words that Hi-Low accepts', () => {
  expect(format).toEqual({ fields: FIELDS, name: WORDS });
  for (const a of WORDS[0]) for (const b of WORDS[1]) if ((a + b).length <= 16) expect(nameProblem(a + b), a + b).toBeNull();
});
it('puts a mixed look on the machine in place of the theme', () => {
  setTheme('western');
  expect(look()).toEqual(setLook('western'));
  wear(fit({ ...setLook('classic', '5x5'), diamond: 'zombie', bell: 'nonsense' }) as any);
  expect(slotSymbol('diamond')).toContain('Brain');
  expect(slotSymbol('crown')).toBe(slotSymbol('crown', 'classic'));
  expect(look()).toMatchObject({ size: '5x5', bell: 'classic' });
});
