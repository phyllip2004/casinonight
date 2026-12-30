/* Remixes of the slot machine, only in the Hi-Low version. A remix is a look (see themes.js) put together from the pieces
   of all themes, under a name made of two words from the lists below. Hi-Low keeps them, and checks them against
   hilow/creations.json, which test/remix.test.ts compares with these lists. Nothing here can change what a machine pays. */
import { SLOT_NAMES } from './pays.js';
import { THEMES, look, setLook, slotSymbol, wear } from './themes.js';

const IDS = Object.keys(THEMES);
export const FIELDS = { size: ['3x3', '5x5'], scene: IDS, machine: IDS, win: IDS, ...Object.fromEntries(SLOT_NAMES.map(n => [n, IDS])) };
export const WORDS = [
  ['Lucky', 'Golden', 'Neon', 'Cosmic', 'Spooky', 'Dusty', 'Sunken', 'Salty', 'Wild', 'Shiny', 'Royal', 'Midnight', 'Frosty', 'Sunny', 'Dizzy', 'Groovy', 'Velvet', 'Mystic', 'Turbo', 'Wobbly'],
  ['Reels', 'Treasure', 'Fortune', 'Saloon', 'Reef', 'Graveyard', 'Parade', 'Carnival', 'Machine', 'Sevens', 'Lagoon', 'Canyon', 'Moonlight', 'Voyage', 'Rodeo', 'Party', 'Jackpot', 'Circus', 'Harvest', 'Safari'],
];
const READY = [...IDS.map(id => ({ name: THEMES[id].name, settings: setLook(id) })), { name: 'Classic 5 x 5', settings: setLook('classic', '5x5') }];

/** One made for an older version of the game still opens. */
export const fit = s => { const plain = setLook('classic'); return Object.fromEntries(Object.keys(FIELDS).map(k => [k, FIELDS[k].includes(s?.[k]) ? s[k] : plain[k]])); };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const any = list => list[Math.floor(Math.random() * list.length)];
const anyName = () => WORDS.map(l => Math.floor(Math.random() * l.length));
const named = n => n.map((i, k) => WORDS[k][i]).join(' ');
const bySize = s => (s.size === '5x5' ? '5 x 5' : '3 x 3');

/* ---------- The one on the machine ---------- */
const KEY = 'casino-slot-remix';
let on = { name: 'Classic', settings: setLook('classic') }, back = '#slots/alone', draft = null;
function put(mix, keep = true) {
  on = { name: mix.name, by: mix.by, settings: fit(mix.settings) };
  wear(on.settings);
  if (keep) try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* it then lasts until the page closes */ }
}
if (globalThis.document?.documentElement.dataset.hilow) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing saved */ }
  put(saved?.name ? saved : on, false);
  // A player who picks a remix goes back to the seat they came from
  const seat = h => { if (/^#slots\/\w+$/.test(h)) back = h; };
  seat(location.hash);
  addEventListener('hashchange', () => seat(location.hash));
}
export const nowPlaying = () => `<b>${esc(on.name)}</b><small>${on.by ? `by ${esc(on.by)}, ` : ''}${bySize(on.settings)}</small>`;
const play = mix => { put(mix); location.hash = back; };

/* ---------- Pages ---------- */
const head = (title, to, label) => `<div class="head"><a class="back" href="${to}" aria-label="${label}">←</a><h1>${title}</h1></div>`;
const faces = s => `<span class="faces" aria-hidden="true">${['diamond', 'seven', 'cherry'].map(n => slotSymbol(n, s[n])).join('')}</span>`;
const mixOf = m => ({ id: m.id, name: m.name, by: m.maker.displayName, mine: m.mine, settings: fit(m.settings) });

/** `#remix` lists them, `#remix/new` and `#remix/from/<id>` open the maker, and `#remix/<id>` plays one. */
export async function remixPage(view, app, what, from) {
  const here = location.hash, gone = r => { if (r.status === 401) app.lost(); else app.toast(r.error); };
  if (what === 'new') return maker(view, app);
  if (what) {
    view.innerHTML = '<p class="wait">Opening the remix…</p>';
    const r = await app.api('remixes/' + encodeURIComponent(what === 'from' ? from : what));
    if (location.hash !== here) return;
    if (r.error) { gone(r); if (r.status !== 401) location.replace('#remix'); return; }
    if (what !== 'from') { put(mixOf(r)); location.replace(back); return; }
    draft = { settings: fit(r.settings), name: anyName(), parent: r.id };
    return maker(view, app);
  }
  const row = (m, i, kind) => `<div>${faces(m.settings)}<span><b>${esc(m.name)}</b><small>${m.by ? `by ${m.mine ? 'you' : esc(m.by)}, ` : ''}${bySize(m.settings)}</small></span>
    ${kind === 'made' && !m.mine ? `<button class="link" data-report="${i}" aria-label="Report ${esc(m.name)}">Report</button>` : ''}<button class="btn go" data-${kind}="${i}" aria-label="Play ${esc(m.name)}">Play</button></div>`;
  view.innerHTML = `<div class="room">${head('Slot remixes', back, 'Back to the machine')}
    <a class="way" href="#remix/new"><b>Make a remix</b>Mix pictures, backdrops and machines, then share it.</a>
    <h2>Made by players</h2><div class="mixes" id="made" aria-live="polite"><p>Looking for remixes…</p></div>
    <h2>Ready to play</h2><div class="mixes">${READY.map((m, i) => row(m, i, 'ready')).join('')}</div>
    <p>A remix changes how a machine looks, never what it pays.</p></div>`;
  let made = [];
  view.querySelector('.room').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ready) play(READY[b.dataset.ready]);
    else if (b.dataset.made) play(made[b.dataset.made]);
    else if (b.dataset.report) {
      b.disabled = true;
      const r = await app.api(`remixes/${made[b.dataset.report].id}/report`, { reason: 'other' });
      if (r.error) { b.disabled = false; return gone(r); }
      b.textContent = 'Reported';
    }
  };
  const r = await app.api('remixes'), box = view.querySelector('#made');
  if (!box || location.hash !== here) return;
  if (r.status === 401) return app.lost();
  made = (r.creations ?? []).map(mixOf);
  box.innerHTML = r.error ? `<p>${esc(r.error)}</p>` : made.map((m, i) => row(m, i, 'made')).join('') || '<p>None yet. Make the first one.</p>';
}

const title = s => s[0].toUpperCase() + s.slice(1);
const TABS = [['all', 'Whole set'], ['scene', 'Backdrop'], ['machine', 'Machine'], ['size', 'Size'], ['win', 'Big win'], ...SLOT_NAMES.map(n => [n, title(n)])];
let tab = 'all';
function maker(view, app) {
  draft ??= { settings: { ...on.settings }, name: anyName(), parent: null };
  view.innerHTML = `<div class="room maker mixer">${head('Make a remix', '#remix', 'Back to the remixes')}
    <div class="titled"><b id="named"></b><button class="btn quiet" id="rename">New name</button></div>
    <div class="look" id="sample"></div><div class="tabs" role="group" aria-label="Piece to change"></div><div id="choices"></div>
    <div class="dock"><div class="acts"><button class="btn quiet" id="mix">Surprise me</button><button class="btn quiet" id="try">Try it</button><button class="btn go" id="share">Share</button></div></div></div>`;
  const $ = s => view.querySelector(s), grid = ['seven', 'diamond', 'clover', 'crown', 'cherry', 'bell', 'lemon', 'bar', 'seven'];
  const icon = id => tab === 'scene' ? `<i class="swab ${id}"></i>` : tab === 'machine' ? `<i class="swab case ${id}"></i>` : tab === 'win' ? `<i class="swab rays ${id}"></i>` : slotSymbol(tab === 'all' ? 'seven' : tab, id).replace(/role="img" aria-label="[^"]+"/, 'aria-hidden="true"'); // the words below say it
  const draw = () => {
    const s = draft.settings, symbol = !['all', 'scene', 'machine', 'size', 'win'].includes(tab);
    $('#named').textContent = named(draft.name);
    $('#sample').innerHTML = `<div class="felt slots ${s.scene}"><div class="scene" aria-hidden="true">${THEMES[s.scene].scene}</div><div class="machine ${s.machine}"><div class="reels" style="--n:3">${[0, 1, 2].map(c => `<div class="reel">${[0, 1, 2].map(r => `<div class="cell">${slotSymbol(grid[r * 3 + c], s[grid[r * 3 + c]])}</div>`).join('')}</div>`).join('')}</div></div></div>`;
    $('.tabs').innerHTML = TABS.map(([id, name]) => `<button data-tab="${id}" aria-pressed="${id === tab}">${name}</button>`).join('');
    const now = tab === 'all' ? IDS.find(id => Object.entries(setLook(id, s.size)).every(([k, v]) => s[k] === v)) : s[tab];
    $('#choices').innerHTML = `<div class="picks">${tab === 'size' ? FIELDS.size.map(v => `<button class="pick" data-v="${v}" aria-pressed="${v === now}">${bySize({ size: v })}<small>${v === '3x3' ? 'Quick spins' : 'More lines'}</small></button>`).join('')
      : IDS.map(id => `<button class="pick" data-v="${id}" aria-pressed="${id === now}">${icon(id)}${symbol ? title(slotSymbol(tab, id).match(/aria-label="([^"]+)"/)[1]) : THEMES[id].name}</button>`).join('')}</div>`;
  };
  draw();
  $('.mixer').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const keep = (attr, v) => $(`[${attr}="${v}"]`).focus({ preventScroll: true });
    if (b.dataset.tab) { tab = b.dataset.tab; const at = $('.tabs').scrollLeft; draw(); $('.tabs').scrollLeft = at; keep('data-tab', tab); $(`[data-tab="${tab}"]`).scrollIntoView({ inline: 'center', block: 'nearest' }); }
    else if (b.dataset.v) {
      if (tab === 'all') draft.settings = setLook(b.dataset.v, draft.settings.size); else draft.settings[tab] = b.dataset.v;
      const at = $('.tabs').scrollLeft; draw(); $('.tabs').scrollLeft = at; keep('data-v', b.dataset.v);
    }
    else if (b.id === 'rename') { draft.name = anyName(); draw(); }
    else if (b.id === 'mix') { draft.settings = { ...Object.fromEntries(Object.keys(FIELDS).map(k => [k, any(FIELDS[k])])), size: draft.settings.size }; const at = $('.tabs').scrollLeft; draw(); $('.tabs').scrollLeft = at; }
    else if (b.id === 'try') { put({ name: named(draft.name) + ', not shared yet', settings: draft.settings }, false); location.hash = back; }
    else if (b.id === 'share') {
      b.disabled = true;
      const r = await app.api('remixes', { kind: 'remix', settings: draft.settings, name: draft.name, ...(draft.parent ? { parent: draft.parent } : {}) });
      b.disabled = false;
      if (r.status === 401) return app.lost();
      if (r.error) return app.toast(r.error);
      put({ name: r.name, by: 'you', settings: draft.settings });
      draft = null;
      if (!view.contains(b)) return;
      view.innerHTML = `<div class="room">${head('Shared', '#remix', 'Back to the remixes')}<p class="notice"><b>${esc(r.name)}</b> is ready. Registered players find it here and on Hi-Low.</p>
        <button class="btn quiet wide" id="copy">Copy link</button><p></p><a class="btn go wide" href="${back}">Play it</a></div>`;
      view.querySelector('#copy').onclick = async () => { try { await navigator.clipboard.writeText(r.url); app.toast('Link copied.'); } catch { app.toast(r.url); } };
    }
  };
}
