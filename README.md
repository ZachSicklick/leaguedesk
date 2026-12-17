# LeagueDesk

**Photograph the paper score sheet and every player gets stats.**

LeagueDesk is a web app for recreational and youth leagues (basketball, baseball,
softball). The commissioner photographs the score sheet after the game; AI drafts the box
score (unreadable cells stay blank, never guessed); a stat checker flags impossible lines
before anything publishes; standings, leaders, and player profiles update; followers get
alerted; and Pro coaches get a scouting report built from the league's recorded stats.
Commissioners also get a branded league website and the tools to run the season — schedule,
scores, standings, playoffs, announcements — without retyping sheets into a spreadsheet.

- **Live app:** https://leaguedesk-snowy.vercel.app
- **Demo league (youth basketball, half-played):** https://leaguedesk-snowy.vercel.app/l/demo-youth-basketball-apuwm
  (Riverside U16 Hoops — made-up teams, rosters, and a half-played season; no sign-in needed
  to browse scores, standings, and player stats)
- **Demo league (adult softball, season complete):** https://leaguedesk-snowy.vercel.app/l/demo-adult-softball-finished
  (Lakeview Coed Softball — full regular season plus a completed 4-team playoff bracket
  with a champion; adult full names, outdoor venue, batting leaders)
- **Repository:** https://github.com/ZachSicklick/leaguedesk
- **Team:** Zachary Sicklick, Jacob "Kobi" Luzhanskiy, Yoni Pomerantz
- **Design document:** [DESIGN.md](DESIGN.md)
- **Slides:** [submission/LeagueDesk-presentation.pptx](submission/LeagueDesk-presentation.pptx)
- **Demo video (4:37):** [submission/LeagueDesk-demo.mov](submission/LeagueDesk-demo.mov)
  (61 MB; GitHub can't play it in the page, so use "Download raw file")
- **Design / business argument:** [DESIGN.md](DESIGN.md) · **Run/deploy it:** [SETUP.md](SETUP.md)

## Preview

> **TODO (screenshots):** the images below are generated preview cards using demo-league
> data, **not** screenshots of the live app — no headless browser (Playwright/Puppeteer/
> Chromium) was available in the environment where this README was written, and faking
> screenshots would misrepresent the product. Replace them with real captures of the
> [live app](https://leaguedesk-snowy.vercel.app) and
> [demo league](https://leaguedesk-snowy.vercel.app/l/demo-youth-basketball-apuwm)
> (landing page, demo league home, a box score, the score-sheet review screen, standings)
> and save them in `docs/screenshots/`, keeping the same filenames or updating the links
> below. Suggested capture: `npx playwright screenshot --viewport-size=1280,800 <url> docs/screenshots/<name>.png`
> after `npm i -D playwright && npx playwright install chromium`, or manual browser captures.

![LeagueDesk preview card: photograph the score sheet, every player gets stats](docs/screenshots/preview-home.png)

![Demo league preview card: Riverside U16 Hoops recent finals](docs/screenshots/preview-demo-league.png)

![Box score preview card: stat checker flags impossible lines, including team assists vs field goals made](docs/screenshots/preview-box-score.png)

## How it works

1. Game ends; scorekeeper's paper sheet is the record, as usual.
2. Commissioner uploads a photo of the sheet (Advanced tier).
3. AI (`gpt-4o` vision, jersey numbers only — no names) drafts the box score; unreadable
   cells come back blank.
4. Commissioner reviews/edits the draft; the stat error checker blocks impossible lines
   (e.g. made > attempted, team assists > team field goals made) and warns on totals that
   don't add up to the final score.
5. Saving publishes the box score and updates standings, leaders, and player profiles;
   team followers get an in-app alert.
6. Pro coaches open an AI scouting report (`gpt-4o-mini`) built only from recorded stats,
   with every claim tied to the number behind it.

Youth leagues: minors show publicly as first name + last initial by default, guardians
control full-name/photo visibility, and players under 13 cannot have accounts. See
[DESIGN.md §4](DESIGN.md) for safeguards, pricing ($79 Basic / $149 Advanced per
league-season, $39 Pro per team-season, first season free), costs, risks, and validation
status.

## Stack

Next.js 14 (App Router) · Supabase (Postgres with Row Level Security, Auth with Google,
Storage, Edge Functions) · OpenAI · Stripe (test mode) · Vercel.

## Class requirements

| Requirement | Where |
| --- | --- |
| Supabase database | `supabase/migrations/`: leagues, teams, players, games, stats, polls, messages, purchases… |
| Vercel hosting | https://leaguedesk-snowy.vercel.app (deploy steps in SETUP.md) |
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
- `docs/screenshots/` — README preview images (see TODO above).

## Scripts

```
npm run dev     # http://localhost:3000
npm test        # unit tests
npm run build   # production build, with type checks and lint
```
