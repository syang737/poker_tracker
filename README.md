# Poker Tracker

A mobile-first web app for logging poker sessions and analyzing results. See [PLAN.md](PLAN.md) for the roadmap.

Stack: React + TypeScript + Vite, Tailwind, Supabase (Postgres + auth), installable as a PWA.

## One-time setup

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor** → paste and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
3. **Authentication → Emails**: edit both the **Confirm signup** template (used for your first sign-in) and the **Magic Link** template (used after that) so the body includes the one-time code, for example:

   ```html
   <h2>Your Poker Tracker code</h2>
   <p>{{ .Token }}</p>
   ```

   The app signs in with a typed code, not a link. On iOS, a home-screen app doesn't share sign-in with Safari, so a link would sign Safari in instead of the app.
4. **Authentication → Sign In / Providers**: optionally turn off "Allow new users to sign up" once you've signed in once, so nobody else can create an account.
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

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck + production build |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |
| `npm test` | Vitest unit tests |

## Security note

The `anon` key is meant to be public and ships in the browser bundle. Your data is protected by the row-level security policies in the migration: every row is scoped to `auth.uid()`.
