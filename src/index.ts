import { connectX } from './connect.ts';
import { nameProblem } from './names.ts';
import { TABLE_ID, type Floor, type Seat } from './floor.ts';
import { GAMES } from './engine/index.ts';
import { nextReset, sha256, today } from './util.ts';
import type { House } from './house.ts';
import type { Player } from './player.ts';

export { Floor } from './floor.ts';
export { House } from './house.ts';
export { Player } from './player.ts';

export interface Env {
  PLAYER: DurableObjectNamespace<Player>;
  HOUSE: DurableObjectNamespace<House>;
  FLOOR: DurableObjectNamespace<Floor>;
  ASSETS: Fetcher;
  MAX_SIGNUPS_PER_IP: string;
  /** Accounts used for testing. They can play but are never ranked. */
  TEST_ACCOUNTS?: string;
  /** "label:username" sends one test post to X showing that player. A new label sends another. */
  TEST_POST?: string;
  /** "2026-12-23:label" ends that day early, once, for everyone. It does nothing on any other day. */
  EARLY_RESET?: string;
  X_CLIENT_ID?: string;
  X_CLIENT_SECRET?: string;
  /** The only X account that may be connected. */
  X_USERNAME?: string;
  X_API_BASE?: string;
}

const COOKIE = 'casino';
const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const fail = (status: number, error: string) => json({ error }, status);

/** The cookie is "username.token". The username only picks the object; the token proves who it is.
 * Names here are up to 16 characters, and up to 20 in the Hi-Low version. */
function session(req: Request) {
  const m = req.headers.get('cookie')?.match(/(?:^|;\s*)casino=([A-Za-z0-9_]{3,20})\.([0-9a-f]{48})(?:;|$)/);
  return m ? { username: m[1], token: m[2] } : null;
}
const cookie = (value: string, url: URL, age: number) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;

/** Open tables in every game, fullest first. Kept for a moment, because every lobby asks again and again. */
let seen = { at: 0, tables: [] as { game: string; id: string; seats: Seat[] }[], full: 0 };
async function everyTable(env: Env) {
  if (Date.now() - seen.at > 2000) {
    const floors = await Promise.all(GAMES.map(async game => ({ game, ...(await env.FLOOR.getByName(game).tables()) })));
    const tables = floors.flatMap(f => f.tables.map(t => ({ game: f.game, id: t.id, seats: t.seats as Seat[] }))).sort((a, b) => b.seats.length - a.seats.length);
    seen = { at: Date.now(), tables: tables.slice(0, 20), full: floors.reduce((n, f) => n + f.full, 0) };
  }
  return { tables: seen.tables, full: seen.full };
}

async function api(req: Request, env: Env, url: URL, ctx: ExecutionContext): Promise<Response> {
  const player = (name: string) => env.PLAYER.getByName(name.toLowerCase());
  const house = env.HOUSE.getByName('house');
  const s = session(req);
  const clock = () => ({ now: Date.now(), resetsAt: nextReset() });
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /api/me') return json({ me: s && (await player(s.username).me(s.token)), ...clock() });
  if (route === 'GET /api/leaderboard') return json({ ...(await house.leaderboard(s?.username ?? null)), ...clock() });
  if (route === 'GET /api/tables' || route === 'GET /api/table') {
    const me = s && (await player(s.username).seat(s.token));
    if (!me) return fail(401, 'Please sign in again.');
    const game = url.searchParams.get('game') ?? '';
    if (route === 'GET /api/tables' && !game) return json({ ...(await everyTable(env)), ...clock() });
    if (!GAMES.includes(game)) return fail(404, 'There is no such game.');
    const floor = env.FLOOR.getByName(game);
    if (route === 'GET /api/tables') return json({ ...(await floor.tables()), ...clock() });
    // Browsers let any site open a socket here with the player's cookie, so the origin has to be ours.
    if (req.headers.get('upgrade') !== 'websocket' || req.headers.get('origin') !== url.origin) return fail(403, 'Request refused.');
    const table = url.searchParams.get('table') ?? '';
    if (!TABLE_ID.test(table)) return fail(400, 'That is not a table.');
    if (me.bust) return fail(403, 'You are out for today.');
    return floor.fetch('https://floor/', { headers: { upgrade: 'websocket', 'x-seat': encodeURIComponent(JSON.stringify({ ...me, table })) } });
  }
  if (req.method !== 'POST') return fail(404, 'Not found.');

  // Only our own pages may send changes.
  const origin = req.headers.get('origin');
  if ((origin && origin !== url.origin) || !req.headers.get('content-type')?.startsWith('application/json')) return fail(403, 'Request refused.');
  const text = await req.text();
  if (text.length > 10_000) return fail(413, 'Request too large.');
  let body: any;
  try { body = JSON.parse(text); } catch { return fail(400, 'Request not understood.'); }
  if (!body || typeof body !== 'object') return fail(400, 'Request not understood.');

  switch (url.pathname) {
    case '/api/signup':
    case '/api/login': {
      const { username, password } = body;
      const isNew = url.pathname === '/api/signup';
      if (isNew) {
        const problem = nameProblem(username);
        if (problem) return fail(400, problem);
        if (typeof password !== 'string' || password.length < 8 || password.length > 200) return fail(400, 'Passwords need at least 8 characters.');
        if (await player(username).exists()) return fail(409, 'That username is taken.');
        const ip = await sha256(today() + (req.headers.get('cf-connecting-ip') ?? 'local'));
        if (!(await house.allowSignup(ip, Number(env.MAX_SIGNUPS_PER_IP) || 3))) return fail(429, 'Too many new accounts from your connection today. Try again after the reset.');
      } else if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(username) || typeof password !== 'string' || password.length > 200) {
        return fail(401, 'That username and password do not match.');
      }
      const stub = player(username);
      const r = isNew ? await stub.signup(username, password) : await stub.login(password);
      if (!r.ok) return fail(r.status, r.error);
      const me = (await stub.me(r.token))!;
      return json({ me, ...clock() }, 200, { 'set-cookie': cookie(`${me.username}.${r.token}`, url, 60 * 60 * 24 * 90) });
    }
    case '/api/logout':
      if (s) await player(s.username).logout(s.token);
      return json({ ok: true }, 200, { 'set-cookie': cookie('', url, 0) });
    case '/api/avatar': {
      if (!s) return fail(401, 'Please sign in again.');
      const r = await player(s.username).setAvatar(s.token, body.avatar, body.pay, body.lead);
      return r.ok ? json({ ...JSON.parse(r.json), ...clock() }) : fail(r.status, r.error);
    }
    case '/api/cashout': {
      if (!s) return fail(401, 'Please sign in again.');
      const r = await player(s.username).cashOut(s.token, body.amount);
      return r.ok ? json({ ...JSON.parse(r.json), ...clock() }) : fail(r.status, r.error);
    }
    case '/api/play': {
      if (!s) return fail(401, 'Please sign in again.');
      const r = await player(s.username).play(s.token, body);
      if (!r.ok) return fail(r.status, r.error);
      const out = JSON.parse(r.json);
      // Others at a shared table see the new balance. If that fails, the bet still stands.
      if (body.shared === true) ctx.waitUntil(env.FLOOR.getByName(body.game).update(out.me.username, out.me.balance, today()).catch(e => console.error(e)));
      return json({ ...out, ...clock() });
    }
  }
  return fail(404, 'Not found.');
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'GET' && /^\/connect-x(\/|$)/.test(url.pathname)) return connectX(req, env, url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, url, ctx);
    } catch (e) {
      console.error(e);
      return fail(500, 'Something went wrong. Your balance is safe. Please try again.');
    }
  },
  async scheduled(event, env) {
    const house = env.HOUSE.getByName('house');
    // The day closes on minutes 1, 11, 21... even while a faster schedule is set for a test post.
    if (new Date(event.scheduledTime).getUTCMinutes() % 10 === 1) await house.closeDays();
    await house.testPost();
  },
} satisfies ExportedHandler<Env>;
