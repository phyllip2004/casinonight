/** Posts to X with OAuth 1.0a user tokens, which do not expire. */
import { money } from './util.ts';
import { START } from './engine/index.ts';

export interface XKeys { key: string; secret: string; token: string; tokenSecret: string }
export interface Result { day: string; username: string; balance: number; players: number }

export function winnerText({ day, username, balance, players }: Result): string {
  const date = new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const profit = balance - START;
  const field = players === 1 ? '1 player' : `${players.toLocaleString('en-US')} players`;
  if (profit <= 0) return `Casino Night, ${date}: the house won.\n\n${username} came closest out of ${field}, finishing with ${money(balance)}.\n\nEveryone starts again with ${money(START)} right now.`;
  return `🏆 Casino Night winner for ${date}: ${username}\n\nEarned ${money(profit)}, turning ${money(START)} into ${money(balance)} and beating the board of ${field}.\n\nThe tables just reset. Everyone starts again with ${money(START)}.`;
}

const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** Builds the Authorization header. `params` are any query or form values; a JSON body is not signed. */
export async function oauthHeader(method: string, url: string, k: XKeys, nonce: string, timestamp: string, params: Record<string, string> = {}) {
  const oauth: Record<string, string> = {
    oauth_consumer_key: k.key, oauth_nonce: nonce, oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: timestamp, oauth_token: k.token, oauth_version: '1.0',
  };
  const joined = Object.entries({ ...params, ...oauth }).map(([a, b]) => [enc(a), enc(b)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(p => p.join('=')).join('&');
  const base = [method, enc(url), enc(joined)].join('&');
  const te = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', te.encode(`${enc(k.secret)}&${enc(k.tokenSecret)}`), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, te.encode(base)));
  oauth.oauth_signature = btoa(String.fromCharCode(...sig));
  return 'OAuth ' + Object.entries(oauth).map(([a, b]) => `${enc(a)}="${enc(b)}"`).join(', ');
}

/** Returns the post id, or null if X says this exact post is already up. Throws on any other failure. */
export async function postToX(text: string, k: XKeys, base = 'https://api.x.com'): Promise<string | null> {
  const url = base + '/2/tweets';
  const nonce = crypto.randomUUID().replaceAll('-', '');
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization: await oauthHeader('POST', url, k, nonce, String(Math.floor(Date.now() / 1000))), 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.text();
  if (res.ok) return (JSON.parse(body) as { data: { id: string } }).data.id;
  if (res.status === 403 && /duplicate/i.test(body)) return null;
  throw new Error(`X answered ${res.status}: ${body.slice(0, 300)}`);
}
