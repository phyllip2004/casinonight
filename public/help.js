/* How to play each game. `pays` tables are checked against the server's own numbers in test/help.test.ts. */
import { SLOT_NAMES } from './pays.js';
import { slotSymbol, slotTitle } from './themes.js';

const LEAVE = 'You can leave in the middle and come back. The round waits for you, but only until the midnight UTC reset.';

export const HELP = {
  blackjack: {
    goal: 'Get closer to 21 than the dealer without going over.',
    steps: [
      'Choose a bet and press Deal. You get two cards, and the dealer shows one of theirs.',
      'Number cards count as printed, and jacks, queens and kings count 10. An ace counts 11, or 1 when 11 would take you over 21.',
      '<b>Hit</b> takes another card. <b>Stand</b> keeps what you have. Go over 21 and you lose that bet at once.',
      '<b>Double</b> doubles your bet for exactly one more card. You can do it when you have two cards.',
      '<b>Split</b> turns two cards of the same value into two hands, each with its own bet. You can split up to four hands. Split aces get one card each.',
      'When you are done, the dealer draws to 17 or more and always stops there. The higher total wins.',
    ],
    pays: { head: ['Result', 'Pays'], rows: [['Blackjack: an ace and a 10 on the deal', '3 to 2'], ['Any other win', '1 to 1'], ['Same total as the dealer', 'Bet back']] },
    more: ['An ace and a 10 after a split counts as an ordinary 21.', 'Six decks, shuffled before every hand.', LEAVE],
  },
  holdem: {
    goal: 'Make a better five-card poker hand than the dealer.',
    steps: [
      'Bet an ante and press Deal. You get two cards of your own and see the first three shared cards.',
      '<b>Call</b> to stay in, which costs twice your ante. <b>Fold</b> to give up the ante and stop there.',
      'If you call, the last two shared cards and the dealer’s cards are shown. Each side uses its best five out of seven.',
      'The dealer needs a pair of fours or better to play. Without it, your ante still wins and your call comes back, whatever you hold.',
      'If the dealer plays and you win, the call pays 1 to 1 and the ante pays by the table below. If you lose, both bets are gone. A tie returns both.',
    ],
    pays: { head: ['Your hand, best first', 'Ante pays'], rows: [
      ['Royal flush: 10 to ace in one suit', '100 to 1'], ['Straight flush: five in a row in one suit', '20 to 1'], ['Four of a kind', '10 to 1'], ['Full house: three of a kind and a pair', '3 to 1'],
      ['Flush: five of one suit', '2 to 1'], ['Straight: five in a row', '1 to 1'], ['Three of a kind', '1 to 1'], ['Two pair', '1 to 1'], ['Pair', '1 to 1'], ['High card', '1 to 1']] },
    more: ['Your ante can be up to a third of your money, so you can always afford to call.', LEAVE],
  },
  videopoker: {
    goal: 'Finish with a pair of jacks or better. There is no dealer to beat.',
    steps: [
      'Choose a bet and press Deal to get five cards.',
      'Tap the cards you want to keep. They are marked Hold.',
      'Press Draw. Every card you did not hold is replaced, once.',
      'Your final five cards are paid by the table.',
    ],
    pays: { head: ['Your hand', 'Returns'], rows: [
      ['Royal flush: 10 to ace in one suit', '800x'], ['Straight flush: five in a row in one suit', '50x'], ['Four of a kind', '25x'], ['Full house: three of a kind and a pair', '9x'],
      ['Flush: five of one suit', '6x'], ['Straight: five in a row', '4x'], ['Three of a kind', '3x'], ['Two pair', '2x'], ['Pair of jacks, queens, kings or aces', '1x']] },
    more: ['These amounts include your bet, so 1x is your money back.', 'A pair of tens or lower pays nothing.', LEAVE],
  },
  craps: {
    goal: 'Bet on what two dice will add up to.',
    steps: [
      'Tap a chip to choose its value, then tap a bet to place it. Press Roll.',
      '<b>Pass line</b>, first roll: 7 or 11 wins, and 2, 3 or 12 loses. Any other number becomes the point.',
      'With a point set, keep rolling. The pass line wins if the point comes up again before a 7, and loses if the 7 comes first.',
      '<b>Don’t pass</b> is the other way round: 2 or 3 wins on the first roll and 7 or 11 loses, then you want a 7 before the point. A 12 on the first roll returns your bet.',
      '<b>Odds</b> are an extra bet on the point, up to three times your line bet. They win and lose along with it.',
      '<b>Field, any 7, any craps</b> and <b>eleven</b> are settled by the very next roll. You can bet them at any time.',
    ],
    pays: { head: ['Bet', 'Pays'], rows: [
      ['Pass line or don’t pass', '1 to 1'], ['Field: 3, 4, 9, 10 or 11', '1 to 1'], ['Field: 2', '2 to 1'], ['Field: 12', '3 to 1'],
      ['Any 7', '4 to 1'], ['Any craps: 2, 3 or 12', '7 to 1'], ['Eleven', '15 to 1'],
      ['Pass odds on 4 or 10', '2 to 1'], ['Pass odds on 5 or 9', '3 to 2'], ['Pass odds on 6 or 8', '6 to 5'],
      ['Don’t pass odds on 4 or 10', '1 to 2'], ['Don’t pass odds on 5 or 9', '2 to 3'], ['Don’t pass odds on 6 or 8', '5 to 6']] },
    more: ['A line bet stays on the table until it wins or loses. <b>Clear bet</b> takes back only the chips you have not rolled with yet.', LEAVE],
  },
  roulette: {
    goal: 'Guess where the ball will land: 0 to 36.',
    steps: [
      'Tap a chip to choose its value, then tap the table to place it. Tap the same spot again to add more.',
      'Bet on as many spots as you like. <b>Clear bet</b> takes everything back.',
      'Press Spin. Every bet that covers the winning number is paid, and the rest are lost.',
      '<b>Repeat</b> puts your last bets down again.',
    ],
    pays: { head: ['Bet', 'Pays'], rows: [['A single number', '35 to 1'], ['A dozen: 1st, 2nd or 3rd 12', '2 to 1'], ['A column of twelve numbers, marked 2 to 1', '2 to 1'], ['Red or black', '1 to 1'], ['Odd or even', '1 to 1'], ['1 to 18, or 19 to 36', '1 to 1']] },
    more: ['When the ball lands on 0, only a bet on 0 itself wins.'],
  },
  slots: {
    goal: 'Line up three or more matching symbols.',
    steps: [
      'Pick a machine: <b>3 x 3</b> for quick spins, or <b>5 x 5</b> for more lines and more frequent wins.',
      'Pick a theme if you like: Classic, Underwater, Western or Zombie. It changes the pictures and colours, never the odds. The payouts below show the pictures of the theme you picked.',
      'Choose a bet and press Spin. One bet covers every line.',
      'Every row, every column and both corner-to-corner diagonals count. Three or more of the same symbol next to each other on a line wins.',
      'If several lines win at once, their payouts are added together.',
    ],
    pays: { head: ['Symbol', '3x3', '5x5: 3', '4', '5'], rows: [
      ['Diamond', '300x', '8x', '60x', '1,000x'], ['Crown', '100x', '3x', '20x', '200x'], ['Seven', '50x', '2x', '6x', '50x'], ['Bell', '20x', '1x', '5x', '30x'],
      ['Clover', '10x', '1x', '3x', '15x'], ['Bar', '5x', '1x', '3x', '15x'], ['Lemon', '2x', '1x', '2x', '8x'], ['Cherry', '1x', '1x', '2x', '8x']] },
    more: [
      '<b>Daily rewards:</b> your first spin each day pays a $100 bonus. After that you get $5 at 10 spins, $10 at 25, $15 at 50 and $20 at 100.',
      'The rewards are the same for everyone and for any bet, and count spins on both machines together. They are extra, and do not change the odds of the reels.',
      'Line payouts include your bet, so 1x is your money back.',
      'Over the long run the reels return 96.4% of the money bet on 3 x 3 and 97.5% on 5 x 5, so without the rewards you lose a little on average.',
    ],
  },
  baccarat: {
    goal: 'Pick the hand that ends up closest to nine.',
    steps: [
      'Tap Player, Banker or Tie. These are just the names of the two hands, and you can back either one.',
      'Choose a bet and press Deal. The rest happens by itself.',
      'Aces count 1, and tens, jacks, queens and kings count 0. Only the last digit of a total matters, so 7 and 8 make 5.',
      'If either hand starts with 8 or 9, no more cards are dealt. Otherwise each hand may get a third card by fixed rules.',
    ],
    pays: { head: ['Bet', 'Pays'], rows: [['Player', '1 to 1'], ['Banker', '0.95 to 1'], ['Tie', '8 to 1']] },
    more: ['On a tie, bets on Player and Banker are returned.', 'Player draws a third card on 0 to 5. Banker’s draw depends on its own total and on Player’s third card.', 'Eight decks, shuffled before every hand.'],
  },
  plinko: {
    goal: 'Drop a ball and hope it bounces to the edge.',
    steps: [
      'Choose low, medium or high risk. Higher risk pays more at the edges and less in the middle.',
      'Choose a bet and press Drop.',
      'The ball falls past twelve rows of pegs, going left or right with even chances each time. The slot it lands in decides what you get.',
    ],
    pays: { head: ['Slot', 'Low', 'Medium', 'High'], rows: [
      ['Edge', '10x', '33x', '170x'], ['2nd', '3x', '11x', '24x'], ['3rd', '1.6x', '4x', '8.1x'], ['4th', '1.4x', '2x', '2x'], ['5th', '1.1x', '1.1x', '0.7x'], ['6th', '1x', '0.6x', '0.2x'], ['Middle', '0.5x', '0.3x', '0.2x']] },
    more: ['These amounts include your bet, so 0.5x returns half of it.', 'Both sides pay the same. The middle is the most likely place to land.', 'Every risk level returns about 99% of the money bet over the long run.'],
  },
};

/** Inside Hi-Low the choices of the slot machine are in its remixes. */
const HILOW = globalThis.document?.documentElement.dataset.hilow;
if (HILOW) HELP.slots.steps.splice(0, 2, 'Tap <b>Remixes</b> to pick another machine or make your own. A remix changes the pictures and colours, never the payouts. The payouts below show the pictures of your machine.', 'Machines come as <b>3 x 3</b> for quick spins, or <b>5 x 5</b> for more lines and more frequent wins.');

export const helpHtml = (id, name) => {
  const h = HELP[id], rows = id === 'slots' ? h.pays.rows.map(([name, ...r], i) => [`<span class="pic">${slotSymbol(SLOT_NAMES[i])}${slotTitle(i) ?? name}</span>`, ...r]) : h.pays.rows;
  const row = (cells, tag) => `<tr>${cells.map((c, i) => (i || tag === 'th' ? `<${tag}${tag === 'th' ? ' scope="col"' : ''}>${c}</${tag}>` : `<th scope="row">${c}</th>`)).join('')}</tr>`;
  return `<div class="htop"><h2 id="help-title">${name}</h2><button class="btn quiet" data-close>Close</button></div>
    <div class="hbody" tabindex="0"><p class="goal">${h.goal}</p><h3>How to play</h3><ol>${h.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    <h3>Payouts</h3><table><thead>${row(h.pays.head, 'th')}</thead><tbody>${rows.map(r => row(r, 'td')).join('')}</tbody></table>
    <h3>Winning the day</h3><p>Your score is the money you have at midnight UTC, plus anything you cashed out today. The highest score wins${HILOW ? '' : ' and is announced on X'}. Money still on a table does not count.</p>
    <h3>Good to know</h3><ul>${[...h.more, 'The smallest bet is $1.', 'This is play money. It has no real value, and nothing here is sold for real money.'].map(s => `<li>${s}</li>`).join('')}</ul></div>`;
};
