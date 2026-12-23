import { expect, it } from 'vitest';
import { avatarShapes, bill, defaultAvatar, freeChoices, PARTS, partsOf, randomAvatar, randomPet, setPart, shopOf, validAvatar } from '../public/avatar.js';
import { PETS, newPet } from '../public/pets.js';

const bases = ['21100000001', ...Object.keys(PETS).map(newPet)];

it('keeps the faces that players were given before the shop opened', () => {
  expect(['blah123456', 'abc123456', 'x'].map(defaultAvatar)).toEqual(['52290010014', '17981101036', '40a25000000']);
});

it('draws every choice differently, with paths the winner picture can read', () => {
  for (const base of bases) partsOf(base).forEach((p: any, i: number) => {
    const seen = new Set<string>(), all = freeChoices(p) + shopOf(p).length;
    for (let v = 0; v < all; v++) {
      const code = setPart(base, i, v);
      expect(validAvatar(code), code).toBe(true);
      const shapes = avatarShapes(code);
      for (const [color, path] of shapes) {
        expect(color, code).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
        expect(path, code).toMatch(/^M[-\d. MLQCZ]+Z$/);
      }
      seen.add(JSON.stringify(shapes));
    }
    expect(seen.size, `${base} ${p.name}`).toBe(all);
    expect(validAvatar(setPart(base, i, all))).toBe(false);
  });
});

it('never hands out shop items for free', () => {
  for (let i = 0; i < 300; i++) {
    expect(bill(randomAvatar(), [], {}).total).toBe(0);
    for (const k of Object.keys(PETS)) expect(bill(randomPet(k), [], { [k]: 'x' }).total).toBe(0);
  }
  const ids = [PARTS, ...Object.values(PETS).map((p: any) => p.parts)].flatMap((parts: any) => parts.flatMap((p: any) => shopOf(p).map((g: any) => g.id)));
  expect(new Set(ids).size).toBe(ids.length - 3 * shopOf(PARTS[0]).length); // backgrounds are shared
});
