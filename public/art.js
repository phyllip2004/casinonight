/* Pictures, all drawn as SVG or styled text so nothing needs downloading. */
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS = ['♠\uFE0E', '♥\uFE0E', '♦\uFE0E', '♣\uFE0E'];
const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

export function card(c, { cls = '', delay = 0, tag = 'div', attrs = '', inner = '' } = {}) {
  const style = delay ? ` style="--d:${delay}s"` : '';
  if (c == null) return `<div class="card x ${cls}"${style} role="img" aria-label="Face-down card"></div>`;
  const s = Math.floor(c / 13), r = RANKS[c % 13], red = s === 1 || s === 2;
  return `<${tag} class="card ${red ? 'r' : ''} ${cls}"${style} ${attrs} ${tag === 'div' ? 'role="img"' : ''} aria-label="${r} of ${SUIT_NAMES[s]}">${r}<i aria-hidden="true">${SUITS[s]}</i>${inner}</${tag}>`;
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieBody = (n, body = '#fffdf6', pip = '#cf2520') =>
  `<rect x="2" y="6" width="96" height="94" rx="18" fill="#0004"/><rect x="2" y="0" width="96" height="96" rx="18" fill="${body}"/><path d="M2 78v0a18 18 0 0 0 18 18h60a18 18 0 0 0 18-18v-8a18 18 0 0 1-18 18H20A18 18 0 0 1 2 70z" fill="#0002"/>` +
  PIPS[n].map(p => `<circle cx="${24 + (p % 3) * 26}" cy="${22 + Math.floor(p / 3) * 26}" r="9" fill="${pip}"/>`).join('');
export const die = n => `<svg viewBox="0 0 100 100" role="img" aria-label="Die showing ${n}">${dieBody(n)}</svg>`;

const SYM = {
  diamond: '<path d="M12 18h40l10 14-30 28L2 32z" fill="#2f9fe0"/><path d="M12 18l10 14 10-14 10 14 10-14-0 0H12z" fill="#a8e1ff"/><path d="M22 32h20L32 60z" fill="#6cc6f5"/>',
  crown: '<path d="M8 50L4 18l15 13L32 9l13 22 15-13-4 32z" fill="#f3b11f"/><path d="M32 9l13 22 15-13-4 32H32z" fill="#d9920f"/><rect x="8" y="48" width="48" height="9" rx="3" fill="#8a5a08"/><circle cx="32" cy="40" r="5" fill="#e23b34"/><circle cx="18" cy="41" r="3.500" fill="#4ab4f0"/><circle cx="46" cy="41" r="3.500" fill="#4ab4f0"/><circle cx="32" cy="9" r="4" fill="#fff0b8"/><circle cx="5" cy="18" r="3.500" fill="#fff0b8"/><circle cx="59" cy="18" r="3.500" fill="#fff0b8"/>',
  clover: '<path d="M33 34c0 12 3 18 9 25" stroke="#1f6b33" stroke-width="5" fill="none" stroke-linecap="round"/><g fill="#2fa84f"><path d="M32 33C20 31 14 24 17 16c3-6 11-6 15 2 4-8 12-8 15-2 3 8-3 15-15 17z"/><path d="M31 33c2 12-5 18-13 15-6-3-6-11 2-15-8-4-8-12-2-15 8-3 15 3 13 15z"/></g><path d="M33 33c-2-12 5-18 13-15 6 3 6 11-2 15 8 4 8 12 2 15-8 3-15-3-13-15z" fill="#1f8a3d"/><path d="M22 18c-1 4 2 8 6 11" stroke="#a6eab0" stroke-width="3" fill="none" stroke-linecap="round"/>',
  seven: '<path d="M10 10h46v12C42 34 36 44 35 58H18c1-14 8-25 19-34H10z" fill="#8f1712"/><path d="M8 7h46v12C40 31 34 41 33 55H16c1-14 8-25 19-34H8z" fill="#e23b34"/>',
  bell: '<circle cx="32" cy="55" r="6" fill="#8a5a08"/><path d="M32 6c14 0 17 12 18 26 1 9 3 11 7 16H7c4-5 6-7 7-16C15 18 18 6 32 6z" fill="#f3b11f"/><path d="M36 6c11 2 13 13 14 26 1 9 3 11 7 16H42c-1-14 2-30-6-42z" fill="#cf8d0e"/><path d="M22 18c-2 5-2 10-3 16" stroke="#fff0b8" stroke-width="4" fill="none" stroke-linecap="round"/>',
  bar: '<rect x="3" y="19" width="58" height="28" rx="5" fill="#1b2622"/><rect x="6" y="22" width="52" height="22" rx="3" fill="none" stroke="#ffc93c" stroke-width="2"/><text x="32" y="39.500" text-anchor="middle" font-family="Bungee,Impact,sans-serif" font-size="17" fill="#fff3d6">BAR</text>',
  lemon: '<path d="M4 34c4-3 5-20 24-20s22 12 32 18c-6 4-10 20-30 20S9 38 4 34z" fill="#ffd93b"/><path d="M60 32c-6 4-10 20-30 20-9 0-15-3-19-7 26 3 38-6 49-13z" fill="#e0ac14"/><path d="M20 24c4-4 9-4 13-4" stroke="#fff7c4" stroke-width="4" fill="none" stroke-linecap="round"/>',
  cherry: '<path d="M20 42C22 24 32 12 48 8M46 44C46 28 46 18 48 8" stroke="#3f7d2c" stroke-width="4" fill="none"/><path d="M48 8c-10-6-20-4-25 3 10 4 18 3 25-3z" fill="#58a83d"/><circle cx="18" cy="46" r="13" fill="#d3222a"/><circle cx="45" cy="48" r="13" fill="#b3161f"/><circle cx="14" cy="42" r="3.500" fill="#ffb3ac"/><circle cx="41" cy="44" r="3.500" fill="#ffa49c"/>',
};
export const symbol = name => `<svg viewBox="0 0 64 64" role="img" aria-label="${name}">${SYM[name]}</svg>`;

const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`; };
const STEP = 360 / 37;
const wheelBody = '<circle cx="100" cy="100" r="99" fill="#7a4a1e"/><circle cx="100" cy="100" r="93" fill="#a86a2f"/>' + WHEEL.map((n, i) => {
  const a = (i - .5) * STEP, b = (i + .5) * STEP;
  return `<path d="M${at(a, 88)}A88 88 0 0 1 ${at(b, 88)}L${at(b, 58)}A58 58 0 0 0 ${at(a, 58)}z" fill="${n ? (REDS.has(n) ? '#c72f29' : '#1b2622') : '#178a4c'}" stroke="#ffe2a0" stroke-width=".6"/>` +
    `<text transform="rotate(${(i * STEP).toFixed(2)} 100 100)" x="100" y="23" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="Figtree,sans-serif">${n}</text>`;
}).join('') + '<circle cx="100" cy="100" r="58" fill="#7a4a1e"/><circle cx="100" cy="100" r="44" fill="#a86a2f"/><path d="M100 62l8 30 30 8-30 8-8 30-8-30-30-8 30-8z" fill="#ffc93c"/><circle cx="100" cy="100" r="9" fill="#fff0b8"/>';
export const wheel = ball => `<svg class="wheel" viewBox="0 0 200 200" role="img" aria-label="Roulette wheel">${wheelBody}${ball == null ? '' : `<circle cx="${at(ball * STEP, 66).split(' ')[0]}" cy="${at(ball * STEP, 66).split(' ')[1]}" r="5" fill="#fff" stroke="#0005"/>`}</svg>`;
export const wheelAngle = n => WHEEL.indexOf(n) * STEP;

/* Small scenes for the lobby, in a 200 by 130 frame. */
const pc = (x, y, rot, r, s, red) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="3" y="4" width="58" height="84" rx="6" fill="#0003"/><rect width="58" height="84" rx="6" fill="#fffdf6"/><g fill="${red ? '#cf2520' : '#1b2622'}"><text x="6" y="24" font-family="Bungee,Impact,sans-serif" font-size="21">${r}</text><text x="29" y="72" font-size="46" text-anchor="middle" font-family="'Segoe UI Symbol','Noto Sans Symbols 2','DejaVu Sans',serif">${s}\uFE0E</text></g></g>`;
const chip = (x, y, c, r = 22) => `<g transform="translate(${x} ${y}) scale(${r / 20})"><ellipse cy="5" rx="20" ry="11" fill="#0004"/><path d="M-20 0v5a20 11 0 0 0 40 0V0z" fill="${c}"/><path d="M-20 0v5a20 11 0 0 0 40 0V0z" fill="#0003"/><ellipse rx="20" ry="11" fill="${c}"/><ellipse rx="17" ry="9" fill="none" stroke="#fff3d6" stroke-width="4" stroke-dasharray="8 7"/><ellipse rx="11" ry="6" fill="#fff3d6"/></g>`;
const stack = (x, y, c, n, r) => Array.from({ length: n }, (_, i) => chip(x, y - i * 7, c, r)).join('');
const scene = s => `<svg viewBox="0 0 200 130" aria-hidden="true">${s}</svg>`;
const dieAt = (x, y, rot, n, k) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${dieBody(n)}</g>`;
const symAt = (x, y, n, k) => `<g transform="translate(${x} ${y}) scale(${k})">${SYM[n]}</g>`;
export const SCENES = {
  blackjack: scene(pc(48, 28, -14, 'A', '♠') + pc(96, 16, 10, 'K', '♥', 1) + stack(172, 106, '#ffc93c', 3)),
  holdem: scene('<ellipse cx="100" cy="150" rx="130" ry="70" fill="#0002"/>' + pc(20, 34, -8, 'Q', '♦', 1) + pc(62, 26, 0, 'Q', '♣') + stack(148, 104, '#e23b34', 6) + stack(178, 112, '#1b2622', 3)),
  videopoker: scene('<rect x="14" y="12" width="172" height="130" rx="14" fill="#1b2622"/><rect x="24" y="22" width="152" height="120" rx="8" fill="#2f6fd6"/>' + [['9', 28], ['10', 50], ['J', 80], ['Q', 102], ['K', 125]].map(([r, x]) => `<g transform="translate(${x} 48) scale(.82)">${pc(0, 0, 0, r, '♥', 1)}</g>`).join('')),
  craps: scene(dieAt(38, 38, -16, 5, .72) + dieAt(106, 20, 14, 6, .82)),
  roulette: scene(`<g transform="translate(0 14)">${wheelBody}</g>`),
  slots: scene('<rect x="18" y="16" width="164" height="124" rx="16" fill="#8f1712"/><rect x="28" y="30" width="144" height="70" rx="8" fill="#1b2622"/>' + [34, 80, 126].map(x => `<rect x="${x}" y="36" width="40" height="58" rx="4" fill="#fffaf0"/>`).join('') + symAt(36, 47, 'seven', .56) + symAt(82, 47, 'seven', .56) + symAt(128, 47, 'seven', .56) + '<rect x="185" y="36" width="6" height="52" rx="3" fill="#fff3d6"/><circle cx="188" cy="34" r="9" fill="#ffc93c"/>'),
  baccarat: scene(pc(24, 30, -10, '9', '♣') + pc(64, 20, 6, 'K', '♦', 1) + chip(158, 60, '#e23b34', 24) + chip(150, 92, '#2f6fd6', 24)),
  plinko: scene(Array.from({ length: 5 }, (_, r) => Array.from({ length: r + 3 }, (_, i) => `<circle cx="${100 + (i - (r + 2) / 2) * 25}" cy="${18 + r * 20}" r="4" fill="#fff3d6"/>`).join('')).join('') + '<circle cx="112" cy="50" r="9" fill="#ffc93c"/><circle cx="109" cy="47" r="3" fill="#fff"/>' + ['#e23b34', '#f3a31f', '#2f6fd6', '#2f6fd6', '#f3a31f', '#e23b34'].map((c, i) => `<rect x="${26 + i * 25}" y="110" width="22" height="30" rx="4" fill="${c}"/>`).join('')),
};
export const POSTER = `<svg viewBox="0 0 400 260" aria-hidden="true"><g transform="translate(150 -30) scale(1.500)">${wheelBody}</g>${`<g transform="translate(38 78) scale(1.500)">${pc(0, 10, -14, 'A', '♠')}${pc(48, 0, 6, 'K', '♥', 1)}</g>`}${stack(60, 236, '#ffc93c', 5, 30)}${stack(128, 244, '#2f6fd6', 3, 30)}${dieAt(196, 186, 12, 6, .62)}</svg>`;
