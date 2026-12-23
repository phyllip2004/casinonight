import type { Rand } from './engine/index.ts';

const DAY = 86_400_000;
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const nextReset = (now = Date.now()) => (Math.floor(now / DAY) + 1) * DAY;

/** Cryptographic randomness with rejection sampling, so no outcome is favoured. */
export const secureRand: Rand = n => {
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
};

export const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('');
export const randomHex = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export const money = (cents: number) =>
  '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
