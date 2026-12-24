/* Shared drawing helpers for player and pet avatars. */

/* Paths use only absolute M, L, Q, C and Z in a 200 by 200 frame, filled with the nonzero rule. */
export const n = v => +v.toFixed(1);
/** Ellipse. With `hole` it runs the other way, which cuts it out of the shape before it. */
export const E = (x, y, rx, ry, hole) => {
  const a = rx * .5523, b = ry * .5523, s = hole ? -1 : 1;
  const p = (dx, dy) => `${n(x + dx * s)} ${n(y + dy)}`;
  return `M${p(rx, 0)}C${p(rx, b)} ${p(a, ry)} ${p(0, ry)}C${p(-a, ry)} ${p(-rx, b)} ${p(-rx, 0)}C${p(-rx, -b)} ${p(-a, -ry)} ${p(0, -ry)}C${p(a, -ry)} ${p(rx, -b)} ${p(rx, 0)}Z`;
};
/** Rounded rectangle. */
export const R = (x, y, w, h, r = 0) => `M${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}L${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/** A curved line of the given thickness, from (x, y) across `w`, bending down by `bend`. */
export const arc = (x, y, w, bend, t) => `M${x} ${y}Q${x + w / 2} ${y + bend * 2} ${x + w} ${y}Q${x + w + t * .4} ${y + t * .7} ${x + w - 1} ${y + t}Q${x + w / 2} ${y + bend * 2 + t * 1.3} ${x + 1} ${y + t}Q${x - t * .4} ${y + t * .7} ${x} ${y}Z`;

export const INK = '#1b2622', CREAM = '#fff3d6', RED = '#e23b34', GOLD = '#ffc93c';
const MORE_BG = ['#ff8fb8', '#c72f6b', '#7d1326', '#ffa94d', '#fff06a', '#9bd62f', '#0c5a3f', '#22b8a6', '#7fd6f7', '#12204f', '#5b3fd0', '#c9b2f5', '#6b4226', '#d9d9d9', '#ffffff', '#111417'];
const BG = ['#e23b34', '#ffc93c', '#1f5fae', '#0f8f66', '#e8752a', '#7a2a8a', '#f1dfb4', '#2a3a35'];

/** A five-pointed star. */
export const star = (x, y, r) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .48 : r; return `${n(x + d * Math.cos(a))} ${n(y + d * Math.sin(a))}`; }).join('L') + 'Z';
/** The shape and its mirror image. */
export const both = path => path + path.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n(200 - x)} ${y}`);
/** Draws the same thing at each place. */
export const eachOf = (list, draw) => list.map(a => draw(...a)).join('');

/* Backgrounds. The first eight are plain and free, the rest are bought. */
const heart = (x, y) => `M${x} ${y + 11}C${x - 17} ${y - 1} ${x - 10} ${y - 12} ${x} ${y - 4}C${x + 10} ${y - 12} ${x + 17} ${y - 1} ${x} ${y + 11}Z`;
const spade = (x, y) => `M${x} ${y - 12}C${x + 17} ${y} ${x + 10} ${y + 11} ${x + 1} ${y + 4}L${x + 4} ${y + 12}L${x - 4} ${y + 12}L${x - 1} ${y + 4}C${x - 10} ${y + 11} ${x - 17} ${y} ${x} ${y - 12}Z`;
const gem = (x, y) => `M${x} ${y - 12}L${x + 9} ${y}L${x} ${y + 12}L${x - 9} ${y}Z`;
const suits = draw => { let d = ''; for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) d += draw(16 + col * 44 + (row % 2) * 22, 16 + row * 44, row, col); return d; };
const bill = (x, y, t) => { const c = Math.cos(t), s = Math.sin(t), p = (a, b) => `${n(x + a * c - b * s)} ${n(y + a * s + b * c)}`; return `M${p(-15, -8)}L${p(15, -8)}L${p(15, 8)}L${p(-15, 8)}Z`; };
const BILLS = [[22, 60, .5], [40, 22, -.4], [82, 14, .3], [128, 20, -.6], [168, 34, .5], [184, 78, -.3], [18, 108, -.6], [182, 126, .7], [30, 150, .3], [172, 168, -.4]];
const ray = a => `${n(100 + 160 * Math.cos(a))} ${n(96 + 160 * Math.sin(a))}`;
const ALL = R(0, 0, 200, 200), GLOW = E(100, 96, 84, 84);
const SCENES = [
  [['#0f5f46', ALL], ['#ffffff38', suits((x, y, r) => (r % 2 ? spade(x, y) : ''))], ['#ff7a6e', suits((x, y, r, c) => (r % 2 ? '' : c % 2 ? heart(x, y) : gem(x, y)))]],
  [['#141a4a', ALL], ['#39307a', E(100, 210, 150, 90)], ['#fff3d6', E(160, 36, 20, 20)], ['#141a4a', E(151, 31, 17, 17)],
    ['#ffe27a', eachOf([[24, 30, 8], [62, 16, 5], [104, 10, 6], [22, 84, 5], [44, 54, 4], [178, 84, 7], [186, 122, 4], [14, 128, 7], [168, 146, 5], [32, 168, 4]], star)]],
  [['#ffb21f', ALL], ['#f2592a', Array.from({ length: 12 }, (_, i) => `M100 96L${ray(i * Math.PI / 6)}L${ray(i * Math.PI / 6 + Math.PI / 12)}Z`).join('')]],
  [['#2b1450', ALL], ['#c23a7a', E(100, 200, 170, 90)], ['#150b2e', eachOf([[0, 70, 34], [30, 40, 26], [58, 84, 30], [118, 76, 26], [144, 34, 28], [170, 62, 30]], (x, y, w) => R(x, y, w, 200 - y))],
    ['#ffd34d', eachOf([[6, 80], [18, 80], [6, 96], [18, 112], [6, 128], [36, 50], [46, 50], [36, 66], [46, 82], [36, 98], [150, 44], [161, 44], [150, 60], [161, 76], [150, 92], [176, 72], [188, 72], [188, 88], [176, 104], [188, 120], [66, 94], [126, 86]], (x, y) => R(x, y, 6, 8))], ['#35d0ff', R(40, 30, 6, 12) + R(154, 20, 6, 16)]],
  [['#0b5a3c', ALL], ['#ffffff1f', GLOW], ['#7ed08a', eachOf(BILLS, bill)], ['#1f7a48', eachOf(BILLS, (x, y) => E(x, y, 5, 5))],
    [GOLD, eachOf([[60, 44], [148, 58], [12, 32], [108, 38], [194, 100], [46, 124], [160, 104], [10, 180], [192, 192]], (x, y) => E(x, y, 6, 6))]],
];
export const BACKGROUND = { id: 'bg', name: 'Background', colors: BG, more: MORE_BG, shop: [['Card suits', 150], ['Starry night', 250], ['Sunburst', 400], ['City lights', 1000], ['Raining money', 2500]] };
export const backdrop = bg => { const plain = colorOf(BACKGROUND, bg); return plain ? [[plain, ALL], [plain === '#ffffff' ? '#0000000f' : '#ffffff1f', GLOW]] : SCENES[bg - BG.length]; };

/* More colors came later, when the numbers after the first ones were already taken by shop items. `more` therefore
   counts down from the last number, 35, so that both lists can still grow at their end. */
const LAST = 35;
export const moreOf = p => (p.more ?? []).map((color, i) => ({ value: LAST - i, color }));
export const colorOf = (p, v) => p.colors[v] ?? p.more?.[LAST - v];

/** Colors for things that can be worn. Nothing chosen means the color the thing was drawn in. */
const ACCENTS = [null, '#e23b34', '#8c1c2b', '#f0702a', '#ffc93c', '#fff06a', '#9bd62f', '#1f9a55', '#0c5a3f', '#22b8a6', '#5fc8f2', '#2f6fd6', '#1c2f6b', '#7a45d6', '#4d1f6b', '#e85a9b', '#ffb3d1', '#8a5426', '#e2cba0', '#ffffff', '#9aa5ae', '#1e2124'];
const EYE_COLORS = [null, '#7a4a22', '#b0792c', '#e0a21f', '#7c8c3a', '#2f9e52', '#17a398', '#4fb3ea', '#2b62c9', '#8896a3', '#8c4fd6', '#d9366f', '#d62f26'];
const late = (id, name, colors) => ({ id, name, colors, late: true });
/** A color choice added to the end of a code. Codes saved before it existed are shorter and mean "as drawn". */
export const accent = (id, name) => late(id, name, ACCENTS);
export const eyeColor = id => late(id, 'Eye color', EYE_COLORS);

/** Hue (0 to 360), lightness and strength (0 to 1) of a color. */
function read(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo;
  const h = !c ? 0 : hi === r ? (g - b) / c : hi === g ? 2 + (b - r) / c : 4 + (r - g) / c;
  return { h: (h * 60 + 360) % 360, l: (hi + lo) / 2, c };
}
/** The color made lighter (up to 1) or darker (down to -1). */
const shift = (hex, by) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)).toString(16).padStart(2, '0'); }).join('');
/** Gives shapes another color: everything in the family of `main` changes and keeps its shading, the rest stays. */
export function dye(color, shapes, main = shapes[0][0]) {
  if (!color) return shapes;
  const m = read(main), grey = m.c < .12;
  return shapes.map(([c, d]) => {
    const v = read(c), turn = Math.abs(((v.h - m.h + 540) % 360) - 180);
    const same = grey ? v.c < .12 && Math.abs(v.l - m.l) < .2 && c.length === 7 : v.c >= .06 && turn < 21;
    return [same ? shift(color, Math.max(-.6, Math.min(.6, (v.l - m.l) * 1.6))) + c.slice(7) : c, d];
  });
}
