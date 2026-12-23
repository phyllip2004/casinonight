/* Celebrations. Nothing here flashes: colours and light only drift or pulse, at well under three changes a second,
   because faster flashing can cause seizures. With reduced motion on, only still pictures and text are shown. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#ffc93c', '#ff5a4f', '#4ad8ff', '#8df0b6', '#ff8ae2', '#fff3d6'];

/** Counts a number up inside `el`. */
export function countUp(el, to, format, ms) {
  if (calm.matches) { el.textContent = format(to); return; }
  const start = performance.now();
  const step = now => {
    const k = Math.min(1, (now - start) / ms);
    el.textContent = format(k === 1 ? to : Math.round(to * (1 - (1 - k) ** 3) / 100) * 100);
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Throws coins and confetti out of a point on the screen. */
export function burst(x, y, amount, host = document.body) {
  if (calm.matches) return;
  const c = document.createElement('canvas'), g = c.getContext('2d'), k = Math.min(2, devicePixelRatio);
  c.className = 'confetti';
  c.width = innerWidth * k; c.height = innerHeight * k;
  host.append(c);
  const bits = Array.from({ length: amount }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 260 + Math.random() * 620;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 5 + Math.random() * 6, coin: i % 3 !== 0, color: COLORS[i % 6], spin: 3 + Math.random() * 6, t: Math.random() * 6 };
  });
  let last = performance.now();
  const began = last;
  const frame = now => {
    const dt = Math.min(.04, (now - last) / 1000), age = now - began;
    last = now;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.globalAlpha = Math.min(1, Math.max(0, (2600 - age) / 600));
    for (const b of bits) {
      b.vy += 1100 * dt; b.vx *= 1 - dt * .6; b.x += b.vx * dt; b.y += b.vy * dt; b.t += b.spin * dt;
      const w = Math.abs(Math.cos(b.t)) * b.r + 1;
      if (b.coin) {
        g.fillStyle = '#c98a12'; g.beginPath(); g.ellipse(b.x, b.y + 1.5, w, b.r, 0, 0, 7); g.fill();
        g.fillStyle = '#ffd24d'; g.beginPath(); g.ellipse(b.x, b.y, w, b.r, 0, 0, 7); g.fill();
      } else { g.fillStyle = b.color; g.fillRect(b.x - w / 2, b.y - b.r / 2, w, b.r); }
    }
    if (age < 2600 && c.isConnected) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

/** Takes over the screen for a big moment. Resolves when it is over or tapped away. */
export function celebrate({ title, amount, format, note = '', grand = false, theme = 'classic' }) {
  return new Promise(done => {
    const el = document.createElement('div');
    el.className = `party ${theme}` + (grand ? ' grand' : '');
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="rays"></div><div class="glow"></div><div class="big"><b></b><strong></strong><span></span></div>';
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = note;
    document.body.append(el);
    const n = el.querySelector('strong');
    countUp(n, amount, format, grand ? 1500 : 1000);
    const throwIt = () => burst(innerWidth / 2, innerHeight * .55, grand ? 130 : 80, el);
    throwIt();
    const again = grand ? setTimeout(throwIt, 1100) : 0;
    const close = () => { clearTimeout(again); clearTimeout(over); removeEventListener('hashchange', close); el.remove(); done(); };
    const over = setTimeout(close, grand ? 3600 : 2600);
    addEventListener('hashchange', close);
    el.onclick = close;
  });
}
