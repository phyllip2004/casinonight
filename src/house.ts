import { DurableObject } from 'cloudflare:workers';
import { START } from './engine/index.ts';
import type { Env } from './index.ts';
import { today } from './util.ts';
import { type XKeys, postToX, winnerText } from './x.ts';

type WinnerRow = { day: string; username: string; balance: number; players: number; status: string; tries: number };
const MAX_TRIES = 30;

/** A single object that keeps the worldwide leaderboard, closes each day and announces the winner. */
export class House extends DurableObject<Env> {
  private sql: SqlStorage;
  private busy = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS scores (day TEXT, username TEXT, balance INTEGER, at INTEGER, PRIMARY KEY (day, username)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS ranking ON scores (day, balance DESC, at);
      CREATE TABLE IF NOT EXISTS winners (day TEXT PRIMARY KEY, username TEXT, balance INTEGER, players INTEGER, status TEXT, tries INTEGER DEFAULT 0, post_id TEXT, error TEXT);
      CREATE TABLE IF NOT EXISTS signups (day TEXT, ip TEXT, n INTEGER, PRIMARY KEY (day, ip));
    `);
  }

  async report(day: string, username: string, balance: number, at: number) {
    if (this.sql.exec('SELECT 1 FROM winners WHERE day = ?', day).toArray().length) return; // too late, day closed
    this.sql.exec(
      `INSERT INTO scores VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET balance = excluded.balance, at = excluded.at
       WHERE excluded.at >= scores.at`, day, username, balance, at);
  }

  /** Reserves one of the day's sign-ups for this address. */
  async allowSignup(ip: string, max: number) {
    const row = this.sql.exec<{ n: number }>('INSERT INTO signups VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n', today(), ip).one();
    return row.n <= max;
  }

  async leaderboard(username: string | null) {
    const day = today();
    const top = this.sql.exec<{ username: string; balance: number }>(
      'SELECT username, balance FROM scores WHERE day = ? ORDER BY balance DESC, at LIMIT 20', day).toArray();
    const players = this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM scores WHERE day = ?', day).one().n;
    let rank: number | null = null;
    if (username) {
      const mine = this.sql.exec<{ balance: number; at: number }>('SELECT balance, at FROM scores WHERE day = ? AND username = ?', day, username).toArray()[0];
      if (mine) rank = 1 + this.sql.exec<{ n: number }>(
        'SELECT COUNT(*) n FROM scores WHERE day = ? AND (balance > ? OR (balance = ? AND at < ?))', day, mine.balance, mine.balance, mine.at).one().n;
    }
    const champion = this.sql.exec<{ day: string; username: string; balance: number }>(
      'SELECT day, username, balance FROM winners WHERE day = ?', today(Date.now() - 86_400_000)).toArray()[0] ?? null;
    return { top, players, rank, champion: champion && { ...champion, profit: champion.balance - START } };
  }

  /** Closes every finished day, then sends any winner post still outstanding. Safe to run repeatedly. */
  async closeDays() {
    const now = today();
    this.ctx.storage.transactionSync(() => {
      const days = this.sql.exec<{ day: string }>('SELECT DISTINCT day FROM scores WHERE day < ? ORDER BY day', now).toArray();
      for (const { day } of days) {
        const top = this.sql.exec<{ username: string; balance: number }>('SELECT username, balance FROM scores WHERE day = ? ORDER BY balance DESC, at LIMIT 1', day).one();
        const players = this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM scores WHERE day = ?', day).one().n;
        this.sql.exec("INSERT OR IGNORE INTO winners (day, username, balance, players, status) VALUES (?, ?, ?, ?, 'pending')", day, top.username, top.balance, players);
      }
      // The reset: every score and sign-up record from before today is erased.
      this.sql.exec('DELETE FROM scores WHERE day < ?', now);
      this.sql.exec('DELETE FROM signups WHERE day < ?', now);
      // Yesterday's result is news; anything older is not worth posting late.
      this.sql.exec("UPDATE winners SET status = 'expired' WHERE status = 'pending' AND day < ?", today(Date.now() - 86_400_000));
    });
    await this.announce();
  }

  private async announce() {
    if (this.busy) return;
    this.busy = true;
    try {
      const w = this.sql.exec<WinnerRow>("SELECT * FROM winners WHERE status = 'pending' AND tries < ? ORDER BY day LIMIT 1", MAX_TRIES).toArray()[0];
      if (!w) return;
      const { X_API_KEY: key, X_API_SECRET: secret, X_ACCESS_TOKEN: token, X_ACCESS_SECRET: tokenSecret } = this.env;
      const text = winnerText(w);
      if (!key || !secret || !token || !tokenSecret) {
        console.log({ message: 'X keys are not set, so the winner was not posted', text });
        return;
      }
      this.sql.exec('UPDATE winners SET tries = tries + 1 WHERE day = ?', w.day);
      try {
        const id = await postToX(text, { key, secret, token, tokenSecret } satisfies XKeys, this.env.X_API_BASE);
        this.sql.exec("UPDATE winners SET status = 'posted', post_id = ?, error = NULL WHERE day = ?", id, w.day);
        console.log({ message: 'Posted the winner to X', day: w.day, id });
      } catch (e) {
        this.sql.exec('UPDATE winners SET error = ? WHERE day = ?', String(e), w.day);
        console.error({ message: 'Posting to X failed, will retry', day: w.day, error: String(e) });
      }
    } finally {
      this.busy = false;
    }
  }
}
