import { expect, it } from 'vitest';
import { SLOT_NAMES } from '../public/pays.js';
import { THEMES, setTheme, slotSymbol, theme } from '../public/themes.js';
import { SYMBOLS } from '../src/engine/instant.ts';

it('has the four looks, each with a different picture for every symbol the server deals', () => {
  expect(Object.values(THEMES).map((t: any) => t.name)).toEqual(['Classic', 'Underwater', 'Western', 'Zombie']);
  expect(SLOT_NAMES).toEqual([...SYMBOLS]);
  const all = Object.keys(THEMES).flatMap(id => SYMBOLS.map(s => slotSymbol(s, id as any)));
  expect(new Set(all).size).toBe(32);
  for (const svg of all) expect(svg).toMatch(/^<svg.*aria-label="[^"]+".*<\/svg>$/s);
  expect(theme()).toBe('classic');
  setTheme('zombie');
  expect(slotSymbol('diamond')).toContain('Brain');
});
