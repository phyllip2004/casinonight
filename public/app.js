import { POSTER, SCENES } from './art.js';
import { avatarSvg, bill, freeChoices, fullCode, partValue, partsOf, randomAvatar, randomPet, setPart, shopOf } from './avatar.js';
import { GAMES, usd } from './games.js';
import { helpHtml } from './help.js';
import { PETS, PET_PRICE, adoption, newPet } from './pets.js';
import { remixPage } from './remix.js';
import { moreOf } from './shapes.js';
import { joinTable, newTableId, tableCard } from './table.js';

/** The platform's address when the game runs inside Hi-Low, which then looks after accounts. */
const HILOW = document.documentElement.dataset.hilow;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view');
const S = { me: null, next: null, resetsAt: 0, skew: 0, bet: 1000, chip: 500, board: null, busy: false, game: null, party: null };

/* ---------- Server ---------- */
async function api(path, body) {
  try {
    const data = window.casinoDemo ? await window.casinoDemo(path, body) : await (async () => {
      const res = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
      return { ...(await res.json()), status: res.status };
    })();
    if (data.now) { S.skew = data.now - Date.now(); S.resetsAt = data.resetsAt; }
    return data;
  } catch {
    return { status: 0, error: 'No connection. Check your internet and try again.' };
  }
}
let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 4000);
}

/* ---------- Top bar ---------- */
/** Hi-Low's home and party buttons. The platform draws them, and this game's server passes on what they ask. */
const ways = HILOW ? Object.assign(document.createElement('div'), { className: 'ways' }) : null;
if (ways) import(`${HILOW}/sdk/v1/hilow.js`).then(({ showBar }) => showBar({
  base: HILOW, appId: 'casino-night', within: ways,
  call: async (method, path) => { const r = await api('hilow' + path, method === 'POST' ? {} : undefined); if (r.error) throw new Error(r.error); return r; },
})).catch(() => { ways.innerHTML = `<a class="btn" href="${HILOW}/">Hi-Low</a>`; });
const left = () => Math.max(0, S.resetsAt - Date.now() - S.skew);
const clock = () => { const s = Math.floor(left() / 1000); return [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'); };
const profit = b => { const p = b - 50000; return !p ? 'Even' : `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? 'Up' : 'Down'} ${usd(Math.abs(p))}</span>`; };
function top() {
  const g = GAMES[S.game]; // at a table the bar holds the way out, the name of the game and the instructions, always in the same places
  $('#top').innerHTML = `<div class="bar">${g ? `<a class="back" href="#${S.seat ? S.game : 'lobby'}" aria-label="${S.seat ? 'Leave this table' : 'Back to the lobby'}">←</a><div class="here"><h1>${g.name}</h1><span>Resets in <span class="clock">${clock()}</span></span></div><button id="ping" class="btn"></button>`
    : `<a class="brand" href="#lobby" aria-label="Casino Night lobby">Casino Night</a><div class="stat">Resets in<b class="clock">${clock()}</b></div>`}
    ${S.me ? `<a class="stat money" href="#bank" aria-label="Your money and bank"><b>${usd(S.me.balance)}</b>${profit(S.me.balance + S.me.cashed)}</a>${g ? '<button id="how" aria-label="Scoring and how to play">?</button>' : `<a class="me" href="#avatar" aria-label="Change your avatar">${avatarSvg(S.me.avatar)}</a>`}` : ''}</div>`;
  if (ways) $('#top .bar').prepend(ways);
  S.party?.ping();
}
let turning = false;
setInterval(async () => {
  for (const c of document.querySelectorAll('.clock')) c.textContent = clock();
  if (S.resetsAt && !left() && !turning && !S.busy) {
    turning = true;
    const r = await api('me');
    if (r.status !== 0 && left()) { S.me = r.me; toast(`A new day has started. Everyone is back to $500.${r.me?.banked?.amount ? ` ${usd(r.me.banked.amount)} of winnings went to your bank.` : ''}`); await loadBoard(); show(); }
    setTimeout(() => (turning = false), 5000);
  }
}, 1000);

/* ---------- Leaderboard ---------- */
async function loadBoard() {
  const b = await api('leaderboard');
  if (b.top) S.board = b;
  const el = $('#board');
  if (el) el.innerHTML = board();
}
function board() {
  const b = S.board;
  if (!b) return '';
  const c = b.champion;
  return (c ? `<div class="champ">${avatarSvg(c.avatar)}<div>${c.profit > 0 ? "Yesterday's winner" : 'The house won yesterday. Closest was'}<b>${esc(c.username)}</b>${c.profit > 0 ? `earned ${usd(c.profit)}` : `finished with ${usd(c.balance)}`}</div></div>` : '') +
    `<div class="board"><h2>Today's leaders</h2>${b.top.length ? `<ol>${b.top.slice(0, 10).map((p, i) => `<li class="${p.username === S.me?.username ? 'me' : ''}"><span>${i + 1}</span>${avatarSvg(p.avatar)}<span>${esc(p.username)}</span><b>${usd(p.balance)}</b></li>`).join('')}</ol>` : '<p>Nobody has placed a bet yet today. First on the board gets the top spot.</p>'}
    <p>${b.rank ? `You are number ${b.rank.toLocaleString('en-US')} of ${b.players.toLocaleString('en-US')}. ` : ''}${window.casinoDemo ? 'The other names here are samples. ' : ''}${HILOW ? '' : 'The leader at midnight UTC is announced on X. '}Money still on a table does not count.</p></div>`;
}
setInterval(() => { if (!document.hidden && $('#board')) loadBoard(); }, 20000);

/* ---------- Pages ---------- */
/** Wording and number checked against ncpgambling.org on 2026-12-24. The Android app hands tel: and sms: links to the phone. */
const HELPLINE = `<aside class="helpline" aria-label="Help with gambling"><p>If you or anyone you know has a gambling problem, call or text <b>1-800-MY-RESET</b> <span>(1-800-697-3738)</span> for free, confidential, 24/7 support from the National Problem Gambling Helpline, across all 50 U.S. states.</p>
  <div><a class="btn" href="tel:+18006973738">Call</a><a class="btn" href="sms:+18006973738">Text</a></div></aside>`;
function welcome() {
  if (HILOW) { view.innerHTML = `<div class="wrap"><p class="notice">Open Casino Night from Hi-Low to go on. <a href="${HILOW}/">Go to Hi-Low</a></p></div>`; return; }
  view.innerHTML = `<section class="poster"><div><div class="art">${POSTER}</div><div class="words"><h1>Casino Night</h1>
    <p class="lede">Everyone in the world starts the day with $500 of play money. Win as much as you can before midnight UTC. Lose it all and you are out until tomorrow.</p></div>
    <form class="join" id="join"><h2 id="jt">Take a seat</h2>
      <label>Username<input id="username" name="username" autocomplete="username" maxlength="16" required spellcheck="false" autocapitalize="none"></label>
      <label>Password<input id="password" name="password" type="password" autocomplete="new-password" minlength="8" required></label>
      <p id="hint">If you win, your username is posted on X.</p><p class="error" role="alert"></p>
      <button class="btn go" id="js">Start with $500</button><button class="link" type="button" id="swap">I already have an account</button></form></div></section>
    <div class="wrap"><div class="lobby"><section><h2>On the floor</h2><div class="tiles">${tiles()}</div></section><aside id="board">${board()}</aside></div>${HELPLINE}</div>`;
  let isNew = true;
  $('#swap').onclick = () => {
    isNew = !isNew;
    $('#jt').textContent = isNew ? 'Take a seat' : 'Welcome back';
    $('#js').textContent = isNew ? 'Start with $500' : 'Sign in';
    $('#hint').hidden = !isNew;
    $('#swap').textContent = isNew ? 'I already have an account' : 'I need an account';
    $('#password').autocomplete = isNew ? 'new-password' : 'current-password';
  };
  $('#join').onsubmit = async e => {
    e.preventDefault();
    $('#js').disabled = true;
    const r = await api(isNew ? 'signup' : 'login', { username: $('#username').value.trim(), password: $('#password').value });
    $('#js').disabled = false;
    if (!r.me) return ($('.error').textContent = r.error);
    S.me = r.me;
    show();
    loadBoard();
  };
}
const tiles = (shared = false) => Object.entries(GAMES).map(([id, g]) => `<a class="tile" href="#${S.me ? id + (shared ? '/' + newTableId() : '') : 'lobby'}" style="--c:${g.color}${g.dark ? ';--t:#15241e' : ''}">${SCENES[id]}<div><h3>${g.name}</h3>${g.blurb}</div></a>`).join('');
const bust = () => `<div class="bust"><h2>You are out for today</h2><p>Everyone gets a fresh $500 in</p><b class="clock">${clock()}</b></div>`;

function lobby() {
  const open = S.me.table && GAMES[S.me.table.game];
  view.innerHTML = `<div class="wrap">${S.me.bust ? bust() + HELPLINE : ''}${open ? `<p class="notice">You have an open round. <a href="#${S.me.table.game}">Go back to ${open.name.replace(/^[BCV]/, c => c.toLowerCase())}</a> to finish it.</p>` : ''}
    <a class="bankbar" href="#bank"><span>In your bank <b>${usd(S.me.bank)}</b></span><span class="btn">${S.me.balance > 50000 && !S.me.table ? `Cash out up to ${usd(S.me.balance - 50000)}` : 'Bank and shop'}</span></a>
    <div id="jump"></div>
    <div class="lobby"><section><h2 id="pick">Pick a table</h2><div class="tiles">${tiles()}</div><div id="open-tables"></div></section><aside id="board">${board()}</aside></div>
    <p style="margin-top:24px">Playing as <b>${esc(S.me.username)}</b>. <a href="#avatar">Change your avatar or get a pet</a>. ${HILOW ? `<a href="${HILOW}/">Back to Hi-Low</a>` : window.casinoDemo ? '' : '<button class="link" id="out-btn">Sign out</button>'}</p>${S.me.bust ? '' : HELPLINE}</div>`;
  if (!S.me.bust && !window.casinoDemo) social();
  if ($('#out-btn')) $('#out-btn').onclick = async () => { await api('logout', {}); S.me = null; show(); };
}

/* ---------- Open tables in every game ---------- */
function social() {
  let last = '';
  const box = $('#jump');
  /** A player in the middle of a round can only sit at that game. */
  const find = async () => {
    const r = await api('tables');
    return { ...r, tables: (r.tables ?? []).filter(t => !S.me?.table || t.game === S.me.table.game) };
  };
  const draw = r => {
    if (!box.isConnected || r.error) return;
    const people = r.tables.reduce((n, t) => n + t.seats.length, 0), some = r.tables.length;
    const html = some
      ? `<div><b>${people === 1 ? '1 player is' : people + ' players are'} looking for company</b><span>${some === 1 ? '1 open table' : some + ' open tables'} right now</span></div><button class="btn go" id="hop">Jump in</button>`
      : `<div><b>${r.full ? 'Every public table is full' : 'No open tables right now'}</b><span>Start one and others can jump in</span></div><button class="btn go" id="begin">Start one</button>`;
    const cards = some ? `<h2>Open tables</h2>${r.tables.map(t => tableCard(t.game, t, today(), GAMES[t.game].name)).join('')}` : '';
    if (html + cards === last) return; // left alone when nothing changed, so a tap never misses
    last = html + cards;
    box.innerHTML = html;
    $('#open-tables').innerHTML = cards;
    if ($('#hop')) $('#hop').onclick = hop;
    if ($('#begin')) $('#begin').onclick = begin;
  };
  /** Looks again first, so the seat is really free, then takes the liveliest table. */
  const hop = async () => {
    $('#hop').disabled = true;
    const r = await find();
    if (!box.isConnected) return;
    if (r.error) { $('#hop').disabled = false; return toast(r.error); }
    const best = r.tables.filter(t => t.seats.length === r.tables[0].seats.length);
    if (best.length) { const t = best[Math.floor(Math.random() * best.length)]; location.hash = `${t.game}/${t.id}`; }
    else { toast('That table just closed. You can start a new one.'); draw(r); }
  };
  const begin = () => {
    if (S.me.table) { location.hash = `${S.me.table.game}/${newTableId()}`; return; }
    $('#pick').textContent = 'Pick a game for your public table';
    view.querySelector('.tiles').innerHTML = tiles(true);
    $('#pick').scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const load = async () => draw(await find());
  load();
  pickTimer = setInterval(() => { if (!document.hidden) load(); }, 5000);
}

/* ---------- Avatar maker and shop ---------- */
/** Small features are shown close up, so the choices can be told apart. */
const partIcon = (code, p) => { const svg = avatarSvg(code); return ['eyes', 'mouth', 'beard', 'glasses'].includes(p.id) ? svg.replace('0 0 200 200', '45 50 110 110') : svg; };
/** Where the color of a part's choice is kept in the code, or -1 when it has none, as with no hat or closed eyes. */
const tintOf = (code, i) => {
  const parts = partsOf(code), id = parts[i].id.replace(/^\w\./, ''), option = parts[i].options?.[partValue(code, i)];
  return !option || option === 'Happy' || (id !== 'eyes' && !partValue(code, i)) ? -1 : parts.findIndex(q => q.late && q.id.replace(/^\w\./, '') === (id === 'eyes' ? 'eye' : id) + 'Color');
};
/** `kind` is "me" or a pet's letter, and `at` the part to open first. */
function avatarPage(kind = 'me', at) {
  const kinds = { me: 'You', ...Object.fromEntries(Object.entries(PETS).map(([k, p]) => [k, p.name])) };
  if (!Object.hasOwn(kinds, kind)) kind = 'me';
  const saved = k => { const c = k === 'me' ? S.me.self : S.me.pets[k]; return c && fullCode(c); };
  const drafts = {}, look = () => (drafts[kind] ??= saved(kind) ?? fullCode(newPet(kind)));
  const leads = () => (S.me.lead ?? 'me') === kind;
  const asked = partsOf(look())[at];
  let tab = asked && !asked.late ? +at : kind === 'me' ? 1 : 0, lead = false;
  view.innerHTML = `<div class="room maker"><div class="head"><a class="back" href="#lobby" aria-label="Back to the lobby">←</a><h1>Avatars</h1><a class="purse" href="#bank">Bank <b id="purse"></b></a></div>
    <div class="kinds" role="group" aria-label="Whose avatar">${Object.entries(kinds).map(([k, name]) => `<button data-kind="${k}"></button>`).join('')}</div>
    <div class="look"><div id="look"></div><div id="about"></div></div>
    <div class="tabs" role="group" aria-label="Part to change"></div>
    <div id="choices"></div><div class="dock"><p id="cost" aria-live="polite"></p><div class="acts"><button class="btn quiet" id="mix">Surprise me</button><button class="btn go" id="save"></button></div></div></div>`;
  const draw = () => {
    const code = look(), parts = partsOf(code), p = parts[tab], now = partValue(code, tab), plain = freeChoices(p);
    const { items, adopt, total } = bill(code, S.me.owned, S.me.pets), isNew = !saved(kind);
    $('#purse').textContent = usd(S.me.bank);
    for (const b of view.querySelectorAll('[data-kind]')) {
      const k = b.dataset.kind, face = drafts[k] ?? saved(k) ?? newPet(k);
      b.setAttribute('aria-pressed', k === kind);
      b.innerHTML = `${avatarSvg(face)}<span>${kinds[k]}</span><small>${(S.me.lead ?? 'me') === k ? 'Profile' : saved(k) ? '' : adoption(face, S.me.pets) ? usd(PET_PRICE) : 'Free'}</small>`;
    }
    $('#look').innerHTML = avatarSvg(code, kind === 'me' ? 'Your avatar' : `Your ${kinds[kind].toLowerCase()}`);
    $('#about').innerHTML = leads() ? '<p>This is your profile picture. Everyone sees it on the leaderboard and at the tables.</p>'
      : `<label class="lead"><input type="checkbox" id="lead" ${lead ? 'checked' : ''}><span>Make this my profile picture</span></label>`;
    view.querySelector('.tabs').innerHTML = parts.map((q, i) => (q.late ? '' : `<button data-tab="${i}" aria-pressed="${i === tab}">${q.name}</button>`)).join('');
    const pick = (name, v, price = '') => `<button class="pick" data-v="${v}" aria-pressed="${v === now}">${partIcon(setPart(code, tab, v), p)}${name}${price}</button>`;
    const goods = shopOf(p), tint = tintOf(code, tab);
    const swatches = i => {
      const q = parts[i], on = partValue(code, i);
      return [...q.colors.map((color, value) => ({ color, value })), ...moreOf(q)].map(({ color, value }, k) => `<button class="swatch${color ? '' : ' own'}" ${color ? `style="--c:${color}"` : ''} data-part="${i}" data-v="${value}" aria-pressed="${value === on}" aria-label="${color ? `${q.name} ${k + 1}` : 'As drawn'}">${color ? '' : 'As is'}</button>`).join('');
    };
    const row = $('.swatches.small')?.scrollLeft ?? 0;
    $('#choices').innerHTML = (tint < 0 ? '' : `<h2>Color</h2><div class="swatches small">${swatches(tint)}</div>`) + (p.colors ? `<div class="swatches">${swatches(tab)}</div>` : `<div class="picks">${p.options.map((o, i) => pick(o, i)).join('')}</div>`)
      + (goods.length ? `<h2>From the shop</h2><div class="picks">${goods.map(g => pick(g.name, g.value, `<small>${S.me.owned.includes(g.id) ? 'Yours' : usd(g.price)}</small>`)).join('')}</div>` : '');
    if ($('.swatches.small')) $('.swatches.small').scrollLeft = row;
    const short = total - S.me.bank;
    $('#cost').innerHTML = [adopt ? `${kinds[kind]} ${usd(adopt)}` : '', ...items.map(g => `${g.name} ${usd(g.price)}`)].filter(Boolean).join(', ') + (short > 0 ? `. You need ${usd(short)} more in the bank.` : '');
    const save = $('#save');
    save.textContent = total ? `Buy for ${usd(total)}` : isNew ? 'Adopt for free' : 'Save';
    save.disabled = short > 0 || (code === saved(kind) && !lead);
  };
  draw();
  const box = view.querySelector('.maker');
  box.onchange = e => { if (e.target.id === 'lead') { lead = e.target.checked; draw(); $('#lead').focus(); } };
  box.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.kind) { kind = b.dataset.kind; tab = kind === 'me' ? 1 : 0; lead = false; draw(); view.querySelector('.tabs').scrollLeft = 0; }
    else if (b.dataset.tab) { tab = +b.dataset.tab; draw(); const t = $(`[data-tab="${tab}"]`); t.focus({ preventScroll: true }); t.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    else if (b.dataset.v) { const i = +(b.dataset.part ?? tab); drafts[kind] = setPart(look(), i, +b.dataset.v); draw(); (b.dataset.part ? $(`[data-part="${i}"][data-v="${b.dataset.v}"]`) : $(`.pick[data-v="${b.dataset.v}"]`)).focus({ preventScroll: true }); }
    else if (b.id === 'mix') { drafts[kind] = kind === 'me' ? randomAvatar() : randomPet(kind); draw(); }
    else if (b.id === 'save') {
      b.disabled = true;
      const { total } = bill(look(), S.me.owned, S.me.pets), isNew = !saved(kind);
      const r = await api('avatar', { avatar: look(), pay: total, ...(lead ? { lead: true } : {}) });
      if (!box.isConnected) { if (r.me) S.me = r.me; return; }
      if (r.error) { toast(r.error); if (r.status === 401) { S.me = null; return show(); } return draw(); }
      S.me = r.me;
      delete drafts[kind];
      lead = false;
      top();
      draw();
      toast(isNew ? `Say hello to your new ${kinds[kind].toLowerCase()}.` : total ? 'Bought and saved. It is yours to keep.' : 'Saved.');
    }
  };
}

/* ---------- Bank ---------- */
const SHOWCASE = [['me', 8, 11, 'Royal crown'], ['H', 5, 4, 'Unicorn horn'], ['D', 5, 2, 'Detective hat'], ['C', 5, 3, 'Wizard hat'], ['me', 7, 7, 'Masquerade'], ['D', 7, 4, 'Rescue barrel']];
function bankPage() {
  const won = () => Math.max(0, S.me.balance - 50000);
  const last = S.me.banked;
  view.innerHTML = `<div class="room bank"><div class="head"><a class="back" href="#lobby" aria-label="Back to the lobby">←</a><h1>Your bank</h1></div>
    <div class="vault"><span>In the bank</span><b>${usd(S.me.bank)}</b>${last?.amount ? `<small>${usd(last.amount)} was added when ${new Date(last.day + 'T12:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })} ended</small>` : ''}</div>
    <form class="cash" id="cash"><h2>Cash out today's winnings</h2>
      ${S.me.table ? '<p>Finish your open round first.</p>' : won() ? `<p>You have won ${usd(won())} that you can still cash out.</p>
      <div class="amount"><label><span>$</span><input id="sum" inputmode="decimal" aria-label="Amount to cash out in dollars" value="${won() / 100}"></label>
        <button type="button" class="btn quiet" data-share="4">Quarter</button><button type="button" class="btn quiet" data-share="2">Half</button><button type="button" class="btn quiet" data-share="1">All</button></div>
      <button class="btn go" id="take"></button>` : '<p>Win more than your starting $500 and you can cash out the difference here.</p>'}
      <ul><li>Money in the bank is safe. It cannot go back to the tables.</li><li>It still counts towards today's score${S.me.cashed ? `, with ${usd(S.me.cashed)} cashed out so far` : ''}.</li><li>Winnings you leave in play are banked for you at midnight UTC, unless you lose them first.</li></ul></form>
    <h2>Spend it on avatars and pets</h2><div class="picks">${SHOWCASE.map(([k, tab, v, name]) => { const base = k === 'me' ? S.me.self : S.me.pets[k] ?? newPet(k); return `<a class="pick" href="#avatar/${k}/${tab}">${avatarSvg(setPart(base, tab, v))}${name}<small>${usd(shopOf(partsOf(base)[tab]).find(g => g.value === v).price)}</small></a>`; }).join('')}</div>
    <a class="btn wide" href="#avatar">Open the shop</a></div>`;
  const sum = $('#sum');
  if (!sum) return;
  const cents = () => Math.round(parseFloat(sum.value.replace(/[$,\s]/g, '')) * 100);
  const label = () => { const c = cents(), ok = c >= 1 && c <= won(); $('#take').textContent = ok ? `Cash out ${usd(c)}` : c > won() ? `The most is ${usd(won())}` : 'Enter an amount'; $('#take').disabled = !ok; };
  label();
  sum.oninput = label;
  $('#cash').onclick = e => { const b = e.target.closest('[data-share]'); if (b) { sum.value = Math.max(1, Math.floor(won() / b.dataset.share)) / 100; label(); } };
  $('#cash').onsubmit = async e => {
    e.preventDefault();
    const amount = cents();
    if ($('#take').disabled) return;
    $('#take').disabled = true;
    const r = await api('cashout', { amount });
    if (r.me) S.me = r.me;
    else if (r.status === 401) { S.me = null; return show(); }
    toast(r.error ?? `${usd(amount)} is safe in your bank.`);
    top();
    if (location.hash === '#bank') bankPage();
  };
}

/* ---------- Betting controls ---------- */
const KS = ['#1f5fae', '#b3261f', '#0d7a52', '#1b2622', '#7a2a8a'];
/** Chip values grow with the player's money so a big stack never needs hundreds of taps. */
const values = () => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, S.me.balance / 500000)) + 1)); return [1, 5, 25, 100, 500].map(v => v * 100 * (S.me.balance < 500000 ? 1 : k)); };
const short = c => { const d = c / 100; return d >= 1e9 ? d / 1e9 + 'B' : d >= 1e6 ? d / 1e6 + 'M' : d >= 1e3 ? d / 1e3 + 'K' : d; };
const chips = (pick, off) => `<div class="chips">${values().map((v, i) => `<button class="chip ${pick && v === S.chip ? 'on' : ''}" ${pick ? `aria-pressed="${v === S.chip}"` : ''} style="--k:${KS[i]}" data-chip="${v}" aria-label="${pick ? 'Use' : 'Add'} ${usd(v)} chip" ${off || v > S.me.balance ? 'disabled' : ''}>${short(v)}</button>`).join('')}</div>`;

/** The controls of every game: three rows of fixed height, pinned to the bottom of the screen. */
const bar = (...rows) => `<div class="betbar"><div class="controls">${rows.join('')}</div></div>`;

const table = {
  me: () => S.me,
  toast,
  chip: () => S.chip,
  bar,
  /** Chips to place on a layout. With `on` false they only keep their place while a hand is played. */
  chips: on => { if (!values().includes(S.chip)) S.chip = values()[1]; return chips(on, !on); },
  bet: () => S.bet,
  bets(label, share = 1) {
    const max = Math.floor(S.me.balance / share);
    table.max = max;
    if (S.me.balance >= 100 && S.bet) S.bet = Math.max(100, Math.min(S.bet, max)); // a cleared bet stays cleared
    return bar(chips(false), `<div class="amount"><label><span>$</span><input id="bet" inputmode="decimal" aria-label="Bet in dollars" placeholder="0" value="${S.bet ? S.bet / 100 : ''}"></label>
      <button class="btn quiet" data-bet="half">Half</button><button class="btn quiet" data-bet="double">Double</button><button class="btn quiet" data-bet="max">${share > 1 ? 'Max' : 'All in'}</button></div>`,
      `<div class="acts"><button class="btn go" data-a="go" ${max < 100 || !S.bet ? 'disabled' : ''}>${label}</button><button class="btn" data-bet="clear" ${S.bet ? '' : 'disabled'}>Clear bet</button></div>`);
  },
  async send(move) {
    const r = await api('play', { game: S.game, ...(S.party ? { shared: true } : {}), ...move });
    if (r.error) {
      toast(r.error);
      if (r.status === 401) { S.me = null; show(); }
      else if (r.status !== 400 && r.status !== 429) { const m = await api('me'); if (m.me) { S.me = m.me; show(); } }
      return null;
    }
    // The table state is needed at once; the balance waits for commit() so it cannot spoil the result.
    S.next = r.me;
    S.me = { ...r.me, balance: r.round ? S.me.balance - r.round.staked * (S.me.table ? 0 : 1) : r.me.balance };
    if (S.me.balance < 0) S.me.balance = r.me.balance;
    top();
    if (S.party || S.game === 'slots') setTimeout(reveal, 50);
    return r;
  },
  commit() {
    if (S.next) S.me = S.next;
    S.next = null;
    top();
    S.party?.draw();
    if (S.me.bust && $('#game')) setTimeout(() => { if (S.me?.bust && S.game) location.hash = 'lobby'; }, 2600);
    // Refresh the bet controls, whose limits depend on the balance.
    const old = $('#bet');
    if (old) { const go = $('#game [data-a=go]'), box = document.createElement('div'); box.innerHTML = table.bets(esc(go.textContent), S.game === 'holdem' ? 3 : 1); old.closest('.betbar').replaceWith(box.firstChild); }
  },
};
/** The seats take up room on a phone, so a round scrolls them away if its cards would end up behind the buttons. */
function reveal() {
  const felt = $('#game .felt')?.getBoundingClientRect(), from = $('#game [data-top]')?.getBoundingClientRect() ?? felt, dock = $('#game .betbar')?.getBoundingClientRect();
  if (!felt || !dock || ['roulette', 'craps', 'plinko'].includes(S.game)) return; // these scroll to their own wheel, dice or ball
  const by = Math.min(felt.bottom - dock.top + 8, from.top - 68);
  if (by > 0) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function setBet(v) {
  S.bet = v > 0 ? Math.max(100, Math.min(Math.round(v), Math.max(100, table.max))) : 0;
  $('#bet').value = S.bet ? S.bet / 100 : '';
  $('#game [data-a=go]').disabled = !S.bet || table.max < 100;
  $('#game [data-bet=clear]').disabled = !S.bet;
}

/* ---------- Choosing a seat ---------- */
let pickTimer;
function picker(id) {
  const g = GAMES[id];
  view.innerHTML = `<div class="room picker"><div class="head"><a class="back" href="#lobby" aria-label="Back to the lobby">←</a><h1>${g.name}</h1></div>
    ${S.me.table ? '<p class="notice">Your open round is waiting. Take any seat to finish it.</p>' : ''}
    <a class="way" href="#${id}/${newTableId()}"><b>Start a public table</b>Others can jump in. Up to 5 players, with a chat.</a>
    <a class="btn quiet wide" href="#${id}/alone">Play alone</a>
    <h2>Join an open table</h2><div id="tables" aria-live="polite"><p>Looking for tables…</p></div></div>`;
  let last = '';
  const load = async () => {
    const r = await api('tables?game=' + id), el = $('#tables');
    if (!el || location.hash !== '#' + id) return;
    if (r.status === 401) { S.me = null; return show(); }
    const html = r.error ? `<p>${esc(r.error)}</p>` : (r.tables.map(t => tableCard(id, t, today())).join('') || `<p>${r.full ? '' : 'Nobody is at a public table right now. Start one and others can join you.'}</p>`)
      + (r.full ? `<p>${r.full === 1 ? '1 table is' : r.full + ' tables are'} full.</p>` : '');
    if (html !== last) el.innerHTML = last = html; // left alone when nothing changed, so a tap never misses
  };
  load();
  pickTimer = setInterval(() => { if (!document.hidden) load(); }, 4000);
}
/** The server's date, which is what the daily money belongs to. */
const today = () => new Date(Date.now() + S.skew).toISOString().slice(0, 10);

function room(id, seat) {
  const g = GAMES[id];
  S.game = id;
  S.seat = seat;
  top();
  view.innerHTML = `<div class="room">${S.party ? '<div id="party"></div>' : ''}<div id="game"></div></div>
    <dialog id="help" aria-labelledby="help-title"></dialog>${S.party ? '<dialog id="chat" aria-label="Players and chat"></dialog>' : ''}`;
  S.party?.mount();
  // The instructions lie over the table without touching it, so an open hand is just as it was.
  const help = $('#help');
  $('#top').onclick = e => { if (e.target.closest('#how')) { help.innerHTML = helpHtml(id, g.name); help.showModal(); help.querySelector('.hbody').scrollTop = 0; } };
  help.onclick = e => { if (e.target === help || e.target.closest('[data-close]')) help.close(); };
  const el = $('#game'), act = g.play(el, table);
  let fresh = false, moved = 0;
  el.onclick = async e => {
    const b = e.target.closest('button'), pinned = !!b?.closest('.betbar');
    if (!b || S.busy) return;
    if (b.dataset.chip) {
      if ($('#bet')) { setBet((fresh ? S.bet : 0) + +b.dataset.chip); fresh = true; }
      else { S.chip = +b.dataset.chip; for (const c of el.querySelectorAll('.chip')) { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); } }
      return;
    }
    if (b.dataset.bet) { fresh = true; return setBet({ half: S.bet / 2, double: S.bet * 2, max: table.max, clear: 0 }[b.dataset.bet]); }
    if (!b.dataset.a) return;
    // Hit appears where Deal was, so the second half of a double tap must not count as a move.
    if (pinned && Date.now() - moved < 350) return;
    S.busy = true;
    el.setAttribute('aria-busy', 'true');
    try { await act(b.dataset.a, b); } finally { S.busy = false; fresh = false; if (pinned && !['clear', 'repeat'].includes(b.dataset.a)) moved = Date.now(); el.removeAttribute('aria-busy'); if (S.next) table.commit(); }
  };
  el.onchange = e => { if (e.target.id === 'bet') { const v = parseFloat(e.target.value.replace(/[$,\s]/g, '')); setBet(Number.isFinite(v) ? v * 100 : S.bet); fresh = true; } };
  el.onkeydown = e => { if (e.target.id === 'bet' && e.key === 'Enter') { e.target.blur(); el.querySelector('[data-a=go]')?.click(); } };
}

function show() {
  if (S.next) { S.me = S.next; S.next = null; }
  S.game = null;
  top();
  const [id, seat, part] = location.hash.slice(1).split('/');
  clearInterval(pickTimer);
  const open = S.me && Object.hasOwn(GAMES, id) && !S.me.bust && (!S.me.table || S.me.table.game === id);
  const key = open && /^[0-9a-f]{8}$/.test(seat) ? id + '/' + seat : null;
  if (S.party && S.party.key !== key) { S.party.leave(); S.party = null; }
  if (!S.me) return welcome();
  if (id === 'avatar') return avatarPage(seat, part);
  if (id === 'bank') return bankPage();
  if (HILOW && id === 'remix') return remixPage(view, { api, toast, me: () => S.me, lost: () => { S.me = null; show(); } }, seat, part);
  if (open && window.casinoDemo) return room(id);
  if (open && !key && seat !== 'alone') return picker(id);
  if (open) {
    if (key) S.party ??= joinTable({
      key, me: () => S.me, today,
      async lost(why) {
        if (why) { $('dialog[open]')?.close(); toast(why); location.hash = id; return; }
        const r = await api('me'); // could not get in: find out whether we are still signed in
        if (r.status === 200) { S.me = r.me; if (!r.me || r.me.bust) show(); }
      },
    });
    return room(id, seat);
  }
  if (Object.hasOwn(GAMES, id) && S.me.table) toast('Finish your open round first.');
  lobby();
  loadBoard();
}
addEventListener('hashchange', () => {
  // The phone's Back button closes the instructions or the chat first, and stays at the table.
  const over = $('dialog[open]');
  if (over && S.game && !S.me?.bust) { over.close(); history.replaceState(null, '', S.at); return; }
  S.at = location.hash;
  show(); scrollTo(0, 0); });

S.at = location.hash;
const [first] = await Promise.all([api('me'), loadBoard()]);
S.me = first.me ?? null;
if (first.error) toast(first.error);
show();
