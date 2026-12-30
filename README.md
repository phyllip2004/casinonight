# Casino Night

A play-money casino app for Android, with a Cloudflare Workers server. Every player starts each day with $500. Whoever has the most at midnight UTC wins, is announced on X, and then everything resets. Winnings above the $500 go to the player's bank, which buys avatar items and pets.

Games: blackjack, Texas hold'em against the dealer, video poker, craps, roulette, slots, baccarat and plinko.

## Run it

    npm install
    npm run dev        # http://localhost:8787
    npm test
    npm run typecheck
    npm run rtp        # simulates the long-run return of each game
    npm run preview    # builds dist/preview, which needs no server

## Put it online

    npx wrangler login
    npm run deploy

## Build the Android app

    ./android/build.sh                                         # plays offline, no server needed
    SERVER_URL=https://your-address VERSION=2 ./android/build.sh   # plays on the live server

The result is `dist/casino-night.apk`. The script lists the Ubuntu packages it needs. Raise `VERSION` for every release and always sign with the same `KEYSTORE`, or phones will refuse the update. The key made by default is for testing only: use a new private one before publishing.

The app is a small Android shell in `android/` around the same screens as the website, so a change in `public/` reaches both.

## Turn on the daily X post

1. In the X developer console, open the app's user authentication settings. Choose **Read and write** and the confidential **Web App** type, and add the callback URL `https://your-address/connect-x/callback`. The app also needs credits, because X charges per post.
2. Add three secrets to the Worker, in the Cloudflare dashboard or with `npx wrangler secret put`: `X_CLIENT_ID` and `X_CLIENT_SECRET` from the app's OAuth 2.0 keys, and `X_USERNAME`, the account that should post.
3. Open `https://your-address/connect-x` and sign in to X as that account.

The server keeps the sign-in and renews it by itself. If X ever refuses it, the Worker log says so: open `/connect-x` and connect again. A missed winner is still posted if you reconnect the same day. `src/x.ts` holds the wording. The post has no link because X charges much more for posts that contain one.

## How it works

- `src/engine/` has the rules of every game, with no server code. All money is whole cents.
- `src/player.ts` is one Durable Object per username. It holds the password hash and today's money, and handles one bet at a time.
- `src/engine/instant.ts` also holds the daily slot rewards: fixed amounts, once a day, the same for everyone. Wins in `public/fx.js` never flash quickly, and respect the reduced motion setting.
- `src/house.ts` is a single Durable Object with the leaderboard. It closes the day and posts the winner.
- `src/floor.ts` is one Durable Object per game with its shared tables: who sits where (up to five) and the chat, over WebSockets. It never handles bets. Chat is filtered, limited in speed, and forgotten once a table has been empty for a while or the day ends. Players can mute each other in the app.
- `src/bank.ts` has the rules of the bank: cashing out, banking a finished day, and buying looks. A day is banked when its player next turns up, inside their own object, so it can only happen once.
- `public/avatar.js` draws player avatars from a short code of choices, for both the app and the server, and `public/pets.js` does the same for horses, dogs and cats. Prices are listed next to the parts there. Add new items and colors at the end of a list, because saved looks refer to them by number. A look saved before a color choice existed is simply shorter. `src/picture.ts` turns the winner's into the picture that goes with the X post. Players cannot upload images.
- Every game puts its controls in the same bar at the bottom of the screen: chips, then the bet, then play and clear. `bar` in `public/app.js` builds it, and its height is the same in every state so no button ever moves. Rules and payouts are only in `public/help.js`, behind the question mark at the top.
- `src/index.ts` is the Worker: the API, the static files in `public/`, and the scheduled run.

The scheduled run fires at one minute past midnight UTC, so scores from the last seconds can arrive. It runs again every ten minutes to retry a post that X did not accept.

## The Hi-Low version

`hilow/` is this game inside the [Hi-Low Platform](https://github.com/phyllip2004/hi-low-platform), for its registered players only. It is a separate Worker (`casino-night-hilow-staging`) with its own players and leaderboard; the live game and its accounts are not involved. `hilow/index.ts` stands in front of the same server code:

- Hi-Low opens `/enter#hilow=<one-time code>`. The Worker trades the code for a Hi-Low session, over a service binding, and seats the player under their Hi-Low username. There are no passwords, and signing up here is closed.
- Every request needs that session, and it is checked with Hi-Low again after 30 seconds. Someone who signs out of Hi-Low, or is no longer registered, is shut out. A table that is already open stays connected until the page is closed.
- The header has Hi-Low's own two buttons, for the way back and the player's party. The platform draws them (`showBar` in its SDK), and the Worker passes on what they ask under `/api/hilow/party`.
- A player whose chat is off in Hi-Low can only play alone, because shared tables have a chat.
- The slot machine has no theme or size buttons there. Those choices are the pieces of **remixes** (`public/remix.js`): a picture for each symbol, the backdrop, the machine, the big win, and 3 x 3 or 5 x 5. Players mix them, share them through Hi-Low, and pick each other's. A remix never changes what a machine pays: the server only learns the size, as in the live game. `hilow/creations.json` is the format that the platform checks; install it with Hi-Low's `scripts/set-format.mjs`.
- X is not connected, so no winner is posted.

## Rules worth knowing

- A player with less than $1 and no open round is out until the reset.
- Money on an unfinished round does not count towards the score, and the round is dropped at the reset.
- Only winnings above $500 are banked. Players can cash them out during the day, and the rest is banked at the reset. Banked money never returns to the tables, but what was cashed out today still counts towards today's score.
- The first pet is free and more cost $500 each. A player chooses whether their own face or a pet is their profile picture, which is also what the winner post shows.
- Usernames, passwords, avatars, pets and the bank survive the reset. Balances, scores and statistics do not. Only each day's winner is kept.
- Each internet connection can create 20 accounts a day (`MAX_SIGNUPS_PER_IP` in `wrangler.jsonc`). This limits, but does not fully stop, bankrupt players starting over under a new name.
