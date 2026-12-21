# Poker Tracker

A mobile-first web app for logging poker sessions and analyzing results. See [PLAN.md](PLAN.md) for the roadmap.

Stack: React + TypeScript + Vite, Tailwind, Supabase (Postgres + auth), installable as a PWA.

## One-time setup

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor** → paste and run each file in [`supabase/migrations/`](supabase/migrations/) in order (`0001_…`, then `0002_…`).
3. **Authentication → URL Configuration**: set **Site URL** to your deployed app URL, e.g. `https://your-app.vercel.app`. Add `http://localhost:5173` under **Redirect URLs** for local dev. Confirmation emails link back here.
4. **Accounts**: open the app and tap **Create an account**.
   - With **Confirm email** on (Supabase's default, under Authentication → Sign In / Providers → Email), you get a confirmation link by email, then sign in.
   - With it off, you're signed in immediately.
   - Alternative: create the user in **Authentication → Users → Add user** and tick **Auto Confirm User**.

   Once your account exists, consider turning off **Allow new users to sign up** (Authentication → Sign In / Providers). Strangers can't see your data either way, because of row-level security, but this stops them using your free-tier quota. Turn it back on if you ever need to make another account.
5. **Project Settings → API**: copy the Project URL and the `anon` public key.

### 2. Local development

```bash
cp .env.example .env   # fill in the two values from step 1.5
npm install
npm run dev            # http://localhost:5173
```

To try it on your phone on the same Wi-Fi: `npm run dev -- --host`, then open the printed network URL.

### 3. Deploy (Vercel)

1. [vercel.com](https://vercel.com) → **Add New → Project** → import this GitHub repo. Vercel detects Vite automatically.
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy. Every push to the production branch redeploys.
4. On your phone, open the URL in Safari → **Share → Add to Home Screen**.

### 4. Keep-alive (optional)

Supabase free projects may pause when idle. [`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml) pings the API twice a week once you add the `SUPABASE_URL` and `SUPABASE_ANON_KEY` repository secrets (GitHub → Settings → Secrets and variables → Actions).

## Importing the Google Sheet

1. Create your account first (step 1.4 above).
2. In Google Sheets, open the **Raw Data** tab → File → Download → **CSV**.
3. Generate the import SQL (Python 3.10+, no dependencies):

   ```bash
   python scripts/import_sheet.py raw.csv --email you@example.com -o import.sql
   ```

   It prints a summary and a **Review** list to the terminal: rows where In/Out disagree with Net, stake labels it partly guessed, and so on. Venue types and online defaults come from the `VENUES` table at the top of the script. Edit it if a guess is wrong, or fix things later in Settings.
4. Paste `import.sql` into the Supabase **SQL Editor** and run it. It runs in one transaction, prints the session count and total net for reconciliation, and refuses to run twice.

How the sheet maps:
- "Game type" becomes the **venue**. The game is parsed out of "Stake": `2/2 PLO` becomes PLO at 2/2, and `2/5 + 5/5 big o` becomes NLH + Big O at 2/5 + 5/5.
- Blackjack, roulette, craps and pai gow rows become format **table game**, so poker stats can exclude them.
- TinyLeagues "Monthly Sum" rows are tagged `#monthly-summary`, since they're monthly totals, not sessions.
- Where In/Out don't match Net, Net wins and In/Out are kept in the notes.

`*.csv` and `import.sql` are git-ignored so your data doesn't get committed.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck + production build |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |
| `npm test` | Vitest unit tests |
| `cd scripts && python -m pytest` | Importer tests |

## Logs and debugging

The app is a static site, and auth and data requests go straight from the browser to Supabase. So:

| What | Where to look |
|---|---|
| Login and sign-up failures, with the reason | **Supabase → Logs → Auth** |
| Database and API errors | **Supabase → Logs → API / Postgres** |
| App errors: crashes, failed loads, failed sign-ins as seen by the app | **Vercel → Project → Logs**, lines starting `[client]` |

The client logger (`src/lib/log.ts`) sends events to a small Vercel Function (`api/log.ts`) in production builds only. It never sends passwords or tokens.

### Fixing a forgotten or mistyped password

In the Supabase SQL Editor:

```sql
update auth.users
set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf')),
    email_confirmed_at = coalesce(email_confirmed_at, now())
where email = 'you@example.com';
```

## Security note

The `anon` key is meant to be public and ships in the browser bundle. Your data is protected by the row-level security policies in the migration: every row is scoped to `auth.uid()`.
