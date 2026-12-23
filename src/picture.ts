/** Draws the winner picture as a PNG, using only what Workers provide. */
import { avatarShapes } from '../public/avatar.js';
import { START } from './engine/index.ts';
import { GLYPHS } from './glyphs.ts';
import { money } from './util.ts';
import { type Result, dateText } from './x.ts';

const LINES = 4; // sample lines per pixel row, for smooth edges

/** Turns a path (absolute M, L, Q, C, Z) into straight edges, scaled and moved into place. */
function edges(path: string, scale: number, dx: number, dy: number): number[][] {
  const out: number[][] = [];
  let x = 0, y = 0, sx = 0, sy = 0;
  const line = (nx: number, ny: number) => { if (ny !== y) out.push([x, y, nx, ny]); x = nx; y = ny; };
  for (const [, op, args] of path.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = (args.match(/-?[\d.]+/g) ?? []).map((s, i) => Number(s) * scale + (i % 2 ? dy : dx));
    if (op === 'M') { line(sx, sy); [x, y] = [sx, sy] = [v[0], v[1]]; }
    else if (op === 'L') line(v[0], v[1]);
    else if (op === 'Z') line(sx, sy);
    else {
      const [x0, y0] = [x, y], cubic = op === 'C';
      const steps = Math.max(4, Math.ceil(Math.sqrt(Math.abs(v.at(-2)! - x0) + Math.abs(v.at(-1)! - y0)) * 1.2));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        const at = (p0: number, k: number) => cubic
          ? u * u * u * p0 + 3 * u * u * t * v[k] + 3 * u * t * t * v[k + 2] + t * t * t * v[k + 4]
          : u * u * p0 + 2 * u * t * v[k] + t * t * v[k + 2];
        line(at(x0, 0), at(y0, 1));
      }
    }
  }
  line(sx, sy);
  return out;
}

class Canvas {
  px: Uint8Array;
  constructor(public w: number, public h: number) { this.px = new Uint8Array(w * h * 3); }

  /** Fills a path. `clip` limits it to a circle [x, y, radius]. */
  fill(color: string, path: string, scale = 1, dx = 0, dy = 0, clip?: number[]) {
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    const alpha = color.length > 7 ? parseInt(color.slice(7), 16) / 255 : 1;
    const list = edges(path, scale, dx, dy);
    let top = this.h, bottom = 0;
    for (const e of list) { top = Math.min(top, e[1], e[3]); bottom = Math.max(bottom, e[1], e[3]); }
    const cover = new Float32Array(this.w + 1);
    for (let row = Math.max(0, Math.floor(top)); row < Math.min(this.h, Math.ceil(bottom)); row++) {
      cover.fill(0);
      for (let s = 0; s < LINES; s++) {
        const y = row + (s + .5) / LINES;
        const hits: [number, number][] = [];
        for (const [x0, y0, x1, y1] of list) if (y0 <= y !== y1 <= y) hits.push([x0 + (y - y0) / (y1 - y0) * (x1 - x0), y1 > y0 ? 1 : -1]);
        hits.sort((a, b) => a[0] - b[0]);
        let lo = 0, hi = this.w;
        if (clip) { const r = Math.sqrt(Math.max(0, clip[2] ** 2 - (y - clip[1]) ** 2)); [lo, hi] = [clip[0] - r, clip[0] + r]; }
        for (let i = 0, wind = 0; i < hits.length - 1; i++) {
          wind += hits[i][1];
          if (!wind) continue;
          const a = Math.max(lo, hits[i][0], 0), b = Math.min(hi, hits[i + 1][0], this.w);
          for (let x = Math.floor(a); x < b; x++) cover[x] += Math.min(b, x + 1) - Math.max(a, x);
        }
      }
      for (let x = 0, p = row * this.w * 3; x < this.w; x++, p += 3) {
        if (!cover[x]) continue;
        const k = Math.min(1, cover[x] / LINES) * alpha;
        for (let c = 0; c < 3; c++) this.px[p + c] = Math.round(this.px[p + c] + (rgb[c] - this.px[p + c]) * k);
      }
    }
  }

  /** Writes text from the left, shrinking it if it is wider than `max`. Returns nothing. */
  text(s: string, x: number, y: number, size: number, color: string, max: number) {
    const glyphs = [...s.toUpperCase()].map(c => GLYPHS[c] ?? GLYPHS[' ']);
    const width = glyphs.reduce((t, g) => t + g[0], 0);
    const scale = Math.min(size, max / width * 1000) / 1000;
    for (const [w, path] of glyphs) { this.fill(color, path, scale, x, y); x += w * scale; }
  }

  async png(): Promise<Uint8Array> {
    const raw = new Uint8Array(this.h * (this.w * 3 + 1));
    for (let y = 0; y < this.h; y++) raw.set(this.px.subarray(y * this.w * 3, (y + 1) * this.w * 3), y * (this.w * 3 + 1) + 1);
    const packed = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const head = new Uint8Array(13), view = new DataView(head.buffer);
    view.setUint32(0, this.w); view.setUint32(4, this.h);
    head.set([8, 2], 8); // 8 bits per channel, RGB
    const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', packed), chunk('IEND', new Uint8Array())];
    const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(data.length + 12), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set([...type].map(c => c.charCodeAt(0)), 4);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (const b of out.subarray(4, data.length + 8)) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8);
  view.setUint32(data.length + 8, ~crc >>> 0);
  return out;
}

const circle = (x: number, y: number, r: number) => {
  const k = r * .5523;
  return `M${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}Z`;
};

/** The 1200 by 675 picture that goes with the daily post. `title` replaces the line above the name. */
export function winnerPicture(r: Result & { avatar: string }, title?: string): Promise<Uint8Array> {
  const c = new Canvas(1200, 675), profit = r.balance - START, won = profit > 0;
  c.fill('#0d6b4f', 'M0 0L1200 0L1200 675L0 675Z');
  c.fill('#094a38', 'M0 575L1200 575L1200 675L0 675Z');
  // A casino chip frames the avatar.
  const [x, y] = [315, 330];
  c.fill('#0000003a', circle(x, y + 14, 268));
  c.fill('#e23b34', circle(x, y, 268));
  for (let i = 0; i < 8; i++) {
    const [a, b] = [i * Math.PI / 4 - .19, i * Math.PI / 4 + .19];
    const p = (t: number, d: number) => `${(x + d * Math.cos(t)).toFixed(2)} ${(y + d * Math.sin(t)).toFixed(2)}`;
    c.fill('#fff3d6', `M${p(a, 266)}Q${p((a + b) / 2, 271)} ${p(b, 266)}L${p(b, 215)}L${p(a, 215)}Z`);
  }
  c.fill('#fff3d6', circle(x, y, 218));
  for (const [color, path] of avatarShapes(r.avatar)) c.fill(color, path, 2.1, x - 210, y - 210, [x, y, 207]);

  c.text(title ?? (won ? 'Winner of the day' : 'The house won. Closest'), 640, 170, 40, '#fff3d6', 500);
  c.text(r.username, 640, 268, 92, '#ffffff', 510);
  c.text(won ? `+${money(profit)}` : money(r.balance), 636, 420, 150, '#ffc93c', 514);
  c.text(won ? `${money(START)} to ${money(r.balance)}` : `Started with ${money(START)}`, 640, 492, 40, '#fff3d6', 510);
  c.text('Casino Night', 60, 641, 38, '#fff3d6', 500);
  c.text(dateText(r.day), 640, 641, 38, '#fff3d6', 510);
  return c.png();
}
