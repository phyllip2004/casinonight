/* Pets. Each kind has its own parts and accessories. A pet's code is its letter followed by one character per part. */
import { BACKGROUND, CREAM, E, GOLD, INK, R, RED, accent, arc, backdrop, both, colorOf, dye, eachOf, eyeColor, star } from './shapes.js';

const EYES = { id: 'eyes', name: 'Eyes', options: ['Bright', 'Happy', 'Sleepy', 'Wink'] };
const MORE_MANE = ['#8a4b22', '#c98a3a', '#b9bcc0', '#5a6670', '#f0702a', '#ffc93c', '#9bd62f', '#1f9a55', '#22b8a6', '#5fc8f2', '#1c2f6b', '#7a45d6', '#c92fb0'];
const MORE_IRIS = ['#17a398', '#2b62c9', '#2f9e52', '#7a4a22', '#e85a9b', '#d62f26', '#cfd8de'];
const MANE = ['#1e1a1a', '#5a3318', '#f0dca8', '#ffffff', '#b5391f', '#e85a9b', '#2f7fe0'];
const IRIS = ['#ffc93c', '#7fd04f', '#5bb8f0', '#e08a2e', '#c58bf0'];
const part = (id, name, options, shop) => ({ id, name, options, shop });

/** What a pet costs once the player has their free first one. */
export const PET_PRICE = 500_00;
export const PETS = {
  H: { name: 'Horse', parts: [BACKGROUND,
    { id: 'H.coat', name: 'Coat', colors: ['#8a4b22', '#b8743a', '#3a2620', '#d9c19a', '#9aa0a6', '#f4efe6'], more: ['#5e2f18', '#d08a4a', '#e8b36a', '#1d1a1f', '#5a6068', '#c9ced3', '#a9685a', '#f2a7c3', '#9fc6f0', '#b79af0', '#8fd6b4'] },
    part('H.marks', 'Markings', ['Plain', 'Blaze', 'Star', 'Snip']), EYES,
    { id: 'H.mane', name: 'Mane', colors: MANE, more: MORE_MANE },
    part('H.head', 'On the head', ['Nothing', 'Daisy'], [['Cowboy hat', 200], ['Show plume', 400], ['Unicorn horn', 2500]]),
    part('H.face', 'On the face', ['Nothing', 'Halter'], [['Carrot', 100], ['Blinkers', 200], ['Racing goggles', 350]]),
    part('H.neck', 'Around the neck', ['Nothing', 'Scarf'], [['Winner\'s rosette', 300], ['Wreath of roses', 750]]),
    eyeColor('H.eyeColor'), accent('H.marksColor', 'Markings color'), accent('H.headColor', 'Color'), accent('H.faceColor', 'Color'), accent('H.neckColor', 'Color')] },
  D: { name: 'Dog', parts: [BACKGROUND,
    { id: 'D.coat', name: 'Coat', colors: ['#c98a3a', '#7a4522', '#2f2a2a', '#f3ead9', '#e3c08a', '#8f949a'], more: ['#a8602c', '#e0a050', '#4a2c1a', '#5a6068', '#c9ced3', '#ffffff', '#b5482a', '#f2a7c3', '#9fc6f0', '#b79af0', '#8fd6b4'] },
    part('D.marks', 'Markings', ['Plain', 'Eye patch', 'Mask', 'Spots']), EYES,
    part('D.ears', 'Ears', ['Floppy', 'Pointy', 'Folded']),
    part('D.head', 'On the head', ['Nothing', 'Cap'], [['Detective hat', 200], ['Fire helmet', 400], ['Top dog crown', 2000]]),
    part('D.face', 'In the mouth', ['Nothing', 'Tongue out'], [['Tennis ball', 100], ['Bone', 150], ['Newspaper', 250]]),
    part('D.neck', 'Around the neck', ['Nothing', 'Collar'], [['Bandana', 100], ['Gold tag', 300], ['Rescue barrel', 500]]),
    eyeColor('D.eyeColor'), accent('D.marksColor', 'Markings color'), accent('D.headColor', 'Color'), accent('D.faceColor', 'Color'), accent('D.neckColor', 'Color')] },
  C: { name: 'Cat', parts: [BACKGROUND,
    { id: 'C.coat', name: 'Coat', colors: ['#e08a3a', '#8f949a', '#2f2a2e', '#f6efe4', '#a8744a', '#d8c3a5'], more: ['#c25f1e', '#f2b469', '#5e3a24', '#5a6068', '#c9ced3', '#ffffff', '#7f93a8', '#f2a7c3', '#9fc6f0', '#b79af0', '#8fd6b4'] },
    part('C.marks', 'Markings', ['Plain', 'Tabby', 'Tuxedo', 'Siamese']), EYES,
    { id: 'C.iris', name: 'Eye color', colors: IRIS, more: MORE_IRIS },
    part('C.head', 'On the head', ['Nothing', 'Bow'], [['Flower crown', 150], ['Wizard hat', 300], ['Tiara', 2000]]),
    part('C.face', 'On the face', ['Nothing', 'Tongue out'], [['Fish', 150], ['Monocle', 250], ['Cat-eye glasses', 300]]),
    part('C.neck', 'Around the neck', ['Nothing', 'Bell'], [['Bow tie', 100], ['Ruff', 250], ['Diamonds', 1500]]),
    accent('C.marksColor', 'Markings color'), accent('C.headColor', 'Color'), accent('C.faceColor', 'Color'), accent('C.neckColor', 'Color')] },
};
/** What adopting this pet costs a player with these pets. The first one is free, whichever it is. */
export const adoption = (code, pets) => (!PETS[code[0]] || pets[code[0]] || !Object.keys(pets).length ? 0 : PET_PRICE);
/** The look a new pet starts with. */
export const newPet = kind => kind + '3' + (kind === 'H' ? '1' : '0') + '1' + '0'.repeat(PETS[kind].parts.filter(p => !p.late).length - 3);

const SHADE = '#00000024', LIGHT = '#fff7ea';
/** Two eyes mirrored about the middle: `x` is the left one. An `iris` colour makes cat eyes, `lid` covers sleepy ones. */
function eyes(style, x, y, r, lid, iris, color) {
  const open = c => iris
    ? [[INK, E(c, y, r + 4.5, r + 3)], [iris, E(c, y, r + 2.5, r + 1.2)], [INK, E(c, y, 2.6, r)], ['#ffffff', E(c + 3, y - 3, 1.8, 2)]]
    : [['#ffffff66', E(c, y, r + 1.8, r + 2.6)], [INK, E(c, y, r, r * 1.2)], [color, color && E(c, y, r * .82, r)], [INK, color && E(c, y, r * .42, r * .55)], ['#ffffff', E(c + r * .3, y - r * .4, r * .34, r * .38)]];
  const w = r * 2.6, shut = (c, bend) => [INK, arc(c - w / 2, y + (bend < 0 ? 2 : -1), w, bend, 4)];
  if (style === 1) return [shut(x, -4), shut(200 - x, -4)];
  if (style === 2) {
    const h = r + (iris ? 6 : 3), top = y - r - (iris ? 4 : 5);
    return [...open(x), ...open(200 - x), [lid, both(`M${x - h} ${y}Q${x - h} ${top} ${x} ${top}Q${x + h} ${top} ${x + h} ${y}Z`)], [INK, R(x - h, y - 1, h * 2, 3, 1.5) + R(200 - x - h, y - 1, h * 2, 3, 1.5)]];
  }
  if (style === 3) return [...open(x), shut(200 - x, 3)];
  return [...open(x), ...open(200 - x)];
}
const flower = (x, y, r, petals, middle) => [[petals, [0, 1, 2, 3, 4].map(i => E(x + r * Math.cos(i * 1.2566 - 1.57), y + r * Math.sin(i * 1.2566 - 1.57), r * .72, r * .72)).join('')], [middle, E(x, y, r * .55, r * .55)]];
const collar = (color, y, w, h = 11) => [color, `M${100 - w} ${y}Q100 ${y + 22} ${100 + w} ${y}L${100 + w + 2} ${y + h}Q100 ${y + h + 23} ${98 - w} ${y + h}Z`];
/** A crown sitting on the head, `w` wide each way. */
const crown = (y, w) => [[GOLD, `M${100 - w} ${y}L${96 - w} ${y - 34}L${100 - w * .45} ${y - 16}L100 ${y - 42}L${100 + w * .45} ${y - 16}L${104 + w} ${y - 34}L${100 + w} ${y}Q100 ${y + 8} ${100 - w} ${y}Z`], [RED, E(100, y - 11, 5, 6)], ['#2f7fe0', E(100 - w * .55, y - 7, 3.6, 4) + E(100 + w * .55, y - 7, 3.6, 4)]];

function horse([, coat, marks, look, mane, head, face, neck], add, tone) {
  const c = colorOf(PETS.H.parts[1], coat), m = colorOf(PETS.H.parts[4], mane), mk = tone.mark ?? LIGHT;
  add([m, 'M62 34C38 44 30 90 34 140C36 168 30 184 24 200L78 200L78 60Z']);
  add([c, 'M66 112C56 146 44 176 40 200L160 200C156 176 144 146 134 112Z'], [SHADE, 'M68 130Q100 190 132 130L138 146Q100 204 62 146Z']);
  if (neck === 1) tone.neck([[RED, 'M50 164Q100 190 150 164L156 182Q100 210 44 182Z'], ['#a82620', 'M112 184L132 180L138 200L114 200Z']]);
  if (neck === 3) { add(['#1f7a3c', 'M46 160Q100 214 154 160L162 178Q100 232 38 178Z']); tone.neck([['#d3223c', eachOf([[48, 170], [64, 182], [82, 190], [100, 193], [118, 190], [136, 182], [152, 170]], (x, y) => E(x, y, 9, 9))], ['#8c1022', eachOf([[48, 170], [64, 182], [82, 190], [100, 193], [118, 190], [136, 182], [152, 170]], (x, y) => arc(x - 5, y - 2, 10, 2, 2.5))]]); }
  add([c, both('M74 54C60 44 58 22 68 8C80 18 88 32 88 46Z')], ['#e9a79a', both('M75 46C67 38 66 26 69 18C76 25 81 34 82 42Z')]);
  add([c, 'M72 50C82 36 118 36 128 50C140 70 134 98 129 116C136 142 126 168 100 168C74 168 64 142 71 116C66 98 60 70 72 50Z']);
  if (marks === 1) add([mk, 'M94 48L106 48C112 80 108 110 112 128L88 128C92 110 88 80 94 48Z']);
  if (marks === 2) add([mk, 'M100 58L109 74L100 92L91 74Z']);
  if (marks === 3) add([mk, 'M94 118Q100 112 106 118L108 140L92 140Z']);
  add(['#ffffff2e', 'M72 122C82 114 118 114 128 122C134 146 124 166 100 166C76 166 66 146 72 122Z'], [INK, both(E(85, 140, 5, 7))], [INK, arc(84, 153, 32, 3, 3)]);
  add(...eyes(look, 80, 86, 6.5, c, null, tone.eye));
  add([m, 'M84 40C92 26 112 26 118 38C120 56 112 72 98 80C102 66 96 54 84 40Z']);
  if (face === 1) tone.face([['#1f5fae', 'M69 112Q100 122 131 112L130 121Q100 131 70 121ZM66 66L73 66L77 114L70 114ZM134 66L127 66L123 114L130 114Z'], [GOLD, both(E(73, 116, 5, 5) + E(73, 116, 2.4, 2.4, true))]]);
  if (face === 2) tone.face([['#2c9a45', 'M140 150Q152 134 164 138Q156 144 168 148Q156 152 162 162Q150 160 140 158Z'], ['#f5832a', 'M142 146Q146 154 142 162L82 162Q76 158 82 154Z'], ['#c9611a', R(100, 152, 2.5, 6) + R(116, 156, 2.5, 6) + R(128, 149, 2.5, 6)]], '#f5832a');
  if (face === 3) tone.face([['#7a2f1c', 'M70 112Q100 122 130 112L129 120Q100 130 71 120ZM70 58Q100 66 130 58L131 65Q100 73 69 65Z' + both('M63 62L70 62L74 116L67 116Z')], ['#a8452a', both('M50 72Q66 66 72 76L71 98Q60 104 50 96Z')], [GOLD, both(E(61, 85, 4, 4))]]);
  if (face === 4) tone.face([[INK, 'M60 78L140 78L140 84L60 84Z' + E(80, 86, 18, 15) + E(120, 86, 18, 15)], ['#ff9f2e', E(80, 86, 13.5, 10.5) + E(120, 86, 13.5, 10.5)], ['#ffffff88', 'M72 82L82 78L76 90ZM112 82L122 78L116 90Z']]);
  if (neck === 2) tone.neck([['#1f5fae', 'M118 176L112 200L126 200L130 184ZM140 176L146 200L134 200L128 184Z'], ['#2f7fe0', Array.from({ length: 10 }, (_, i) => E(129 + 14 * Math.cos(i * .628), 172 + 14 * Math.sin(i * .628), 6, 6)).join('')], [GOLD, E(129, 172, 13, 13)], ['#ffffff', star(129, 172, 9)]]);
  if (head === 1) tone.head([...flower(126, 44, 9, '#ffffff', GOLD)]);
  if (head === 2) tone.head([['#8a5426', 'M70 44C70 12 84 4 93 11Q100 16 107 11C116 4 130 12 130 44Z'], ['#4a2a10', 'M70 34Q100 42 130 34L130 44Q100 52 70 44Z'], ['#a86a34', 'M36 34C56 48 144 48 164 34C162 56 130 58 100 58C70 58 38 56 36 34Z']]);
  if (head === 3) tone.head([['#d3223c', 'M96 40C80 30 78 10 90 0C92 8 96 12 98 18ZM104 40C120 30 122 10 110 0C108 8 104 12 102 18Z'], ['#ff5a6e', 'M94 42C90 24 94 6 100 -4C106 6 110 24 106 42Z'], [GOLD, 'M70 56Q100 66 130 56L130 48Q100 56 70 48Z' + E(100, 46, 9, 9)], ['#2f7fe0', E(100, 46, 4.5, 4.5)]]);
  if (head === 4) tone.head([['#ffe9b0', 'M90 54L100 0L110 54Q100 60 90 54Z'], ['#e0a92a', 'M91.5 46L109 38L109.8 43L90.7 51ZM93.5 34L106.8 27L107.6 32L92.7 39ZM95.5 22L104.6 17L105.4 21.500L94.7 27Z']]);
}

function dog([, coat, marks, look, ears, head, face, neck], add, tone) {
  const c = colorOf(PETS.D.parts[1], coat), pale = coat === 3, spot = tone.mark ?? (coat === 2 ? '#8a5a34' : pale ? '#3a2f2a' : '#4a2c1a');
  add([c, 'M34 200C36 172 54 158 68 148L68 120L132 120L132 148C146 158 164 172 166 200Z'], [LIGHT, 'M78 150Q100 158 122 150C126 172 118 192 114 200L86 200C82 192 74 172 78 150Z'], [SHADE, 'M68 142Q100 170 132 142L132 150Q100 178 68 150Z']);
  if (ears === 1) add([c, both('M52 80L44 16Q76 26 90 48Z')], ['#e9a79a', both('M58 66L53 30Q70 36 79 50Z')]);
  add([c, 'M50 92C50 56 74 40 100 40C126 40 150 56 150 92C150 124 134 150 100 150C66 150 50 124 50 92Z']);
  if (marks === 1) add([spot, 'M62 78C62 62 86 58 96 74C102 92 94 108 80 108C66 108 60 94 62 78Z']);
  if (marks === 2) add([tone.mark ?? LIGHT, 'M94 42L106 42C108 62 108 74 118 88C132 100 134 118 124 134Q100 146 76 134C66 118 68 100 82 88C92 74 92 62 94 42Z']);
  if (marks === 3) add([spot, E(72, 62, 9, 7) + E(128, 70, 7, 9) + E(112, 52, 7, 5) + E(60, 108, 6, 8) + E(141, 106, 6, 7) + E(54, 184, 9, 8) + E(148, 188, 10, 8)]);
  const ear = ears === 1 ? '' : ears === 2 ? 'M52 66C48 42 66 34 84 44C78 58 74 76 58 88C52 84 52 76 52 66Z' : 'M68 48C40 42 24 70 28 108C30 130 50 132 56 112C60 94 60 72 76 56Z';
  add([marks === 1 || marks === 3 ? spot : c, both(ear)], [SHADE, both(ear)]);
  if (face === 1) tone.face([['#e8536a', 'M88 128L112 128L112 146Q111 160 100 160Q89 160 88 146Z'], ['#b9304a', R(98.8, 130, 2.4, 20, 1)]]);
  add([LIGHT, E(100, 118, 29, 21)], [SHADE, E(84, 121, 1.8, 1.8) + E(78, 115, 1.8, 1.8) + E(116, 121, 1.8, 1.8) + E(122, 115, 1.8, 1.8)], [INK, 'M86 101Q100 94 114 101Q114 112 100 116Q86 112 86 101Z' + R(98.6, 114, 2.8, 12) + arc(83, 122, 17, 3.5, 3.4) + arc(100, 122, 17, 3.5, 3.4)], ['#ffffff88', E(95, 102, 4, 2)]);
  add(...eyes(look, 78, 85, 6.5, c, null, tone.eye));
  if (face === 2) tone.face([['#c6e63a', E(100, 134, 17, 17)], ['#ffffff', arc(85, 127, 30, 4, 3) + arc(86, 142, 28, -4, 3)]]);
  if (face === 3) tone.face([['#ffffff', R(66, 127, 68, 11, 3) + both(E(64, 126, 8, 8) + E(64, 139, 8, 8))], [SHADE, R(66, 134, 68, 4, 2)]]);
  if (face === 4) tone.face([['#f4f1ea', R(58, 124, 84, 20, 8)], ['#c9c3b6', E(140, 134, 5, 10)], ['#e8e2d6', E(140, 134, 2.5, 5)], ['#4b4b4b', R(66, 129, 26, 4, 1) + R(66, 136, 40, 2, 1) + R(98, 129, 32, 2, 1) + R(98, 133, 28, 2, 1)]]);
  if (neck === 1) tone.neck([collar(RED, 150, 40), [GOLD, E(100, 176, 8, 8)]]);
  if (neck === 2) tone.neck([[RED, 'M56 148Q100 172 144 148L148 158L100 200L52 158Z'], ['#ffffff', E(80, 168, 3.5, 3.5) + E(100, 172, 3.5, 3.5) + E(120, 168, 3.5, 3.5) + E(90, 182, 3.5, 3.5) + E(110, 182, 3.5, 3.5)]]);
  if (neck === 3) tone.neck([collar(INK, 150, 40), ['#d99a16', E(100, 182, 15, 15)], [GOLD, E(100, 182, 12, 12)], ['#8a5a00', R(94, 179, 12, 6, 2) + both(E(94, 179, 3, 3) + E(94, 185, 3, 3))]]);
  if (neck === 4) tone.neck([collar('#5a3318', 150, 40), ['#a86a34', 'M72 168Q100 162 128 168Q134 183 128 198Q100 204 72 198Q66 183 72 168Z'], [GOLD, 'M80 166L87 165L87 201L80 200ZM120 166L113 165L113 201L120 200Z'], ['#ffffff', R(97, 175, 6, 16) + R(92, 180, 16, 6)]]);
  if (head === 1) tone.head([['#1f5fae', 'M58 60C58 28 82 20 100 20C118 20 142 28 142 60Q100 50 58 60Z'], ['#2f7fe0', 'M58 58Q100 44 142 58C152 66 132 70 100 66C68 70 48 66 58 58Z'], [CREAM, E(100, 20, 5, 4)]]);
  if (head === 2) tone.head([['#8a6a42', 'M60 58C60 24 80 14 100 14C120 14 140 24 140 58Z'], ['#6d5130', 'M97 14L103 14L103 56L97 56ZM60 48Q100 40 140 48L140 56Q100 48 60 56Z'], ['#9c7a4e', 'M58 56Q100 42 142 56Q160 70 140 72Q100 56 60 72Q40 70 58 56Z'], ['#5a3318', 'M100 16L88 8L88 20ZM100 16L112 8L112 20Z']]);
  if (head === 3) tone.head([[RED, 'M58 58C58 22 80 10 100 10C120 10 142 22 142 58Z'], ['#a82620', 'M96 10L104 10L104 54L96 54ZM44 58Q100 40 156 58Q160 70 146 72Q100 56 54 72Q40 70 44 58Z'], [GOLD, 'M100 20L116 26Q116 44 100 52Q84 44 84 26Z'], [RED, star(100, 35, 9)]]);
  if (head === 4) tone.head([...crown(54, 34)]);
}

function cat([, coat, marks, look, iris, head, face, neck], add, tone) {
  const c = colorOf(PETS.C.parts[1], coat), deep = tone.mark ?? (coat === 2 ? '#5a5560' : coat === 3 ? '#cbb89c' : '#00000055'), point = tone.mark ?? '#4a342a';
  const skull = 'M46 98C46 62 72 46 100 46C128 46 154 62 154 98C154 130 130 150 100 150C70 150 46 130 46 98Z', ear = 'M50 88L46 20Q78 30 94 52Z';
  add([marks === 3 ? point : c, 'M150 200C176 190 184 164 176 138C172 128 160 132 162 142C166 162 158 178 138 186Z']);
  add([c, 'M44 200C46 174 60 160 72 150L72 120L128 120L128 150C140 160 154 174 156 200Z'], [marks === 2 ? tone.mark ?? '#ffffff' : '#ffffff33', 'M80 150Q100 158 120 150C126 172 118 190 114 200L86 200C82 190 74 172 80 150Z'], [SHADE, 'M72 142Q100 168 128 142L128 150Q100 176 72 150Z']);
  add([marks === 3 ? point : c, both(ear)], ['#f0a0a0', both('M57 72L54 34Q73 41 82 54Z')], [c, skull]);
  if (marks === 1) add([deep, 'M96 47L104 47L102 74L98 74Z' + both('M80 50L87 48L90 68L86 69ZM47 94L66 98L66 102L46 101ZM49 112L67 110L67 114L52 119Z')]);
  if (marks === 2) add([tone.mark ?? '#ffffff', 'M100 66C106 90 126 104 126 122C126 140 114 149 100 149C86 149 74 140 74 122C74 104 94 90 100 66Z']);
  if (marks === 3) add([point + 'cc', 'M100 78C128 78 136 100 130 118C124 138 114 144 100 144C86 144 76 138 70 118C64 100 72 78 100 78Z']);
  if (marks !== 3) add([LIGHT, E(89, 122, 14, 11) + E(111, 122, 14, 11)]);
  add([marks === 3 || coat === 2 ? '#ffffffb0' : '#00000070', both('M74 118L34 110L34 111.500L74 120.500ZM74 123L34 126L34 127.500L74 125.500Z')]);
  add(['#ef7f8d', 'M92 108Q100 105 108 108Q106 116 100 117Q94 116 92 108Z'], [marks === 3 ? '#f3d9c4' : INK, R(98.9, 116, 2.2, 7) + arc(86, 120, 14, 3, 3) + arc(100, 120, 14, 3, 3)]);
  add(...eyes(look, 77, 92, 8, c, colorOf(PETS.C.parts[4], iris)));
  if (face === 1) tone.face([['#e8536a', 'M93 124Q100 128 107 124L107 133Q106 140 100 140Q94 140 93 133Z'], ['#b9304a', R(99, 127, 2, 8, 1)]]);
  if (face === 2) tone.face([['#5bb8f0', 'M68 132Q88 118 118 130L134 120Q132 133 134 146L118 136Q88 148 68 132Z'], [INK, E(80, 131, 2.4, 2.4)], ['#2f7fe0', arc(92, 126, 3, 5, 3) + 'M96 128Q102 133 96 139L99 139Q105 133 99 128Z']]);
  if (face === 3) tone.face([[GOLD, E(123, 92, 18, 17) + E(123, 92, 14, 13, true) + 'M138 99L141 98L148 150L145.5 150Z'], ['#ffffff33', E(123, 92, 14, 13)]]);
  if (face === 4) tone.face([['#e2264d', both('M50 74Q72 74 95 84Q96 106 76 107Q58 107 58 90Z') + R(93, 85, 14, 4)], ['#ffffff', both('M62 81Q76 81 89 88Q89 101 76 101Q64 101 64 90Z')], [INK, both(E(77, 91, 4, 6.5))]]);
  if (neck === 1) tone.neck([collar('#e2264d', 151, 36, 9), ['#d99a16', E(100, 176, 10, 10)], [GOLD, E(100, 174.5, 8.5, 8.5)], [INK, R(93, 176, 14, 2) + E(100, 180, 2, 2)]]);
  if (neck === 2) tone.neck([[INK, both('M100 166L70 152Q64 166 70 182Z')], ['#e2264d', E(100, 167, 7, 7)]]);
  if (neck === 3) tone.neck([['#ffffff', eachOf([[54, 158], [68, 166], [84, 171], [100, 173], [116, 171], [132, 166], [146, 158]], (x, y) => E(x, y, 11, 12))], ['#0000001f', eachOf([[61, 164], [76, 170], [92, 174], [108, 174], [124, 170], [139, 164]], (x, y) => R(x - 1.2, y - 9, 2.4, 18, 1))]]);
  if (neck === 4) { const at = [[64, 157], [76, 165], [88, 170], [100, 172], [112, 170], [124, 165], [136, 157]]; tone.neck([['#9aa5ae', 'M62 150Q100 178 138 150L139 154Q100 183 61 154Z'], ['#7fdcf5', eachOf(at, (x, y) => `M${x} ${y - 7}L${x + 6} ${y}L${x} ${y + 7}L${x - 6} ${y}Z`) + 'M100 174L110 185L100 198L90 185Z'], ['#ffffff', eachOf(at, (x, y) => `M${x} ${y - 7}L${x + 2} ${y}L${x - 6} ${y}Z`) + 'M100 174L104 185L90 185Z']], '#7fdcf5'); }
  if (head === 1) tone.head([['#e85a9b', 'M132 46L112 32Q108 46 112 62ZM132 46L152 32Q156 46 152 62Z'], ['#b93372', E(132, 47, 7, 7)]]);
  if (head === 2) { add(['#2c9a45', 'M54 62Q100 34 146 62L146 68Q100 42 54 68Z']); eachOf([[60, 62, '#ff8fb8'], [80, 52, '#ffffff'], [100, 48, '#ffc93c'], [120, 52, '#ff8fb8'], [140, 62, '#ffffff']], (x, y, p) => (tone.head(flower(x, y, 7.5, p, p === '#ffc93c' ? '#e23b34' : GOLD)), '')); }
  if (head === 3) tone.head([['#3b2a8a', 'M66 56C82 40 92 20 112 -4C110 16 122 36 134 56Z'], ['#3b2a8a', 'M46 58Q100 38 154 58Q158 70 144 68Q100 52 56 68Q42 70 46 58Z'], [GOLD, star(98, 38, 7) + star(116, 44, 5) + star(108, 18, 5)]]);
  if (head === 4) tone.head([['#dfe6ee', 'M62 62Q100 40 138 62L136 54L128 40L120 46L110 26L104 36L100 14L96 36L90 26L80 46L72 40L64 54Z'], ['#ff5fa2', E(100, 38, 5, 6)], ['#5bd3f5', both(E(81, 47, 3.5, 4))]]);
}

const DRAW = { H: horse, D: dog, C: cat };
/** The pet as [colour, path] pairs, back to front. */
export function petShapes(code) {
  const v = [...code.slice(1)].map(c => parseInt(c, 36)), out = [];
  const add = (...s) => out.push(...s.filter(x => x[1]));
  add(...backdrop(v[0]));
  const parts = PETS[code[0]].parts, at = name => parts.findIndex(p => p.id === `${code[0]}.${name}`);
  /** The color chosen for something, or nothing when it stays as drawn. */
  const tone = name => (at(name) < 0 ? null : colorOf(parts[at(name)], v[at(name)] || 0));
  /** Like `add`, in the color chosen for that place. `main` is the color to replace, if it is not the first. */
  const worn = name => (shapes, main) => add(...dye(tone(name), shapes, main));
  DRAW[code[0]](v, add, { eye: tone('eyeColor'), mark: tone('marksColor'), head: worn('headColor'), face: worn('faceColor'), neck: worn('neckColor') });
  return out;
}
