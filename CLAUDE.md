# Working on LeagueDesk with Claude Code

LeagueDesk is a class project (Prof. Rosenthal's AI-assisted development course) built on
the same stack as the class task app: Next.js 14, Supabase (database, Google sign-in,
Storage, Edge Functions), OpenAI, Stripe in test mode, Vercel. `DESIGN.md` is the business
design; `SETUP.md` lists the setup steps in order; `README.md` maps the code.

## Rules

- Secret keys go only in `.env.local` (publishable values) and in Supabase secrets
  (`npx supabase secrets set`). Never print, commit or write a key anywhere else. Check
  `git status` before every commit.
- Use the hosted Supabase project; don't run `npx supabase start` (Docker).
- Stripe stays in test mode; the Edge Functions refuse live keys on purpose.
- Database changes go in a new file in `supabase/migrations/`, then `npx supabase db push`.
- Every team member must understand the code: explain changes in plain English.

## Checks

- `npm test` — unit tests for the logic in `lib/` (no keys needed)
- `npm run build` — production build with type checks and lint
