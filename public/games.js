/* One function per game. Each draws itself into `el` and talks to the server through `t`:
   t.send(move)   play a move, returns { round, me } or null if it was refused
   t.commit()     show the new balance once the result has been revealed
   t.bets(label)  the shared chip and amount controls */
import { REDS, card, die, wheel, wheelAngle } from './art.js';
import { REWARDS, SLOT_NAMES, SLOT_PAYS } from './pays.js';
import { THEMES, look, setTheme, slotSymbol, theme } from './themes.js';
import { nowPlaying } from './remix.js';
import { burst, celebrate, countUp } from './fx.js';

export const usd = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));
const cards = (list, opt = () => ({}), cls = '') => `<div class="cards ${cls}">${list.map((c, i) => card(c, opt(c, i))).join('')}</div>`;
const say = (kind, big, small = '') => `<div class="say ${kind}" role="status"><b>${big}</b>${small ? `<span>${small}</span>` : ''}</div>`;
const result = (r, small) => (r.net > 0 ? say('win', `You win ${usd(r.net)}`, small) : r.net < 0 ? say('lose', `You lose ${usd(-r.net)}`, small) : say('', 'Your money back', small));
const acts = list => `<div class="controls"><div class="acts">${list.map(([a, label, off]) => `<button class="btn ${a === list[0][0] ? 'go' : ''}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`).join('')}</div></div>`;
const TITLE = { win: 'Win', lose: 'Lose', push: 'Push', bust: 'Bust', blackjack: 'Blackjack' };

export function blackjack(el, t) {
  const value = c => Math.min((c % 13) + 2, c % 13 === 12 ? 11 : 10);
  let seen = 0;
  const draw = round => {
    const s = t.me().table, live = !!s;
    const dealer = live ? [s.up, null] : round?.dealer ?? [];
    const hands = live ? s.hands : round?.hands ?? [];
    const h = live && s.hands[s.active], money = t.me().balance;
    // Only cards not on the table a moment ago are dealt with movement.
    const total = hands.reduce((n, x) => n + x.cards.length, 0), fresh = total !== seen;
    seen = total;
    el.innerHTML = `<div class="felt">` + (hands.length ? `
      <div class="seat"><p>Dealer${round ? `, ${round.dealerTotal}` : ''}</p>${cards(dealer, (_, i) => ({ delay: round ? Math.max(0, i - 1) * .25 : i * .12 + .06 }))}</div>
      ${round ? result(round, hands.length === 1 ? TITLE[hands[0].outcome] : '') : say('', `${h.soft ? 'Soft ' : ''}${h.total}`, 'Dealer stands on 17')}
      <div class="hands ${hands.length > 1 ? 'many' : ''}">${hands.map((x, i) => `<div class="seat ${live && hands.length > 1 && i === s.active ? 'on' : ''}">
        ${cards(x.cards, (_, j) => (fresh && j >= x.cards.length - (x.cards.length === 2 ? 2 : 1) ? { delay: .01 + (x.cards.length === 2 ? j * .12 : 0) } : { cls: 'still' }))}
        <p>${live ? '' : TITLE[x.outcome] + ', '}${x.total}, bet ${usd(x.bet)}</p></div>`).join('')}</div>`
      : `${cards([12, 24])}${say('', 'Beat the dealer to 21', 'Blackjack pays 3 to 2')}`) + '</div>' +
      (live ? acts([['hit', 'Hit'], ['stand', 'Stand'],
        ['double', 'Double', h.cards.length !== 2 || money < h.bet],
        ...(h.cards.length === 2 && value(h.cards[0]) === value(h.cards[1]) && hands.length < 4 ? [['split', 'Split', money < h.bet]] : [])]) : t.bets('Deal'));
  };
  draw();
  return async a => {
    const r = await t.send(a === 'go' ? { action: 'deal', bet: t.bet() } : { action: a });
    if (!r) return;
    draw(r.round);
    if (r.round) await wait(300 + r.round.dealer.length * 200);
    t.commit();
  };
}

export function holdem(el, t) {
  const draw = r => {
    const s = t.me().table, best = new Set(r?.best);
    const mark = c => (best.size && r.outcome !== 'lose' ? { cls: best.has(c) ? 'hot' : 'dim' } : {});
    const text = r && { fold: 'You folded', win: `Your ${r.hand?.toLowerCase()} beats ${r.dealerHand?.toLowerCase()}`, lose: `Dealer has ${r.dealerHand?.toLowerCase()}`, push: 'Same hand, bets returned', noqualify: 'Dealer needs a pair of fours to play. Ante pays, call returned' }[r.outcome];
    const player = s?.player ?? r?.player, board = s ? [...s.flop, null, null] : r?.board;
    el.innerHTML = `<div class="felt">` + (player ? `
      <div class="seat"><p>Dealer</p>${cards(r ? r.dealer : [null, null])}</div>
      ${cards(board, (c, i) => (r && i < 3 ? { ...mark(c), cls: (mark(c).cls ?? '') + ' still' } : { ...mark(c), delay: i * .08 }), 'five')}
      ${r ? result(r, text) : say('', s.hand, `Ante ${usd(s.ante)}`)}
      <div class="seat"><p>You</p>${cards(player, c => (r ? { ...mark(c), cls: (mark(c).cls ?? '') + ' still' } : {}))}</div>`
      : `${cards([9, 22, 35])}${say('', "Texas hold'em against the dealer", 'Bet an ante, see the flop, then call or fold')}`) + '</div>' +
      (s ? acts([['call', `Call ${usd(s.ante * 2)}`], ['fold', 'Fold']]) : t.bets('Deal', 3));
  };
  draw();
  return async a => {
    const r = await t.send(a === 'go' ? { action: 'deal', bet: t.bet() } : { action: a });
    if (!r) return;
    draw(r.round);
    if (r.round) await wait(700);
    t.commit();
  };
}

export function videopoker(el, t) {
  const PAYS = [['Royal flush', 800], ['Straight flush', 50], ['Four of a kind', 25], ['Full house', 9], ['Flush', 6], ['Straight', 4], ['Three of a kind', 3], ['Two pair', 2], ['Jacks or better', 1]];
  let hold = new Set();
  const draw = (r, moved = true) => {
    const s = t.me().table, list = s?.cards ?? r?.cards ?? [8, 9, 10, 11, 12].map(x => x + 13);
    el.innerHTML = `<div class="felt"><div class="pays">${PAYS.map(([n, p]) => `<div class="${r?.mult && r.hand === n ? 'hit' : ''}"><span>${n}</span><b>${p}x</b></div>`).join('')}</div>
      <div class="cards vp">${list.map((c, i) => {
        const kept = hold.has(i), still = !moved || (r && kept);
        const opt = { cls: still ? 'still' : '', delay: still ? 0 : i * .07 };
        return card(c, s ? { ...opt, tag: 'button', attrs: `data-a="hold" data-i="${i}" aria-pressed="${kept}"`, cls: opt.cls + (kept ? ' hot' : ''), inner: kept ? '<span class="held">Hold</span>' : '' } : opt);
      }).join('')}</div>
      ${r ? result(r, r.hand) : s ? say('', 'Tap the cards to hold', 'The rest are replaced once') : say('', 'Jacks or better', 'Five cards, one draw')}</div>` +
      (s ? acts([['draw', 'Draw']]) : t.bets('Deal'));
  };
  draw();
  return async (a, b) => {
    if (a === 'hold') {
      const i = +b.dataset.i;
      hold.has(i) ? hold.delete(i) : hold.add(i);
      draw(null, false);
      el.querySelector(`[data-i="${i}"]`).focus();
      return;
    }
    if (a === 'go') hold = new Set();
    const r = await t.send(a === 'go' ? { action: 'deal', bet: t.bet() } : { action: 'draw', hold: [...hold] });
    if (!r) return;
    draw(r.round);
    if (r.round) await wait(500);
    t.commit();
  };
}

let size = 3; // the machine last played, kept while the app is open

function rewardBar(spins) {
  const i = REWARDS.findIndex(([at]) => at > spins), [at, amount] = REWARDS[i] ?? [], from = i > 0 ? REWARDS[i - 1][0] : 0;
  const text = !at ? 'All daily rewards collected. More after the reset.' : at === 1 ? `Your first spin today pays a <b>${usd(amount)} bonus</b>`
    : `<b>${usd(amount)} reward</b> in ${at - spins} ${at - spins === 1 ? 'spin' : 'spins'}`;
  return `<div class="reward ${at === 1 ? 'first' : ''}"><p>${text}</p><div class="meter"><i style="width:${at ? Math.max(4, (spins - from) / (at - from) * 100) : 100}%"></i></div>
    <div class="steps">${REWARDS.map(([n, a]) => `<span class="${n <= spins ? 'got' : n === at ? 'next' : ''}">${usd(a)}</span>`).join('')}</div></div>`;
}

/** Inside Hi-Low the machine has no choices of its own. They are the pieces that remixes are made of. */
const HILOW = globalThis.document?.documentElement.dataset.hilow;
const slotChoices = () => HILOW ? `<div class="mixed"><span>${nowPlaying()}</span><button class="btn" data-a="remixes">Remixes</button></div>`
  : `<div class="sizes" role="group" aria-label="Machine">${[3, 5].map(n => `<button class="spot ${n === size ? 'on' : ''}" aria-pressed="${n === size}" data-a="size" data-n="${n}">${n} x ${n}</button>`).join('')}</div>
      <div class="themes" role="group" aria-label="Theme">${Object.entries(THEMES).map(([id, x]) => `<button class="spot ${id === theme() ? 'on' : ''}" aria-pressed="${id === theme()}" data-a="theme" data-theme="${id}">${slotSymbol('seven', id)}${x.name}</button>`).join('')}</div>`;

export function slots(el, t) {
  if (HILOW) size = look().size === '5x5' ? 5 : 3;
  const pick = () => SLOT_NAMES[Math.floor(Math.random() * 8)];
  const column = (grid, c) => Array.from({ length: size }, (_, r) => grid[r * size + c]);
  const cells = list => list.map(s => `<div class="cell">${slotSymbol(s)}</div>`).join('');
  let shown;
  const pays = () => (size === 3
    ? `<div class="pays">${SLOT_NAMES.map((n, i) => `<div>${slotSymbol(n)}<span>Three</span><b>${SLOT_PAYS[3][i][0]}x</b></div>`).join('')}</div>`
    : `<table class="pay5"><thead><tr><th scope="col">In a row</th><th scope="col">3</th><th scope="col">4</th><th scope="col">5</th></tr></thead><tbody>${SLOT_NAMES.map((n, i) => `<tr><th scope="row">${slotSymbol(n)}</th>${SLOT_PAYS[5][i].map(p => `<td>${p.toLocaleString('en-US')}x</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  const draw = () => {
    shown ??= Array.from({ length: size * size }, pick);
    el.innerHTML = `<div class="felt slots ${look().scene}"><div class="scene" aria-hidden="true">${THEMES[look().scene].scene}</div><div id="reward">${rewardBar(t.me().spins ?? 0)}</div>
      ${slotChoices()}
      <div class="machine ${look().machine}" data-top><div class="reels" style="--n:${size}">${Array.from({ length: size }, (_, c) => `<div class="reel"><div>${cells(column(shown, c))}</div></div>`).join('')}<svg class="lines" viewBox="0 0 ${size} ${size}" aria-hidden="true"></svg></div></div>
      <div id="out">${say('', 'Match 3 in any line', 'Rows, columns and both diagonals count')}</div></div>${t.bets('Spin')}<div class="felt list slots ${look().scene}">${pays()}</div>`;
  };
  draw();
  return async (a, b) => {
    if (a === 'size') { size = +b.dataset.n; shown = null; draw(); el.querySelector(`[data-n="${size}"]`).focus({ preventScroll: true }); return; }
    if (a === 'theme') { setTheme(b.dataset.theme); draw(); el.querySelector(`[data-theme=${theme()}]`).focus({ preventScroll: true }); return; }
    if (a === 'remixes') { location.hash = 'remix'; return; }
    const bet = t.bet(), r = await t.send({ bet, size });
    if (!r) return;
    const { grid, wins, mult, won, reward, spins } = r.round, $ = s => el.querySelector(s), machine = $('.machine');
    const sizes = [...el.querySelectorAll('.sizes button, .themes button, .mixed button')];
    sizes.forEach(x => (x.disabled = true));
    $('.lines').innerHTML = '';
    const cased = 'machine ' + look().machine;
    machine.className = cased + ' spin';
    $('#out').innerHTML = say('', 'Good luck');
    await Promise.all([...el.querySelectorAll('.reel')].map(async (reel, c) => {
      const list = [...column(grid, c), ...Array.from({ length: 12 + c * 5 }, pick), ...column(shown, c)];
      reel.innerHTML = `<div>${cells(list)}</div>`;
      if (!calm.matches) await reel.firstChild.animate([{ transform: `translateY(${-(list.length - size) / list.length * 100}%)` }, { transform: 'none' }],
        { duration: 750 + c * (size === 3 ? 380 : 230), easing: 'cubic-bezier(.2,.6,.2,1.04)' }).finished;
      reel.innerHTML = `<div>${cells(column(grid, c))}</div>`;
    }));
    shown = grid;
    // Only a real gain is celebrated. Getting the bet back, or part of a loss, is not dressed up as a win.
    const gain = won - bet, hot = new Set(wins.flatMap(w => w.cells));
    machine.className = `${cased} ${gain > 0 ? 'won' : ''} ${hot.size ? 'show' : ''}`;
    el.querySelectorAll('.reel').forEach((reel, c) => reel.querySelectorAll('.cell').forEach((x, row) => x.classList.toggle('hit', hot.has(row * size + c))));
    const mid = i => `${i % size + .5} ${Math.floor(i / size) + .5}`;
    $('.lines').innerHTML = wins.map((w, i) => `<path pathLength="1" style="--i:${i}" d="M${mid(w.cells[0])}L${mid(w.cells.at(-1))}"/>`).join('');
    $('#out').innerHTML = result({ net: gain }, wins.length ? `${wins.length === 1 ? '1 line pays' : wins.length + ' lines pay'} ${mult.toLocaleString('en-US')}x` : '');
    if (gain > 0) {
      const m = machine.getBoundingClientRect();
      countUp($('#out b'), gain, c => 'You win ' + usd(c), 700);
      burst(m.left + m.width / 2, m.top + m.height / 2, Math.min(70, 14 + mult * 4));
      if (mult >= 10) { await wait(700); await celebrate({ theme: look().win, title: mult >= 100 ? 'Jackpot' : mult >= 30 ? 'Huge win' : 'Big win', amount: won, format: usd, note: `${mult.toLocaleString('en-US')}x your bet`, grand: mult >= 30 }); }
    }
    if (reward) {
      if (gain > 0 || spins === 1) await wait(500);
      await celebrate({ theme: look().win, title: spins === 1 ? 'Daily bonus' : 'Daily reward', amount: reward, format: usd, note: spins === 1 ? 'Everyone gets this on their first spin of the day' : `For ${spins} spins today`, grand: spins === 1 });
    }
    if (!el.isConnected || !$('#reward')) return;
    $('#reward').innerHTML = rewardBar(spins);
    sizes.forEach(x => (x.disabled = false));
    t.commit();
  };
}

/* Shared by roulette and craps: tap a chip, then tap spots to place it. */
function layout(t) {
  let placed = {}, last = null;
  return {
    get: () => placed,
    set: v => { placed = v; },
    total: () => Object.values(placed).reduce((a, b) => a + b, 0),
    add(key, max = Infinity) {
      const room = Math.min(t.me().balance - this.total(), max - (placed[key] ?? 0));
      const put = Math.min(t.chip(), room);
      if (put < 100 && !placed[key]) return t.toast(room < 100 ? 'You have nothing left to bet there.' : 'The minimum bet is $1.');
      if (put > 0) placed[key] = (placed[key] ?? 0) + put;
    },
    clear() { placed = {}; },
    remember() { last = { ...placed }; },
    repeat() { if (last) placed = Object.values(last).reduce((a, b) => a + b, 0) <= t.me().balance ? { ...last } : placed; },
    canRepeat: () => !!last,
    tag: key => (placed[key] ? `<em>${usd(placed[key])}</em>` : ''),
  };
}
const layoutBar = (t, l, label, can) => `<div class="controls">${t.chips()}<div class="acts"><button class="btn go" data-a="go" ${can ? '' : 'disabled'}>${label}${l.total() ? ` ${usd(l.total())}` : ''}</button>
  <button class="btn" data-a="clear" ${l.total() ? '' : 'disabled'}>Clear bet</button>${l.canRepeat() ? '<button class="btn" data-a="repeat">Repeat</button>' : ''}</div></div>`;

export function roulette(el, t) {
  const l = layout(t);
  let angle = 0, ball = null, won = new Set();
  const spot = (key, label, cls = '', style = '') => `<button class="spot ${cls} ${won.has(key) ? 'won' : ''}" style="${style}" data-a="spot" data-k="${key}">${label}${l.tag(key)}</button>`;
  el.innerHTML = `<div class="felt"><div class="wheelbox">${wheel()}</div><div id="out">${say('', 'Place your bets', 'Pick a chip, then tap the table')}</div><div id="tbl"></div></div><div id="bar" class="dock"></div>`;
  const $ = s => el.querySelector(s);
  const draw = () => {
    $('#tbl').innerHTML = `<div class="rt">${spot('number:0', '0', 'zero')}${Array.from({ length: 36 }, (_, i) => i + 1).map(n => spot('number:' + n, n, 'n' + (REDS.has(n) ? ' red' : ''), `--n:${Math.ceil(n / 3)};--m:${(n - 1) % 3 + 1}`)).join('')}
      ${[1, 2, 3].map(v => spot('dozen:' + v, ['1st 12', '2nd 12', '3rd 12'][v - 1], 'dz', `--v:${v}`) + spot('column:' + v, '2 to 1', 'co', `--v:${v}`)).join('')}</div>
      <div class="outside">${[['low', '1 to 18'], ['even', 'Even'], ['red', 'Red'], ['black', 'Black'], ['odd', 'Odd'], ['high', '19 to 36']].map(([k, n]) => spot(k + ':0', n, k)).join('')}</div>`;
    $('#bar').innerHTML = layoutBar(t, l, 'Spin', l.total());
  };
  draw();
  return async (a, b) => {
    if (a !== 'go') {
      won = new Set();
      if (a === 'spot') l.add(b.dataset.k);
      if (a === 'clear') l.clear();
      if (a === 'repeat') l.repeat();
      const k = b.dataset.k;
      draw();
      (k ? el.querySelector(`[data-k="${k}"]`) : $('[data-a=go]')).focus({ preventScroll: true });
      return;
    }
    const r = await t.send({ bets: Object.entries(l.get()).map(([k, amount]) => ({ on: k.split(':')[0], value: +k.split(':')[1], amount })) });
    if (!r) return;
    const { number, color, wins } = r.round;
    $('#out').innerHTML = say('', 'No more bets');
    $('.wheelbox').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
    angle += 1440 - ((angle + wheelAngle(number)) % 360 + 360) % 360;
    $('.wheel').style.transform = `rotate(${angle}deg)`;
    await wait(3700);
    won = new Set([...wins.map(w => `${w.on}:${w.value}`), 'number:' + number]);
    l.remember(); l.clear();
    $('#out').innerHTML = result(r.round, `${number} ${color}`);
    t.commit();
    draw();
  };
}

export function craps(el, t) {
  const l = layout(t);
  let dice = [3, 4], out = say('', 'Come-out roll', 'Pick a chip, then tap a bet'), won = new Set();
  const draw = rolling => {
    const s = t.me().table;
    const spot = (k, name, note, cls = '', off = false) => `<button class="spot ${cls} ${won.has(k) ? 'won' : ''}" data-a="spot" data-k="${k}" ${off ? 'disabled' : ''}>${name}<small>${note}</small>${s && s.line === k ? `<em>${usd(s.bet)}</em>` : k === 'odds' && s?.odds ? `<em>${usd(s.odds + (l.get().odds ?? 0))}</em>` : l.tag(k)}</button>`;
    el.innerHTML = `<div class="felt"><div class="dice ${rolling ? 'roll' : ''}">${dice.map(die).join('')}</div>
      <p class="puck">${s?.point ? `Point is <b>${s.point}</b>` : 'No point set'}</p>${out}
      <div class="craps">${spot('pass', 'Pass line', 'Pays 1 to 1', 'w', !!s)}${spot('dont', "Don't pass", 'Pays 1 to 1', 'w', !!s)}
      ${spot('odds', 'Odds on the point', s?.point ? `No house edge, up to ${usd(s.bet * 3)}` : 'Opens once a point is set', 'f', !s?.point || s.odds >= s.bet * 3)}
      ${spot('field', 'Field: 2, 3, 4, 9, 10, 11, 12', '1 to 1. Pays 2 to 1 on 2, 3 to 1 on 12', 'f')}
      ${spot('seven', 'Any 7', '4 to 1')}${spot('craps', 'Any craps', '7 to 1')}${spot('yo', 'Eleven', '15 to 1')}</div></div>` + layoutBar(t, l, 'Roll', l.total() || s);
  };
  draw();
  return async (a, b) => {
    const s = t.me().table;
    if (a !== 'go') {
      won = new Set();
      const k = b.dataset.k;
      if (a === 'spot') {
        if (k === 'pass') delete l.get().dont;
        if (k === 'dont') delete l.get().pass;
        l.add(k, k === 'odds' ? s.bet * 3 - s.odds : Infinity);
      }
      if (a === 'clear') l.clear();
      if (a === 'repeat') { l.repeat(); for (const x of s ? ['pass', 'dont'] : ['odds']) delete l.get()[x]; if (!s?.point) delete l.get().odds; }
      draw();
      el.querySelector(k ? `[data-k="${k}"]` : '[data-a=go]')?.focus({ preventScroll: true });
      return;
    }
    const r = await t.send({ action: 'roll', bets: l.get() });
    if (!r) return;
    const { round } = r, n = round.dice[0] + round.dice[1], point = r.me.table?.point;
    if (l.total()) l.remember();
    l.clear();
    dice = round.dice; won = new Set(); out = say('', 'Rolling');
    draw(true);
    el.querySelector('.dice').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
    await wait(750);
    won = new Set(round.wins);
    const next = point ? `Now roll ${point} before 7 ${r.me.table.line === 'pass' ? 'to win' : 'and you lose'}` : '';
    out = round.staked ? result(round, [`Rolled ${n}`, next].filter(Boolean).join('. ')) : say('', `Rolled ${n}`, next);
    t.commit();
    draw();
  };
}

export function baccarat(el, t) {
  let on = 'player';
  const draw = r => {
    const side = (name, i) => `<div class="seat"><p>${name[0].toUpperCase() + name.slice(1)}${r ? `, ${r.totals[i]}` : ''}</p>${cards(r ? r[name] : [null, null], (_, j) => ({ delay: r ? (j * 2 + i) * .22 : 0 }))}</div>`;
    el.innerHTML = `<div class="felt"><div class="duo">${side('player', 0)}${side('banker', 1)}</div><div id="out">${r ? say('', 'Dealing') : say('', 'Closest to nine wins', 'Pick a side')}</div>
      <div class="bac">${[['player', 'Player', '1 to 1'], ['tie', 'Tie', '8 to 1'], ['banker', 'Banker', '0.95 to 1']].map(([k, n, p]) => `<button class="spot ${on === k ? 'on' : ''}" aria-pressed="${on === k}" data-a="side" data-k="${k}">${n}<small>${p}</small></button>`).join('')}</div></div>${t.bets('Deal')}`;
  };
  draw();
  return async (a, b) => {
    if (a === 'side') { on = b.dataset.k; draw(); el.querySelector(`[data-k=${on}]`).focus(); return; }
    const r = await t.send({ on, bet: t.bet() });
    if (!r) return;
    draw(r.round);
    await wait(r.round.player.length + r.round.banker.length > 4 ? 1500 : 1000);
    el.querySelector('#out').innerHTML = result(r.round, r.round.winner === 'tie' ? 'Tie' : `${r.round.winner[0].toUpperCase() + r.round.winner.slice(1)} wins`);
    t.commit();
  };
}

export function plinko(el, t) {
  const half = { low: [10, 3, 1.6, 1.4, 1.1, 1, .5], medium: [33, 11, 4, 2, 1.1, .6, .3], high: [170, 24, 8.1, 2, .7, .2, .2] };
  let risk = 'medium';
  const X = (row, i) => 260 + (i - row / 2) * 38, Y = row => 30 + row * 31;
  const color = m => (m >= 10 ? '#e23b34' : m >= 2 ? '#e0701f' : m >= 1 ? '#b98a12' : '#2f6fd6');
  const draw = (out = say('', 'Drop the ball', 'The edges pay the most')) => {
    const mults = [...half[risk], ...half[risk].slice(0, -1).reverse()];
    el.innerHTML = `<div class="felt"><svg class="plinko" viewBox="0 0 520 450" role="img" aria-label="Plinko board">
      ${Array.from({ length: 12 }, (_, r) => Array.from({ length: r + 2 }, (_, i) => `<circle cx="${X(r + 1, i)}" cy="${Y(r + 1)}" r="5" fill="#fff3d6"/>`).join('')).join('')}
      ${mults.map((m, i) => `<g data-s="${i}"><rect x="${X(12, i) - 17.5}" y="412" width="35" height="34" rx="6" fill="${color(m)}"/><text x="${X(12, i)}" y="434" text-anchor="middle" font-size="${m >= 100 ? 14 : 15}" font-weight="800" fill="#fff">${m}</text></g>`).join('')}
      <circle id="ball" cx="260" cy="14" r="11" fill="#ffc93c" stroke="#8a5a08" stroke-width="2"/></svg><div id="out">${out}</div>
      <div class="bac">${Object.keys(half).map(k => `<button class="spot ${risk === k ? 'on' : ''}" aria-pressed="${risk === k}" data-a="risk" data-k="${k}">${k[0].toUpperCase() + k.slice(1)} risk<small>Up to ${half[k][0]}x</small></button>`).join('')}</div></div>${t.bets('Drop')}`;
  };
  draw();
  return async (a, b) => {
    if (a === 'risk') { risk = b.dataset.k; draw(); el.querySelector(`[data-k=${risk}]`).focus(); return; }
    const r = await t.send({ risk, bet: t.bet() });
    if (!r) return;
    draw(say('', 'Dropping'));
    el.querySelector('.plinko').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    // The ball visits the gap above each row's pegs, then falls left or right as the server decided.
    let i = 0;
    const pts = [[260, 14], ...r.round.path.map((p, row) => [X(row, i) , Y(row + 1) - 17, i += p])].map(p => [p[0], p[1]]);
    pts.push([X(12, r.round.slot), 404]);
    const ball = el.querySelector('#ball');
    if (!calm.matches) await ball.animate(pts.map(([x, y]) => ({ transform: `translate(${x - 260}px, ${y - 14}px)`, easing: 'cubic-bezier(.5,0,.9,.6)' })), { duration: 1900 }).finished;
    ball.setAttribute('cx', pts.at(-1)[0]); ball.setAttribute('cy', 404);
    el.querySelector(`[data-s="${r.round.slot}"] rect`).setAttribute('stroke', '#fff');
    el.querySelector(`[data-s="${r.round.slot}"] rect`).setAttribute('stroke-width', 3);
    el.querySelector('#out').innerHTML = result(r.round, `Pays ${r.round.mult}x`);
    t.commit();
  };
}

export const GAMES = {
  blackjack: { name: 'Blackjack', blurb: 'Beat the dealer to 21', color: '#b3261f', play: blackjack },
  holdem: { name: "Texas hold'em", blurb: 'You against the dealer', color: '#1f5fae', play: holdem },
  videopoker: { name: 'Video poker', blurb: 'Jacks or better', color: '#ffc93c', dark: true, play: videopoker },
  craps: { name: 'Craps', blurb: 'Roll the dice', color: '#0a3f7a', play: craps },
  roulette: { name: 'Roulette', blurb: 'Single zero wheel', color: '#f1dfb4', dark: true, play: roulette },
  slots: { name: 'Slots', blurb: '$100 bonus on your first spin', color: '#e8752a', play: slots },
  baccarat: { name: 'Baccarat', blurb: 'Closest to nine', color: '#6d1a36', play: baccarat },
  plinko: { name: 'Plinko', blurb: 'Up to 170x your bet', color: '#1b2622', play: plinko },
};
