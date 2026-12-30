import { DurableObject } from 'cloudflare:workers';
import { defaultAvatar, validAvatar } from '../public/avatar.js';
import { type Bank, cashOut, dress, emptyBank, face, nextDay, peak, publicBank, score } from './bank.ts';
import { type Day, GameError, isBust, newDay, play, publicDay } from './engine/index.ts';
import type { Env } from './index.ts';
import { randomHex, secureRand, sha256, today } from './util.ts';

interface Account { username: string; salt: string; hash: string }
interface Score { username: string; avatar: string; balance: number; peak?: number; at: number }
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

  /** Seats a player whom another service has already identified. Only the Hi-Low version calls this. The account can't be opened with a password. */
  async enter(username: string): Promise<string> {
    if (!this.kv.get('account')) this.kv.put('account', { username, salt: randomHex(16), hash: '' } satisfies Account);
    return this.newSession();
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

  /** Today's state. An earlier day is closed first: its winnings go to the bank and it is replaced, so it cannot be banked twice. */
  private day(): Day {
    const saved = this.kv.get<Day>('day');
    const early = this.env.EARLY_RESET, now = !!early?.startsWith(today() + ':') && this.kv.get('reset') !== early;
    if (now) {
      this.kv.put('reset', early); // also for players with no money yet, whose day starts after the reset
      this.kv.delete('score:' + today());
    }
    if (!saved) return newDay(today());
    if (saved.day === today() && !now) return saved;
    const next = nextDay(this.bank(), saved, today());
    this.kv.put('bank', next.bank);
    this.kv.put('day', next.day);
    return next.day;
  }

  /** The bank belongs to the account, so it survives the daily reset. */
  private bank() { return this.kv.get<Bank>('bank') ?? emptyBank(); }

  /** Everything the player's own screen needs. */
  private view(a: Account) {
    const d = this.day(), day = { ...publicDay(d), peak: peak(d) }; // before the bank, which it may add to
    return { username: a.username, avatar: this.avatar(a), self: this.self(a), ...day, ...publicBank(this.bank()) };
  }

  async me(token: string) {
    const a = await this.account(token);
    return a && this.view(a);
  }

  /** What others at a shared table may see. */
  async seat(token: string) {
    const a = await this.account(token), d = this.day();
    return a && { username: a.username, avatar: this.avatar(a), balance: d.balance, day: d.day, bust: isBust(d) };
  }

  /** The player's own face, which others may not see if a pet leads. */
  private self(a: Account) { return this.kv.get<string>('avatar') ?? defaultAvatar(a.username); }
  private avatar(a: Account) { return face(this.bank(), this.self(a)); }

  /** Saves the look of the player or a pet. Looks belong to the account, so they survive the daily reset. */
  async setAvatar(token: string, avatar: unknown, pay: unknown, lead: unknown): Promise<Reply<{ json: string }>> {
    const a = await this.account(token);
    if (!a) return no(401, 'Please sign in again.');
    if (!validAvatar(avatar)) return no(400, 'That avatar is not valid.');
    this.day(); // last night's winnings can be spent at once
    try {
      this.kv.put('bank', dress(this.bank(), avatar as string, pay, lead));
    } catch (e) {
      if (e instanceof GameError) return no(400, e.message);
      throw e;
    }
    if (!/^[A-Z]/.test(avatar as string)) this.kv.put('avatar', avatar as string);
    const json = JSON.stringify({ me: this.view(a) });
    await this.env.HOUSE.getByName('house').setAvatar(a.username, this.avatar(a));
    return { ok: true, json };
  }

  /** Moves some of today's winnings to the bank. The score stays the same, so the leaderboard need not hear of it. */
  async cashOut(token: string, amount: unknown): Promise<Reply<{ json: string }>> {
    const a = await this.account(token);
    if (!a) return no(401, 'Please sign in again.');
    try {
      const day = this.day(), next = cashOut(this.bank(), day, amount);
      this.kv.put('bank', next.bank);
      this.kv.put('day', next.day);
      return { ok: true, json: JSON.stringify({ me: this.view(a) }) };
    } catch (e) {
      if (e instanceof GameError) return no(400, e.message);
      throw e;
    }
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
      const before = this.day(), { day, round } = play(before, req, secureRand);
      day.peak = Math.max(peak(before), peak(day));
      this.kv.put('day', day);
      // Money on the table is not counted until it is won back.
      this.kv.put('score:' + day.day, { username: a.username, avatar: this.avatar(a), balance: score(day), peak: day.peak, at: now } satisfies Score);
      if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + 3000);
      return { ok: true, json: JSON.stringify({ round, me: this.view(a) }) };
    } catch (e) {
      if (e instanceof GameError) return no(400, e.message);
      throw e;
    }
  }

  /** Sends scores to the leaderboard, at most once every few seconds. A failed alarm is retried by the platform. */
  override async alarm() {
    this.day(); // an early reset drops the score from before it
    for (const [key, s] of [...this.kv.list<Score>({ prefix: 'score:' })]) {
      await this.env.HOUSE.getByName('house').report(key.slice(6), s.username, s.balance, s.at, this.avatar(this.kv.get<Account>('account')!), s.peak);
      // Keep it if a newer bet landed while we were reporting.
      if (this.kv.get<{ at: number }>(key)?.at === s.at) this.kv.delete(key);
      else if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 3000);
    }
  }
}
