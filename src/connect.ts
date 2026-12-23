/** The page where the owner connects the X account that announces winners. */
import type { Env } from './index.ts';
import { randomHex } from './util.ts';
import { SCOPES, noPictures, xTokens, xUsername } from './x.ts';

const page = (title: string, text: string, button = '', status = 200, headers: Record<string, string> = {}) =>
  new Response(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Connect X</title><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="/style.css"><body><div class="room"><h1 style="margin:32px 0 12px">${title}</h1><p>${text}</p>
${button && `<p style="margin-top:24px"><a class="btn go" style="display:inline-grid;place-content:center;text-decoration:none" href="/connect-x/start">${button}</a></p>`}</div></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const base64url = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const cookie = (value: string, age: number) => `xconnect=${value}; Path=/connect-x; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;

export async function connectX(req: Request, env: Env, url: URL): Promise<Response> {
  const house = env.HOUSE.getByName('house');
  if (!env.X_CLIENT_ID || !env.X_CLIENT_SECRET || !env.X_USERNAME) {
    return page('Not ready yet', 'Add the secrets X_CLIENT_ID, X_CLIENT_SECRET and X_USERNAME to this Worker first, then reload this page.');
  }
  const redirect = `${url.origin}/connect-x/callback`;

  if (url.pathname === '/connect-x/start') {
    const state = randomHex(16), verifier = randomHex(32);
    const to = new URL('https://x.com/i/oauth2/authorize');
    to.search = new URLSearchParams({
      response_type: 'code', client_id: env.X_CLIENT_ID, redirect_uri: redirect, scope: SCOPES, state,
      code_challenge: base64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))), code_challenge_method: 'S256',
    }).toString().replaceAll('+', '%20');
    return new Response(null, { status: 302, headers: { location: to.href, 'set-cookie': cookie(`${state}.${verifier}`, 600), 'cache-control': 'no-store' } });
  }

  if (url.pathname === '/connect-x/callback') {
    const clear = { 'set-cookie': cookie('', 0) };
    const saved = req.headers.get('cookie')?.match(/(?:^|;\s*)xconnect=([0-9a-f]{32})\.([0-9a-f]{64})/);
    const code = url.searchParams.get('code');
    if (!saved || !code || url.searchParams.get('state') !== saved[1]) return page('Not connected', 'X did not finish the sign-in, or it took too long.', 'Try again', 400, clear);
    try {
      const tokens = await xTokens(env, { grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: saved[2] });
      // Anyone can open this page, so only the account named in the settings is accepted.
      if ((await xUsername(env, tokens.access)).toLowerCase() !== env.X_USERNAME.trim().replace(/^@/, '').toLowerCase()) {
        return page('Wrong X account', 'Switch to the account that should announce the winners, then try again.', 'Try again', 403, clear);
      }
      await house.saveX(tokens);
      if (noPictures(tokens)) return page('Connected without pictures', `X only gave these permissions: ${tokens.scope!.replace(/[^a-z. ]/g, '')}. Posts will be text only. In the X developer portal, set the app to read and write, then connect again.`, 'Connect again', 200, clear);
      return page('X is connected', 'The winner will be posted just after midnight UTC every day. You can close this page.', '', 200, clear);
    } catch (e) {
      console.error({ message: 'Connecting X failed', error: String(e) });
      return page('Not connected', 'X refused the sign-in. Check the client ID and secret, and that the app allows read and write.', 'Try again', 502, clear);
    }
  }

  if (!(await house.xPictures())) return page('Connected without pictures', 'X did not allow pictures, so posts will be text only. Connect again to allow them.', 'Connect again');
  return (await house.xConnected())
    ? page('X is connected', 'The winner is posted just after midnight UTC every day.', 'Connect again')
    : page('Connect X', 'Sign in to X as the account that should announce the daily winner.', 'Connect X');
}
