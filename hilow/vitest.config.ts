import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Stands in for the platform. The code is a letter 43 times over, and so is the session it gives.
const people: Record<string, { name: string; registered: boolean; chat: boolean }> = {
  a: { name: 'Lucky Lou', registered: true, chat: true }, b: { name: 'Quiet Sam', registered: true, chat: false }, l: { name: 'Dapple_Gray Rider_23', registered: true, chat: true }, g: { name: 'Merry Otter 12345', registered: false, chat: false },
};
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
async function platform(req: Request) {
  const path = new URL(req.url).pathname;
  if (req.headers.get('origin') !== 'https://casino.test') return answer({}, 403);
  if (path === '/api/v1/app/session') { const { appId, code } = await req.json() as any; return appId === 'casino-night' && people[code[0]] ? answer({ token: code }, 201) : answer({}, 403); }
  // Remixes and the party: says back what it was sent, so the test sees that it arrived whole
  if (/\/(gallery|creations|party)/.test(path)) return req.headers.get('authorization') ? answer({ path, method: req.method, body: req.method === 'POST' ? await req.json() : null }, path.endsWith('/bad') ? 404 : 200) : answer({}, 401);
  const p = people[req.headers.get('authorization')?.slice(7, 8) ?? ''];
  return p ? answer({ player: { displayName: p.name, registered: p.registered }, chat: p.chat }) : answer({}, 401);
}

export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: './hilow/wrangler.jsonc' }, miniflare: { serviceBindings: { HILOW: platform as any } } })],
  test: { include: ['hilow/**/*.test.ts'], deps: { optimizer: { ssr: { enabled: true, include: ['obscenity'] } } } },
});
