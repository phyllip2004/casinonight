import { createExecutionContext, env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import worker, { type Env } from './index.ts';

const SITE = 'https://casino.test';
async function call(path: string, { method = 'GET', body, cookie = '', headers = {} }: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  return worker.fetch!(new Request(SITE + path, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { origin: SITE, cookie, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers } }) as any, env as unknown as Env, createExecutionContext());
}
const enter = async (who: string) => { const r = await call('/enter', { method: 'POST', body: { code: who.repeat(43) } }); return { status: r.status, cookie: r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') }; };

describe('Casino Night inside Hi-Low', () => {
  it('serves nothing but the door to anyone Hi-Low has not named', async () => {
    for (const path of ['/', '/app.js', '/index.html']) { const r = await call(path); expect(r.status).toBe(403); expect(await r.text()).toContain('Open this one from Hi-Low'); }
    for (const path of ['/api/me', '/api/leaderboard', '/api/tables']) expect((await call(path)).status).toBe(401);
    expect((await call('/api/signup', { method: 'POST', body: { username: 'Sneaky', password: 'correct horse' } })).status).toBe(401);
    expect((await call('/', { cookie: `__Host-hilow=${'x'.repeat(43)}; casino=Lucky_Lou.${'0'.repeat(48)}` })).status).toBe(403);
  });
  it('refuses guests, bad codes and other sites', async () => {
    expect((await enter('g')).status).toBe(403);
    expect((await enter('z')).status).toBe(403);
    expect((await call('/enter', { method: 'POST', body: { code: 'a'.repeat(43) }, headers: { origin: 'https://evil.test' } })).status).toBe(403);
  });
  it('seats a registered player under their Hi-Low name', async () => {
    const { status, cookie } = await enter('a');
    expect(status).toBe(204);
    expect(await (await call('/api/me', { cookie })).json()).toMatchObject({ me: { username: 'Lucky_Lou', balance: 500_00 } });
    expect(await (await call('/', { cookie })).text()).toContain('data-hilow="https://');
    expect((await call('/api/play', { method: 'POST', body: { game: 'slots', bet: 100 }, cookie })).status).toBe(200);
    for (const path of ['/api/signup', '/api/login']) expect((await call(path, { method: 'POST', body: { username: 'Lucky_Lou', password: '' }, cookie })).status).toBe(404);
    expect((await call('/connect-x', { cookie })).status).toBe(404);
  });
  it('takes the longest name Hi-Low allows', async () => {
    const { cookie } = await enter('l');
    expect(await (await call('/api/me', { cookie })).json()).toMatchObject({ me: { username: 'Dapple_Gray_Rider_23' } });
    expect((await call('/api/play', { method: 'POST', body: { game: 'slots', bet: 100 }, cookie })).status).toBe(200);
  });
  it('does not let one player use the seat of another, and gives a lost seat back', async () => {
    const a = (await enter('a')).cookie, b = (await enter('b')).cookie;
    const mixed = [b.split('; ')[0], a.split('; ')[1]].join('; ');
    expect((await call('/api/me', { cookie: mixed })).status).toBe(401);
    expect((await call('/', { cookie: mixed })).headers.get('set-cookie')).toContain('casino=Quiet_Sam.');
  });
  it('keeps players without chat away from shared tables', async () => {
    const { cookie } = await enter('b');
    const sit = (cookie: string) => call('/api/table?game=slots&table=0123abcd', { cookie, headers: { upgrade: 'websocket' } });
    const ws = (await sit(cookie)).webSocket!, closed = new Promise<number>(r => ws.addEventListener('close', e => r(e.code)));
    ws.accept();
    expect(await closed).toBe(4005);
    const fine = (await sit((await enter('a')).cookie)).webSocket!; fine.accept(); fine.close();
  });
});
