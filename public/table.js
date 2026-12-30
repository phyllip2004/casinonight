/* Shared tables: who is sitting there, and the chat. Bets never pass through here. */
import { avatarSvg } from './avatar.js';
import { usd } from './games.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = s => document.querySelector(s);
const SEATS = 5;
export const newTableId = () => [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('');

/** Everyone has $500 again once the day has turned, even if they have not played since. */
const money = (s, today) => (s.day === today ? s.balance : 50000);
/** Whole dollars, shortened when long, to fit under a face. */
const brief = c => (c >= 1e8 ? '$' + new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(c / 100) : usd(Math.floor(c / 100) * 100));

export const tableCard = (game, t, today, title = '') => `<div class="tcard">${title && `<h3>${title}</h3>`}<div class="tp">${t.seats.map(s => `<div>${avatarSvg(s.avatar)}<span>${esc(s.username)}</span><b>${usd(money(s, today))}</b></div>`).join('')}</div>
  <div class="tj"><span>${t.seats.length} of ${SEATS} seats taken</span><a class="btn go" href="#${game}/${t.id}">Join</a></div></div>`;

const BUBBLE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M4 2h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-5 4.5V14H4a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Z"/></svg>';
const MUTED = 'casino-muted';
const muted = new Set((() => { try { return JSON.parse(localStorage.getItem(MUTED)) ?? []; } catch { return []; } })());
const saveMuted = () => { try { localStorage.setItem(MUTED, JSON.stringify([...muted])); } catch { /* it lasts until the app closes */ } };

/**
 * Sits down at a shared table and stays connected until leave().
 * `lost(reason)` is called with a reason when the seat is gone for good, and without one when connecting fails.
 */
export function joinTable({ key, me, today, lost }) {
  const [game, id] = key.split('/');
  let ws, seats = [], lines = [], unread = 0, online = false, gone = false, tries = 0, timer, beat, waiting, away = false, heard = 0;

  function connect() {
    clearTimeout(timer);
    let met = false, fresh = true;
    const mine = (ws = new WebSocket(`${location.origin.replace('http', 'ws')}/api/table?game=${game}&table=${id}`));
    mine.onmessage = e => {
      if (mine !== ws || gone) return;
      clearTimeout(waiting);
      if (e.data === 'pong') return;
      met = online = true; tries = 0;
      const m = JSON.parse(e.data);
      if (m.chats) lines = m.chats;
      if (m.seats) {
        if (!fresh) {
          for (const s of m.seats) if (!seats.some(o => o.username === s.username)) note(s.username, 'sat down');
          for (const s of seats) if (!m.seats.some(o => o.username === s.username)) note(s.username, 'left');
        }
        fresh = false;
        seats = m.seats;
      }
      if (m.chat) {
        lines.push(m.chat);
        if (!$('#chat')?.open && m.chat.username !== me().username && !muted.has(m.chat.username)) unread++;
      }
      if (m.error && $('#chat .error')) $('#chat .error').textContent = m.error;
      lines = lines.slice(-60);
      draw();
    };
    mine.onclose = e => {
      if (mine !== ws || gone) return;
      clearTimeout(waiting);
      if (e.code === 4004) return end('That table is full. Pick another one.');
      if (e.code === 4005) return end('Chat is off for you, so you can only play alone.');
      if (e.code === 4001) return end('You took a seat somewhere else, so this one was given up.');
      online = false;
      draw();
      if (!met) lost();
      timer = setTimeout(connect, Math.min(15000, 500 * 2 ** tries++));
    };
  }
  const note = (username, what) => lines.push({ username, what });
  const end = why => { leave(); lost(why); };
  /** While the chat is scrolled out of sight, new messages show in the top bar instead of the name of the game. */
  const signal = () => {
    const b = $('#ping'), on = !gone && away && unread > 0 && !$('#chat')?.open;
    if (!b) return;
    b.parentElement.classList.toggle('pinged', on);
    b.innerHTML = on ? `${BUBBLE}${unread} new` : '';
    b.setAttribute('aria-label', on ? `Open the chat, ${unread} new` : '');
    b.onclick = open;
  };
  const open = () => { unread = 0; $('#chat').showModal(); fit(); draw(); const b = $('#chat .hbody'); b.scrollTop = b.scrollHeight; };
  const watch = new IntersectionObserver(([e]) => { away = !e.isIntersecting; signal(); }, { rootMargin: '-64px 0px 0px' });

  /** Pings, and starts over if nothing comes back: phones often lose a connection without noticing. */
  const ping = () => {
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.send('ping');
    clearTimeout(waiting);
    const checked = ws;
    waiting = setTimeout(() => { if (checked === ws && !gone) { ws.onclose({ code: 1006 }); checked.close(); } }, 8000);
  };
  const wake = () => {
    if (document.hidden) return;
    if (ws.readyState === WebSocket.OPEN) ping();
    else if (ws.readyState !== WebSocket.CONNECTING) { tries = 0; connect(); }
  };
  const fit = () => $('#chat')?.style.setProperty('--h', visualViewport.height - 24 + 'px');

  /** Our own money comes from the game, which holds a result back until it has been shown. */
  const list = () => seats.map(s => (s.username === me().username ? { ...me(), day: today() } : s));
  const shown = () => lines.filter(l => !muted.has(l.username));
  const line = l => (l.what ? `<i>${esc(l.username)} ${l.what}</i>` : `<b>${esc(l.username)}</b> ${esc(l.text)}`);

  function draw() {
    const el = $('#party');
    if (!el || gone) return;
    const all = list(), last = shown().slice(-2), news = unread > heard;
    heard = unread;
    el.innerHTML = `<button class="${news ? 'news' : ''}" id="open-chat" aria-label="Open the chat and players${unread ? `, ${unread} new` : ''}"><span class="seats">${Array.from({ length: SEATS }, (_, i) => all[i]
      ? `<span class="${all[i].username === me().username ? 'you' : ''}">${avatarSvg(all[i].avatar)}<span>${esc(all[i].username)}</span><b>${brief(money(all[i], today()))}</b></span>`
      : '<span class="empty"><i></i><span>Open</span></span>').join('')}</span>
      <span class="last"><span>${!online ? '<span>Connecting to the table…</span>' : last.length ? last.map(l => `<span>${line(l)}</span>`).join('') : '<span>Say hello to the table</span>'}</span><strong>${BUBBLE}Chat${unread ? `<em>${unread}</em>` : ''}</strong></span></button>`;
    $('#open-chat').onclick = open;
    watch.disconnect();
    watch.observe($('#party .last'));
    signal();
    const body = $('#chat .hbody'), low = body.scrollHeight - body.scrollTop - body.clientHeight < 60;
    $('#who').innerHTML = all.map(s => `<li>${avatarSvg(s.avatar)}<span>${esc(s.username)}</span><b>${usd(money(s, today()))}</b>${s.username === me().username ? '' : `<button class="btn quiet" data-mute="${esc(s.username)}" aria-pressed="${muted.has(s.username)}">${muted.has(s.username) ? 'Unmute' : 'Mute'}</button>`}</li>`).join('');
    $('#lines').innerHTML = shown().map(l => `<p class="${l.username === me().username && !l.what ? 'mine' : ''}">${line(l)}</p>`).join('') || '<p>No messages yet.</p>';
    $('#chat .btn.go').disabled = !online;
    if (low) body.scrollTop = body.scrollHeight;
  }

  /** Builds the chat into a freshly drawn room. */
  function mount() {
    const box = $('#chat');
    box.innerHTML = `<div class="htop"><h2>At this table</h2><button class="btn quiet" data-close>Close</button></div>
      <div class="hbody" tabindex="0"><ul id="who"></ul><h3>Chat</h3><div id="lines" role="log"></div></div>
      <form><p class="error" role="alert"></p><input id="say" aria-label="Message" placeholder="Message" maxlength="200" autocomplete="off" enterkeyhint="send"><button class="btn go">Send</button></form>`;
    box.onclick = e => {
      if (e.target === box || e.target.closest('[data-close]')) return box.close();
      const name = e.target.closest('[data-mute]')?.dataset.mute;
      if (name) { muted.has(name) ? muted.delete(name) : muted.add(name); saveMuted(); draw(); }
    };
    box.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const input = $('#say'), text = input.value.trim();
      $('#chat .error').textContent = '';
      if (!text || !online || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ say: text }));
      input.value = '';
      input.focus();
    };
    draw();
  }
  function leave() {
    gone = true;
    watch.disconnect();
    signal();
    clearTimeout(timer); clearTimeout(waiting); clearInterval(beat);
    document.removeEventListener('visibilitychange', wake);
    visualViewport.removeEventListener('resize', fit);
    ws.close(1000);
  }

  connect();
  beat = setInterval(ping, 30000);
  document.addEventListener('visibilitychange', wake);
  visualViewport.addEventListener('resize', fit);
  return { key, mount, draw, leave, ping: signal };
}
