// Casino Night inside the Hi-Low Platform, for registered players only. Nothing but the way in is served until the
// platform has said who is asking, and it is asked again and again, so signing out there closes the game here.
import game, { type Env as GameEnv } from '../src/index.ts';

export { Floor, House, Player } from '../src/index.ts';

export interface Env extends GameEnv { HILOW: Fetcher; HILOW_URL: string }

const APP = 'casino-night', PASS = '__Host-hilow', LASTS = 30 * 86_400, FRESH = 30_000;
const cookies = (req: Request) => Object.fromEntries((req.headers.get('cookie') ?? '').split(/;\s*/).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; })) as Record<string, string | undefined>;
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

/** Hi-Low usernames are 3 to 20 letters and numbers with single spaces or underscores between them. Those two count as the same there, so this is unique too. */
export const seatName = (name: string) => name.replace(/ /g, '_');

interface Who { name: string; chat: boolean }
/** Answers are kept for half a minute, because the game asks for something at every bet. */
const known = new Map<string, { who: Who; at: number }>();
const ask = (env: Env, origin: string, path: string, init: RequestInit = {}, headers: Record<string, string> = {}) =>
  env.HILOW.fetch(`${env.HILOW_URL}/api/v1/app${path}`, { ...init, headers: { origin, ...headers } });

async function whoIs(env: Env, origin: string, token: string | undefined): Promise<Who | null> {
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const had = known.get(token);
  if (had && Date.now() - had.at < FRESH) return had.who;
  const res = await ask(env, origin, '/me', {}, { authorization: 'Bearer ' + token });
  if (res.status >= 500) throw new Error('Hi-Low answered ' + res.status);
  known.delete(token);
  if (!res.ok) return null;
  const { player, chat } = await res.json<{ player: { displayName: string; registered: boolean }; chat: boolean }>();
  if (!player.registered) return null;
  if (known.size > 1000) known.clear();
  const who = { name: player.displayName, chat };
  known.set(token, { who, at: Date.now() });
  return who;
}

/** The page for everyone who isn't in yet. The one-time code comes after the #, so it never reaches a log. */
const door = (env: Env, status: number) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Hi-Low</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:22rem;margin:18vh auto 0;padding:0 1.25rem;color:#fff3d6;background:#073b2d;text-align:center}a{display:block;padding:.8rem;border-radius:.6rem;background:#fff3d6;color:#073b2d;font-weight:600;text-decoration:none}</style>
<div id="shut"><p>Open this one from Hi-Low.</p><a href="${env.HILOW_URL}/">Go to Hi-Low</a></div><script>
const said=k=>(location.hash.match('(?:^#|&)'+k+'=([A-Za-z0-9_-]{1,64})(?=&|$)')||[])[1],code=said('hilow');
// Hi-Low can also ask for the remix maker, or for one remix
const make=said('make'),one=said('creation'),to='/'+(one?'#remix/'+one:make==='new'?'#remix/new':make?'#remix/from/'+make:'');
if(code&&code.length===43){const shut=document.getElementById('shut');shut.hidden=true;history.replaceState(null,'',location.pathname);
fetch('/enter',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code})}).then(r=>{if(r.ok)location.replace(to);else shut.hidden=false},()=>{shut.hidden=false})}
</script></html>`, { status, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });

const setCookie = (name: string, value: string) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${LASTS}`;
/** Seats this player and gives the cookie for it. The account is made on the first visit, and has no password. */
async function seat(env: Env, who: Who) {
  const name = seatName(who.name);
  return setCookie('casino', `${name}.${await env.PLAYER.getByName(name.toLowerCase()).enter(name)}`);
}
/** The same player as Hi-Low says, with a seat that still works. */
async function seated(env: Env, req: Request, who: Who) {
  const [name, token] = (cookies(req).casino ?? '').split('.');
  return name === seatName(who.name) && !!token && !!await env.PLAYER.getByName(name.toLowerCase()).seat(token);
}

/** Remixes of the slot machine live on the platform, which checks what is shared. The page never holds the Hi-Low session, so it asks here. */
async function remixes(env: Env, req: Request, url: URL): Promise<Response> {
  const [, id, report] = url.pathname.match(/^\/api\/remixes(?:\/([\w-]{1,64})(\/report)?)?$/) ?? [], post = req.method === 'POST';
  if ((url.pathname !== '/api/remixes' && !id) || (id && post !== !!report) || !['GET', 'POST'].includes(req.method)) return fail(404, 'Not found.');
  const headers: Record<string, string> = { authorization: 'Bearer ' + cookies(req)[PASS], 'cf-connecting-ip': req.headers.get('cf-connecting-ip') ?? '' };
  let body: string | undefined;
  if (post) {
    if (req.headers.get('origin') !== url.origin || !req.headers.get('content-type')?.startsWith('application/json')) return fail(403, 'Request refused.');
    body = await req.text(); headers['content-type'] = 'application/json';
    if (body.length > 4000) return fail(413, 'Request too large.');
  }
  const res = await ask(env, url.origin, id ? `/creations/${id}${report ?? ''}` : post ? '/creations' : '/gallery', { method: req.method, body }, headers);
  const data = await res.json<{ error?: { message: string } }>();
  return res.ok ? Response.json(data, { status: res.status, headers: { 'cache-control': 'no-store' } }) : fail(res.status, data.error?.message ?? 'Something went wrong. Try again.');
}

/** The player's Hi-Low party, for the button in the page. Passed on for the same reason. */
async function party(env: Env, req: Request, url: URL): Promise<Response> {
  const does = url.pathname.match(/^\/api\/hilow\/party(\/pick|\/leave|\/invites\/[\w-]{1,64}\/(?:join|decline))?$/), post = req.method === 'POST';
  if (!does || post !== !!does[1] || !['GET', 'POST'].includes(req.method)) return fail(404, 'Not found.');
  const headers: Record<string, string> = { authorization: 'Bearer ' + cookies(req)[PASS], 'cf-connecting-ip': req.headers.get('cf-connecting-ip') ?? '' };
  if (post) {
    if (req.headers.get('origin') !== url.origin || !req.headers.get('content-type')?.startsWith('application/json')) return fail(403, 'Request refused.');
    headers['content-type'] = 'application/json';
  }
  const res = await ask(env, url.origin, '/party' + (does[1] ?? ''), { method: req.method, body: post ? '{}' : undefined }, headers);
  const data = await res.json<{ error?: { message: string } }>();
  return res.ok ? Response.json(data, { headers: { 'cache-control': 'no-store' } }) : fail(res.status, data.error?.message ?? 'Something went wrong. Try again.');
}

async function handle(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url), path = url.pathname;
  if (path === '/enter') {
    if (req.method !== 'POST') return door(env, 200);
    if (req.headers.get('origin') !== url.origin) return fail(403, 'Request refused.');
    const { code } = await req.json<{ code?: unknown }>().catch(() => ({ code: null }));
    if (typeof code !== 'string') return fail(400, 'Request not understood.');
    const res = await ask(env, url.origin, '/session', { method: 'POST', body: JSON.stringify({ appId: APP, code }) },
      { 'content-type': 'application/json', 'cf-connecting-ip': req.headers.get('cf-connecting-ip') ?? '', 'user-agent': req.headers.get('user-agent') ?? '' });
    if (!res.ok) return fail(403, 'Open this one from Hi-Low.');
    const { token } = await res.json<{ token: string }>(), who = await whoIs(env, url.origin, token);
    if (!who) return fail(403, 'Open this one from Hi-Low.');
    const headers = new Headers({ 'cache-control': 'no-store' });
    headers.append('set-cookie', setCookie(PASS, token));
    headers.append('set-cookie', await seat(env, who));
    return new Response(null, { status: 204, headers });
  }

  const who = await whoIs(env, url.origin, cookies(req)[PASS]), isApi = path.startsWith('/api/');
  if (!who) return isApi ? fail(401, 'Open this one from Hi-Low.') : door(env, 403);
  // Accounts come from Hi-Low, and the X connection belongs to the live game
  if (/^\/(api\/(signup|login|logout)|connect-x)(\/|$)/.test(path)) return fail(404, 'Not found.');
  if (isApi) {
    if (!await seated(env, req, who)) return fail(401, 'Open this one from Hi-Low.');
    if (/^\/api\/remixes(\/|$)/.test(path)) return remixes(env, req, url);
    if (path.startsWith('/api/hilow/')) return party(env, req, url);
    // Players who may not type to others can't sit at tables with a chat. They still play alone.
    if (path === '/api/table' && !who.chat) {
      if (req.headers.get('upgrade') !== 'websocket') return fail(403, 'Chat is off for you, so you can only play alone.');
      const { 0: client, 1: server } = new WebSocketPair();
      server.accept();
      server.close(4005, 'chat off'); // the page reads the reason from the code
      return new Response(null, { status: 101, webSocket: client });
    }
    return game.fetch!(req as any, env, ctx);
  }
  const res = await game.fetch!(req as any, env, ctx);
  if (path !== '/' && path !== '/index.html') return res;
  // The page learns that it runs inside Hi-Low, and gets a new seat if the old one ran out
  const page = new Response((await res.text()).replace('<html lang="en">', `<html lang="en" data-hilow="${env.HILOW_URL}">`), { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
  if (!await seated(env, req, who)) page.headers.append('set-cookie', await seat(env, who));
  return page;
}

export default {
  async fetch(req, env, ctx) {
    try { return await handle(req, env, ctx); } catch (e) { console.error(e); return fail(503, 'Something went wrong. Try again.'); }
  },
  scheduled: game.scheduled,
} satisfies ExportedHandler<Env>;
