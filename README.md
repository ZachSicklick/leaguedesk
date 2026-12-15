# LeagueDesk

Run your league. Give every player stats.

LeagueDesk is a web app for recreational and youth leagues (basketball, baseball,
softball). Commissioners get a branded league website and tools to run the season;
coaches get scouting and stats; players and families get schedules, scores, stats and
alerts. See [DESIGN.md](DESIGN.md) for the business design and [SETUP.md](SETUP.md) to
run it.

## Stack

Next.js 14 (App Router) · Supabase (Postgres with Row Level Security, Auth with Google,
Storage, Edge Functions) · OpenAI · Stripe (test mode) · Vercel.

## Class requirements

| Requirement | Where |
| --- | --- |
| Supabase database | `supabase/migrations/`: leagues, teams, players, games, stats, polls, messages, purchases… |
| Vercel hosting | Deploy this repository (SETUP.md step 8) |
| Stripe payments (test mode) | `supabase/functions/create-checkout`, `stripe-webhook`: Advanced upgrade, Pro per team, Basic for returning seasons |
| OpenAI feature | `supabase/functions/read-scoresheet` (photo → box score) and `scouting-report` |
| Google sign-in | `components/GoogleSignIn.tsx`, `app/auth/callback/route.ts` |
| Supabase Storage | `logos` bucket (public: league and team logos), `scoresheets` bucket (private: score-sheet photos) |

## Project map

- `app/` — pages. `/` landing, `/leagues` directory, `/l/[slug]/…` public league site,
  `/manage/[slug]` commissioner console, `/dashboard`, `/inbox`, `/api/calendar/[teamId]` calendar feed.
- `components/` — UI. `components/manage/` holds the commissioner console's tabs.
- `lib/` — the logic, with unit tests in `tests/`:
  - `sports.ts` stat definitions, stat error checker, advanced stats, leader categories
  - `standings.ts` standings and tiebreakers
  - `schedule.ts` conflict warnings and round-robin schedule builder
  - `playoffs.ts` seeding and bracket
  - `analytics.ts` season totals, leaders, trends, head-to-head
  - `csv.ts` spreadsheet import · `ics.ts` calendar feed · `weather.ts` forecasts · `demo.ts` demo league
- `supabase/migrations/` — tables, security policies, triggers (notifications), functions
  (account linking, guardian controls, season cloning), storage buckets.
- `supabase/functions/` — Edge Functions for Stripe and OpenAI.

## Scripts

```
npm run dev     # http://localhost:3000
npm test        # unit tests
npm run build   # production build, with type checks and lint
```
