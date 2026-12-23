import { DurableObject } from 'cloudflare:workers';
import { defaultAvatar, validAvatar } from '../public/avatar.js';
import { type Day, GameError, isBust, newDay, play, publicDay } from './engine/index.ts';
import type { Env } from './index.ts';
import { randomHex, secureRand, sha256, today } from './util.ts';

interface Account { username: string; salt: string; hash: string }
interface Score { username: string; avatar: string; balance: number; at: number }
type Reply<T> = ({ ok: true } & T) | { ok: false; status: number; error: string };
const no = (status: number, error: string) => ({ ok: false as const, status, error });

async function hashPassword(password: string, salt: string) {
  const te = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', te.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(salt), iterations: 100_000 }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** One object per username. It owns the account and today's money, so a player's bets can never race. */
export class Player extends DurableObject<Env> {
  private recent: number[] = [];
  private get kv() { return this.ctx.storage.kv; }

  async signup(username: string, password: string): Promise<Reply<{ token: string }>> {
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    if (this.kv.get('account')) return no(409, 'That username is taken.');
    this.kv.put('account', { username, salt, hash } satisfies Account);
    return { ok: true, token: await this.newSession() };
  }

  async exists() { return !!this.kv.get('account'); }

  async login(password: string): Promise<Reply<{ token: string }>> {
    const account = this.kv.get<Account>('account');
    const wrong = 'That username and password do not match.';
    if (!account) return no(401, wrong);
    const tries = this.kv.get<{ n: number; until: number }>('tries') ?? { n: 0, until: 0 };
    if (tries.until < Date.now()) tries.n = 0;
    if (tries.n >= 8) return no(429, 'Too many attempts. Try again in 15 minutes.');
    // Counted before the slow hash, so parallel guesses cannot slip past the limit.
    this.kv.put('tries', { n: tries.n + 1, until: Date.now() + 15 * 60_000 });
    if ((await hashPassword(password, account.salt)) !== account.hash) return no(401, wrong);
    this.kv.delete('tries');
    return { ok: true, token: await this.newSession() };
  }

  private async newSession() {
    const token = randomHex(24);
    const hash = await sha256(token);
    const sessions = this.kv.get<string[]>('sessions') ?? [];
    this.kv.put('sessions', [...sessions, hash].slice(-5));
    return token;
  }

  private async account(token: string) {
    const hash = await sha256(token);
    return this.kv.get<string[]>('sessions')?.includes(hash) ? this.kv.get<Account>('account')! : null;
  }

  async logout(token: string) {
    const hash = await sha256(token);
    this.kv.put('sessions', (this.kv.get<string[]>('sessions') ?? []).filter(s => s !== hash));
  }

  /** Today's state. Anything from an earlier day is overwritten, which is the daily reset. */
  private day(): Day {
    const saved = this.kv.get<Day>('day');
    return saved?.day === today() ? saved : newDay(today());
  }

  async me(token: string) {
    const a = await this.account(token);
    return a && { username: a.username, avatar: this.avatar(a), ...publicDay(this.day()) };
  }

  /** What others at a shared table may see. */
  async seat(token: string) {
    const a = await this.account(token), d = this.day();
    return a && { username: a.username, avatar: this.avatar(a), balance: d.balance, day: d.day, bust: isBust(d) };
  }

  private avatar(a: Account) { return this.kv.get<string>('avatar') ?? defaultAvatar(a.username); }

  /** The avatar belongs to the account, so it survives the daily reset. */
  async setAvatar(token: string, avatar: unknown): Promise<Reply<{}>> {
    const a = await this.account(token);
    if (!a) return no(401, 'Please sign in again.');
    if (!validAvatar(avatar)) return no(400, 'That avatar is not valid.');
    this.kv.put('avatar', avatar as string);
    await this.env.HOUSE.getByName('house').setAvatar(a.username, avatar as string);
    return { ok: true };
  }

  async play(token: string, req: unknown): Promise<Reply<{ json: string }>> {
    const a = await this.account(token);
    if (!a) return no(401, 'Please sign in again.');
    const now = Date.now();
    this.recent = this.recent.filter(t => now - t < 1000);
    if (this.recent.length >= 8) return no(429, 'Slow down a little.');
    this.recent.push(now);

    // Synchronous from here to the last put: nothing else can run in between.
    try {
      const { day, round } = play(this.day(), req, secureRand);
      this.kv.put('day', day);
      // Money on the table is not counted until it is won back.
      this.kv.put('score:' + day.day, { username: a.username, avatar: this.avatar(a), balance: day.balance, at: now } satisfies Score);
      if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + 3000);
      return { ok: true, json: JSON.stringify({ round, me: { username: a.username, avatar: this.avatar(a), ...publicDay(day) } }) };
    } catch (e) {
      if (e instanceof GameError) return no(400, e.message);
      throw e;
    }
  }

  /** Sends scores to the leaderboard, at most once every few seconds. A failed alarm is retried by the platform. */
  override async alarm() {
    for (const [key, s] of [...this.kv.list<Score>({ prefix: 'score:' })]) {
      await this.env.HOUSE.getByName('house').report(key.slice(6), s.username, s.balance, s.at, this.kv.get<string>('avatar') ?? s.avatar);
      // Keep it if a newer bet landed while we were reporting.
      if (this.kv.get<{ at: number }>(key)?.at === s.at) this.kv.delete(key);
      else if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 3000);
    }
  }
}
