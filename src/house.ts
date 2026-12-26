import { DurableObject } from 'cloudflare:workers';
import { defaultAvatar } from '../public/avatar.js';
import { START } from './engine/index.ts';
import type { Env } from './index.ts';
import { winnerPicture } from './picture.ts';
import { today } from './util.ts';
import { NotConnected, Refused, type XTokens, noPictures, postToX, testText, uploadToX, winnerText, xTokens } from './x.ts';

type WinnerRow = { day: string; username: string; balance: number; players: number; status: string; tries: number; avatar: string | null };
type Ranked = { username: string; balance: number; avatar: string | null };
/** `peak` is the highest score of the day, and `balance` the score now. */
type Standing = Ranked & { peak: number };
const withFace = <T extends Ranked>(r: T) => ({ ...r, avatar: r.avatar ?? defaultAvatar(r.username) });
/** How many leaders the app lists, and how many of the biggest falls below them. */
const LISTED = 10, FALLEN = 3;
const MAX_TRIES = 30;
const TEST_TRIES = 20;
/** After this many failed tries the post goes out without its picture. */
const PICTURE_TRIES = 2;

/** A single object that keeps the worldwide leaderboard, closes each day and announces the winner. */
export class House extends DurableObject<Env> {
  private sql: SqlStorage;
  private busy = false;
  /** The refresh token of the sign-in last used. */
  private using = '';
  private testers: Set<string>;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS scores (day TEXT, username TEXT, balance INTEGER, at INTEGER, PRIMARY KEY (day, username)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS ranking ON scores (day, balance DESC, at);
      CREATE TABLE IF NOT EXISTS winners (day TEXT PRIMARY KEY, username TEXT, balance INTEGER, players INTEGER, status TEXT, tries INTEGER DEFAULT 0, post_id TEXT, error TEXT);
      CREATE TABLE IF NOT EXISTS signups (day TEXT, ip TEXT, n INTEGER, PRIMARY KEY (day, ip));
    `);
    // Added after the first release, so existing tables have to gain the column.
    for (const table of ['scores', 'winners']) {
      const has = this.sql.exec<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`).toArray().some(c => c.name === 'avatar');
      if (!has) this.sql.exec(`ALTER TABLE ${table} ADD COLUMN avatar TEXT`);
    }
    if (!this.sql.exec("SELECT 1 FROM pragma_table_info('scores') WHERE name = 'peak'").toArray().length) {
      this.sql.exec('ALTER TABLE scores ADD COLUMN peak INTEGER');
      this.sql.exec('UPDATE scores SET peak = MAX(balance, ?)', START); // the best that is known of a day already under way
    }
    const early = env.EARLY_RESET, kv = ctx.storage.kv;
    if (early?.startsWith(today() + ':') && kv.get<{ label: string }>('reset')?.label !== early) {
      // The old scores are kept aside, in case the reset has to be put right by hand.
      const old = this.sql.exec('SELECT * FROM scores WHERE day = ?', today()).toArray();
      kv.put('reset', { label: early, at: Date.now(), old });
      this.sql.exec('DELETE FROM scores WHERE day = ?', today());
    }
    this.testers = new Set((env.TEST_ACCOUNTS ?? '').toLowerCase().split(',').filter(Boolean));
    for (const name of this.testers) this.sql.exec('DELETE FROM scores WHERE lower(username) = ?', name);
  }

  async saveX(tokens: XTokens) { this.ctx.storage.kv.put('x', tokens); }
  async xConnected() { return !!this.ctx.storage.kv.get('x'); }
  /** False when X is connected but is known not to have allowed pictures. */
  async xPictures() { const x = this.ctx.storage.kv.get<XTokens>('x'); return !x || !noPictures(x); }

  /** Drops a sign-in that X refused, unless the owner has connected again in the meantime. */
  private forgetX() {
    if (this.ctx.storage.kv.get<XTokens>('x')?.refresh === this.using) this.ctx.storage.kv.delete('x');
  }

  /** A working access token. The replacement refresh token is saved before anything else can fail. */
  private async xAccess(renew = false): Promise<string> {
    const saved = this.ctx.storage.kv.get<XTokens>('x');
    if (!saved) throw new NotConnected('No X account is connected.');
    this.using = saved.refresh;
    if (!renew && saved.expires > Date.now() + 60_000) return saved.access;
    const next = await xTokens(this.env, { grant_type: 'refresh_token', refresh_token: saved.refresh });
    const current = this.ctx.storage.kv.get<XTokens>('x');
    if (current && current.refresh !== saved.refresh) { this.using = current.refresh; return current.access; } // connected again meanwhile
    this.using = next.refresh;
    this.ctx.storage.kv.put('x', next);
    await this.ctx.storage.sync();
    console.log({ message: 'Renewed the X sign-in', granted: next.scope });
    return next.access;
  }

  async report(day: string, username: string, balance: number, at: number, avatar = defaultAvatar(username), peak = Math.max(START, balance)) {
    if (this.testers.has(username.toLowerCase())) return;
    const reset = this.ctx.storage.kv.get<{ label: string; at: number }>('reset');
    if (reset?.label.startsWith(day + ':') && at < reset.at) return; // from before an early reset
    if (this.sql.exec('SELECT 1 FROM winners WHERE day = ?', day).toArray().length) return; // too late, day closed
    this.sql.exec(
      `INSERT INTO scores (day, username, balance, at, avatar, peak) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT DO UPDATE SET balance = excluded.balance, at = excluded.at, avatar = excluded.avatar, peak = excluded.peak
       WHERE excluded.at >= scores.at`, day, username, balance, at, avatar, peak);
  }

  /** Shows a new avatar at once for anyone already ranked. */
  async setAvatar(username: string, avatar: string) {
    this.sql.exec('UPDATE scores SET avatar = ? WHERE username = ?', avatar, username);
  }

  /** Reserves one of the day's sign-ups for this address. */
  async allowSignup(ip: string, max: number) {
    const row = this.sql.exec<{ n: number }>('INSERT INTO signups VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n', today(), ip).one();
    return row.n <= max;
  }

  async leaderboard(username: string | null) {
    const day = today();
    const top = this.sql.exec<Standing>(
      'SELECT username, balance, peak, avatar FROM scores WHERE day = ? ORDER BY balance DESC, at LIMIT ?', day, LISTED).toArray().map(withFace);
    // Whoever lost a fortune drops out of the leaders, so the biggest falls among the rest are listed too.
    const fallen = this.sql.exec<Standing>(
      `SELECT username, balance, peak, avatar FROM (SELECT * FROM scores WHERE day = ? ORDER BY balance DESC, at LIMIT -1 OFFSET ?)
       WHERE peak > ? AND peak > balance ORDER BY peak - balance DESC, at LIMIT ?`, day, LISTED, START, FALLEN).toArray().map(withFace);
    const players = this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM scores WHERE day = ?', day).one().n;
    let rank: number | null = null;
    if (username) {
      const mine = this.sql.exec<{ balance: number; at: number }>('SELECT balance, at FROM scores WHERE day = ? AND username = ?', day, username).toArray()[0];
      if (mine) rank = 1 + this.sql.exec<{ n: number }>(
        'SELECT COUNT(*) n FROM scores WHERE day = ? AND (balance > ? OR (balance = ? AND at < ?))', day, mine.balance, mine.balance, mine.at).one().n;
    }
    const champion = this.sql.exec<Ranked & { day: string }>(
      'SELECT day, username, balance, avatar FROM winners WHERE day = ?', today(Date.now() - 86_400_000)).toArray()[0] ?? null;
    return { top, fallen, players, rank, champion: champion && { ...withFace(champion), profit: champion.balance - START } };
  }

  /** Closes every finished day, then sends any winner post still outstanding. Safe to run repeatedly. */
  async closeDays() {
    const now = today();
    this.ctx.storage.transactionSync(() => {
      const days = this.sql.exec<{ day: string }>('SELECT DISTINCT day FROM scores WHERE day < ? ORDER BY day', now).toArray();
      for (const { day } of days) {
        const top = this.sql.exec<Ranked>('SELECT username, balance, avatar FROM scores WHERE day = ? ORDER BY balance DESC, at LIMIT 1', day).one();
        const players = this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM scores WHERE day = ?', day).one().n;
        this.sql.exec("INSERT OR IGNORE INTO winners (day, username, balance, players, avatar, status) VALUES (?, ?, ?, ?, ?, 'pending')", day, top.username, top.balance, players, top.avatar);
      }
      // The reset: every score and sign-up record from before today is erased.
      this.sql.exec('DELETE FROM scores WHERE day < ?', now);
      this.sql.exec('DELETE FROM signups WHERE day < ?', now);
      // Yesterday's result is news; anything older is not worth posting late.
      this.sql.exec("UPDATE winners SET status = 'expired' WHERE status = 'pending' AND day < ?", today(Date.now() - 86_400_000));
    });
    await this.announce();
  }

  /**
   * Sends the one test post named in TEST_POST ("label:username"), if there is one. Only a deploy can set it, and
   * scores and winners are only read. Failures before the post itself are tried again on the next run; the label is
   * used up just before posting, so whatever X answers, a label can never be posted twice.
   */
  async testPost() {
    const [label, username] = (this.env.TEST_POST ?? '').split(':');
    if (!label || !username || this.busy) return;
    const saved = this.ctx.storage.kv.get<{ label: string; tries: number; over: boolean }>('test');
    const state = saved?.label === label ? saved : { label, tries: 0, over: false };
    if (state.over) return;
    this.busy = true;
    const save = async () => { this.ctx.storage.kv.put('test', state); await this.ctx.storage.sync(); };
    try {
      const day = today();
      const row = this.sql.exec<Ranked>('SELECT username, balance, avatar FROM scores WHERE day = ? AND lower(username) = lower(?)', day, username).toArray()[0];
      if (!row || !(await this.xConnected()) || !(await this.xPictures())) {
        console.log({ message: 'Test post is waiting', label, ranked: !!row, connected: await this.xConnected(), pictures: await this.xPictures() });
        return;
      }
      state.over = ++state.tries >= TEST_TRIES;
      await save();
      const access = await this.xAccess(state.tries === 1); // renewing once logs which permissions X granted
      const media = await uploadToX(this.env, await winnerPicture({ ...withFace(row), day, players: 1 }, 'Test, not a winner'), access);
      state.over = true;
      await save();
      const id = await postToX(this.env, testText(row), access, media);
      console.log({ message: 'Test post sent to X', label, id, media });
    } catch (e) {
      if (e instanceof NotConnected) this.forgetX();
      // X understood and said no, so asking again would change nothing.
      if (e instanceof Refused && e.status < 500 && e.status !== 429) state.over = true;
      await save();
      console.error({ message: 'Test post failed', label, tries: state.tries, willRetry: !state.over, error: String(e) });
    } finally {
      this.busy = false;
    }
  }

  private async announce() {
    if (this.busy) return;
    this.busy = true;
    try {
      const w = this.sql.exec<WinnerRow>("SELECT * FROM winners WHERE status = 'pending' AND tries < ? ORDER BY day LIMIT 1", MAX_TRIES).toArray()[0];
      if (!w) return;
      const text = winnerText(w);
      if (!this.env.X_CLIENT_ID || !this.env.X_CLIENT_SECRET || !(await this.xConnected())) {
        console.log({ message: 'No X account is connected, so the winner was not posted. Open /connect-x to connect one.', text });
        return;
      }
      this.sql.exec('UPDATE winners SET tries = tries + 1 WHERE day = ?', w.day);
      try {
        const access = await this.xAccess();
        let media: string | undefined;
        try {
          if (w.tries < PICTURE_TRIES) media = await uploadToX(this.env, await winnerPicture(withFace(w)), access);
        } catch (e) {
          if (e instanceof NotConnected || w.tries + 1 < PICTURE_TRIES) throw e;
          console.error({ message: 'The winner picture failed, posting text only', day: w.day, error: String(e) });
        }
        const id = await postToX(this.env, text, access, media);
        this.sql.exec("UPDATE winners SET status = 'posted', post_id = ?, error = NULL WHERE day = ?", id, w.day);
        console.log({ message: 'Posted the winner to X', day: w.day, id });
      } catch (e) {
        // A refused sign-in will not fix itself: forget it, so /connect-x asks for a new one and the post waits.
        if (e instanceof NotConnected) this.forgetX();
        this.sql.exec('UPDATE winners SET error = ? WHERE day = ?', String(e), w.day);
        console.error({ message: 'Posting to X failed, will retry', day: w.day, error: String(e) });
      }
    } finally {
      this.busy = false;
    }
  }
}
