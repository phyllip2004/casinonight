import { createExecutionContext, env, runInDurableObject, waitOnExecutionContext } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../src/index.ts';
import { cleanChat } from '../src/names.ts';

const E = env as unknown as Env;
const HOST = 'https://casino.test';
let ip = 0;
const send = async (path: string, init: RequestInit = {}) => {
  const ctx = createExecutionContext();
  const res = await worker.fetch!(new Request(HOST + path, init) as any, E, ctx);
  await waitOnExecutionContext(ctx);
  return res;
};
const post = (path: string, body: unknown, cookie = '') => send(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', cookie, 'cf-connecting-ip': `10.1.0.${ip}` } });
const signup = async (username: string) => { ip++; return (await post('/api/signup', { username, password: 'correct horse' })).headers.get('set-cookie')!.split(';')[0]; };
const open = (cookie: string, table: string, game = 'slots', origin = HOST) => send(`/api/table?game=${game}&table=${table}`, { headers: { cookie, origin, upgrade: 'websocket' } });
const tables = async (cookie: string, game = 'slots') => (await (await send('/api/tables?game=' + game, { headers: { cookie } })).json()) as any;

async function sit(cookie: string, table: string, game?: string) {
  const ws = (await open(cookie, table, game)).webSocket!;
  const p = { ws, seats: [] as any[], said: [] as string[], errors: [] as string[], closed: 0, say: (text: string) => ws.send(JSON.stringify({ say: text })) };
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data as string);
    if (m.seats) p.seats = m.seats;
    for (const c of [...(m.chats ?? []), ...(m.chat ? [m.chat] : [])]) p.said.push(`${c.username}: ${c.text}`);
    if (m.error) p.errors.push(m.error);
  });
  ws.addEventListener('close', e => { p.closed = e.code; });
  ws.accept();
  return p;
}
const names = (p: { seats: any[] }) => p.seats.map(s => s.username);

describe('shared tables', () => {
  it('seats up to five, shows names and money, and frees a seat when someone leaves', async () => {
    const who = await Promise.all(['Ann1', 'Ben1', 'Cat1', 'Dan1', 'Eve1', 'Fay1'].map(signup));
    const at: Awaited<ReturnType<typeof sit>>[] = [];
    for (const c of who.slice(0, 4)) at.push(await sit(c, 'aaaaaaaa'));
    expect((await tables(who[5])).tables).toMatchObject([{ id: 'aaaaaaaa', seats: [{ username: 'Ann1', balance: 500_00 }, {}, {}, {}] }]);
    at.push(await sit(who[4], 'aaaaaaaa'));
    await vi.waitFor(() => expect(names(at[0])).toEqual(['Ann1', 'Ben1', 'Cat1', 'Dan1', 'Eve1']));
    expect(await tables(who[5])).toMatchObject({ tables: [], full: 1 });
    const late = await sit(who[5], 'aaaaaaaa');
    await vi.waitFor(() => expect(late.closed).toBe(4004));
    at[1].ws.close(1000);
    await vi.waitFor(() => expect(names(at[0])).toEqual(['Ann1', 'Cat1', 'Dan1', 'Eve1']));
    expect(Object.keys(at[0].seats[0]).sort()).toEqual(['avatar', 'balance', 'day', 'username']);
  });

  it('shows a new balance to the others, and only for a bet the server took', async () => {
    const [a, b] = [await signup('Gil1'), await signup('Hal1')];
    const [x, y] = [await sit(a, 'bbbbbbbb'), await sit(b, 'bbbbbbbb')];
    const r = (await (await post('/api/play', { game: 'slots', bet: 100_00, shared: true, balance: 1e9 }, a)).json()) as any;
    await vi.waitFor(() => expect(y.seats.find(s => s.username === 'Gil1').balance).toBe(r.me.balance));
    x.ws.send(JSON.stringify({ balance: 1e9, seats: [] }));
    expect((await post('/api/play', { game: 'slots', bet: 1e12, shared: true }, a)).status).toBe(400);
    x.say('hi');
    await vi.waitFor(() => expect(y.said).toEqual(['Gil1: hi']));
    expect(y.seats.find(s => s.username === 'Gil1').balance).toBe(r.me.balance);
  });

  it('keeps chat to its own table, with history for newcomers and a speed limit', async () => {
    const [a, b, c] = await Promise.all(['Ida1', 'Jon1', 'Kim1'].map(signup));
    const [x, other] = [await sit(a, 'cccccccc'), await sit(b, 'dddddddd')];
    for (let i = 1; i <= 7; i++) x.say('message ' + i);
    await vi.waitFor(() => expect(x.errors).toHaveLength(2));
    const y = await sit(c, 'cccccccc');
    await vi.waitFor(() => expect(y.said).toHaveLength(5));
    expect(y.said[0]).toBe('Ida1: message 1');
    expect(other.said).toEqual([]);
  });

  it('lists open tables from every game together, fullest first', async () => {
    const [a, b, c] = await Promise.all(['Quin1', 'Rae1', 'Sol1'].map(signup));
    await sit(a, '33333333', 'craps');
    await sit(b, '44444444', 'baccarat');
    await sit(c, '44444444', 'baccarat');
    await vi.waitFor(async () => {
      const all = ((await (await send('/api/tables', { headers: { cookie: a } })).json()) as any).tables.filter((t: any) => /^[34]/.test(t.id));
      expect(all).toMatchObject([{ game: 'baccarat', id: '44444444', seats: [{ username: 'Rae1' }, { username: 'Sol1' }] }, { game: 'craps', id: '33333333', seats: [{ username: 'Quin1' }] }]);
    }, { timeout: 4000, interval: 300 });
    expect((await send('/api/tables')).status).toBe(401);
  });

  it('gives each player one seat, so reconnecting never doubles them', async () => {
    const [a, b] = [await signup('Lea1'), await signup('Max1')];
    const watcher = await sit(b, 'eeeeeeee');
    const first = await sit(a, 'eeeeeeee');
    const second = await sit(a, 'eeeeeeee');
    await vi.waitFor(() => expect(first.closed).toBe(4001));
    await vi.waitFor(() => expect(names(watcher)).toEqual(['Max1', 'Lea1']));
    await sit(a, 'ffffffff');
    await vi.waitFor(() => expect(names(watcher)).toEqual(['Max1']));
    expect(second.closed).toBe(4001);
  });

  it('drops phones that went silent and forgets chat nobody is using', async () => {
    const [a, b] = [await signup('Ned1'), await signup('Oli1')];
    const p = await sit(a, '11111111', 'plinko');
    p.say('anyone here');
    await vi.waitFor(() => expect(p.said).toHaveLength(1));
    const floor = E.FLOOR.getByName('plinko');
    await runInDurableObject(floor, (_o, s) => {
      for (const ws of s.getWebSockets()) ws.serializeAttachment({ ...ws.deserializeAttachment(), at: 0 });
      s.storage.sql.exec('UPDATE chat SET at = at - 700000');
    });
    expect((await tables(b, 'plinko')).tables).toEqual([]);
    const q = await sit(b, '11111111', 'plinko');
    await vi.waitFor(() => expect(names(q)).toEqual(['Oli1']));
    expect(q.said).toEqual([]);
  });

  it('refuses strangers, other sites and made-up games or tables', async () => {
    const a = await signup('Pia1');
    expect((await open('', '22222222')).status).toBe(401);
    expect((await open(a, '22222222', 'slots', 'https://evil.test')).status).toBe(403);
    expect((await open(a, '22222222', 'chess')).status).toBe(404);
    expect((await open(a, 'my table')).status).toBe(400);
    expect((await send('/api/tables?game=slots')).status).toBe(401);
  });

  it('cleans up what people type', () => {
    expect(cleanChat('  nice\n\u202e hand  ')).toEqual({ text: 'nice hand' });
    expect(cleanChat('I won. Me too, 3.5x!')).toEqual({ text: 'I won. Me too, 3.5x!' });
    expect(cleanChat('what the fuck') as any).toEqual({ text: expect.stringMatching(/^what the \*+$/) });
    expect(cleanChat('go to free-chips.com')).toHaveProperty('error');
    expect(cleanChat('x'.repeat(201))).toHaveProperty('error');
    expect(cleanChat('😀'.repeat(200))).toHaveProperty('text');
  });
});
