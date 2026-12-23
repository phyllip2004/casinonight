/** Runs the real game rules in the browser, so the preview can be played without a server. */
import { defaultAvatar, validAvatar } from '../public/avatar.js';
import { type Day, newDay, play, publicDay } from '../src/engine/index.ts';
import { nextReset, secureRand, today } from '../src/util.ts';

const KEY = 'casino-demo-day';
let day: Day = newDay(today());
try { day = JSON.parse(localStorage.getItem(KEY)!) ?? day; } catch { /* storage may be unavailable */ }
let avatar = defaultAvatar('You');
try { const a = localStorage.getItem(KEY + '-avatar'); if (validAvatar(a)) avatar = a!; } catch { /* as above */ }
const RIVALS = [['LuckyLou', 184250], ['river_rat', 121000], ['DoubleDown', 97550], ['SnakeEyes', 71000], ['Baccarat_Bea', 56425], ['ChipLeader', 48000], ['HouseGuest', 21575]] as const;

(globalThis as any).casinoDemo = async (path: string, body: any) => {
  if (day.day !== today()) day = newDay(today());
  const clock = { now: Date.now(), resetsAt: nextReset(), status: 200 };
  const me = () => ({ username: 'You', avatar, ...publicDay(day) });
  if (path === 'play') {
    try {
      const r = play(day, body, secureRand);
      day = r.day;
      try { localStorage.setItem(KEY, JSON.stringify(day)); } catch { /* as above */ }
      return structuredClone({ round: r.round, me: me(), ...clock });
    } catch (e) {
      return { error: (e as Error).message, status: 400 };
    }
  }
  if (path === 'avatar') {
    avatar = body.avatar;
    try { localStorage.setItem(KEY + '-avatar', avatar); } catch { /* as above */ }
    return { ok: true, ...clock };
  }
  if (path === 'leaderboard') {
    const top = [...RIVALS.map(([username, balance]) => ({ username, balance, avatar: defaultAvatar(username) })), ...(day.rounds || day.table ? [{ username: 'You', balance: day.balance, avatar }] : [])].sort((a, b) => b.balance - a.balance);
    return { top, players: top.length, rank: top.findIndex(p => p.username === 'You') + 1 || null, champion: { username: 'HighRoller9', avatar: defaultAvatar('HighRoller9'), balance: 1284000, profit: 1234000 }, ...clock };
  }
  return { me: me(), ...clock };
};
