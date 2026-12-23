/** Talks to X with OAuth 2.0. Access tokens last two hours; refreshing one replaces the refresh token too. */
import { money } from './util.ts';
import { START } from './engine/index.ts';
import type { Env } from './index.ts';

const API = 'https://api.x.com';
export interface Result { day: string; username: string; balance: number; players: number }

export const dateText = (day: string) =>
  new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function winnerText({ day, username, balance, players }: Result): string {
  const date = dateText(day);
  const profit = balance - START;
  const field = players === 1 ? '1 player' : `${players.toLocaleString('en-US')} players`;
  if (profit <= 0) return `Casino Night, ${date}: the house won.\n\n${username} came closest out of ${field}, finishing with ${money(balance)}.\n\nEveryone starts again with ${money(START)} right now.`;
  return `🏆 Casino Night winner for ${date}: ${username}\n\nEarned ${money(profit)}, turning ${money(START)} into ${money(balance)} and beating the board of ${field}.\n\nThe tables just reset. Everyone starts again with ${money(START)}.`;
}

export const testText = ({ username, balance }: { username: string; balance: number }) =>
  `🎰 Casino Night test post, not a result.\n\nChecking that player avatars show up. This is ${username}, with ${money(balance)} so far today.\n\nThe real winner is announced just after midnight UTC.`;

export const SCOPES = 'tweet.read users.read tweet.write media.write offline.access';
/** `scope` lists what X granted, which can be less than was asked for. Sign-ins saved by older versions lack it. */
export interface XTokens { access: string; refresh: string; expires: number; scope?: string }
// X takes the request as media.write but reports it as plain "media".
export const noPictures = (t: XTokens) => t.scope !== undefined && !/(^| )media(\.write)?( |$)/.test(t.scope);

/** X refused the saved sign-in, so the account has to be connected again. */
export class NotConnected extends Error {}

/** X answered, and the answer was no. */
export class Refused extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const timeout = () => AbortSignal.timeout(20_000);

/** Swaps a one-time code or a refresh token for new tokens. X accepts each refresh token only once. */
export async function xTokens(env: Env, params: Record<string, string>): Promise<XTokens> {
  const res = await fetch(`${env.X_API_BASE ?? API}/2/oauth2/token`, {
    method: 'POST',
    headers: { authorization: 'Basic ' + btoa(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: env.X_CLIENT_ID! }).toString(),
    signal: timeout(),
  });
  const text = await res.text();
  if (res.status === 400 || res.status === 401) throw new NotConnected(`X refused the sign-in (${res.status}): ${text.slice(0, 300)}`);
  if (!res.ok) throw new Error(`X answered ${res.status}: ${text.slice(0, 300)}`);
  const t = JSON.parse(text) as { access_token: string; refresh_token?: string; expires_in: number; scope?: string };
  if (!t.refresh_token) throw new NotConnected('X did not give a refresh token.');
  return { access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000, scope: t.scope };
}

export async function xUsername(env: Env, access: string): Promise<string> {
  const res = await fetch(`${env.X_API_BASE ?? API}/2/users/me`, { headers: { authorization: `Bearer ${access}` }, signal: timeout() });
  if (!res.ok) throw new Error(`X answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { data: { username: string } }).data.username;
}

/** Uploads a PNG and returns the id that a post uses to attach it. */
export async function uploadToX(env: Env, png: Uint8Array, access: string): Promise<string> {
  const send = async (path: string, body?: FormData | string): Promise<any> => {
    const headers: Record<string, string> = { authorization: `Bearer ${access}` };
    if (typeof body === 'string') headers['content-type'] = 'application/json';
    const res = await fetch(`${env.X_API_BASE ?? API}/2/media/upload${path}`, { method: 'POST', headers, body, signal: timeout() });
    const text = await res.text();
    if (res.status === 401) throw new NotConnected(`X answered 401: ${text.slice(0, 300)}`);
    if (!res.ok) throw new Refused(res.status, `X refused the picture (${res.status}) at /2/media/upload${path}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  };
  const file = new Blob([png], { type: 'image/png' });
  try {
    const form = new FormData();
    form.set('media', file, 'winner.png');
    form.set('media_category', 'tweet_image');
    return (await send('', form)).data.id;
  } catch (e) {
    if (e instanceof NotConnected) throw e;
    console.error({ message: 'X refused the picture in one request, trying it in steps', error: String(e) });
  }
  const { id } = (await send('/initialize', JSON.stringify({ media_type: 'image/png', total_bytes: png.length, media_category: 'tweet_image' }))).data;
  const part = new FormData();
  part.set('segment_index', '0');
  part.set('media', file, 'winner.png');
  await send(`/${id}/append`, part);
  await send(`/${id}/finalize`);
  return id;
}

/** Returns the post id, or null if X says this exact post is already up. Throws on any other failure. */
export async function postToX(env: Env, text: string, access: string, media?: string): Promise<string | null> {
  const res = await fetch(`${env.X_API_BASE ?? API}/2/tweets`, {
    method: 'POST',
    headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' },
    body: JSON.stringify(media ? { text, media: { media_ids: [media] } } : { text }),
    signal: timeout(),
  });
  const body = await res.text();
  if (res.ok) return (JSON.parse(body) as { data: { id: string } }).data.id;
  if (res.status === 403 && /duplicate/i.test(body)) return null;
  if (res.status === 401) throw new NotConnected(`X answered 401: ${body.slice(0, 300)}`);
  throw new Error(`X answered ${res.status}: ${body.slice(0, 300)}`);
}
