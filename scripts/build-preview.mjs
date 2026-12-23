// Builds dist/preview: the real interface with the game rules running in the page instead of on a server.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

rmSync('dist/preview', { recursive: true, force: true });
cpSync('public', 'dist/preview', { recursive: true });
await build({ entryPoints: ['scripts/demo.ts'], bundle: true, format: 'esm', outfile: 'dist/preview/demo.js' });
const html = readFileSync('public/index.html', 'utf8')
  .replace('</title>', `</title>\n<meta name="claude:search" content="Playable preview of Casino Night, a play-money casino where everyone gets $500 a day. Blackjack, Texas hold'em, video poker, craps, roulette, slots, baccarat and plinko on a green felt table with a leaderboard and a reset countdown.">`)
  .replace('Play money only.', 'Preview: this copy runs only in your browser and the other players are samples. Play money only.')
  .replace('<script type="module" src="app.js">', '<script type="module" src="demo.js"></script>\n<script type="module" src="app.js">');
writeFileSync('dist/preview/index.html', html);
