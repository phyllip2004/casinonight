/** Runs the real game rules in the browser, so the preview can be played without a server. */
import { defaultAvatar, validAvatar } from '../public/avatar.js';
import { type Bank, cashOut, dress, emptyBank, face, nextDay, peak, publicBank, score } from '../src/bank.ts';
import { type Day, newDay, play, publicDay } from '../src/engine/index.ts';
import { nextReset, secureRand, today } from '../src/util.ts';

const KEY = 'casino-demo-day';
let day: Day = newDay(today());
try { day = JSON.parse(localStorage.getItem(KEY)!) ?? day; } catch { /* storage may be unavailable */ }
let avatar = defaultAvatar('You');
try { const a = localStorage.getItem(KEY + '-avatar'); if (validAvatar(a)) avatar = a!; } catch { /* as above */ }
let bank: Bank = emptyBank();
try { bank = JSON.parse(localStorage.getItem(KEY + '-bank')!) ?? bank; } catch { /* as above */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(day)); localStorage.setItem(KEY + '-bank', JSON.stringify(bank)); localStorage.setItem(KEY + '-avatar', avatar); } catch { /* as above */ } };
const RIVALS = [['LuckyLou', 184250, 184250], ['river_rat', 121000, 310500], ['DoubleDown', 97550, 97550], ['SnakeEyes', 71000, 88000], ['Baccarat_Bea', 56425, 61050], ['ChipLeader', 48000, 50000], ['HouseGuest', 0, 742500]] as const;

(globalThis as any).casinoDemo = async (path: string, body: any) => {
  if (day.day !== today()) { ({ bank, day } = nextDay(bank, day, today())); keep(); }
  const clock = { now: Date.now(), resetsAt: nextReset(), status: 200 };
  const me = () => ({ username: 'You', avatar: face(bank, avatar), self: avatar, ...publicDay(day), peak: peak(day), ...publicBank(bank) });
  if (path === 'play') {
    try {
      const r = play(day, body, secureRand);
      day = { ...r.day, peak: Math.max(peak(day), peak(r.day)) };
      keep();
      return structuredClone({ round: r.round, me: me(), ...clock });
    } catch (e) {
      return { error: (e as Error).message, status: 400 };
    }
  }
  if (path === 'avatar' || path === 'cashout') {
    try {
      if (path === 'cashout') ({ bank, day } = cashOut(bank, day, body.amount));
      else {
        if (!validAvatar(body.avatar)) throw new Error('That avatar is not valid.');
        bank = dress(bank, body.avatar, body.pay, body.lead);
        if (!/^[A-Z]/.test(body.avatar)) avatar = body.avatar;
      }
      keep();
      return structuredClone({ me: me(), ...clock });
    } catch (e) {
      return { error: (e as Error).message, status: 400 };
    }
  }
  if (path === 'leaderboard') {
    const top = [...RIVALS.map(([username, balance, peak]) => ({ username, balance, peak, avatar: defaultAvatar(username) })), ...(day.rounds || day.table ? [{ username: 'You', balance: score(day), peak: peak(day), avatar: face(bank, avatar) }] : [])].sort((a, b) => b.balance - a.balance);
    return { top, fallen: [], players: top.length, rank: top.findIndex(p => p.username === 'You') + 1 || null, champion: { username: 'HighRoller9', avatar: defaultAvatar('HighRoller9'), balance: 1284000, profit: 1234000 }, ...clock };
  }
  return { me: me(), ...clock };
};
