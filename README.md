# Casino Night

A play-money casino app for Android, with a Cloudflare Workers server. Every player starts each day with $500. Whoever has the most at midnight UTC wins, is announced on X, and then everything resets.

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

1. In the X developer console, create an app with **Read and write** permission and add credits. X charges per post.
2. While signed in as the account that should post, generate an access token and secret for the app.
3. Store the four values:

       npx wrangler secret put X_API_KEY
       npx wrangler secret put X_API_SECRET
       npx wrangler secret put X_ACCESS_TOKEN
       npx wrangler secret put X_ACCESS_SECRET

Until all four are set, the winner's text is only written to the Worker log. `src/x.ts` holds the wording. The post has no link because X charges much more for posts that contain one.

## How it works

- `src/engine/` has the rules of every game, with no server code. All money is whole cents.
- `src/player.ts` is one Durable Object per username. It holds the password hash and today's money, and handles one bet at a time.
- `src/house.ts` is a single Durable Object with the leaderboard. It closes the day and posts the winner.
- `src/index.ts` is the Worker: the API, the static files in `public/`, and the scheduled run.

The scheduled run fires at one minute past midnight UTC, so scores from the last seconds can arrive. It runs again every ten minutes to retry a post that X did not accept.

## Rules worth knowing

- A player with less than $1 and no open round is out until the reset.
- Money on an unfinished round does not count towards the score, and the round is dropped at the reset.
- Usernames and passwords survive the reset. Balances, scores and statistics do not. Only each day's winner is kept.
- Each internet connection can create three accounts a day (`MAX_SIGNUPS_PER_IP` in `wrangler.jsonc`). This limits, but does not fully stop, bankrupt players starting over under a new name.
