import { createExecutionContext, createScheduledController, env, runDurableObjectAlarm, runInDurableObject, waitOnExecutionContext } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultAvatar, setPart, validAvatar } from '../public/avatar.js';
import { newPet } from '../public/pets.js';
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
  await worker.scheduled!(createScheduledController({ scheduledTime: new Date(Date.UTC(2026, 0, 1, 0, 1)) }) as any, E, ctx);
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

describe('avatars', () => {
  it('gives everyone a face, saves changes, and shows them on the leaderboard', async () => {
    const c = await join('Frida');
    const first = (await call('/api/me', undefined, c)).data.me.avatar;
    expect(first).toBe(defaultAvatar('frida'));
    await call('/api/play', { game: 'slots', bet: 100 }, c);
    await runDurableObjectAlarm(E.PLAYER.getByName('frida'));
    const next = setPart(first, 8, first[8] === '4' ? 2 : 4);
    expect((await call('/api/avatar', { avatar: next }, c)).status).toBe(200);
    expect((await call('/api/me', undefined, c)).data.me.avatar).toBe(next);
    expect((await call('/api/leaderboard')).data.top.find((p: any) => p.username === 'Frida').avatar).toBe(next);
  });
  it('accepts only real choices', async () => {
    const c = await join('Gus');
    for (const avatar of ['', 'zzzzzzzzzzz', '0'.repeat(10), '0'.repeat(16), null, 5, '<svg></svg>', '9'.repeat(11)]) {
      expect(validAvatar(avatar)).toBe(false);
      expect((await call('/api/avatar', { avatar }, c)).status).toBe(400);
    }
    expect((await call('/api/avatar', { avatar: '0'.repeat(11) })).status).toBe(401);
  });
  it('adds avatars and peaks to a leaderboard created before they existed', async () => {
    const old = E.HOUSE.getByName('old');
    await runInDurableObject(old, (_o, s) => {
      s.storage.sql.exec('ALTER TABLE scores DROP COLUMN avatar');
      s.storage.sql.exec('ALTER TABLE scores DROP COLUMN peak');
      s.storage.sql.exec('INSERT INTO scores VALUES (?, ?, ?, ?), (?, ?, ?, ?)', today(), 'Veteran', 600_00, 1, today(), 'Unlucky', 20_00, 2);
    });
    await runInDurableObject(old, async (o: any, s) => {
      const again = new o.constructor(s, E);
      expect((await again.leaderboard(null)).top).toEqual([
        { username: 'Veteran', balance: 600_00, peak: 600_00, avatar: defaultAvatar('Veteran') },
        { username: 'Unlucky', balance: 20_00, peak: 500_00, avatar: defaultAvatar('Unlucky') },
      ]);
    });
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
    expect(board.top).toContainEqual({ username: 'Carol', balance: r.data.me.balance, peak: r.data.me.peak, avatar: r.data.me.avatar });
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

describe('the bank', () => {
  const put = (name: string, day: object, bank?: object) => runInDurableObject(E.PLAYER.getByName(name), (_o, s) => {
    s.storage.kv.put('day', { day: today(), balance: 500_00, rounds: 3, biggestWin: 0, table: null, ...day });
    if (bank) s.storage.kv.put('bank', { money: 0, owned: [], pets: {}, ...bank });
  });
  const me = async (c: string) => (await call('/api/me', undefined, c)).data.me;

  it('banks the winnings of a finished day exactly once, and never a loss', async () => {
    const c = await join('Hana');
    await put('hana', { day: yesterday, balance: 736_50 });
    const all = await Promise.all([me(c), me(c), call('/api/play', { game: 'slots', bet: 100 }, c)]);
    expect(all[0]).toMatchObject({ balance: 500_00, bank: 236_50, banked: { day: yesterday, amount: 236_50 } });
    expect((await me(c)).bank).toBe(236_50);
    await put('hana', { day: yesterday, balance: 120_00 });
    expect(await me(c)).toMatchObject({ balance: 500_00, bank: 236_50 });
  });

  it('cashes out winnings only, keeps the score, and does not bank them again', async () => {
    const c = await join('Ivan');
    await put('ivan', { balance: 900_00 });
    const out = (amount: unknown) => call('/api/cashout', { amount }, c);
    for (const bad of [0, -100, 1.5, '100', null, 400_01, Infinity]) expect((await out(bad)).status, String(bad)).toBe(400);
    expect((await out(150_00)).data.me).toMatchObject({ balance: 750_00, cashed: 150_00, bank: 150_00 });
    const both = await Promise.all([out(250_00), out(250_00)]);
    expect(both.map(r => r.status).sort()).toEqual([200, 400]);
    expect(await me(c)).toMatchObject({ balance: 500_00, cashed: 400_00, bank: 400_00 });
    const r = await call('/api/play', { game: 'slots', bet: 100 }, c);
    await runDurableObjectAlarm(E.PLAYER.getByName('ivan'));
    expect((await call('/api/leaderboard')).data.top.find((p: any) => p.username === 'Ivan').balance).toBe(r.data.me.balance + 400_00);
    await put('ivan', { day: yesterday, balance: 510_00, cashed: 400_00 });
    expect(await me(c)).toMatchObject({ bank: 410_00, cashed: 0 });
    expect((await call('/api/cashout', { amount: 100 })).status).toBe(401);
  });

  it('does not cash out in the middle of a round', async () => {
    const c = await join('Jill');
    await put('jill', { balance: 900_00 });
    await call('/api/play', { game: 'holdem', action: 'deal', bet: 100_00 }, c);
    expect((await call('/api/cashout', { amount: 100 }, c)).data.error).toMatch(/open round/);
  });

  it('sells avatar items once, at the agreed price, and only when there is enough', async () => {
    const c = await join('Kim');
    await put('kim', {}, { money: 150_00 });
    const party = setPart('21100000001', 8, 6), pirate = setPart('21100000001', 8, 8);
    const wear = (avatar: string, pay?: number, lead?: boolean) => call('/api/avatar', { avatar, pay, lead }, c);
    expect((await wear(party)).status).toBe(400);
    expect((await wear(party, 1)).status).toBe(400);
    expect((await wear(pirate, 400_00)).data.error).toMatch(/not have enough/);
    expect((await wear(party, 100_00)).data.me).toMatchObject({ avatar: party, bank: 50_00, owned: ['hat:6'] });
    await wear('21100000001');
    expect((await wear(party)).data.me).toMatchObject({ avatar: party, bank: 50_00 });
  });

  it('gives a first pet free, charges for the next, and shows the chosen face to others', async () => {
    const c = await join('Lena');
    await put('lena', {}, { money: 600_00 });
    const wear = (avatar: string, pay?: number, lead?: boolean) => call('/api/avatar', { avatar, pay, lead }, c);
    await call('/api/play', { game: 'slots', bet: 100 }, c);
    await runDurableObjectAlarm(E.PLAYER.getByName('lena'));
    const shown = async () => (await call('/api/leaderboard')).data.top.find((p: any) => p.username === 'Lena').avatar;
    const dog = newPet('D'), own = defaultAvatar('Lena');
    expect((await wear(dog, 0)).data.me).toMatchObject({ avatar: own, pets: { D: dog }, bank: 600_00 });
    expect(await shown()).toBe(own);
    expect((await wear(dog, 0, true)).data.me).toMatchObject({ avatar: dog, self: own, lead: 'D' });
    expect(await shown()).toBe(dog);
    expect((await wear(newPet('C'))).status).toBe(400);
    const horned = setPart(newPet('C'), 7, 2); // a bow tie, bought together with the cat
    expect((await wear(horned, 600_00)).data.me).toMatchObject({ avatar: dog, bank: 0, pets: { C: horned, D: dog }, owned: ['C.neck:2'] });
    expect((await wear(own, 0, true)).data.me).toMatchObject({ avatar: own, lead: null });
    expect(await shown()).toBe(own);
    for (const bad of ['D', 'X0000000', dog + '000000', 'Dzzzzzzz', 'd3010000']) expect(validAvatar(bad), bad).toBe(false);
  });
});

describe("the day's peak", () => {
  const put = (name: string, day: object) => runInDurableObject(E.PLAYER.getByName(name), (_o, s) => s.storage.kv.put('day', { day: today(), balance: 500_00, rounds: 3, biggestWin: 0, table: null, ...day }));
  const me = async (c: string) => (await call('/api/me', undefined, c)).data.me;
  /** Bets everything, again and again, until it is all gone. */
  const loseIt = async (c: string) => {
    for (let i = 0; i < 200; i++) {
      const m = await me(c);
      if (m.bust) return m;
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2000); // past the speed limit
      await call('/api/play', { game: 'slots', bet: m.balance }, c);
    }
    throw new Error('never lost');
  };

  it('stays when the money is lost, reaches the board, and is wiped at the reset', async () => {
    const c = await join('Petra');
    expect((await me(c)).peak).toBe(500_00);
    await put('petra', { balance: 900_00, cashed: 100_00, peak: 5_065_00, spins: 200 });
    const m = await loseIt(c);
    expect(m.peak).toBeGreaterThanOrEqual(5_065_00);
    await runDurableObjectAlarm(E.PLAYER.getByName('petra'));
    const b = (await call('/api/leaderboard')).data;
    expect([...b.top, ...b.fallen].find((p: any) => p.username === 'Petra')).toMatchObject({ balance: m.balance + 100_00, peak: m.peak });
    await put('petra', { day: yesterday, balance: 0, peak: 5_065_00 });
    expect((await me(c)).peak).toBe(500_00);
  });

  it('counts cash-outs, and does not move when money is cashed out or put on a table', async () => {
    const c = await join('Quinn');
    await put('quinn', { balance: 900_00, cashed: 100_00 });
    expect((await me(c)).peak).toBe(1_000_00);
    await call('/api/cashout', { amount: 200_00 }, c);
    expect((await me(c)).peak).toBe(1_000_00);
    await call('/api/play', { game: 'holdem', action: 'deal', bet: 100_00 }, c);
    expect(await me(c)).toMatchObject({ balance: 600_00, peak: 1_000_00 });
  });

  it('lists the biggest falls among those who are no longer leaders', async () => {
    const board = E.HOUSE.getByName('falls');
    for (let i = 0; i < 10; i++) await board.report(today(), 'Leader' + i, 600_00 + i, 1, undefined, 9_000_00);
    await board.report(today(), 'Small', 0, 1, undefined, 700_00);
    await board.report(today(), 'Huge', 0, 1, undefined, 8_000_00);
    await board.report(today(), 'NeverUp', 0, 1);
    await board.report(today(), 'Medium', 100_00, 1, undefined, 2_000_00);
    await board.report(today(), 'Tiny', 0, 1, undefined, 501_00);
    const { top, fallen } = await board.leaderboard(null);
    expect(top).toHaveLength(10);
    expect(fallen.map(p => p.username)).toEqual(['Huge', 'Medium', 'Small']);
  });
});

describe('an early reset', () => {
  it('banks winnings and clears the board once, and only on its own day', async () => {
    const c = await join('Mona'), stub = E.PLAYER.getByName('mona'), early = today() + ':t';
    const set = (o: any, value?: string) => { o.env = { ...o.env, EARLY_RESET: value }; };
    const me = async () => (await call('/api/me', undefined, c)).data.me;
    const t0 = Date.now() - 10;
    await runInDurableObject(stub, (o: any, s) => {
      s.storage.kv.put('day', { day: today(), balance: 736_50, rounds: 3, spins: 3, biggestWin: 0, table: null });
      s.storage.kv.put('score:' + today(), { username: 'Mona', avatar: '', balance: 736_50, at: t0 });
      set(o, yesterday + ':t');
    });
    expect((await me()).balance).toBe(736_50);
    const board = E.HOUSE.getByName('early');
    await board.report(today(), 'Mona', 736_50, t0);
    await runInDurableObject(board, async (_o: any, s) => {
      const { House } = await import('../src/house.ts');
      const next = new House(s, { ...E, EARLY_RESET: early });
      expect((await next.leaderboard(null)).top).toEqual([]);
      expect((s.storage.kv.get<any>('reset')).old).toMatchObject([{ username: 'Mona', balance: 736_50 }]);
      await next.report(today(), 'Mona', 736_50, t0);
      expect((await next.leaderboard(null)).top).toEqual([]);
      await next.report(today(), 'Mona', 510_00, Date.now() + 5);
      expect((await new House(s, { ...E, EARLY_RESET: early }).leaderboard(null)).top).toHaveLength(1);
      expect(s.storage.sql.exec('SELECT * FROM winners').toArray()).toEqual([]);
    });
    await runInDurableObject(stub, async (o: any, s) => {
      set(o, early);
      await o.alarm();
      expect([...s.storage.kv.list({ prefix: 'score:' })]).toEqual([]);
    });
    expect(await me()).toMatchObject({ balance: 500_00, spins: 0, bank: 236_50 });
    const r = await call('/api/play', { game: 'slots', bet: 100 }, c);
    expect(await me()).toMatchObject({ balance: r.data.me.balance, spins: 1, bank: 236_50 });
    // Someone who had not played yet keeps the day they start afterwards.
    const n = await join('Nora');
    await runInDurableObject(E.PLAYER.getByName('nora'), (o: any) => set(o, early));
    const first = await call('/api/play', { game: 'slots', bet: 100 }, n);
    expect((await call('/api/me', undefined, n)).data.me).toMatchObject({ balance: first.data.me.balance, bank: 0, spins: 1 });
  });
});

describe('the daily close', () => {
  /** Stands in for X. Each refresh token works once, as on the real service. */
  function fakeX(username = 'owner') {
    const x = { valid: 'r0', access: 'a0', n: 0, posts: [] as string[], refreshes: 0, down: 0, pictures: [] as Uint8Array[], pictureDown: 0, pictureStatus: 500, attached: [] as unknown[], scope: 'offline.access tweet.write media users.read tweet.read', steps: [] as string[], meanwhile: async () => {} };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any, init: any) => {
      const path = String(input).replace('https://x.test', '');
      const auth = init.headers.authorization;
      if (path === '/2/oauth2/token') {
        await x.meanwhile();
        const p = new URLSearchParams(init.body);
        if (auth !== 'Basic ' + btoa('id:secret')) return new Response('bad client', { status: 401 });
        if (p.get('grant_type') === 'refresh_token') {
          if (p.get('refresh_token') !== x.valid) return Response.json({ error: 'invalid_request' }, { status: 400 });
          x.refreshes++;
        } else if (p.get('code') !== 'good' || !p.get('code_verifier') || p.get('redirect_uri') !== 'https://casino.test/connect-x/callback') return new Response('bad code', { status: 400 });
        x.n++; x.valid = 'r' + x.n; x.access = 'a' + x.n;
        return Response.json({ access_token: x.access, refresh_token: x.valid, expires_in: 7200, scope: x.scope });
      }
      if (auth !== 'Bearer ' + x.access) return new Response('unauthorized', { status: 401 });
      if (path === '/2/users/me') return Response.json({ data: { username } });
      if (path.startsWith('/2/media/upload/')) {
        if (x.pictureDown-- > 0) return new Response('no pictures today', { status: x.pictureStatus });
        const step = path.slice(16);
        x.steps.push(step);
        if (step === '7/append') x.pictures.push(new Uint8Array(await init.body.get('media').arrayBuffer()));
        else if (step === 'initialize' && !(JSON.parse(init.body).total_bytes > 1000)) return new Response('bad', { status: 400 });
        return Response.json({ data: { id: '7' } });
      }
      if (path === '/2/media/upload') {
        if (x.pictureDown-- > 0) return new Response('no pictures today', { status: x.pictureStatus });
        if (init.body.get('media_category') !== 'tweet_image') return new Response('bad', { status: 400 });
        x.pictures.push(new Uint8Array(await init.body.get('media').arrayBuffer()));
        return Response.json({ data: { id: 'm' + x.pictures.length } });
      }
      if (x.down-- > 0) return new Response('down', { status: 503 });
      x.posts.push(JSON.parse(init.body).text);
      x.attached.push(JSON.parse(init.body).media?.media_ids?.[0]);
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
    expect(x.attached).toEqual(['m2']);
    expect([...x.pictures[1].slice(1, 4)]).toEqual([80, 78, 71]); // PNG
    expect(x.pictures[1].length).toBeGreaterThan(20_000);
    const board = (await call('/api/leaderboard')).data;
    expect(board.champion).toMatchObject({ username: 'Champ', profit: 11_840_50 });
    expect(board.top).toContainEqual({ username: 'Early', balance: 700_00, peak: 700_00, avatar: defaultAvatar('Early') });
    await house().report(yesterday, 'TooLate', 99_999_00, 9);
    const left = await runInDurableObject(house(), (_o, s) => s.storage.sql.exec('SELECT * FROM scores WHERE day < ?', today()).toArray());
    expect(left).toEqual([]);
  });

  it('posts text only when X keeps refusing the picture', async () => {
    await reset();
    const x = fakeX();
    await connect();
    await house().report(yesterday, 'Champ', 600_00, 1);
    x.pictureDown = 99;
    await cron();
    expect(x.posts).toHaveLength(0); // one more chance for the picture
    await cron(); await cron();
    expect(x.attached).toEqual([undefined]);
  });

  it('uploads the picture in steps when X refuses it in one request', async () => {
    await reset();
    const x = fakeX();
    await connect();
    await house().report(yesterday, 'Champ', 600_00, 1);
    x.pictureDown = 1;
    await cron();
    expect(x.steps).toEqual(['initialize', '7/append', '7/finalize']);
    expect(x.pictures).toHaveLength(1);
    expect(x.attached).toEqual(['7']);
  });

  it('keeps a new sign-in that arrives while X is refusing the old one', async () => {
    await reset();
    const x = fakeX();
    await connect();
    await house().report(yesterday, 'Champ', 600_00, 1);
    await expire();
    x.valid = 'revoked';
    const fresh = { access: 'new', refresh: 'new', expires: Date.now() + 7_200_000 };
    x.meanwhile = () => runInDurableObject(house(), (_o, s) => { s.storage.kv.put('x', fresh); });
    await cron();
    expect(await runInDurableObject(house(), (_o, s) => s.storage.kv.get('x'))).toEqual(fresh);
  });

  it('says so when X grants a sign-in without pictures', async () => {
    await reset();
    fakeX().scope = 'tweet.read users.read tweet.write offline.access';
    expect(await (await connect()).done.text()).toContain('Connected without pictures');
    expect(await (await get('/connect-x')).text()).toContain('Connected without pictures');
    expect(await house().xConnected()).toBe(true);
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

  it('sends a requested test post once, with the picture, and leaves scores and winners alone', async () => {
    await reset();
    const x = fakeX();
    await connect();
    const ask = (label: string) => runInDurableObject(house(), (o: any) => { o.env = { ...o.env, TEST_POST: label + ':tester_one' }; });
    await house().report(today(), 'Tester_One', 600_00, 1);
    const before = await house().leaderboard(null);
    const run = () => house().testPost();
    await ask('a');
    x.pictureDown = 2; // refused at once and in steps, for a passing reason
    await run();
    expect(x.posts).toHaveLength(0);
    await run(); await run();
    expect(x.posts).toHaveLength(1);
    expect(x.posts[0]).toContain('test post, not a result');
    expect(x.attached).toEqual(['m1']);
    expect(await house().leaderboard(null)).toEqual(before);
    // A firm no ends it.
    await ask('b');
    x.pictureDown = 2; x.pictureStatus = 403;
    await run(); await run();
    expect(x.posts).toHaveLength(1);
    // If X fails during the post itself, it may have gone out, so it is never sent again.
    await ask('c');
    x.down = 1;
    await run(); await run();
    expect(x.down).toBe(0);
    expect(x.posts).toHaveLength(1);
    await ask('');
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
