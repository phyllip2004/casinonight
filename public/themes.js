/* Looks for the slot machines. A theme changes only the pictures and colours: each one stands in for the classic
   symbol at the same place in the list, so the odds and payouts are the same in all of them. */
import { symbol } from './art.js';
import { SLOT_NAMES } from './pays.js';

const eye = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="#15241e"/>`;
const star = (cx, cy, R, r, n = 5) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r : R; return `${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`; }).join('L') + 'z';

const underwater = [
  ['Pearl', '<path d="M32 56C14 56 4 44 5 34c9-3 45-3 54 0 1 10-9 22-27 22z" fill="#e0679a"/><path d="M32 30C18 30 8 26 5 34 6 16 16 7 32 7s26 9 27 27c-3-8-13-4-27-4z" fill="#ff9cc2"/><path d="M32 8v22M20 11l5 19M44 11l-5 19M11 20l8 11M53 20l-8 11" stroke="#d65a8e" stroke-width="2.500"/><circle cx="32" cy="36" r="11" fill="#e9e4f7"/><circle cx="28" cy="32" r="4" fill="#fff"/>'],
  ['Trident', '<path d="M32 60V20" stroke="#b97f0c" stroke-width="6" stroke-linecap="round"/><path d="M12 10v12c0 12 9 16 20 16s20-4 20-16V10" stroke="#ffc93c" stroke-width="6" fill="none"/><path d="M32 2l8 13H24zM12 3l7 11H5zM52 3l7 11H45z" fill="#ffc93c"/><path d="M32 14v24" stroke="#ffc93c" stroke-width="6"/><path d="M24 46h16" stroke="#e23b34" stroke-width="5" stroke-linecap="round"/>'],
  ['Shark', '<path d="M3 38C14 22 34 18 48 26l11-10-3 18 5 12-14-5C36 52 14 50 3 38z" fill="#6d8fab"/><path d="M26 23L36 6l6 18z" fill="#54768f"/><path d="M4 39c14 0 28 8 42 2C35 52 15 50 4 39z" fill="#e8f1f7"/><path d="M8 40l3 4 3-3 3 5 3-4 3 5 3-4" stroke="#54768f" stroke-width="1.500" fill="#fff"/><path d="M32 32v7M36 32v7" stroke="#54768f" stroke-width="2"/>' + eye(17, 33, 3)],
  ['Octopus', '<path d="M14 34c-2 10-10 10-11 18M22 40c-2 9-8 10-7 18M42 40c2 9 8 10 7 18M50 34c2 10 10 10 11 18M32 42v17" stroke="#7b3fb0" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M32 4c15 0 22 11 21 23-1 11-9 18-21 18s-20-7-21-18C10 15 17 4 32 4z" fill="#a45fdb"/><path d="M20 14c3-4 7-5 10-5" stroke="#d9b1f7" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M26 35c4 4 8 4 12 0" stroke="#4d1f78" stroke-width="3" fill="none" stroke-linecap="round"/>' + eye(23, 26, 5) + eye(41, 26, 5)],
  ['Crab', '<path d="M14 40L4 46M16 47L7 55M50 40l10 6M48 47l9 8M15 32C6 30 5 22 8 17M49 32c9-2 10-10 7-15" stroke="#b3261f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M8 20C0 16 2 6 9 4l1 8 7-5c3 7-2 14-9 13zM56 20c8-4 6-14-1-16l-1 8-7-5c-3 7 2 14 9 13z" fill="#ff5a4f"/><ellipse cx="32" cy="40" rx="21" ry="15" fill="#ff5a4f"/><path d="M25 46c4 4 10 4 14 0" stroke="#8f1712" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M25 28v-6M39 28v-6" stroke="#b3261f" stroke-width="3"/>' + eye(25, 20, 5) + eye(39, 20, 5)],
  ['Clownfish', '<path d="M44 32l16-14v28z" fill="#e0701f"/><path d="M26 16c6-9 14-8 18-3l-4 8z" fill="#e0701f"/><ellipse cx="27" cy="33" rx="24" ry="17" fill="#ff8c2e"/><path d="M19 17.500c-4 10-4 21 0 31l7 1.500c-4-11-4-23 0-34zM36 18c4 9 4 21 0 30l6-4c3-7 3-15 0-22z" fill="#fff"/>' + eye(12, 29, 4)],
  ['Starfish', `<path d="${star(32, 34, 30, 14)}" fill="#ffc93c" stroke="#ffc93c" stroke-width="5" stroke-linejoin="round"/><g fill="#d9920f"><circle cx="32" cy="14" r="2.500"/><circle cx="14" cy="29" r="2.500"/><circle cx="50" cy="29" r="2.500"/><circle cx="21" cy="50" r="2.500"/><circle cx="43" cy="50" r="2.500"/></g><path d="M27 39c3 3 7 3 10 0" stroke="#8a5a08" stroke-width="2.500" fill="none" stroke-linecap="round"/>` + eye(27, 32, 3.5) + eye(37, 32, 3.5)],
  ['Seaweed', '<path d="M32 60C24 48 40 40 32 28s6-16 0-24" stroke="#2fa84f" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M17 60c-6-10 6-16 0-26s4-12 0-18" stroke="#1f8a3d" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M47 60c6-10-6-16 0-26s-4-10 1-16" stroke="#58c46f" stroke-width="7" fill="none" stroke-linecap="round"/>'],
];
const western = [
  ['Gold', '<path d="M22 12h20l6 18H16z" fill="#ffd24d"/><path d="M42 12l6 18h-6l-5-18z" fill="#c98a12"/><path d="M8 34h20l6 20H2z" fill="#ffc93c"/><path d="M28 34l6 20h-6l-5-20z" fill="#b97f0c"/><path d="M36 34h20l6 20H30z" fill="#ffc93c"/><path d="M56 34l6 20h-6l-5-20z" fill="#b97f0c"/><path d="M24 17h9M10 39h9M38 39h9" stroke="#fff4c9" stroke-width="3" stroke-linecap="round"/>'],
  ['Sheriff badge', `<path d="${star(32, 33, 27, 13)}" fill="#e3a21a"/><path d="${star(32, 33, 20, 9.5)}" fill="#ffd24d"/><g fill="#e3a21a"><circle cx="32" cy="6" r="5"/><circle cx="6" cy="25" r="5"/><circle cx="58" cy="25" r="5"/><circle cx="16" cy="55" r="5"/><circle cx="48" cy="55" r="5"/></g><circle cx="32" cy="33" r="6" fill="#8a5a08"/>`],
  ['Cowboy hat', '<path d="M2 36c8 4 12 8 30 8s22-4 30-8c0 12-14 19-30 19S2 48 2 36z" fill="#8a5228"/><path d="M15 41c0-16 3-29 10-29 4 0 5 3 7 3s3-3 7-3c7 0 10 13 10 29-9 4-25 4-34 0z" fill="#a8682f"/><path d="M15 36c10 4 24 4 34 0v6c-10 4-24 4-34 0z" fill="#e23b34"/>'],
  ['Horseshoe', '<path d="M17 56C4 40 6 8 32 8s28 32 15 48" stroke="#5f7181" stroke-width="13" fill="none" stroke-linecap="square"/><path d="M17 56C4 40 6 8 32 8s28 32 15 48" stroke="#a9bccb" stroke-width="7" fill="none"/><g fill="#2c3a45"><circle cx="13" cy="42" r="2.500"/><circle cx="12" cy="27" r="2.500"/><circle cx="21" cy="13" r="2.500"/><circle cx="43" cy="13" r="2.500"/><circle cx="52" cy="27" r="2.500"/><circle cx="51" cy="42" r="2.500"/></g>'],
  ['Boot', '<path d="M18 5h22l-2 28c8 5 21 5 22 18H18c-3-14 2-28 0-46z" fill="#b8622a"/><path d="M18 51h42v6H34l-3-3v6H18z" fill="#4a2812"/><path d="M18 5h22l-1 9c-7 3-14 3-20 0z" fill="#7a3d17"/><path d="M24 20c4 5 8 5 11 0M24 28c4 5 7 5 10 0" stroke="#ffd9a0" stroke-width="2.500" fill="none" stroke-linecap="round"/>'],
  ['Bandana', '<path d="M4 14c18 8 38 8 56 0-2 14-14 34-28 46C18 48 6 28 4 14z" fill="#d3222a"/><path d="M4 14c18 8 38 8 56 0l-1 7c-17 8-37 8-54 0z" fill="#a3161d"/><g fill="#fff"><circle cx="20" cy="30" r="3"/><circle cx="32" cy="33" r="3"/><circle cx="44" cy="30" r="3"/><circle cx="26" cy="42" r="3"/><circle cx="38" cy="42" r="3"/><circle cx="32" cy="51" r="2.500"/></g>'],
  ['Wagon wheel', '<circle cx="32" cy="32" r="26" stroke="#8a5228" stroke-width="7" fill="none"/><path d="M32 8v48M8 32h48M15 15l34 34M49 15L15 49" stroke="#a8682f" stroke-width="4.500"/><circle cx="32" cy="32" r="8" fill="#5e3416"/><circle cx="32" cy="32" r="3" fill="#d9a066"/>'],
  ['Cactus', '<path d="M32 58V14M32 40H18c-5 0-6-4-6-8v-6M32 34h12c6 0 8-4 8-9v-7" stroke="#3f9b4a" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 14v42M12 27v6M52 19v7" stroke="#8fd97f" stroke-width="2.500" stroke-linecap="round" stroke-dasharray="4 5"/><circle cx="32" cy="7" r="5" fill="#ff7bb0"/><path d="M14 60h36" stroke="#c98d4e" stroke-width="6" stroke-linecap="round"/>'],
];
const zombie = [
  ['Brain', '<path d="M31 10c-6-7-17-3-17 5C5 16 2 27 8 33c-5 8 1 18 10 17 3 7 12 7 13 1z" fill="#ff8fb3"/><path d="M33 10c6-7 17-3 17 5 9 1 12 12 6 18 5 8-1 18-10 17-3 7-12 7-13 1z" fill="#f26d9a"/><path d="M14 15c0 5 4 8 9 7M8 33c4-4 10-3 13 1M18 50c-1-5 2-8 7-8M50 15c0 5-4 8-9 7M56 33c-4-4-10-3-13 1M46 50c1-5-2-8-7-8M32 9v43" stroke="#b83c6b" stroke-width="3" fill="none" stroke-linecap="round"/>'],
  ['Zombie', '<path d="M12 26C10 10 20 4 32 4s22 6 20 22l-3 20c-2 8-9 14-17 14s-15-6-17-14z" fill="#8cc25a"/><path d="M11 24c0-14 9-21 21-21s21 6 21 20l-6-7-5 5-6-6-7 6-6-5-5 6z" fill="#3a2a46"/><circle cx="23" cy="30" r="7" fill="#fff6b8"/><circle cx="42" cy="30" r="5" fill="#fff6b8"/><circle cx="24" cy="31" r="2.500" fill="#b3161f"/><circle cx="42" cy="31" r="2" fill="#b3161f"/><path d="M21 47h23M25 44v6M31 44v6M37 44v6" stroke="#2c4418" stroke-width="3" stroke-linecap="round"/><path d="M30 37l2 4 2-4" fill="#2c4418"/><path d="M46 38l5 4M50 36l-3 7" stroke="#4d7a2b" stroke-width="2"/>'],
  ['Skull', '<path d="M32 4c17 0 26 11 26 24 0 9-5 14-10 17v9c0 4-3 6-6 6H22c-3 0-6-2-6-6v-9C11 42 6 37 6 28 6 15 15 4 32 4z" fill="#f3ecd9"/><path d="M42 5c10 3 16 12 16 23 0 9-5 14-10 17v9c0 4-3 6-6 6h-5c8-14 12-36 5-55z" fill="#d5c9ab"/><ellipse cx="21" cy="29" rx="8" ry="9" fill="#2a1a33"/><ellipse cx="43" cy="29" rx="8" ry="9" fill="#2a1a33"/><circle cx="21" cy="30" r="3" fill="#8dff5a"/><circle cx="43" cy="30" r="3" fill="#8dff5a"/><path d="M32 37l-4 7h8zM25 51v8M32 51v8M39 51v8" fill="#2a1a33" stroke="#2a1a33" stroke-width="2.500"/>'],
  ['Zombie hand', '<path d="M22 58V38l-9-9c-3-4 2-8 6-5l5 5-3-17c0-5 6-6 7-1l3 14V8c0-5 7-5 7 0v17l4-13c2-5 8-3 7 2l-4 17 5-5c4-3 8 1 5 5L42 46v12z" fill="#7fb551"/><path d="M36 58V40M28 28l1 6M41 28l-2 6" stroke="#4d7a2b" stroke-width="3" stroke-linecap="round"/><path d="M4 61c4-9 14-6 18-9 6-4 14-3 20 0 5 2 14 1 18 9z" fill="#5a3a22"/>'],
  ['Eyeball', '<circle cx="32" cy="32" r="27" fill="#f7f3ea" stroke="#d8c8ae" stroke-width="3"/><path d="M6 25c8 1 9 5 14 5M9 46c6-4 9-3 13-6M55 18c-6 2-7 6-12 7M57 42c-7-1-8-4-13-5M27 6c0 6 3 8 3 13M36 58c-1-6 1-8 0-12" stroke="#e23b34" stroke-width="2.500" fill="none" stroke-linecap="round"/><circle cx="32" cy="32" r="13" fill="#6bbf3a"/><circle cx="32" cy="32" r="6.500" fill="#15241e"/><circle cx="27" cy="27" r="3.500" fill="#fff"/>'],
  ['Tombstone', '<path d="M12 58V26C12 12 20 5 32 5s20 7 20 21v32z" fill="#8d97a5"/><path d="M42 8c7 3 10 9 10 18v32h-8V26c0-8 0-14-2-18z" fill="#66707e"/><text x="30" y="33" text-anchor="middle" font-family="Bungee,Impact,sans-serif" font-size="13" fill="#2c343f">RIP</text><path d="M21 40h18" stroke="#2c343f" stroke-width="3" stroke-linecap="round"/><path d="M4 60c3-6 6-3 9-7 3 4 6 3 9 6 5-5 9-4 13-1 4-4 8-3 11 0 4-6 10-5 14 2z" fill="#4f8a34"/>'],
  ['Potion', '<path d="M25 8h14v14l15 26c3 7-1 12-7 12H17c-6 0-10-5-7-12l15-26z" fill="#d9f3ea"/><path d="M18 36h28l8 13c2 6-1 11-7 11H17c-6 0-9-5-7-11z" fill="#8a3fd1"/><rect x="22" y="3" width="20" height="8" rx="3" fill="#a8682f"/><circle cx="25" cy="46" r="4" fill="#c58bf5"/><circle cx="36" cy="52" r="3" fill="#c58bf5"/><circle cx="38" cy="42" r="2.500" fill="#c58bf5"/><path d="M27 14v9L16 42" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'],
  ['Bone', '<path d="M18 46L46 18" stroke="#d5c9ab" stroke-width="13"/><g fill="#d5c9ab"><circle cx="11" cy="42" r="9"/><circle cx="22" cy="53" r="9"/><circle cx="42" cy="11" r="9"/><circle cx="53" cy="22" r="9"/></g><path d="M17 44L44 17" stroke="#f7f1e0" stroke-width="9"/><g fill="#f7f1e0"><circle cx="11" cy="41" r="7"/><circle cx="21" cy="51" r="7"/><circle cx="42" cy="10" r="7"/><circle cx="51" cy="20" r="7"/></g>'],
];

const bits = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
/** `scene` moves gently behind the machine. */
export const THEMES = {
  classic: { name: 'Classic', scene: '' },
  underwater: { name: 'Underwater', art: underwater, scene: bits(9, i => `<i class="bubble" style="left:${(i * 37 + 5) % 96}%;--s:${8 + i * 7 % 16}px;--t:${7 + i % 4 * 1.7}s;--w:-${i * 1.9}s"></i>`) },
  western: { name: 'Western', art: western, scene: '<i class="sun"></i><svg class="land" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 60h40l8-34h54l9 34h90l10-48h62l12 48h115v60H0z" fill="#7a2f1c"/><path d="M0 92c90-22 150 10 230-4s120-10 170 2v30H0z" fill="#4f1d14"/></svg><i class="weed"></i>' },
  zombie: { name: 'Zombie', art: zombie, scene: '<i class="moon"></i><svg class="land" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 96c80-22 130 6 210-6s130-4 190 4v26H0z" fill="#0c1a10"/><path d="M40 98V66c0-16 26-16 26 0v32zM300 92V58c0-18 30-18 30 0v34zM196 96V74h-9v-7h9V56h8v11h9v7h-9v22z" fill="#16281b"/></svg><i class="fog"></i><i class="fog two"></i>' },
};

const KEY = 'casino-slot-theme';
let current = 'classic';
try { const saved = localStorage.getItem(KEY); if (Object.hasOwn(THEMES, saved)) current = saved; } catch { /* the choice then lasts until the app closes */ }
export const theme = () => current;
export function setTheme(id) { current = id; try { localStorage.setItem(KEY, id); } catch { /* as above */ } }

/** A look is made of pieces, each taken from one of the themes: the picture for every symbol, the backdrop, the machine
    and the big win. `size` is which of the two machines it is played on. Remixes in the Hi-Low version mix the pieces. */
export const setLook = (id, size = '3x3') => ({ size, scene: id, machine: id, win: id, ...Object.fromEntries(SLOT_NAMES.map(n => [n, id])) });
let worn = null;
/** Puts a mixed look on the machine, in place of the theme. */
export function wear(look) { worn = look; }
export const look = () => worn ?? setLook(current);

/** What the look calls the symbol at a place in the list. The classic names are in the instructions. */
export const slotTitle = i => THEMES[look()[SLOT_NAMES[i]]].art?.[i][0];

/** The picture that stands for a classic symbol in a theme. */
export function slotSymbol(name, id = look()[name]) {
  const own = THEMES[id].art?.[SLOT_NAMES.indexOf(name)];
  return own ? `<svg viewBox="0 0 64 64" role="img" aria-label="${own[0]}">${own[1]}</svg>` : symbol(name);
}
