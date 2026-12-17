# Setting up LeagueDesk

LeagueDesk uses the same services as the class task app: Supabase (database, sign-in,
file storage, Edge Functions), Google sign-in, OpenAI, Stripe in test mode, GitHub and
Vercel. Do the steps in order. Secret keys never go in the code or in Git.

## 1. Install

```
npm install
npm test        # 26 unit tests; they need no keys
```

## 2. Supabase project

1. Create a new project at supabase.com (a new one, not the task app's).
2. Copy `.env.example` to `.env.local` and fill in the project URL and the
   **publishable** key (Project Settings > API Keys).
3. Link the project and create the tables, security policies, storage buckets and
   functions:

   ```
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   `db push` runs the three files in `supabase/migrations/` in order.

## 3. Google sign-in

1. Google Cloud Console > APIs & Services > Credentials > Create OAuth client ID
   (Web application).
   - Authorized redirect URI: `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
2. Supabase > Authentication > Sign In / Providers > Google: turn it on and paste the
   client ID and secret.
3. Supabase > Authentication > URL Configuration:
   - Site URL: `http://localhost:3000` (change to the Vercel URL in step 7)
   - Redirect URLs: add `http://localhost:3000/auth/callback` and, later,
     `https://YOUR-APP.vercel.app/auth/callback`

## 4. Secret keys for the Edge Functions

The AI and payment code runs on Supabase (Edge Functions), so the secret keys live there:

```
npx supabase secrets set OPENAI_API_KEY=sk-...
npx supabase secrets set STRIPE_SECRET_KEY=sk_test_...
```

Optional: `OPENAI_VISION_MODEL` (score-sheet reader, default `gpt-4o`) and
`OPENAI_MODEL` (scouting report, default `gpt-4o-mini`).

The Stripe key **must** be a test key (`sk_test_`); the functions refuse live keys.

## 5. Deploy the Edge Functions

```
npx supabase functions deploy create-checkout
npx supabase functions deploy read-scoresheet
npx supabase functions deploy scouting-report
npx supabase functions deploy stripe-webhook --no-verify-jwt
```

| Function | What it does |
| --- | --- |
| `create-checkout` | Opens Stripe Checkout for Basic, Advanced or Pro, and confirms the payment when the user returns |
| `stripe-webhook` | Receives Stripe's "payment completed" event and turns the plan on |
| `read-scoresheet` | AI score-sheet reader: photo → box score for review |
| `scouting-report` | AI scouting report from the two teams' recorded stats |

## 6. Stripe webhook (test mode)

1. Stripe Dashboard (test mode) > Developers > Webhooks > Add endpoint:
   `https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe-webhook`,
   event `checkout.session.completed`.
2. Copy its signing secret and store it:
   `npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...`

Prices are set in code (`supabase/functions/_shared/purchases.ts`), so you don't need to
create products in Stripe. Pay with test card `4242 4242 4242 4242`, any future date,
any CVC. (Even without the webhook, plans turn on when the user returns from Checkout,
because the app confirms the payment with Stripe then.)

## 7. Run it

```
npm run dev
```

Open http://localhost:3000, sign in with Google, click **New league** and choose
**Try a demo league** for six teams with half a season of scores and stats.

## 8. GitHub and Vercel

1. Push the project to a new GitHub repository (check `git status` first: no `.env.local`).
2. Vercel > Add New Project > import the repository. Add the two environment variables
   from `.env.local`. Deploy.
3. Back in Supabase > Authentication > URL Configuration: set the Site URL to the Vercel
   URL and add `https://YOUR-APP.vercel.app/auth/callback` to Redirect URLs.

### Auto-deploy when the Vercel project is in someone else's account

The live site's Vercel project belongs to a teammate's account, which can't see the Vercel
GitHub App installed on the repo owner's account. Instead, `.github/workflows/deploy.yml`
runs the tests and deploys with the Vercel CLI on every push to `main`. One-time setup:

1. **Project owner (Vercel):** Account Settings > Tokens > Create a token (scope: the
   account that owns the project). In the linked copy of the repo, open
   `.vercel/project.json` (made by `npx vercel link`) and copy `orgId` and `projectId`.
   Send all three to the repo owner privately, not in a group chat or a commit.
2. **Repo owner (GitHub):** repo > Settings > Secrets and variables > Actions > New
   repository secret, three times: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
3. Repo > Actions > "Test and deploy" > Run workflow. When it finishes, the new deployment
   appears in Vercel and the live site shows the latest commit.

Until the secrets exist, the workflow runs the tests and skips the deploy with a warning.

## Trying every role

| Role | How |
| --- | --- |
| Commissioner | Create a league (or a demo league) |
| Coach | Manage > Teams: copy a team's **coach code**; in another Google account, Dashboard > Link your account > "A coach or captain" |
| Guardian | Manage > Teams: copy a player's **link code**; Dashboard > "A parent or guardian" |
| Fan | Sign out and open `/l/<league>`: everything public works without signing in |
