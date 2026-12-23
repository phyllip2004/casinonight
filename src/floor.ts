import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index.ts';
import { cleanChat } from './names.ts';
import { today } from './util.ts';

/** What the server knows about a seated player. It is kept on the socket, so it survives hibernation and leaves with them. */
export interface Seat { username: string; avatar: string; balance: number; day: string }
interface Held extends Seat { table: string; at: number; said: number[] }

export const SEATS = 5;
const SILENT = 90_000; // apps ping every 30 seconds, so a longer silence means the phone is gone
const HISTORY = 30;
export const TABLE_ID = /^[0-9a-f]{8}$/;

/**
 * One object per game, holding all of its shared tables. A table exists while somebody sits at it. It only carries
 * who is there and what they say: bets stay in each Player object, so nothing here can touch money.
 */
export class Floor extends DurableObject<Env> {
  private sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT, username TEXT, text TEXT, at INTEGER)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private held = (ws: WebSocket) => ws.deserializeAttachment() as Held;

  /** Everyone still here, longest seated first. Sockets that went silent are dropped on the way. */
  private live(tag?: string, except?: WebSocket) {
    return this.ctx.getWebSockets(tag).filter(ws => {
      if (ws === except || ws.readyState !== WebSocket.OPEN) return false;
      const seen = Math.max(this.held(ws).at, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
      if (Date.now() - seen < SILENT) return true;
      ws.close(4000, 'silent');
      return false;
    }).sort((a, b) => this.held(a).at - this.held(b).at);
  }

  private seat = ({ username, avatar, balance, day }: Held): Seat => ({ username, avatar, balance, day });

  private tell(table: string, message: object, except?: WebSocket) {
    const text = JSON.stringify(message);
    for (const ws of this.live('t:' + table, except)) try { ws.send(text); } catch { /* it is closing */ }
  }
  private tellSeats(table: string, except?: WebSocket) {
    this.tell(table, { seats: this.live('t:' + table, except).map(ws => this.seat(this.held(ws))) }, except);
  }

  /** Tables that can be joined, fullest first. */
  async tables() {
    const all = new Map<string, Seat[]>();
    for (const ws of this.live()) {
      const h = this.held(ws);
      all.set(h.table, [...(all.get(h.table) ?? []), this.seat(h)]);
    }
    const list = [...all].map(([id, seats]) => ({ id, seats }));
    const open = list.filter(t => t.seats.length < SEATS).sort((a, b) => b.seats.length - a.seats.length);
    return { tables: open.slice(0, 20), full: list.length - open.length };
  }

  /** Seats a player. The Worker has already checked who they are. */
  override async fetch(req: Request): Promise<Response> {
    const { table, username, avatar, balance, day } = JSON.parse(decodeURIComponent(req.headers.get('x-seat')!)) as Held;
    const seat = { username, avatar, balance, day };
    const { 0: client, 1: server } = new WebSocketPair();
    const mine = this.live('u:' + seat.username);
    const others = this.live('t:' + table).filter(ws => !mine.includes(ws));
    if (others.length >= SEATS) {
      server.accept();
      server.close(4004, 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.prune(); // before sitting down, so a table left empty for long starts afresh
    // One seat each: the newest connection wins, so a second phone or a reconnect takes over.
    const left = new Set(mine.map(ws => this.held(ws).table));
    this.ctx.acceptWebSocket(server, ['t:' + table, 'u:' + seat.username]);
    server.serializeAttachment({ ...seat, table, at: Date.now(), said: mine.flatMap(ws => this.held(ws).said) } satisfies Held);
    for (const ws of mine) ws.close(4001, 'moved');

    server.send(JSON.stringify({ chats: this.sql.exec('SELECT id, username, text, at FROM chat WHERE tbl = ? ORDER BY id', table).toArray() }));
    for (const t of new Set([...left, table])) this.tellSeats(t);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Forgets the chat of tables that nobody has used for ten minutes, and anything said before today. */
  private prune() {
    const used = new Set(this.live().map(ws => this.held(ws).table));
    for (const { tbl, last } of this.sql.exec<{ tbl: string; last: number }>('SELECT tbl, MAX(at) last FROM chat GROUP BY tbl').toArray()) {
      if (!used.has(tbl) && Date.now() - last > 600_000) this.sql.exec('DELETE FROM chat WHERE tbl = ?', tbl);
    }
    this.sql.exec('DELETE FROM chat WHERE at < ?', Date.parse(today()));
  }

  override async alarm() {
    this.prune();
    if (this.sql.exec('SELECT 1 FROM chat LIMIT 1').toArray().length) await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
  }

  /** Shows a player's new balance to the others at their table. */
  async update(username: string, balance: number, day: string) {
    for (const ws of this.live('u:' + username)) {
      ws.serializeAttachment({ ...this.held(ws), balance, day });
      this.tellSeats(this.held(ws).table);
    }
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 2000) return ws.close(1009, 'too long');
    const h = this.held(ws), now = Date.now();
    let say: unknown;
    try { say = JSON.parse(raw)?.say; } catch { /* handled below */ }
    if (typeof say !== 'string') return;
    // Five messages in ten seconds. Refused ones count too, so hammering does not help.
    const said = [...h.said.filter(t => now - t < 10_000), now].slice(-6);
    ws.serializeAttachment({ ...h, said });
    if (said.length > 5) return ws.send(JSON.stringify({ error: 'Slow down a little. Try again in a few seconds.' }));
    const chat = cleanChat(say);
    if ('error' in chat) return ws.send(JSON.stringify(chat));
    if (!chat.text) return;
    const { id } = this.sql.exec<{ id: number }>('INSERT INTO chat (tbl, username, text, at) VALUES (?, ?, ?, ?) RETURNING id', h.table, h.username, chat.text, now).one();
    this.sql.exec('DELETE FROM chat WHERE tbl = ? AND id NOT IN (SELECT id FROM chat WHERE tbl = ? ORDER BY id DESC LIMIT ?)', h.table, h.table, HISTORY);
    this.tell(h.table, { chat: { id, username: h.username, text: chat.text, at: now } });
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + 3_600_000);
  }

  override async webSocketClose(ws: WebSocket) { this.tellSeats(this.held(ws).table, ws); }
  override async webSocketError(ws: WebSocket) { this.tellSeats(this.held(ws).table, ws); }
}
