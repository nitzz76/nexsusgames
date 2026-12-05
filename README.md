# Pocket Arcade

Eight instant-play browser games with keyboard and touch controls, favorites, per-game ratings, and leaderboards.

## Run locally

With Node.js 22.13 or later, run `npm start` from this folder and open **http://127.0.0.1:4173**. No dependency installation is needed. Guest rounds are replayed on the server to calculate the score. The SQLite database in `.data/` stores guest profiles, rounds, and ratings. Run `npm run admin` from a second terminal to inspect them. Keep the database when restarting the server.

Opening `dist/index.html` directly also supports device-local play. The **This device** leaderboard shows recent rounds saved in the current browser. **Local server** and **Online players** rank the best score per player. Hearts and guest names are saved per browser.

## Supabase

The site's public connection settings in `dist/config.js` point to the supplied Supabase project. Email registration and sign-in use Supabase Auth. Confirm your email after registering and return to the arcade to sign in. In Supabase Authentication settings, set **Site URL** to the deployed arcade URL so the confirmation link returns there.

The static site supports guest play without an account. Without the cloud scoring function, signed-in players can store their latest result and rating for each game in their Auth user metadata. These personal results are visible to the owner under **Authentication → Users**. Public rankings use server-replayed rounds.

### Enable verified online rankings and full round history

From an authenticated Supabase CLI session with permission to manage the project, apply the included migration and deploy the function. Check the migration list before pushing to an existing project.

```sh
supabase link --project-ref hfqlzbuqpazfhkahmuec
supabase migration list
supabase db push
supabase functions deploy arcade
```

The migration creates `arcade_players`, `arcade_rounds`, and `arcade_ratings`. View them in **Table Editor**. A round with a null score is unfinished. The function verifies the signed-in player, replays the round using its server-issued seed, and updates one rating per player and game. Leaderboard reads expose only display names and best scores.

The function uses Supabase's built-in server environment variables. The service-role key belongs only on the server. If game rules change, copy `dist/engine.js` to `supabase/functions/_shared/engine.js` before deploying.
