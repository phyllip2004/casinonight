import { expect, it } from 'vitest';
import { avatarShapes, bill, defaultAvatar, freeChoices, fullCode, PARTS, partsOf, randomAvatar, randomPet, setPart, shopOf, validAvatar } from '../public/avatar.js';
import { PETS, newPet } from '../public/pets.js';
import { moreOf } from '../public/shapes.js';

const bases = ['21100000001', ...Object.keys(PETS).map(newPet)];

it('keeps the faces that players were given before the shop opened', () => {
  expect(['blah123456', 'abc123456', 'x'].map(defaultAvatar)).toEqual(['52290010014', '17981101036', '40a25000000']);
});

it('draws every choice differently, with paths the winner picture can read', () => {
  for (const base of bases) partsOf(base).forEach((p: any, i: number) => {
    const all = freeChoices(p) + shopOf(p).length, values = [...Array(all).keys(), ...moreOf(p).map(m => m.value)];
    // A color needs the thing it belongs to, so every accessory is worn for those.
    const from = p.late ? partsOf(base).reduce((c: string, q: any, k: number) => (q.options && q.id !== 'eyes' ? setPart(c, k, 1) : c), fullCode(base)) : fullCode(base);
    const seen = new Set<string>();
    for (const v of values) {
      const code = setPart(from, i, v);
      expect(validAvatar(code), code).toBe(true);
      const shapes = avatarShapes(code);
      for (const [color, path] of shapes) {
        expect(color, code).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
        expect(path, code).toMatch(/^M[-\d. MLQCZ]+Z$/);
      }
      seen.add(JSON.stringify(shapes));
    }
    // A white daisy may look like the one that is drawn white.
    expect(seen.size, `${base} ${p.id}`).toBeGreaterThanOrEqual(values.length - (p.late ? 1 : 0));
    expect(validAvatar(setPart(from, i, all))).toBe(false);
  });
});

it('draws a look saved before the extra colors just as before', () => {
  for (const base of bases) {
    expect(validAvatar(base)).toBe(true);
    expect(avatarShapes(fullCode(base))).toEqual(avatarShapes(base));
    expect(validAvatar(fullCode(base) + '0')).toBe(false);
  }
});

it('never hands out shop items for free', () => {
  for (let i = 0; i < 300; i++) {
    expect(bill(randomAvatar(), [], {}).total).toBe(0);
    for (const k of Object.keys(PETS)) expect(bill(randomPet(k), [], { [k]: 'x' }).total).toBe(0);
  }
  const ids = [PARTS, ...Object.values(PETS).map((p: any) => p.parts)].flatMap((parts: any) => parts.flatMap((p: any) => shopOf(p).map((g: any) => g.id)));
  expect(new Set(ids).size).toBe(ids.length - 3 * shopOf(PARTS[0]).length); // backgrounds are shared
});
