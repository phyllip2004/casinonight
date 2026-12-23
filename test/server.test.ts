import { createExecutionContext, createScheduledController, env, runDurableObjectAlarm, runInDurableObject, waitOnExecutionContext } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../src/index.ts';
import { nameProblem } from '../src/names.ts';
import { winnerText } from '../src/x.ts';
import { today } from '../src/util.ts';

const E = env as unknown as Env;
let ip = 0;
async function call(path: string, body?: unknown, cookie = '', headers: Record<string, string> = {}) {
  const res = await worker.fetch!(new Request('https://casino.test' + path, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { cookie, 'cf-connecting-ip': `10.0.0.${ip}`, ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
  }) as any, E, createExecutionContext());
  return { status: res.status, data: (await res.json()) as any, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? '' };
}
const join = async (username: string) => { ip++; return (await call('/api/signup', { username, password: 'correct horse' })).cookie; };
const cron = async () => {
  const ctx = createExecutionContext();
  await worker.scheduled!(createScheduledController() as any, E, ctx);
  await waitOnExecutionContext(ctx);
};
const house = () => E.HOUSE.getByName('house');
const yesterday = today(Date.now() - 86_400_000);
afterEach(() => vi.restoreAllMocks());

describe('accounts', () => {
  it('signs up, stays signed in, and signs out', async () => {
    const c = await join('Alice');
    expect((await call('/api/me', undefined, c)).data.me).toMatchObject({ username: 'Alice', balance: 500_00, bust: false });
    expect((await call('/api/signup', { username: 'aLICE', password: 'something else' })).status).toBe(409);
    expect((await call('/api/login', { username: 'alice', password: 'wrong password' })).status).toBe(401);
    const again = await call('/api/login', { username: 'alice', password: 'correct horse' });
    expect(again.data.me.username).toBe('Alice');
    await call('/api/logout', {}, c);
    expect((await call('/api/me', undefined, c)).data.me).toBeNull();
    expect((await call('/api/me', undefined, again.cookie)).data.me).not.toBeNull();
  });
  it('locks out password guessing', async () => {
    await join('Target');
    const codes = [];
    for (let i = 0; i < 9; i++) codes.push((await call('/api/login', { username: 'Target', password: 'guess ' + i })).status);
    expect(codes).toEqual([...Array(8).fill(401), 429]);
  });
  it('limits new accounts per connection', async () => {
    ip = 200;
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await call('/api/signup', { username: 'many' + i, password: 'correct horse' })).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
  it('refuses other sites, forged cookies and bad names', async () => {
    const c = await join('Bob');
    expect((await call('/api/play', { game: 'slots', bet: 100 }, c, { origin: 'https://evil.test' })).status).toBe(403);
    expect((await call('/api/play', { game: 'slots', bet: 100 }, `casino=Bob.${'0'.repeat(48)}`)).status).toBe(401);
    for (const n of ['ab', 'has space', '@someone', 'admin', 'fuck_you', 'f_u_c_k', 'fuck3r', '<b>hi</b>']) expect(nameProblem(n), n).not.toBeNull();
    for (const n of ['Classy_1', 'LuckyLou', 'pa']) expect(nameProblem(n + 'x'), n).toBeNull();
  });
});

describe('play', () => {
  it('moves money, reaches the leaderboard, and rejects bad bets', async () => {
    const c = await join('Carol');
    const r = await call('/api/play', { game: 'slots', bet: 100_00 }, c);
    expect(r.data.me.balance).toBe(500_00 + r.data.round.net);
    expect((await call('/api/play', { game: 'slots', bet: 1e12 }, c)).status).toBe(400);
    await runDurableObjectAlarm(E.PLAYER.getByName('carol'));
    const board = (await call('/api/leaderboard', undefined, c)).data;
    expect(board.top).toContainEqual({ username: 'Carol', balance: r.data.me.balance });
    expect(board.rank).toBeGreaterThan(0);
  });
  it('cannot spend the same money twice in parallel', async () => {
    const c = await join('Dave');
    const rs = await Promise.all(Array.from({ length: 6 }, () => call('/api/play', { game: 'holdem', action: 'deal', bet: 100_00 }, c)));
    expect(rs.filter(r => r.status === 200)).toHaveLength(1);
    expect((await call('/api/me', undefined, c)).data.me.balance).toBe(400_00);
  });
  it('keeps a bankrupt player out until the day changes', async () => {
    const c = await join('Erin');
    const stub = E.PLAYER.getByName('erin');
    const put = (day: string) => runInDurableObject(stub, (_o, s) => s.storage.kv.put('day', { day, balance: 50, rounds: 9, biggestWin: 0, table: null }));
    await put(today());
    expect((await call('/api/me', undefined, c)).data.me.bust).toBe(true);
    expect((await call('/api/play', { game: 'slots', bet: 100 }, c)).data.error).toMatch(/out of money/);
    await put(yesterday);
    expect((await call('/api/me', undefined, c)).data.me).toMatchObject({ balance: 500_00, rounds: 0, bust: false });
  });
});

describe('the daily close', () => {
  /** Stands in for X. Each refresh token works once, as on the real service. */
  function fakeX(username = 'owner') {
    const x = { valid: 'r0', access: 'a0', n: 0, posts: [] as string[], refreshes: 0, down: 0 };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any, init: any) => {
      const path = String(input).replace('https://x.test', '');
      const auth = init.headers.authorization;
      if (path === '/2/oauth2/token') {
        const p = new URLSearchParams(init.body);
        if (auth !== 'Basic ' + btoa('id:secret')) return new Response('bad client', { status: 401 });
        if (p.get('grant_type') === 'refresh_token') {
          if (p.get('refresh_token') !== x.valid) return Response.json({ error: 'invalid_request' }, { status: 400 });
          x.refreshes++;
        } else if (p.get('code') !== 'good' || !p.get('code_verifier') || p.get('redirect_uri') !== 'https://casino.test/connect-x/callback') return new Response('bad code', { status: 400 });
        x.n++; x.valid = 'r' + x.n; x.access = 'a' + x.n;
        return Response.json({ access_token: x.access, refresh_token: x.valid, expires_in: 7200 });
      }
      if (auth !== 'Bearer ' + x.access) return new Response('unauthorized', { status: 401 });
      if (path === '/2/users/me') return Response.json({ data: { username } });
      if (x.down-- > 0) return new Response('down', { status: 503 });
      x.posts.push(JSON.parse(init.body).text);
      return Response.json({ data: { id: '42', text: '' } }, { status: 201 });
    });
    return x;
  }
  const get = (path: string, cookie = '') => worker.fetch!(new Request('https://casino.test' + path, { headers: { cookie } }) as any, E, createExecutionContext());
  async function connect(code = 'good') {
    const start = await get('/connect-x/start');
    const to = new URL(start.headers.get('location')!);
    const jar = start.headers.get('set-cookie')!.split(';')[0];
    return { to, jar, done: await get(`/connect-x/callback?code=${code}&state=${to.searchParams.get('state')}`, jar) };
  }
  const reset = () => runInDurableObject(house(), (_o, s) => { s.storage.kv.delete('x'); s.storage.sql.exec('DELETE FROM winners'); s.storage.sql.exec('DELETE FROM scores'); });
  const expire = () => runInDurableObject(house(), (_o, s) => { s.storage.kv.put('x', { ...s.storage.kv.get<any>('x'), expires: 0 }); });

  it('names the winner, erases scores, and posts once even after a failure', async () => {
    await reset();
    const x = fakeX();
    await connect();
    await house().report(yesterday, 'Runner', 900_00, 1);
    await house().report(yesterday, 'Champ', 12_340_50, 2);
    await house().report(yesterday, 'TiedLater', 12_340_50, 3);
    await house().report(yesterday, 'robot', 99_999_00, 3);
    await house().report(today(), 'Early', 700_00, 4);
    await expire();
    x.down = 1;
    await cron(); await cron(); await cron();
    expect(x.posts).toHaveLength(1);
    expect(x.posts[0]).toContain('Champ');
    expect(x.posts[0]).toContain('Earned $11,840.50');
    expect(x.refreshes).toBe(1);
    const board = (await call('/api/leaderboard')).data;
    expect(board.champion).toMatchObject({ username: 'Champ', profit: 11_840_50 });
    expect(board.top).toContainEqual({ username: 'Early', balance: 700_00 });
    await house().report(yesterday, 'TooLate', 99_999_00, 9);
    const left = await runInDurableObject(house(), (_o, s) => s.storage.sql.exec('SELECT * FROM scores WHERE day < ?', today()).toArray());
    expect(left).toEqual([]);
  });

  it('keeps each replacement refresh token, day after day', async () => {
    await reset();
    const x = fakeX();
    await connect();
    for (let i = 1; i <= 3; i++) {
      await runInDurableObject(house(), (_o, s) => { s.storage.sql.exec('DELETE FROM winners'); });
      await house().report(yesterday, 'Champ' + i, 600_00, i);
      await expire();
      await cron();
    }
    expect(x.posts).toHaveLength(3);
    expect(x.refreshes).toBe(3);
  });

  it('holds the winner when X drops the sign-in, and posts after reconnecting', async () => {
    await reset();
    const x = fakeX();
    await connect();
    await house().report(yesterday, 'Champ', 600_00, 1);
    await expire();
    x.valid = 'revoked';
    await cron(); await cron();
    expect(x.posts).toHaveLength(0);
    expect(await (await get('/connect-x')).text()).toContain('Sign in to X');
    await connect();
    await cron();
    expect(x.posts).toHaveLength(1);
  });

  it('asks X for the right permissions and refuses anyone but the owner', async () => {
    await reset();
    fakeX('stranger');
    const { to, done } = await connect();
    expect(to.origin + to.pathname).toBe('https://x.com/i/oauth2/authorize');
    expect(to.searchParams.get('scope')).toBe('tweet.read users.read tweet.write media.write offline.access');
    expect(to.searchParams.get('code_challenge_method')).toBe('S256');
    expect(done.status).toBe(403);
    expect(await house().xConnected()).toBe(false);
  });

  it('refuses a callback that this browser did not start', async () => {
    await reset();
    fakeX();
    const { jar } = await connect('bad');
    expect((await get('/connect-x/callback?code=good&state=' + '0'.repeat(32), jar)).status).toBe(400);
    expect((await get('/connect-x/callback?code=good&state=' + '0'.repeat(32))).status).toBe(400);
    expect(await house().xConnected()).toBe(false);
  });
});

describe('the winner post', () => {
  it('fits in 280 characters and reads well when nobody wins', () => {
    const w = { day: '2026-12-23', username: 'W'.repeat(16), balance: 123_456_789_012_34, players: 1_234_567 };
    expect(winnerText(w).length).toBeLessThan(275);
    expect(winnerText({ ...w, balance: 480_00 })).toContain('the house won');
  });
});
