/* Avatars. A player's is a short code, one character per choice, and is drawn from the shapes
   below both in the app (as SVG) and on the server (as pixels for the winner picture). Because the
   server draws it from the code, nothing a player sends can end up in a public post as an image. */

import { BACKGROUND, CREAM, E, GOLD, INK, R, RED, accent, arc, backdrop, both, colorOf, dye, eachOf, eyeColor, moreOf, n, star } from './shapes.js';
import { PETS, adoption, petShapes } from './pets.js';

const MORE_SKIN = ['#fff0e2', '#fbd3b4', '#eebb94', '#d69a6b', '#b87a4b', '#935833', '#5a3520', '#38211a', '#f2a7c3', '#c3a9ea'];
const MORE_HAIR = ['#0b0b10', '#2e1a10', '#6b3a1c', '#a86a32', '#e0b050', '#fbe9b5', '#ffffff', '#6f757b', '#d9632a', '#7a1626', '#ff9ac4', '#c92fb0', '#5a2a9c', '#12327a', '#5fc8f2', '#22b8a6', '#0c5a3f', '#f5df3a'];
const MORE_CLOTH = ['#ffffff', '#8c1c2b', '#f0702a', '#9bd62f', '#0c5a3f', '#22b8a6', '#5fc8f2', '#1c2f6b', '#4d1f6b', '#b79af0', '#ffb3d1', '#8a5426', '#e2cba0', '#9aa5ae', '#5a6670'];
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
const eye = (x, color) => [[INK, E(x, 93, 5, 6.4)], ...(color ? [[color, E(x, 93, 4.2, 5.4)], [INK, E(x, 93, 2, 2.8)]] : []), ['#ffffff', E(x + 1.6, 90.6, 1.7, 1.9)]];

const FLOWERS = [[34, 184], [58, 168], [66, 192], [142, 168], [166, 184], [134, 192]];
const HAWAII = [['#ffffff', eachOf(FLOWERS, (x, y) => [0, 1, 2, 3, 4].map(i => E(x + 5.5 * Math.cos(i * 1.2566), y + 5.5 * Math.sin(i * 1.2566), 4, 4)).join(''))], [GOLD, eachOf(FLOWERS, (x, y) => E(x, y, 3, 3))]];

/* Every choice, in the order of the code. `shop` lists what the bank sells for a part, in play dollars. Those are
   numbered after the free choices, so add new ones at the end of a list or saved avatars would change. */
export const PARTS = [
  BACKGROUND,
  { id: 'skin', name: 'Skin', colors: SKIN, more: MORE_SKIN, shop: [['Zombie', 200], ['Ice', 300], ['Solid gold', 5000]] },
  { id: 'hair', name: 'Hair', options: HAIRS.map(h => h[0]) },
  { id: 'hairColor', name: 'Hair color', colors: HAIR, more: MORE_HAIR, shop: [['Lime', 100], ['Violet', 100]] },
  { id: 'eyes', name: 'Eyes', options: ['Bright', 'Wide', 'Happy', 'Wink', 'Cool', 'Lashes'], shop: [['Hearts', 200], ['Stars', 200], ['Dollar signs', 500]] },
  { id: 'mouth', name: 'Mouth', options: ['Smile', 'Grin', 'Smirk', 'Poker face', 'Laugh', 'Lipstick'], shop: [['Gold tooth', 150], ['Fangs', 200], ['Rose', 350]] },
  { id: 'beard', name: 'Facial hair', options: ['None', 'Moustache', 'Goatee', 'Beard'], shop: [['Handlebar', 150], ['Wizard', 500]] },
  { id: 'glasses', name: 'Glasses', options: ['None', 'Round', 'Shades', 'Monocle', 'Eye patch'], shop: [['3D glasses', 100], ['Star glasses', 250], ['Masquerade', 600], ['Gold aviators', 1000]] },
  { id: 'hat', name: 'Hat', options: ['None', 'Dealer visor', 'Top hat', 'Cowboy', 'Crown', 'Beanie'], shop: [['Party hat', 100], ['Santa hat', 150], ['Pirate', 400], ['Viking', 750], ['Halo', 1500], ['Royal crown', 5000]] },
  { id: 'outfit', name: 'Outfit', options: ['T-shirt', 'Tuxedo', 'Hoodie', 'Pearls', 'Dealer vest'], shop: [['Hawaiian', 150], ['Gold chain', 300], ['Spacesuit', 1500], ['Royal robe', 2500]] },
  { id: 'cloth', name: 'Outfit color', colors: CLOTH, more: MORE_CLOTH },
  eyeColor('eyeColor'), accent('beardColor', 'Facial hair color'), accent('glassesColor', 'Glasses color'), accent('hatColor', 'Hat color'),
];

const num = (code, i) => parseInt(code[i], 36);
const petOf = code => PETS[code[0]];
/** The parts of a player's code, or of a pet's, which starts with a capital letter. */
export const partsOf = code => petOf(code)?.parts ?? PARTS;
const start = code => (petOf(code) ? 1 : 0);
export const partValue = (code, i) => num(code, i + start(code));
/** How many choices of a part are free. */
export const freeChoices = p => (p.colors ?? p.options).length;
/** What the bank sells for a part, in cents, each with its number in the code. */
export const shopOf = p => (p.shop ?? []).map(([name, dollars], i) => ({ id: `${p.id}:${freeChoices(p) + i}`, name, price: dollars * 100, value: freeChoices(p) + i }));
/** The shop items an avatar wears. */
export const itemsIn = code => partsOf(code).flatMap((p, i) => shopOf(p).filter(x => x.value === partValue(code, i)));

/** What a look would cost: the items in it that are not owned, and the pet itself if it is new. */
export function bill(code, owned, pets) {
  const items = itemsIn(code).filter(i => !owned.includes(i.id)), adopt = adoption(code, pets);
  return { items, adopt, total: items.reduce((t, i) => t + i.price, adopt) };
}

/** The code at its full length, with "as drawn" for color choices it was saved without. */
export const fullCode = code => code.padEnd(partsOf(code).length + start(code), '0');
export const validAvatar = short => typeof short === 'string' && /^[A-Z]?[0-9a-z]+$/.test(short) && (!/^[A-Z]/.test(short) || !!petOf(short)) && fits(short) && known(fullCode(short));
const fits = code => { const parts = partsOf(code), length = code.length - start(code); return length <= parts.length && length >= parts.filter(p => !p.late).length; };
const known = code => partsOf(code).every((p, i) => { const v = partValue(code, i); return v < freeChoices(p) + (p.shop ?? []).length || moreOf(p).some(m => m.value === v); });
const encode = list => list.map(v => v.toString(36)).join('');
const roll = k => Math.floor(Math.random() * k);
/** One of a part's free choices. Colors of things worn stay as drawn half of the time. */
const any = p => { const v = roll(p.late ? freeChoices(p) * 2 : freeChoices(p) + moreOf(p).length); return v < freeChoices(p) ? v : p.late ? 0 : moreOf(p)[v - freeChoices(p)].value; };
/** A random look from the free choices. */
export const randomAvatar = () => encode(PARTS.map(p => (['beard', 'glasses', 'hat'].includes(p.id) && roll(3) ? 0 : any(p))));
export const randomPet = kind => kind + encode(PETS[kind].parts.map(any));

/** Everyone has a face from the start: a steady one made from the username. It uses the first choices only, so it never changes. */
export function defaultAvatar(name) {
  let h = 2166136261;
  for (const c of String(name).toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const pick = k => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 1 | 0; return ((h ^ (h >>> 13)) >>> 0) % k; };
  return encode(PARTS.filter(p => !p.late).map(p => (['beard', 'glasses', 'hat'].includes(p.id) && pick(3) ? 0 : pick(freeChoices(p)))));
}
export const setPart = (code, index, value) => { const i = index + start(code); return code.slice(0, i) + value.toString(36) + code.slice(i + 1); };

/** The avatar as [colour, path] pairs, back to front. */
export function avatarShapes(code) {
  if (petOf(code)) return petShapes(code);
  const [bg, skin, hair, hairColor, eyes, mouth, beard, glasses, hat, outfit, cloth, eyeTone, beardTone, glassesTone, hatTone] = [...code].map(c => parseInt(c, 36));
  const tone = (i, v) => PARTS[i].colors[v];
  const sk = colorOf(PARTS[1], skin) ?? ['#93b86a', '#a9def0', '#f2b830'][skin - 8], hc = colorOf(PARTS[3], hairColor) ?? ['#9be21f', '#8b45e6'][hairColor - 10], cl = colorOf(PARTS[10], cloth), shade = '#00000024';
  const [, back, front, underHat] = HAIRS[hair];
  const scarf = HAIRS[hair][0] === 'Headscarf', out = [];
  const add = (...s) => out.push(...s.filter(x => x[1]));
  add(...backdrop(bg));
  add([hc, hat && HAIRS[hair][0] === 'Bun' ? '' : back], [shade, back && !(hat && HAIRS[hair][0] === 'Bun') ? back : '']);

  // Body
  const glow = [1, 3, 5].reduce((t, i) => t + parseInt(sk.slice(i, i + 2), 16) * [0, .299, 0, .587, 0, .114][i], 0), dark = glow < 100;
  const torso = 'M16 200C18 166 52 156 80 148L120 148C148 156 182 166 184 200Z';
  const neck = 'M84 120L116 120L117 152Q100 166 83 152Z';
  const bow = c => [c, 'M100 171L80 161Q77 171 80 181ZM100 171L120 161Q123 171 120 181Z'];
  if (outfit === 5) add([cl, torso], ...HAWAII);
  else if (outfit === 7) add(['#e9edf2', torso], ['#b9c2cc', both('M58 160L70 156L78 200L64 200Z')], [cl, R(82, 178, 36, 22, 4)], [RED, E(91, 188, 4, 4)], [GOLD, E(103, 188, 4, 4)]);
  else if (outfit === 8) add(['#a81f2d', torso], [GOLD, both('M84 158L92 158L96 200L88 200Z')], [cl, 'M92 158L108 158L104 200L96 200Z']);
  else if (outfit === 3) add([sk, torso], [cl, 'M34 200C36 184 44 176 58 172Q100 196 142 172C156 176 164 184 166 200Z']);
  else add([cl, torso]);
  if (outfit === 1) add(['#ffffff', 'M80 148L120 148L104 200L96 200Z'], [cl === INK ? '#33433d' : '#00000040', 'M80 148L98 200L76 200L62 172L72 168L66 154ZM120 148L102 200L124 200L138 172L128 168L134 154Z']);
  if (outfit === 4) add(['#ffffff', torso], [cl, 'M52 157L78 149L100 196L122 149L148 157L150 200L50 200Z']);
  if (outfit === 2) add([shade, 'M66 153Q100 190 134 153L142 160Q100 210 58 160Z'], [CREAM, R(86, 174, 4, 22, 2) + R(110, 174, 4, 22, 2)]);
  add([sk, neck], [shade, 'M84 132Q100 146 116 132L116.5 142Q100 156 83.5 142Z']);
  if (outfit === 0) add(['#00000026', 'M78 149Q100 178 122 149L127 151Q100 188 73 151Z']);
  if (outfit === 1 || outfit === 4) add(bow(outfit === 1 && cl !== RED ? RED : INK), [outfit === 1 && cl !== RED ? '#a82620' : '#33433d', E(100, 171, 5, 5)]);
  if (outfit === 3) add(['#ffffff', Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return E(100 + t * 27, 172 - t * t * 17, 4.2, 4.2); }).join('')]);

  if (outfit === 5) add([sk, 'M82 146L118 146L100 178Z'], ['#ffffff66', both('M80 147L100 178L88 184L68 153Z')]);
  if (outfit === 6) {
    const links = Array.from({ length: 11 }, (_, i) => [100 + (i / 5 - 1) * 32, 184 - (i / 5 - 1) ** 2 * 30]);
    add(['#00000026', 'M78 149Q100 178 122 149L127 151Q100 188 73 151Z'], [GOLD, eachOf(links, (x, y) => E(x, y, 5, 5) + E(x, y, 2, 2, true))], ['#d99a16', E(100, 190, 11, 10)], [GOLD, E(100, 190, 8.5, 7.5)]);
  }
  if (outfit === 7) add(['#ffffff', 'M66 146Q100 176 134 146L140 158Q100 192 60 158Z'], ['#b9c2cc', 'M60 158Q100 192 140 158L141 162Q100 197 59 162Z']);
  if (outfit === 8) add(['#ffffff', 'M70 146Q100 170 130 146L146 160Q100 200 54 160Z'], [INK, eachOf([[68, 158], [84, 169], [100, 173], [116, 169], [132, 158], [100, 182], [78, 175], [122, 175]], (x, y) => E(x, y, 2, 3.4))]);

  // Head
  add([sk, E(58, 97, 8, 11) + E(142, 97, 8, 11)], [shade, E(58, 98, 4, 6) + E(142, 98, 4, 6)], [sk, 'M57 88C57 58 76 44 100 44C124 44 143 58 143 88C143 118 124 141 100 141C76 141 57 118 57 88Z']);
  add(['#ff5a4a2e', E(73, 108, 8, 5.5) + E(127, 108, 8, 5.5)], [shade, arc(94, 104, 12, 2.5, 3)]);

  // Facial hair
  const lip = 'M100 111C92 106 78 110 74 119C84 122 94 121 100 116C106 121 116 122 126 119C122 110 108 106 100 111Z';
  const bc = tone(12, beardTone) ?? hc;
  if (beard === 1) add([bc, lip]);
  if (beard === 2) add([bc, lip + 'M86 128Q100 122 114 128C114 142 108 149 100 150C92 149 86 142 86 128Z']);
  if (beard === 4) add([bc, 'M100 113C90 106 78 110 72 116C66 120 60 118 60 111C52 118 58 128 68 127C82 126 94 121 100 117C106 121 118 126 132 127C142 128 148 118 140 111C140 118 134 120 128 116C122 110 110 106 100 113Z']);
  if (beard === 5) add([bc, 'M56 92C62 104 70 112 84 110Q100 104 116 110C130 112 138 104 144 92C148 128 134 150 126 164Q116 186 100 198Q84 186 74 164C66 150 52 128 56 92Z'], [shade, both('M84 146Q90 170 98 188Q84 172 80 148Z')]);
  if (beard === 3) add([bc, 'M56 92C62 104 70 112 84 110Q100 104 116 110C130 112 138 104 144 92C146 128 126 152 100 152C74 152 54 128 56 92Z']);

  // Mouth
  const full = beard === 3 || beard === 5, m = full ? 1 : 0, line = full ? '#ffffff' : glow < 78 ? '#e08a80' : '#7c2320';
  if (mouth === 0) add([line, arc(85, 118 + m, 30, 5, 4)]);
  if (mouth === 1 || mouth === 6) add(['#7c2320', `M82 ${117 + m}L118 ${117 + m}Q116 134 100 134Q84 134 82 ${117 + m}Z`], ['#ffffff', `M85 ${118.5 + m}L115 ${118.5 + m}Q113 127 100 127Q87 127 85 ${118.5 + m}Z`]);
  if (mouth === 2) add([line, 'M88 124Q104 126 115 115L118 118Q106 131 88 128Z']);
  if (mouth === 3) add([line, R(86, 121, 28, 4, 2)]);
  if (mouth === 4) add(['#7c2320', 'M81 116Q100 112 119 116C119 132 110 138 100 138C90 138 81 132 81 116Z'], ['#ffffff', 'M84 117Q100 113.5 116 117L115 121Q100 118 85 121Z'], ['#f0736a', E(100, 132, 9, 4.5)]);
  if (mouth === 5) add(['#c4203a', 'M84 121C90 114 96 114 100 117C104 114 110 114 116 121C110 131 104 132 100 132C96 132 90 131 84 121Z'], ['#7a1022', arc(86, 120, 28, 1, 2)]);

  if (mouth === 6) add([GOLD, R(102, 118.5 + m, 8, 8, 1.5)]);
  if (mouth === 7) add([line, arc(82, 118 + m, 36, 4, 4)], ['#ffffff', both(`M88 ${122.5 + m}L95 ${124.5 + m}L91 ${134 + m}Z`)]);
  if (mouth === 8) add([line, arc(85, 117, 30, 4, 4)], ['#2c8a3c', 'M70 121L128 126L128 129L70 124ZM84 122Q88 110 97 113Q96 122 84 122Z'], ['#c4203a', E(134, 126, 11, 10)], ['#7a1022', 'M126 124Q134 116 142 124Q134 121 126 124ZM128 130Q135 122 141 130Q135 127 128 130Z']);

  // Eyes
  const ec = tone(11, eyeTone);
  const brow = hair === 0 || scarf ? HAIR[1] : hc;
  add(...brows(brow));
  if (dark && [0, 3, 5].includes(eyes)) add(['#ffffff', E(84, 93, 8, 8) + (eyes === 3 ? '' : E(116, 93, 8, 8))]);
  if (eyes === 0) add(...eye(84, ec), ...eye(116, ec));
  if (eyes === 1) for (const x of [84, 116]) add(['#ffffff', E(x, 93, 9, 9)], [INK, E(x, 94, 4.5, 5)], [ec, ec && E(x, 94, 3.8, 4.3)], [INK, ec && E(x, 94, 1.9, 2.3)], ['#ffffff', E(x + 1.5, 92, 1.5, 1.5)]);
  if (eyes === 2) add([INK, arc(76, 95, 16, -4, 4) + arc(108, 95, 16, -4, 4)]);
  if (eyes === 3) add(...eye(84, ec), [INK, arc(108, 92, 16, 3, 4)]);
  if (eyes === 4) for (const x of [84, 116]) add(['#ffffff', `M${x - 9} 92L${x + 9} 92Q${x + 7} 101 ${x} 101Q${x - 7} 101 ${x - 9} 92Z`], [INK, E(x, 95.5, 4, 4)], [ec, ec && E(x, 95.5, 3.4, 3.4)], [INK, ec && E(x, 95.5, 1.6, 1.8)], [INK, R(x - 10, 89.5, 20, 3.5, 1.5)]);
  if (eyes === 5) add(...eye(84, ec), ...eye(116, ec), [INK, 'M79 90L72 84L74.5 83L82 87ZM78 94L70 91L72 89L79 91ZM121 90L128 84L125.5 83L118 87ZM122 94L130 91L128 89L121 91Z']);

  if (eyes === 6) add(...dye(ec, [['#e2264d', eachOf([[84], [116]], x => `M${x} 103C${x - 16} 92 ${x - 10} 82 ${x} 89C${x + 10} 82 ${x + 16} 92 ${x} 103Z`)]]));
  if (eyes === 7) add(...dye(ec, [[INK, star(84, 93, 12.5) + star(116, 93, 12.5)], [GOLD, star(84, 93, 9.5) + star(116, 93, 9.5)]], GOLD));
  if (eyes === 8) add(...dye(ec, [['#ffffff', E(84, 93, 10, 11) + E(116, 93, 10, 11)], ['#0a7a45', eachOf([[84], [116]], x => R(x - 5, 86, 10, 3) + R(x - 5, 86, 3, 8) + R(x - 5, 91.5, 10, 3) + R(x + 2, 91.5, 3, 8) + R(x - 5, 97, 10, 3) + R(x - 1.2, 83, 2.4, 20))]], '#0a7a45'));

  // Hair in front, then what is worn over it
  const cover = hat && underHat !== undefined ? underHat : front;
  if (scarf) add([hc, 'M50 100C48 50 74 32 100 32C126 32 152 50 150 100C152 122 140 144 122 152L146 168C130 186 70 186 54 168L78 152C60 144 48 122 50 100Z' + E(100, 98, 38, 41, true)], ['#0000001c', 'M78 152Q100 164 122 152L146 168Q100 182 54 168Z']);
  else add([hc, cover]);

  const gt = tone(13, glassesTone), ht = tone(14, hatTone);
  if (glasses === 1) add(...dye(gt, [[INK, lens(83, 15) + lens(117, 15) + R(97, 90, 6, 4, 1)], ['#ffffff33', E(83, 93, 11, 11) + E(117, 93, 11, 11)]]));
  if (glasses === 2) add(...dye(gt, [[INK, 'M64 84L136 84L134 98C132 108 108 108 103 92L97 92C92 108 68 108 66 98Z'], ['#ffffff55', 'M71 88L80 88L74 100Q70 98 70 94ZM108 88L117 88L111 99Q108 96 107 92Z']]));
  if (glasses === 3) add(...dye(gt, [[GOLD, lens(117, 16) + 'M131 99L134 99L138 150L135.5 150Z'], ['#ffffff33', E(117, 93, 12, 12)]]));
  if (glasses === 4) add(...dye(gt, [[INK, 'M57 74L60 70L143 92L143 97Z' + 'M103 82Q117 78 130 86Q132 106 117 108Q102 106 103 82Z']]));

  if (glasses === 5) add(...dye(gt, [['#ffffff', R(60, 82, 80, 23, 5)], [RED, R(65, 86, 31, 15, 3)], ['#1f9fe0', R(104, 86, 31, 15, 3)]]));
  if (glasses === 6) add(...dye(gt, [['#e85a9b', star(80, 93, 23) + star(120, 93, 23) + R(94, 90, 12, 4)], ['#ffd9ea', star(80, 93, 14) + star(120, 93, 14)], [INK, E(82, 94, 3.6, 4.4) + E(118, 94, 3.6, 4.4)]]));
  if (glasses === 7) add(...dye(gt, [[GOLD, 'M52 82C70 70 88 78 100 86C112 78 130 70 148 82C152 104 134 116 116 110C108 107 104 102 100 102C96 102 92 107 84 110C66 116 48 104 52 82ZM144 82Q150 58 166 50Q168 70 150 92Z'], ['#7a2a8a', 'M56 84C72 75 88 82 100 90C112 82 128 75 144 84C146 101 132 111 117 106C109 103 105 98 100 98C95 98 91 103 83 106C68 111 54 101 56 84Z'], ['#ffffff', E(82, 94, 10, 6.5) + E(118, 94, 10, 6.5)], [INK, E(83, 94, 4, 5) + E(117, 94, 4, 5)], [GOLD, E(100, 84, 4, 5)]], '#7a2a8a'));
  if (glasses === 8) add(...dye(gt, [[GOLD, 'M58 82L142 82L142 87C142 104 132 112 121 112C109 112 105 100 103 91L97 91C95 100 91 112 79 112C68 112 58 104 58 87Z'], ['#5a3410', both('M63 87L94 87C92 99 89 108 79 108C70 108 63 101 63 87Z')], ['#ffd98a99', 'M69 90L79 90L70 101Q67 97 67 91ZM112 90L122 90L114 102Q111 97 110 91Z']]));

  if (hat === 1) add(...dye(ht, [['#0f8f66', 'M55 72C56 50 144 50 145 72L144 80C124 66 76 66 56 80Z'], ['#26c48bcc', 'M50 80C66 62 134 62 150 80C160 98 128 84 100 84C72 84 40 98 50 80Z'], ['#ffffff40', 'M62 76Q100 62 138 76L136 79Q100 67 64 79Z']]));
  if (hat === 2) add(...dye(ht, [[INK, 'M64 62L60 6Q100 -2 140 6L136 62Z' + E(100, 62, 62, 10)], [RED, 'M62.5 44Q100 52 137.5 44L136.5 58Q100 66 63.5 58Z'], ['#ffffff22', 'M70 8L80 6L82 44L73 43Z']]));
  if (hat === 3) add(...dye(ht, [['#8a5426', 'M62 60C62 18 78 8 90 16Q100 22 110 16C122 8 138 18 138 60Z'], ['#4a2a10', 'M62 48Q100 58 138 48L138.5 60Q100 70 61.5 60Z'], ['#a86a34', 'M14 44C40 62 160 62 186 44C184 72 136 74 100 74C64 74 16 72 14 44Z']]));
  if (hat === 4) add(...dye(ht, [[GOLD, 'M60 66L54 20L78 42L100 10L122 42L146 20L140 66Q100 74 60 66Z' + E(54, 19, 5, 5) + E(100, 9, 5, 5) + E(146, 19, 5, 5)], ['#d99a16', 'M59 56Q100 64 141 56L140 66Q100 74 60 66Z'], [RED, E(100, 48, 6, 7)], ['#1f5fae', E(76, 50, 4.5, 5) + E(124, 50, 4.5, 5)]]));
  if (hat === 5) add(...dye(ht, [[RED, 'M52 70C48 26 76 14 100 14C124 14 152 26 148 70Z'], [CREAM, E(100, 12, 12, 11) + R(48, 56, 104, 19, 9)], [shade, [62, 78, 94, 110, 126].map(x => R(x, 58, 3, 15, 1.5)).join('')]]));
  if (hat === 6) add(...dye(ht, [['#1f9fe0', 'M66 62Q100 74 134 62L102 2L98 2Z'], [GOLD, E(88, 46, 5, 5) + E(108, 34, 5, 5) + E(112, 56, 5, 5) + E(98, 20, 4, 4)], ['#e85a9b', star(100, 12, 13) + arc(64, 59, 72, 5, 7)]]));
  if (hat === 7) add(...dye(ht, [[RED, 'M56 64C54 26 84 4 118 10C150 16 168 48 166 82C158 78 154 60 140 50L144 64Z'], [shade, 'M140 50C134 38 124 30 112 28C126 36 134 46 137 60L144 64Z'], ['#ffffff', E(165, 88, 12, 12) + R(48, 55, 104, 20, 10)]]));
  if (hat === 8) add(...dye(ht, [[INK, 'M34 66C30 40 52 14 100 12C148 14 170 40 166 66C150 60 124 62 100 62C76 62 50 60 34 66Z'], [GOLD, 'M34 66C50 60 76 62 100 62C124 62 150 60 166 66L166 61C150 55 124 57 100 57C76 57 50 55 34 61Z'], ['#ffffff', E(100, 31, 11, 10) + R(94, 37, 12, 8, 2) + both('M76 47L79 44L122 52L119 55Z')], [INK, E(96, 31, 2.8, 3.2) + E(104, 31, 2.8, 3.2)]]));
  if (hat === 9) add(...dye(ht, [[CREAM, both('M60 50C36 52 20 36 24 6C32 24 44 30 62 32Z')], ['#9aa5ae', 'M54 68C52 30 74 14 100 14C126 14 148 30 146 68Q100 56 54 68Z'], ['#c98a3a', 'M94 14L106 14L107 62L93 62ZM52 60Q100 46 148 60L148 72Q100 58 52 72Z'], ['#6e4713', eachOf([[62, 63], [80, 59.5], [120, 59.5], [138, 63]], (x, y) => E(x, y, 2.6, 2.6))]], '#9aa5ae'));
  if (hat === 10) add(...dye(ht, [['#ffe99a66', E(100, 18, 54, 17)], [GOLD, E(100, 18, 44, 11) + E(100, 18, 34, 5.5, true)], ['#fff7d6', arc(66, 23, 68, 3.5, 2.4)]], GOLD));
  if (hat === 11) add(...dye(ht, [['#7a1030', 'M62 58C54 24 80 10 100 12C120 10 146 24 138 58Z'], [GOLD, 'M58 66L50 24L70 40Q74 22 97 16L97 10L92 10L92 5L97 5L97 0L103 0L103 5L108 5L108 10L103 10L103 16Q126 22 130 40L150 24L142 66Q100 76 58 66Z'], ['#7a1030', both('M74 52Q80 32 95 25L95 55Q84 55 74 52Z')], ['#ffffff', 'M56 58Q100 68 144 58L143 71Q100 81 57 71Z'], [INK, eachOf([[66, 66], [83, 68], [100, 69], [117, 68], [134, 66]], (x, y) => E(x, y, 2, 3))], ['#2fc5e8', E(50, 23, 5, 5) + E(150, 23, 5, 5)]]));
  return out;
}

export const avatarSvg = (code, label = '') =>
  `<svg class="face" viewBox="0 0 200 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${avatarShapes(code).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</svg>`;
