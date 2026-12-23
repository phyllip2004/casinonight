/* Player avatars. An avatar is a short code, one character per choice, and is drawn from the shapes
   below both in the app (as SVG) and on the server (as pixels for the winner picture). Because the
   server draws it from the code, nothing a player sends can end up in a public post as an image. */

/* Paths use only absolute M, L, Q, C and Z in a 200 by 200 frame, filled with the nonzero rule. */
const n = v => +v.toFixed(1);
/** Ellipse. With `hole` it runs the other way, which cuts it out of the shape before it. */
const E = (x, y, rx, ry, hole) => {
  const a = rx * .5523, b = ry * .5523, s = hole ? -1 : 1;
  const p = (dx, dy) => `${n(x + dx * s)} ${n(y + dy)}`;
  return `M${p(rx, 0)}C${p(rx, b)} ${p(a, ry)} ${p(0, ry)}C${p(-a, ry)} ${p(-rx, b)} ${p(-rx, 0)}C${p(-rx, -b)} ${p(-a, -ry)} ${p(0, -ry)}C${p(a, -ry)} ${p(rx, -b)} ${p(rx, 0)}Z`;
};
/** Rounded rectangle. */
const R = (x, y, w, h, r = 0) => `M${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}L${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/** A curved line of the given thickness, from (x, y) across `w`, bending down by `bend`. */
const arc = (x, y, w, bend, t) => `M${x} ${y}Q${x + w / 2} ${y + bend * 2} ${x + w} ${y}Q${x + w + t * .4} ${y + t * .7} ${x + w - 1} ${y + t}Q${x + w / 2} ${y + bend * 2 + t * 1.3} ${x + 1} ${y + t}Q${x - t * .4} ${y + t * .7} ${x} ${y}Z`;

const INK = '#1b2622', CREAM = '#fff3d6', RED = '#e23b34', GOLD = '#ffc93c';
const BG = ['#e23b34', '#ffc93c', '#1f5fae', '#0f8f66', '#e8752a', '#7a2a8a', '#f1dfb4', '#2a3a35'];
const SKIN = ['#ffdfc8', '#f6c6a0', '#e5a877', '#c98754', '#a5673c', '#7f4a2a', '#673b25', '#4d2d1f'];
const HAIR = ['#1e1a1a', '#4a2c1a', '#8a4b22', '#c98a3a', '#f0cf7a', '#b5391f', '#b9bcc0', '#e85a9b', '#2f7fe0', '#18a07a'];
const CLOTH = ['#1b2622', '#e23b34', '#1f5fae', '#0f8f66', '#7a2a8a', '#ffc93c', '#fff3d6', '#e85a9b'];

const SHORT = 'M55 94C50 50 72 36 100 36C128 36 150 50 145 94C142 80 136 72 128 66C110 73 86 73 72 65C63 72 58 80 55 94Z';
const PART = 'M55 96C46 46 76 30 106 34C138 34 152 56 145 96C142 80 137 71 130 64C112 66 92 62 82 53C76 66 62 74 55 96Z';
const MIDDLE = 'M55 98C50 48 76 36 100 36C124 36 150 48 145 98C141 76 122 66 100 48C78 66 59 76 55 98Z';
const strand = (x, h) => R(x, 74, 11, h, 5);

/* Each hair style: shapes behind the head, shapes in front, and what still shows under a hat. */
const HAIRS = [
  ['Bald'],
  ['Short', '', SHORT],
  ['Side part', '', PART],
  ['Long', 'M47 92C42 36 78 28 100 28C122 28 158 36 153 92L160 160C142 172 130 162 128 150L72 150C70 162 58 172 40 160Z', MIDDLE],
  ['Bob', 'M48 90C44 38 76 28 100 28C124 28 156 38 152 90L154 124C146 134 132 132 128 124L72 124C68 132 54 134 46 124Z', 'M55 94C50 50 74 34 100 34C126 34 150 50 145 94L139 74C112 80 88 80 61 74Z'],
  ['Afro', E(100, 70, 64, 56), 'M56 88C56 56 76 44 100 44C124 44 144 56 144 88C136 68 120 61 100 61C80 61 64 68 56 88Z', SHORT],
  ['Curls', '', [[66, 58, 15, 15], [82, 45, 17, 17], [103, 41, 18, 18], [123, 48, 16, 16], [137, 62, 13, 14], [58, 76, 9, 13], [143, 79, 8, 13]].map(a => E(...a)).join(''), SHORT],
  ['Bun', E(100, 26, 20, 18), SHORT],
  ['Mohawk', '', 'M86 64C80 32 84 12 100 8C116 12 120 32 114 64Q100 70 86 64Z', ''],
  ['Ponytail', 'M136 48C176 44 184 104 166 146C156 134 148 112 138 92Z', PART],
  ['Braids', [40, 50, 60, 129, 139, 149].map((x, i) => strand(x, 78 + (i % 3 === 1 ? 14 : 4))).join('') + 'M46 90C44 38 76 28 100 28C124 28 156 38 154 90Z', MIDDLE],
  ['Headscarf', 'M45 96C40 34 74 24 100 24C126 24 160 34 155 96C154 132 150 152 162 174C130 188 70 188 38 174C50 152 46 132 45 96Z',
    'M50 100C48 50 74 32 100 32C126 32 152 50 150 100C152 122 140 144 122 152L146 166C130 184 70 184 54 166L78 152C60 144 48 122 50 100ZM62 98C62 122 80 142 100 142C120 142 138 122 138 98C138 72 120 58 100 58C80 58 62 72 62 98Z'],
];

const lens = (x, r) => E(x, 93, r, r) + E(x, 93, r - 4, r - 4, true);
const brows = c => [[c, arc(75, 79, 18, -2, 3.6)], [c, arc(107, 79, 18, -2, 3.6)]];
const eye = x => [[INK, E(x, 93, 5, 6.4)], ['#ffffff', E(x + 1.6, 90.6, 1.7, 1.9)]];

/* Every choice, in the order of the code. `draw` returns [colour, path] pairs. */
export const PARTS = [
  { id: 'bg', name: 'Background', colors: BG },
  { id: 'skin', name: 'Skin', colors: SKIN },
  { id: 'hair', name: 'Hair', options: HAIRS.map(h => h[0]) },
  { id: 'hairColor', name: 'Hair color', colors: HAIR },
  { id: 'eyes', name: 'Eyes', options: ['Bright', 'Wide', 'Happy', 'Wink', 'Cool', 'Lashes'] },
  { id: 'mouth', name: 'Mouth', options: ['Smile', 'Grin', 'Smirk', 'Poker face', 'Laugh', 'Lipstick'] },
  { id: 'beard', name: 'Facial hair', options: ['None', 'Moustache', 'Goatee', 'Beard'] },
  { id: 'glasses', name: 'Glasses', options: ['None', 'Round', 'Shades', 'Monocle', 'Eye patch'] },
  { id: 'hat', name: 'Hat', options: ['None', 'Dealer visor', 'Top hat', 'Cowboy', 'Crown', 'Beanie'] },
  { id: 'outfit', name: 'Outfit', options: ['T-shirt', 'Tuxedo', 'Hoodie', 'Pearls', 'Dealer vest'] },
  { id: 'cloth', name: 'Outfit color', colors: CLOTH },
];
const count = p => (p.colors ?? p.options).length;

export const validAvatar = code => typeof code === 'string' && code.length === PARTS.length && PARTS.every((p, i) => /[0-9a-z]/.test(code[i]) && parseInt(code[i], 36) < count(p));
const encode = list => list.map(v => v.toString(36)).join('');
export const randomAvatar = (pick = k => Math.floor(Math.random() * k)) =>
  encode(PARTS.map(p => (['beard', 'glasses', 'hat'].includes(p.id) && pick(3) ? 0 : pick(count(p)))));

/** Everyone has a face from the start: a steady one made from the username. */
export function defaultAvatar(name) {
  let h = 2166136261;
  for (const c of String(name).toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return randomAvatar(k => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 1 | 0; return ((h ^ (h >>> 13)) >>> 0) % k; });
}
export const setPart = (code, index, value) => code.slice(0, index) + value.toString(36) + code.slice(index + 1);

/** The avatar as [colour, path] pairs, back to front. */
export function avatarShapes(code) {
  const [bg, skin, hair, hairColor, eyes, mouth, beard, glasses, hat, outfit, cloth] = [...code].map(c => parseInt(c, 36));
  const sk = SKIN[skin], hc = HAIR[hairColor], cl = CLOTH[cloth], shade = '#00000024';
  const [, back, front, underHat] = HAIRS[hair];
  const scarf = HAIRS[hair][0] === 'Headscarf', out = [];
  const add = (...s) => out.push(...s.filter(x => x[1]));
  add([BG[bg], R(0, 0, 200, 200)], ['#ffffff1f', E(100, 96, 84, 84)]);
  add([hc, hat && HAIRS[hair][0] === 'Bun' ? '' : back], [shade, back && !(hat && HAIRS[hair][0] === 'Bun') ? back : '']);

  // Body
  const torso = 'M16 200C18 166 52 156 80 148L120 148C148 156 182 166 184 200Z';
  const neck = 'M84 120L116 120L117 152Q100 166 83 152Z';
  const bow = c => [c, 'M100 171L80 161Q77 171 80 181ZM100 171L120 161Q123 171 120 181Z'];
  if (outfit === 3) add([sk, torso], [cl, 'M34 200C36 184 44 176 58 172Q100 196 142 172C156 176 164 184 166 200Z']);
  else add([cl, torso]);
  if (outfit === 1) add(['#ffffff', 'M80 148L120 148L104 200L96 200Z'], [cl === INK ? '#33433d' : '#00000040', 'M80 148L98 200L76 200L62 172L72 168L66 154ZM120 148L102 200L124 200L138 172L128 168L134 154Z']);
  if (outfit === 4) add(['#ffffff', torso], [cl, 'M52 157L78 149L100 196L122 149L148 157L150 200L50 200Z']);
  if (outfit === 2) add([shade, 'M66 153Q100 190 134 153L142 160Q100 210 58 160Z'], [CREAM, R(86, 174, 4, 22, 2) + R(110, 174, 4, 22, 2)]);
  add([sk, neck], [shade, 'M84 132Q100 146 116 132L116.5 142Q100 156 83.5 142Z']);
  if (outfit === 0) add(['#00000026', 'M78 149Q100 178 122 149L127 151Q100 188 73 151Z']);
  if (outfit === 1 || outfit === 4) add(bow(outfit === 1 && cl !== RED ? RED : INK), [outfit === 1 && cl !== RED ? '#a82620' : '#33433d', E(100, 171, 5, 5)]);
  if (outfit === 3) add(['#ffffff', Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return E(100 + t * 27, 172 - t * t * 17, 4.2, 4.2); }).join('')]);

  // Head
  add([sk, E(58, 97, 8, 11) + E(142, 97, 8, 11)], [shade, E(58, 98, 4, 6) + E(142, 98, 4, 6)], [sk, 'M57 88C57 58 76 44 100 44C124 44 143 58 143 88C143 118 124 141 100 141C76 141 57 118 57 88Z']);
  add(['#ff5a4a2e', E(73, 108, 8, 5.5) + E(127, 108, 8, 5.5)], [shade, arc(94, 104, 12, 2.5, 3)]);

  // Facial hair
  const lip = 'M100 111C92 106 78 110 74 119C84 122 94 121 100 116C106 121 116 122 126 119C122 110 108 106 100 111Z';
  if (beard === 1) add([hc, lip]);
  if (beard === 2) add([hc, lip + 'M86 128Q100 122 114 128C114 142 108 149 100 150C92 149 86 142 86 128Z']);
  if (beard === 3) add([hc, 'M56 92C62 104 70 112 84 110Q100 104 116 110C130 112 138 104 144 92C146 128 126 152 100 152C74 152 54 128 56 92Z']);

  // Mouth
  const m = beard === 3 ? 1 : 0, line = beard === 3 ? '#ffffff' : skin > 5 ? '#e08a80' : '#7c2320';
  if (mouth === 0) add([line, arc(85, 118 + m, 30, 5, 4)]);
  if (mouth === 1) add(['#7c2320', `M82 ${117 + m}L118 ${117 + m}Q116 134 100 134Q84 134 82 ${117 + m}Z`], ['#ffffff', `M85 ${118.5 + m}L115 ${118.5 + m}Q113 127 100 127Q87 127 85 ${118.5 + m}Z`]);
  if (mouth === 2) add([line, 'M88 124Q104 126 115 115L118 118Q106 131 88 128Z']);
  if (mouth === 3) add([line, R(86, 121, 28, 4, 2)]);
  if (mouth === 4) add(['#7c2320', 'M81 116Q100 112 119 116C119 132 110 138 100 138C90 138 81 132 81 116Z'], ['#ffffff', 'M84 117Q100 113.5 116 117L115 121Q100 118 85 121Z'], ['#f0736a', E(100, 132, 9, 4.5)]);
  if (mouth === 5) add(['#c4203a', 'M84 121C90 114 96 114 100 117C104 114 110 114 116 121C110 131 104 132 100 132C96 132 90 131 84 121Z'], ['#7a1022', arc(86, 120, 28, 1, 2)]);

  // Eyes
  const brow = hair === 0 || scarf ? HAIR[1] : hc;
  add(...brows(brow));
  if (skin > 4 && [0, 3, 5].includes(eyes)) add(['#ffffff', E(84, 93, 8, 8) + (eyes === 3 ? '' : E(116, 93, 8, 8))]);
  if (eyes === 0) add(...eye(84), ...eye(116));
  if (eyes === 1) for (const x of [84, 116]) add(['#ffffff', E(x, 93, 9, 9)], [INK, E(x, 94, 4.5, 5)], ['#ffffff', E(x + 1.5, 92, 1.5, 1.5)]);
  if (eyes === 2) add([INK, arc(76, 95, 16, -4, 4) + arc(108, 95, 16, -4, 4)]);
  if (eyes === 3) add(...eye(84), [INK, arc(108, 92, 16, 3, 4)]);
  if (eyes === 4) for (const x of [84, 116]) add(['#ffffff', `M${x - 9} 92L${x + 9} 92Q${x + 7} 101 ${x} 101Q${x - 7} 101 ${x - 9} 92Z`], [INK, E(x, 95.5, 4, 4)], [INK, R(x - 10, 89.5, 20, 3.5, 1.5)]);
  if (eyes === 5) add(...eye(84), ...eye(116), [INK, 'M79 90L72 84L74.5 83L82 87ZM78 94L70 91L72 89L79 91ZM121 90L128 84L125.5 83L118 87ZM122 94L130 91L128 89L121 91Z']);

  // Hair in front, then what is worn over it
  const cover = hat && underHat !== undefined ? underHat : front;
  if (scarf) add([hc, 'M50 100C48 50 74 32 100 32C126 32 152 50 150 100C152 122 140 144 122 152L146 168C130 186 70 186 54 168L78 152C60 144 48 122 50 100Z' + E(100, 98, 38, 41, true)], ['#0000001c', 'M78 152Q100 164 122 152L146 168Q100 182 54 168Z']);
  else add([hc, cover]);

  if (glasses === 1) add([INK, lens(83, 15) + lens(117, 15) + R(97, 90, 6, 4, 1)], ['#ffffff33', E(83, 93, 11, 11) + E(117, 93, 11, 11)]);
  if (glasses === 2) add([INK, 'M64 84L136 84L134 98C132 108 108 108 103 92L97 92C92 108 68 108 66 98Z'], ['#ffffff55', 'M71 88L80 88L74 100Q70 98 70 94ZM108 88L117 88L111 99Q108 96 107 92Z']);
  if (glasses === 3) add([GOLD, lens(117, 16) + 'M131 99L134 99L138 150L135.5 150Z'], ['#ffffff33', E(117, 93, 12, 12)]);
  if (glasses === 4) add([INK, 'M57 74L60 70L143 92L143 97Z' + 'M103 82Q117 78 130 86Q132 106 117 108Q102 106 103 82Z']);

  if (hat === 1) add(['#0f8f66', 'M55 72C56 50 144 50 145 72L144 80C124 66 76 66 56 80Z'], ['#26c48bcc', 'M50 80C66 62 134 62 150 80C160 98 128 84 100 84C72 84 40 98 50 80Z'], ['#ffffff40', 'M62 76Q100 62 138 76L136 79Q100 67 64 79Z']);
  if (hat === 2) add([INK, 'M64 62L60 6Q100 -2 140 6L136 62Z' + E(100, 62, 62, 10)], [RED, 'M62.5 44Q100 52 137.5 44L136.5 58Q100 66 63.5 58Z'], ['#ffffff22', 'M70 8L80 6L82 44L73 43Z']);
  if (hat === 3) add(['#8a5426', 'M62 60C62 18 78 8 90 16Q100 22 110 16C122 8 138 18 138 60Z'], ['#4a2a10', 'M62 48Q100 58 138 48L138.5 60Q100 70 61.5 60Z'], ['#a86a34', 'M14 44C40 62 160 62 186 44C184 72 136 74 100 74C64 74 16 72 14 44Z']);
  if (hat === 4) add([GOLD, 'M60 66L54 20L78 42L100 10L122 42L146 20L140 66Q100 74 60 66Z' + E(54, 19, 5, 5) + E(100, 9, 5, 5) + E(146, 19, 5, 5)], ['#d99a16', 'M59 56Q100 64 141 56L140 66Q100 74 60 66Z'], [RED, E(100, 48, 6, 7)], ['#1f5fae', E(76, 50, 4.5, 5) + E(124, 50, 4.5, 5)]);
  if (hat === 5) add([RED, 'M52 70C48 26 76 14 100 14C124 14 152 26 148 70Z'], [CREAM, E(100, 12, 12, 11) + R(48, 56, 104, 19, 9)], [shade, [62, 78, 94, 110, 126].map(x => R(x, 58, 3, 15, 1.5)).join('')]);
  return out;
}

export const avatarSvg = (code, label = '') =>
  `<svg class="face" viewBox="0 0 200 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${avatarShapes(code).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</svg>`;
