# Poker Tracker: Build Plan

A mobile-first web app (installable PWA) for logging poker sessions and analyzing results. It replaces the Google Sheet.

## What the current sheet tells us

From reading the existing "Poker Tracker" sheet (Raw Data, the monthly and per-game pivots, and the yearly reviews):

| Observation | Design consequence |
|---|---|
| The **"Game type" column holds venues** (Tufts, Hard Rock Tampa, Amazon Pokernow). The actual game (Big O, 5-card PLO, PLO) is hidden in the stake text (`2/5 + 5/5 big o`). | Separate `venue`, `game`, `stakes` fields. The importer parses the game out of the stake string. |
| `Home Game` and `Home Game ` (trailing space) show up as **two rows** in the pivots. | Pick venues from a managed list with autocomplete, not free text. Trim and dedupe on import. |
| There's no online/live column. It's inferable from the venue (Pokernow, ClubGG, Pokerstars, TinyLeagues are online). | `is_online` defaults from the venue and can be overridden per session. |
| There's no session length at all. | Duration is optional. Hourly stats are computed only over sessions that have a duration, and show how many sessions they're based on. |
| The yearly review tabs track total P&L, session count, std dev, biggest win/loss, peak/trough, P&L by venue and by stake. | Build these as a **Year in Review** screen so they stop being manual work. |
| Column T is a 0/1 win flag. Cumulative net is a running formula. | Both are derived, never stored. |

## Stack (recommended)

| Layer | Choice | Why |
|---|---|---|
| Frontend | **React + TypeScript + Vite**, Tailwind, installed as a PWA | Mobile responsiveness and a live timer need a real client app. |
| Charts | Recharts (or ECharts) | Responsive, touch-friendly tooltips. |
| Backend/DB | **Supabase** (Postgres + auth + row-level security) | No server code to write. It's real SQL, so you can still query it from Python or pandas. |
| Hosting | Vercel / Netlify / Cloudflare Pages (free) | Static deploy from GitHub. |
| Python | Importer script and any ad-hoc analysis | It fits there. It doesn't belong in the UI. |

**Pushback on all-Python UIs (Streamlit / NiceGUI / Reflex):** They're quick to build, but they're exactly the "clunky on mobile" experience you're trying to leave. They also handle offline use and a live timer badly. The frontend has to be JS/TS to feel native.

**Alternative, if you want Python in the loop:** FastAPI + SQLite/Postgres behind the same React frontend. It's more to host and maintain for a single-user app, so I'd only do it if you want a Python API for other reasons.

**Caveat:** Supabase free projects have historically **paused after ~7 days of inactivity**. Your play has multi-week gaps. Verify the current policy. If it still applies, add a weekly GitHub Actions ping to keep the project awake, or use Firebase/Firestore instead, which doesn't pause and has built-in offline persistence.

Aggregation happens **client-side**: a few thousand sessions fit easily in memory. That keeps the backend a plain table store and makes filters instant.

## Data model

```
venues
  id, name (unique, trimmed), kind (casino | home | online_site | club),
  is_online_default, location?, archived

sessions
  id, user_id
  status            active | completed
  date              (always set; local date of session)
  start_at?, end_at?           -- set by live timer, or backfilled
  duration_min?                -- manual entry when no timestamps
  break_min?                   -- optional, subtracted from duration
  venue_id
  is_online                    -- defaults from venue
  format            cash | tournament   (cash only in v1 UI)
  games             text[]     -- e.g. {NLH} or {PLO, Big O} for mixed
  stakes            text       -- label, e.g. "1/2", "2/5 + 5/5"
  big_blind?        numeric    -- only when single stake → enables bb/hr
  buy_in?           numeric    -- total incl. rebuys
  cash_out?         numeric
  net               numeric    -- required
  tags              text[]
  notes?
  created_at, updated_at

session_buyins (phase 2, optional)
  id, session_id, amount, at   -- rebuy log for live sessions
```

**Rules**
- You can save with **net only**, or with buy-in + cash-out (then net is computed and kept in sync). If all three are entered, they must agree.
- Duration is resolved in this order: `end_at - start_at - break`, then `duration_min`, then null.
- Mixed games: `games` is an array. For per-game breakdowns, a mixed session counts under a "Mixed" bucket instead of being split. Splitting would invent precision you don't have.

## Features

### 1. Logging

- **Quick add / backlog form.** Date (defaults to today), venue chips (recent venues first), stakes chips, then **either** net **or** in/out, optional hours, tags, notes. Prefills from your last session. Uses `inputmode="decimal"` for a numeric keypad. Target: log a session in under 10 seconds.
- **Live session.** Tap "Start", choose venue/stakes/game, enter the buy-in, and a running timer appears.
  - The timer works from stored timestamps, not a counter, so it survives the phone locking, the tab being killed, or a reload.
  - One-tap "+ Rebuy", optional pause/break.
  - "End" asks for the cash-out, computes net, and saves.
  - An active session shows as a persistent banner on every screen.
- **Session list.** Grouped by month with a monthly subtotal. Tap to edit, swipe or long-press to delete. Search and filter.
- **Manage venues and stakes.** Rename and merge, which fixes duplicates like "Home Game " retroactively. Set online defaults.

### 2. Aggregation and visualization

The global filter bar applies to every chart: date range (YTD / last 12 months / year / all / custom), live vs online, venue, game, stakes, tags.

- **KPI cards.** Total net, sessions, win %, avg per session, $/hr (with "based on N sessions"), std dev per session.
- **Cumulative net line**, with peak and trough marked.
- **Monthly net bars**, green or red, with session count on hover.
- **Breakdowns by venue / game / stakes / online vs live** as horizontal signed bars, sorted.
  - Pushback: **pie charts can't show losses.** Use pies only for volume share (sessions or hours by venue). Use bars for P&L.
- Optional: a day-of-week and session-length vs result scatter, once there's duration data.

### 3. Insights

- **Best/worst venue, game, and stake**, by total and by $/hr, with a **minimum-sample threshold** (configurable, e.g. 5 sessions). Without it, "best venue" is a single lucky night. Show the sample size next to every ranking.
- **Top/bottom N sessions and months.**
- **Drawdown and streaks.** Max drawdown, current and longest win/loss streak.
- **Year in Review.** Replicates your yearly tabs automatically for any year.

## Import of existing history

A Python script (`scripts/import_sheet.py`) reads a CSV export of "Raw Data" and:

1. Trims and normalizes venue names, then maps them to `venues` with an online flag from a small lookup table.
2. Parses each stake string into `games` + `stakes`:
   - `big o` → Big O
   - `5 card` → PLO5
   - `PLO` → PLO
   - default → NLH
   - `+` → mixed
3. Uses the In/Out columns when present and checks them against Net.
4. Emits a dry-run report (new venues, unparsed stakes, mismatched nets) before writing to Supabase.

Your sheet total ($23,903.60) is the reconciliation check.

## Mobile UX principles

- Bottom tab bar: **Dashboard · Sessions · (+) · Insights · Settings**. The center (+) is a large target that opens quick add, or start/resume live.
- Chips and segmented controls over dropdowns. The keypad goes straight to the number fields.
- PWA: add to home screen, full-screen, dark mode by default (casinos are dim), app shell cached offline.
- Thumb-reachable primary actions. No hover-only information: chart tooltips work on tap.

## Phases

| Phase | Scope | Done when |
|---|---|---|
| 0. Skeleton ✅ | Vite/React/TS/Tailwind, Supabase project, auth (email + password), schema + RLS, deploy pipeline | An empty app is deployed and you can log in on your phone |
| 1. Logging MVP ✅ | Quick add, session list/edit/delete, venue/stakes management, **sheet import** | Full history is imported, totals reconcile, and you stop using the sheet |
| 2. Live sessions ✅ | Timer, rebuys, breaks, resume after reload, active banner | You track a real session end-to-end at a venue |
| 3. Dashboard ✅ | Filters, KPIs, cumulative line, monthly bars, breakdowns | Every pivot in the sheet has an equivalent |
| 4. Insights ✅ | Rankings with min-sample threshold, top N, streaks/drawdown, Year in Review | The 2023/2024/2025 reviews regenerate automatically |
| 5. Polish | Offline write queue, CSV export/backup, tags UX, tournaments (if wanted) | |

**Testing:** All stats live in pure TypeScript functions (`src/lib/stats.ts`) with Vitest unit tests, seeded from your real data. A Playwright smoke test runs at an iPhone viewport for log → view flow.

## Open decisions

1. Are you OK with a TypeScript frontend, given that you mainly write Python? The alternative is a FastAPI backend.
2. Tournaments: in scope eventually, or cash only?
3. Rebuys: track each one individually during live sessions, or just the total buy-in?
4. Single user only, or might friends use it? This decides whether to add multi-tenant auth now.
