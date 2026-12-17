# LeagueDesk — Design Document

**Team:** Zachary Sicklick, Jacob "Kobi" Luzhanskiy, Yoni Pomerantz
**Live app:** https://leaguedesk-snowy.vercel.app · **Repository:** https://github.com/ZachSicklick/leaguedesk
**Demo league:** https://leaguedesk-snowy.vercel.app/l/demo-youth-basketball-apuwm (Riverside U16 Hoops, made-up data)
**Version:** 1.0 (class submission and first product release)

---

## The argument in one story

**Photograph the paper score sheet and every player gets stats.**

That is the whole product. Everything else — the league website, standings, scouting —
exists to make that one moment pay off for the whole league:

1. **The game ends.** The scorekeeper's paper sheet is the record, as it already is in most
   rec and youth leagues. Nobody had to run an app courtside, keep score live, or stream video.
2. **The commissioner photographs the sheet** and uploads it in LeagueDesk (Advanced tier).
3. **AI fills in the box score.** A vision model transcribes each player's line by jersey
   number. A cell it cannot read clearly comes back **blank** — it is instructed never to
   guess, derive, or fill in a number that is not legible.
4. **The checker flags the bad line before anything publishes.** The commissioner reviews the
   draft in an editable grid; the stat error checker blocks impossible lines (more shots made
   than attempted, team assists greater than team field goals made) and warns on suspicious
   ones (players' points not adding up to the final score). Nothing reaches a public page
   until a human saves it.
5. **Standings, leaders, and player profiles update** from that one save — no retyping into a
   spreadsheet, no hand-updated standings page.
6. **Parents and players get the alert.** Followers of either team get an in-app notification
   (bell/inbox) that the final is in, and land on a box score where their kid has a line.
7. **The coach gets a scouting report.** Before the next game, a Pro coach opens an AI matchup
   preview built only from the league's recorded stats, with every claim tied to the number
   behind it — data that exists because every team's sheets went through step 2, not just theirs.

The claim we are making: **the score sheet is the cheapest possible data-entry device in
youth and rec sports, and it is already filled out.** Tools that require live scorekeeping
(GameChanger) or offer no stats at all (most league-management tools) both leave that sheet
in a binder. LeagueDesk turns it into league-wide stats for the price of one photo per game.

The rest of this document defends that claim: the problem (§1), why the obvious competitor
does not already solve it (§2), what we actually shipped and deliberately did not (§3–§4),
what it costs and what we charge (§5), what could kill it (§6), how we will know if it is
working (§7), and — honestly — what we have not yet validated (§8). Later-version features
are in Appendix A, not the body, because they are not the argument.

---

## 1. The problem

Most recreational and youth leagues run on spreadsheets, group chats, and volunteer time. A
league organizer rebuilds the schedule every season, chases coaches for scores, retypes
paper score sheets (or, more often, doesn't — so no stats exist), updates standings by hand,
and answers the same "when do we play?" messages every week. When a gym closes or a field
floods, rescheduling is manual. Players and families have no single place to check games,
scores, and stats.

Existing tools mostly serve one side of this:

- **League tools** (LeagueSquare, Jersey Watch, LeagueApps, TeamSnap) handle registration,
  schedules, and scores, but most offer little in the way of player stats or analytics.
- **Team analytics tools** (GameChanger, Hudl) offer deep stats and video, but they are built
  around a single team, not the league running the games.

So the organizer's pain (hours of admin) and the player's reward (seeing their stats) live in
different products, and the bridge between them — the paper score sheet — is thrown away.
LeagueDesk's bet is that connecting those two sides is what makes a league switch, and keeps
it from churning: the commissioner saves time, and players/parents/coaches create the pull
to stay. This is a hypothesis, not a finding; §8 is the plan to test it, and we have not run
those interviews yet.

**Who it is for.** U16/U18 youth leagues and adult recreational leagues, from a single
6-team league to a campus or community organization running several sports. Basketball,
baseball, and softball at launch (baseball and softball share one set of stat rules); flag
football is a later version (Appendix A).

| Who | Role | What they need |
| --- | --- | --- |
| **League organizers** (commissioners) | Paying customer | Less time on schedules, scores, and messages; a professional league site |
| **Organizations running several leagues** (rec centers, campus rec, youth associations) | Paying customer | Run every league and sport from one account |
| **Coaches and captains** | Paying customer (Pro tier) | Stats and scouting to prepare for games |
| **Players** | User | Schedules, scores, standings, and personal stats |
| **Parents and guardians** (youth leagues) | User | Game times, scores, and control over their child's information |
| **Fans** | Viewer | Public scores and standings, no sign-in needed |

The paying customer is the league or the team, never the player or the family. Public pages
are always free to view. That choice is deliberate and is defended in §5: charging families
per team is GameChanger's model, and it is exactly the friction a paper-first league will not
accept.

## 2. Why not GameChanger?

This is the first objection every coach raises, so it deserves a direct answer rather than a
feature checklist.

**GameChanger requires live scorekeeping, for one team.** Someone on that team must score
every play, pitch by pitch or possession by possession, in the app, during the game (it works
offline and syncs later, but the human still has to be there doing it). In return the team
gets live play-by-play, streaming, spray charts, and deep stats. For a travel-ball team with
a dedicated scorekeeper parent, that trade is worth it, and we would not win that customer
today — we have no live scoring, no video, and no streaming, and we say so plainly.

**LeagueDesk works from the paper sheet, after the game, for the whole league.** The
scorekeeper a rec league already has keeps doing exactly what they do now. The commissioner's
only new job is one photo. In return *every* team in the league gets box scores, season
stats, leaders, and standings — including the teams with no tech-savvy parent, which in a
rec league is most of them.

|  | GameChanger | LeagueDesk |
| --- | --- | --- |
| Unit of adoption | One team | The whole league |
| Data entry | Live, play-by-play, by a team staffer | One photo of the existing paper sheet, after the game |
| Who must change behavior | A scorekeeper at every game | The commissioner, for ~a minute per game |
| Stats coverage | Teams that score live | Every team whose sheet is photographed |
| League schedule/standings/playoffs | Not its job | Core product |
| Video / streaming / live play-by-play | Yes | No (live game day is v4, Appendix A) |
| Who pays for stats access | Families ($9.99–$24.99/mo) or a $239–$449/season Team Pass per team | The league ($79–$149/season) and optionally teams for Pro ($39/team/season); families free |
| Best fit | Competitive/travel teams with a scorekeeper | Rec/youth leagues running on paper and volunteers |

The two products are not really substitutes; they segment by **who does the data entry**.
If a league already has live scorekeepers, GameChanger is better and we should not chase it.
If a league has a binder of paper sheets and a commissioner retyping scores into a
spreadsheet at midnight — our target — GameChanger's model asks for labor that league has
already shown it does not have, while ours asks for a photo. The same logic applies in
reverse to league tools: LeagueSquare and its peers run the schedule fine, but a player who
wants their season stats gets nothing, so there is no player-side pull keeping the league on
the platform.

**Honest limits of this argument.** (a) Paper sheets vary wildly; a league whose sheets only
record team totals gets team totals, not player stats — the AI cannot invent columns that
were never kept. (b) If a league's scorekeepers are sloppy, our stats inherit that. (c)
GameChanger could ship sheet-scanning; our defense would then be league-wide workflow and
price, not the photo itself. We would rather name these than pretend the moat is the model.

## 3. What we shipped (launch scope, kept tight)

Launch is one loop — schedule → play → photograph → review → publish → alert → scout — plus
the minimum league website that makes publishing worthwhile. Each tier includes everything
in the tier below it.

**Basic — the league website ($79/league/season, first season free).** Branded public site
(name, logo, colors); team pages with rosters and records; schedule with venue/court;
scores and full box scores; standings with tiebreakers, updated automatically; public
playoff bracket; player profiles with season stats; league leaders; venue pages (address,
map link, court/field); announcements; rulebook page; per-team calendar feed (Google/Apple
subscribe, updates when games move); in-app team notifications for schedule changes and
finals; shareable links; mobile-friendly, no app download. Basic leagues enter games,
scores, and box scores by hand, one game at a time, and choose playoff seeds by hand — a
league website needs results even without the time-savers.

**Advanced — commissioner tools ($149/league/season).** The tier the argument lives in:
the **AI score-sheet reader** (photo → draft box score for review, unreadable cells blank);
round-robin **schedule builder** with **conflict warnings** (double-booked venues; a player
on two teams with overlapping games, checked across every league that commissioner runs);
**CSV import** of rosters, schedules, and results; **automatic playoff seeding** from
standings/tiebreakers; forfeits/postponements/cancellations with reasons; season setup
wizard and clone-last-season; league messaging (all teams, or coaches only); player polls;
weather forecast on outdoor game pages (Open-Meteo, free, no key, ~16 days out).

**Pro — coach/captain tools ($39/team/season, 25% off if the league buys for every team).**
Advanced stats (basketball: eFG%, FG%, FT%, assist-to-turnover; baseball/softball: AVG, OBP,
SLG); **AI scouting report** (matchup preview from recorded stats only, claims cited to the
underlying numbers, says when there is too little data — it requires at least 2 recorded
games per side before it will write); head-to-head history; player trends (recent games vs.
season average); game-day attendance from RSVPs.

**Players and families (free with every tier).** Google sign-in to follow a team and get
alerts; game RSVP; personal stats and game log; guardian controls (§4).

**Demo leagues.** A new user can create a made-up league with half a season of results, for
trying the app and for the class demo — the live demo linked at the top is one. This matters
beyond the classroom: it is our main mitigation for the chicken-and-egg risk in §6.

What is **not** in launch, on purpose: registration/waivers, venue marketplace, live
scorekeeping, video, predictions/power ratings, sponsor placements, fee collection. Each is
a real request a league might make; none of them tests the core claim, and building them
first would have delayed finding out whether the photo loop works. They are listed with
their planned versions in Appendix A.

## 4. Trust: the checker and youth privacy

Stats nobody trusts are worse than no stats, and a youth league will not adopt a tool it
thinks endangers kids. Both are launch features, not afterthoughts.

### The stat error checker

The checker runs for **every** league (all tiers) before stats are saved, whether the line
came from the AI reader or was typed by hand. Two severities:

- **Errors block saving** — the line is impossible: made > attempted (FG, 3P, FT); made 3s >
  made field goals; hits > at-bats; extra-base hits > hits; strikeouts + hits > at-bats;
  runs or RBI less than home runs; negative or non-integer values. This includes the
  **team assists check**: a team's total assists cannot exceed its total field goals made,
  because every assist is credited on a made field goal. That check only makes sense at team
  level — no single player's line can violate it alone — which is exactly the kind of error
  a misread column produces (e.g. rebounds transcribed into the assists column for the whole
  team).
- **Warnings allow saving but demand a second look** — players' points/runs not adding up to
  the final score; a player over the usual foul limit; an unusually high scoring line; runs
  exceeding plate appearances (fine for a pinch runner).

The checker is a backstop, not the primary defense. The primary defense is the review UI:
the AI produces a *draft*, the commissioner edits it next to the photo, and unreadable cells
arrive blank rather than guessed. The checker's job is to catch what a tired human skimming
twenty lines would miss.

### Youth safeguards

U16/U18 leagues mean storing information about minors, so youth leagues are treated
differently from adult leagues:

- **Limited public profiles by default.** Minors appear publicly as **first name + last
  initial** and jersey number. Full name and photo appear only with a guardian's permission.
- **Guardian accounts.** A parent/guardian links to their child's profile and controls what
  is public.
- **No accounts for players under 13.** Younger players are managed by the league and their
  guardians. The database refuses a player account when the birth year shows the player may
  be under 13 (counting the younger possible age, since birth year alone is imprecise).
- **No public contact details** for any minor, ever.
- **AI features receive only game stats and jersey numbers** — never names or contact
  details. The score-sheet reader sends the photo plus the two rosters' jersey numbers; the
  scouting report sends computed facts keyed by jersey. (The photo itself may show handwritten
  names on the sheet; it is stored in a private bucket, visible only to the commissioner.
  That residual exposure is named in §6.)
- **Enforcement is in the database, not just the UI.** The `players` table is private (Row
  Level Security: only the commissioner, the team's coach, the player, and the guardian can
  read it). Public pages read a `public_players` view that shortens minors' last names
  unless a guardian turned on the full name, and never includes emails or birth years.

Before any real youth league uses LeagueDesk, these policies need review by a qualified
lawyer. COPPA (children under 13), state privacy laws, and school policies may require more
than we have built; §6 treats this as a gating risk, not a footnote.


## 5. Pricing: the logic, then the costs

### Prices

| Tier | Who pays | Price | Unit |
| --- | --- | --- | --- |
| Basic | League | $79 | per league, per season |
| Advanced | League | $149 | per league, per season |
| Pro | Team, or the league for all its teams | $39 per team (25% off when the league buys for every team) | per team, per season |

**Every new league gets its first season free.** Per-season pricing because leagues run in
seasons and charge their own players per season; it matches how organizers budget and avoids
off-season cancellations. (Year-round organizations can be sold an annual plan later; that is
a packaging decision, not a launch feature.)

### Why Basic at $79 is cheaper than the league-tool alternative

Listing sites show **LeagueSquare at $29–$54/month** for small leagues. A season is roughly
three months, so that is **≈ $87–$162 per season** — and if the subscription runs year-round
because nobody remembers to cancel, $348–$648/year. Basic at **$79/season** undercuts even
the bottom of that range for a three-month season, while adding player stats those tools
largely lack. Two honest caveats: the LeagueSquare figure comes from a third-party listing
site (Capterra), not LeagueSquare's own pricing page, and should be confirmed before we
quote it to a customer; and "cheaper" only matters if the commissioner was paying for a tool
at all — many target leagues pay $0 today (spreadsheet + group chat), so the real competitor
for Basic is free, which is why the first season is free and the pitch is time saved, not
money saved.

Per player, the numbers are small either way: a typical 8-team league with ~12 players per
team (~96 players) pays **$0.82/player/season for Basic, $1.55 for Advanced** — noise against
a registration fee, which is the point. The commissioner should never have to justify
LeagueDesk line-by-line to parents.

### Why Pro is $39 when GameChanger charges $239–$449

GameChanger's Team Pass is **$239/season (Plus) to $449/season (Premium), per team**, to
unlock paid features for every follower of that one team (GameChanger's own pricing page).
Pro at $39/team/season is 6–11× cheaper. That gap needs a reason, not just a discount.
Four reasons, in order of importance:

1. **Different product, honestly.** A Team Pass buys live streaming, live play-by-play,
   spray charts, and highlight clipping. Pro buys advanced stats, trends, head-to-head, and
   a scouting report from data the league already recorded. Pricing Pro near $239 would be
   claiming parity we do not have, and the first coach to compare would churn.
2. **Per-league vs. per-team economics.** GameChanger monetizes each team separately because
   it has no league relationship; an 8-team league fully covered by Team Passes pays
   $1,912–$3,592/season. LeagueDesk already has the league paying $79–$149, so Pro can be
   priced as an add-on: the same 8 teams all on Pro cost the league **$234/season**
   (8 × $39 × 0.75), less than *one* GameChanger Plus Team Pass. Our total for that league
   (Advanced + Pro-for-all) is $383/season against $1,912+ — that comparison, not the $39
   alone, is the sales argument.
3. **Paper-first willingness to pay is lower.** Our target coach did not choose to keep live
   stats and may never have paid for analytics. $39/season is ~$3.25/player on a 12-player
   roster — cheap enough for a coach to expense without a committee, which matters because
   the coach, not the league, is often the buyer. A $149 Pro price would need a justification
   meeting; $39 needs a credit card. *(Assumption: coaches in rec leagues have small
   discretionary budgets and high price sensitivity. Untested — §8 asks directly.)*
4. **Land-and-expand.** Pro's job in year one is not margin; it is proof that coaches value
   the stats enough to pay *something*, and a reason for the league to renew Advanced (the
   tier that produces the data Pro consumes). If Pro attach rate is high, price can rise with
   v2 analytics (power ratings, predictions, shot charts — Appendix A). Pricing high first
   and discounting later teaches customers to wait; pricing low and adding value is the
   easier direction.

The risk in this logic is symmetric and we name it: $39 may signal "toy" to a serious coach,
and it leaves money on the table if willingness to pay is actually GameChanger-like. The
interview script (§8) includes a direct price probe to test this before we lock pricing.

### What it costs us to serve a league

All figures below are computed from published vendor prices checked in December 2026
(sources at the end) plus labeled assumptions. They are estimates for planning, not
measurements from production traffic — we do not have production traffic yet.

**Assumptions for a "typical league" (A1–A4).**
A1: 8 teams, ~12 players each (~96 players), 10-game regular season per team → **40 games,
40 score sheets per season**. A2: season ≈ 3 months. A3: one AI read per sheet, plus
occasional retakes (costed as a sensitivity, below). A4: Stripe at its standard US rate,
**2.9% + 30¢ per transaction**; one transaction per plan purchase.

**AI cost per score sheet.** The reader uses OpenAI **`gpt-4o`** (vision; configurable via
`OPENAI_VISION_MODEL`) with `detail: "high"`, at list price **$2.50 per 1M input tokens /
$10.00 per 1M output tokens**. A high-detail image is billed as 85 base tokens + 170 tokens
per 512×512 tile after scaling; a portrait sheet photo lands at roughly 4–6 tiles
(≈765–1,105 image tokens). Adding the prompt/schema text (~400 tokens) gives **≈1,500 input
tokens**. The structured JSON reply for ~20 player rows × 12 stat fields is the dominant
cost: assume **≈2,000 output tokens** (the function caps output at 4,000). So:

> Per sheet ≈ 1,500 × $2.50/1M + 2,000 × $10.00/1M = $0.0038 + $0.0200 ≈ **$0.024 (≈2.4¢)**
> Sensitivity: 1,000 output tokens → 1.4¢; 3,000 → 3.4¢. Even doubling for retakes and
> failed reads, a sheet costs **under 5¢**.

Per typical league-season: 40 sheets × 2.4¢ ≈ **$0.95 of AI** (under $2 with retakes).
Scouting reports use **`gpt-4o-mini`** ($0.15/$0.60 per 1M tokens): ~2,000 in + ~600 out ≈
**$0.0007 per report** — a team generating 20 reports a season costs about a cent. AI is not
a meaningful cost at these prices; it would take a ~50× price increase or a pathological
retake rate to matter. The real AI risk is accuracy and model availability (§6), not cost.
Note: third-party trackers list `gpt-4o`/`gpt-4o-mini` as retiring **January 14, 2027**;
because the model is an environment variable, migration is a config change plus a re-test of
sheet-reading accuracy, but it must be done and the per-sheet cost re-estimated on the
replacement model.

**Payment cost.** Stripe 2.9% + 30¢: Basic $79 → $2.59 fee; Advanced $149 → $4.62; Pro
$39 → $1.43; Pro-for-all (8 teams, $234) → $7.09 in one transaction (cheaper than eight
separate $39 transactions, which would cost $11.44 in fees — another reason to sell
Pro-for-all through the league).

**Hosting.** Today: **$0** — Vercel Hobby and Supabase Free cover a class/demo deployment
(Supabase Free: 500 MB database, 1 GB file storage, 5 GB egress, 50k monthly active users,
pauses after a week of inactivity; Vercel Hobby: 100 GB transfer, 1M function invocations,
non-commercial use only). Charging real leagues changes the *terms*, not just the volume:
Vercel Hobby is non-commercial, and a Supabase project that pauses mid-season is
unacceptable, so a commercial launch means **Vercel Pro $20/month** (one deploying seat,
$20 usage credit, 1 TB transfer included) + **Supabase Pro $25/month** (8 GB database,
100 GB file storage, 250 GB egress, daily backups, no pausing) = **$45/month fixed**,
before usage overages that a league workload (small rows, photo uploads) is unlikely to
trigger until well past 100 leagues. That fixed cost is shared across all leagues:

| Leagues in a season | Hosting per league-season ($135 ÷ leagues) |
| --- | --- |
| 1 | $135.00 — more than Basic; free tiers / first-season-free exist for this phase |
| 2 | $67.50 |
| 10 | $13.50 |
| 50 | $2.70 |
| 100 | $1.35 |

**Margin per plan** (typical league, A1–A4; variable costs only, then hosting at two scales):

| Plan | Price | Stripe | AI | Contribution | Margin | Net after hosting @10 leagues | Net after hosting @50 leagues |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Basic | $79 | −$2.59 | $0 (no AI reader) | $76.41 | 96.7% | $62.91 | $73.71 |
| Advanced | $149 | −$4.62 | −$0.95 | $143.43 | 96.3% | $129.93 | $140.73 |
| Pro (per team) | $39 | −$1.43 | −$0.01 | $37.56 | 96.3% | — (hosting carried by league plan) | — |
| Pro for all 8 teams | $234 | −$7.09 | −$0.05 | $226.86 | 96.9% | — | — |

Read honestly, this table says: **variable margin is not the business problem.** At ~96%
contribution, the business lives or dies on (a) getting leagues at all, (b) converting free
first seasons to paid second seasons, and (c) support time per league, which is unpriced
here and will dwarf AI/Stripe/hosting at small scale. Break-even on hosting alone is about
two Basic leagues or one Advanced league per season; break-even on *our time* is the real
hurdle, and §7 measures the support burden indirectly (corrections per sheet, time to
publish). The free first season is therefore the most expensive line in the model — a season
of hosting and support with $0 revenue — and it is justified only if conversion is high.
That is a testable bet, and §7 sets the target.

**Future revenue (not in launch, not in the numbers above):** a processing fee on
registration fees collected through LeagueDesk (v3, the LeagueApps model); sponsor-placement
revenue share (v2); paid featured venue listings (v2, listing free first to build supply); a
booking fee on venue rentals (v3). None of these should be counted until the core loop
retains leagues.

## 6. Risks

| Risk | How it bites | Mitigation in the product / plan | Residual exposure |
| --- | --- | --- | --- |
| **AI misreads a sheet** | Wrong stats publish; a parent screenshots it; trust in all stats collapses | Draft-then-review UI (nothing auto-publishes); unreadable cells blank, never guessed; jersey-number matching, unmatched rows surfaced; stat checker blocks impossible lines incl. team-assists > team-FGM; warnings on totals that don't add up | A *plausible* misread (7 read as 1) passes every check. Only the commissioner's review catches it. Accuracy must be measured (§7), not assumed |
| **Children's privacy / COPPA** | Regulatory liability, school/league bans, reputational harm — existential for a youth product | First name + last initial by default; guardian control of full name/photo; no under-13 accounts (enforced in DB); no public contact details; RLS + `public_players` view; AI sees jersey numbers/stats only; score-sheet photos in a private bucket | The sheet photo may contain handwritten full names and is sent to OpenAI for transcription — data-processing terms and retention need review; COPPA/state/school rules may require verifiable parental consent flows we have not built. **Legal review is a gate before any real youth league, not a launch-week task** |
| **Chicken-and-egg** | Players get stats only if the league joins; the league joins only if players/parents demand it; neither side moves first | Sell to the commissioner on *their* pain (admin hours), not player demand; demo league shows the end state in minutes; free first season removes budget approval; one league is self-contained — no cross-league network needed for value | If commissioners don't feel the pain (small league, happy spreadsheet), there is no second side to pull them in. Conversion from free season is unproven |
| **Score-sheet quality variance** | Sheets that record only team totals, illegible handwriting, or idiosyncratic formats yield thin/wrong stats | Blank-not-guessed rule; review UI; per-sheet correction metrics (§7) identify bad formats; printable standard sheet template is an obvious fast-follow (not built yet — do not claim it) | We cannot fix a league's scorekeeping culture with software. Some leagues will churn because their input is bad and they will blame the output |
| **Model dependency** | `gpt-4o` retirement (listed Jan 14, 2027), price changes, API outages on game night | Model is an env var (`OPENAI_VISION_MODEL` / `OPENAI_MODEL`); structured outputs + checker constrain any model; manual entry always works as fallback; per-sheet cost has ~50× headroom | A replacement model may read handwriting worse. Accuracy re-test on real sheets is required before switching; we have no benchmark set yet (building one from demo/pilot sheets is a §7 task) |
| **Incumbent copies the photo** | GameChanger or a league tool ships sheet-scanning | League-wide workflow, guardian/privacy handling, and price are the defense; move fast on pilot leagues and switching costs (history, archives) | No patent, no data moat at launch. Speed and relationships are the only moat, and both are perishable |
| **Support burden** | Every league's first season is hand-held; three students cannot support 100 leagues | Setup wizard, clone-season, CSV import, demo league; measure time-to-publish and corrections (§7) to find where humans get stuck | Unpriced in §5 and likely the binding constraint on growth. If each league needs hours of help, the model breaks regardless of margin % |

## 7. Metrics: targets, not vanity numbers

We have no production usage yet, so every number below is a **target to be judged against**,
with the decision it informs. If we miss a target, the right response is named in advance so
we cannot rationalize later.

| Metric | Definition | Target | If we miss |
| --- | --- | --- | --- |
| Time to first published schedule | Signup → schedule visible on public league site (median, pilot leagues) | **< 30 minutes** | Setup wizard/CSV import is failing; fix onboarding before adding features |
| Score sheet → published box score | Photo upload → commissioner saves reviewed box score (median) | **< 5 minutes**, of which AI read < 1 minute | The photo loop is not actually saving time vs. retyping; find where review stalls |
| Sheets needing < 3 corrections | % of AI drafts where commissioner edits fewer than 3 cells before saving | **≥ 80%** of sheets | AI accuracy or sheet format is the bottleneck; build a benchmark set, try model/prompt changes, consider a standard sheet template |
| Checker catch rate | Impossible lines blocked / total impossible lines introduced (measured in testing with seeded errors) | **100%** of seeded impossible lines blocked, incl. team-assists > team-FGM | Checker bug; do not ship stat entry until fixed — this one is not negotiable |
| Games with published box scores | % of final games with a box score within 48 hours | **≥ 90%** in Advanced leagues | Commissioners aren't photographing sheets; the core loop isn't happening, whatever signups say |
| Player/family engagement | % of players with ≥1 follower (self or guardian) by mid-season | **≥ 50%** | Stats aren't creating pull; the retention argument (§1) is wrong |
| Pro attach rate | % of teams in Advanced leagues with Pro by season end | **≥ 25%** | $39 value proposition or coach awareness is failing; revisit price/packaging with interview data |
| Free → paid conversion | % of free-first-season leagues paying for season two (Basic or Advanced) | **≥ 50%** | The free-season bet (§5) loses money; shorten free period or require a card up front |
| League retention | % of paid leagues renewing the following season | **≥ 80%** | Product is a novelty, not infrastructure; interview churned commissioners before building v2 |
| Support minutes per league-season | Our logged help time ÷ active leagues | **< 60 minutes** after onboarding | §5 economics break at scale; automate or raise price |

North-star, if one number must be chosen: **games with published box scores within 48
hours.** It is the core loop happening, in public, where players can see it. Signups,
page views, and even revenue can all look fine while that number is zero.


## 8. Validation: what we have not done yet

**Status, plainly: we have not conducted customer interviews, and this document contains no
interview findings, quotes, or willingness-to-pay data.** The pricing in §5 and the pain
claims in §1 are hypotheses built from competitor pricing and our own reasoning. Anyone
reading this for a grade or an investment decision should weight it accordingly. This
section is the instrument for fixing that, ready to run.

### Interview script

**Who:** league organizers/commissioners first (they pay), then coaches/captains (they pay
for Pro and create pull). Target: **at least 3 organizer interviews** as the first
milestone, then expand to 5 organizers + 5 coaches before locking pricing. Recruit from
local rec centers, campus rec, youth associations, and leagues we personally know — and say
so in the results table, because friends-of-the-team bias is real.

**Ground rules for the interviewer:** ask about past behavior, not future intentions ("when
did you last…", not "would you…"); do not pitch until the final section; record exact words
for pain and price answers; note hours and dollars as numbers, not adjectives.

**Organizer script (~30 minutes)**

1. *Context.* What league(s) do you run? Sport, age group, teams, players, season length?
   How long have you run it?
2. *Current tool.* Walk me through how last season actually ran: schedule, scores,
   standings, messages. What tools — spreadsheet, group chat, a league platform, paper?
   What do they cost, and who pays?
3. *Pain, quantified.* In a typical week in-season, how many hours go to scheduling,
   chasing scores, entering results, and answering messages? Which of those would you
   most like to never do again? Tell me about the last time something went wrong
   (rainout, gym closure, wrong score) — what did fixing it take?
4. *Score sheets.* Who keeps score at games, on what? What happens to the sheet afterward?
   Do players ever see individual stats today? Has anyone asked for them?
5. *Stats demand.* Do coaches/players/parents ask for stats, standings, or schedules you
   can't easily give them? How often, and what do you do?
6. *Money.* What does the league charge players, and what does it spend on software,
   gyms/fields, officials? Who approves a purchase like this, and at what dollar amount
   does it need approval vs. just a card?
7. *Reaction (only now show the demo).* Live demo league, then the photo loop. What, if
   anything, would this replace for you? What would stop you from using it next season?
8. *Price probe.* "Basic is $79/league/season, Advanced with the score-sheet reader is
   $149, first season free. Coaches can add Pro for $39/team." At what price would that be
   so cheap you'd doubt it works? So expensive you wouldn't consider it? A bargain? Getting
   expensive but still possible? (Record all four numbers verbatim.)
9. *Commitment close.* Would you pilot it free next season? Who else should we talk to?
   May we follow up when the pilot opens? (A "yes" with a name/date is data; "sounds cool"
   is not.)

**Coach/captain script (~20 minutes)**

1. Team, league, level, how long coaching. How do you get schedules/scores today?
2. Do you keep stats for your team now? How — live app, paper, memory, not at all? Who
   does that work, and what does it cost in time or money (e.g. GameChanger)?
3. Before a game against a team you've played, what do you wish you knew? What do you
   actually look at?
4. Do your players/parents ask for stats? What do they do with them?
5. Show the scouting report and player pages from the demo. What is useful, what is noise,
   what is missing?
6. Price probe: "Pro is $39/team/season." Same four questions as above, plus: who would
   pay — you, the league, parents split?
7. Close: if your league adopted this, would you buy Pro in season one? What would have to
   be true?

### Results — TODO (Jacob "Kobi" Luzhanskiy to fill after interviews)

> **TODO:** Run at least 3 organizer interviews using the script above and fill this table
> with what was actually said. Do not backfill from assumptions. Mark each row with date,
> league type, and how the person was recruited. Add coach rows below the organizer rows.

| # | Date | Who (role, league, sport/age, size) | Recruited how | Current tool + cost | Hours/week on admin (their number) | Score sheets today | Stats demand (evidence) | Price reaction ($79/$149/$39; four probe numbers) | Pilot? (yes/no + condition) | Exact quote worth keeping |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO |
| 2 | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO |
| 3 | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO | TODO |

**Decision rules set in advance:** if 2 of 3 organizers report < 1 hour/week of admin pain
*and* no stats demand, the commissioner-pain pitch is wrong and we rethink the buyer. If
organizers balk above ~$100/season, Advanced pricing or packaging changes before launch. If
coaches say the league must pay for Pro, Pro-for-all becomes the default offer and per-team
Pro becomes the exception.

## 9. Path to a real product

1. **Validate** (§8): 3 organizer interviews, then 5 + 5; adjust pricing/pitch on evidence.
2. **Pilot** with two or three local leagues for one free season — including at least one
   youth league only after the legal review in §6 is done. Measure §7 metrics from day one.
3. **Before charging real money:** Stripe live mode in a separate production environment;
   Vercel Pro + Supabase Pro (§5); publish privacy policy and terms; form a business entity;
   migrate off `gpt-4o`/`gpt-4o-mini` ahead of their listed January 14, 2027 retirement and
   re-test sheet accuracy on the replacement model.
4. **Grow from pilot feedback.** Build v2 (Appendix A) in the order pilot leagues ask for
   it, not the order we find interesting.

---

## Appendix A. Later versions (not launch, not the argument)

Everything below is planned, not shipped. It is kept out of the body deliberately: none of
it is needed to test whether photographing the score sheet works, and listing it up front
would inflate the launch claim. Each tier includes everything in the tier below it.

### Basic — later

| Feature | What it does | Release |
| --- | --- | --- |
| Season archive | Past seasons' standings, stats, and champions | v2 |

### Advanced — later

| Feature | What it does | Release |
| --- | --- | --- |
| Online registration with waivers | Teams and free agents sign up and sign waivers online; guardians sign for minors | v2 |
| AI schedule requests | Type "Blue can't play before 8 on Tuesdays" and AI turns it into scheduling rules for review | v2 |
| Schedule repair | When a venue closes, proposes up to three fixed schedules that avoid conflicts | v2 |
| Rainout workflow | Postpone, notify everyone, and reschedule in one flow | v2 |
| Late-cancellation alerts | Warns when a team may not have enough players for a game | v2 |
| Substitute finder | Finds eligible, available substitutes for short-handed teams | v2 |
| Schedule fairness report | Late games, rest days, and repeat matchups per team | v2 |
| Referee/scorekeeper assignments | Assign officials based on availability | v2 |
| Discipline tracker | Ejections/suspensions; blocks suspended players automatically | v2 |
| Free-agent pool and draft | Collects unassigned players and runs a draft | v2 |
| Sportsmanship ratings | Teams rate opponents after each game | v2 |
| Highlights moderation | Approve/reject player-submitted photos and clips before they go public (guardian consent required for minors) | v2 |
| AI weekly recap | AI drafts a league recap from verified results for commissioner approval | v2 |
| Upset of the week | Most surprising result, based on pregame predictions | v2 |
| Sponsor placements | Sponsor logos/ads on public league pages | v2 |
| League reports | Participation, forfeits, venue usage, exported CSV/PDF | v2 |
| Registration fee collection | Leagues collect player fees through LeagueDesk | v3 |

### Pro — later

| Feature | What it does | Release |
| --- | --- | --- |
| Team power ratings | Ratings adjusted for opponent strength | v2 |
| Game predictions | Win probability for upcoming games | v2 |
| Playoff scenarios | What each team needs to make the playoffs | v2 |
| Shot charts and spray charts | Where shots/batted balls go, by zone | v2 |
| Opponent tendencies | Patterns in how each opponent scores | v2 |
| Lineup builder | Batting orders, rotations, starters, bench | v2 |
| Playing-time tracker | Minutes/innings balanced across the roster | v2 |
| Pitch count tracker | Pitch counts and required rest (baseball/softball) | v2 |
| Ask Your League | Plain-English stats questions answered from league data | v2 |
| Printable game plan | One-page matchup sheet for game day | v2 |
| Private AI post-game summary | Short game summary for the team only | v2 |
| Lineup chemistry | How player combinations perform together | v3 |
| Lineup simulator | How a missing player changes a matchup | v3 |
| Turning-point timeline | Key runs and lead changes per game | v3 |
| Practice planner | Schedule and plan practices | v3 |
| Player development goals | Set and track individual goals | v3 |
| Video clip tagging | Link video clips to specific plays | v3 |
| Prediction report card | How accurate the game predictions have been | v3 |

### Players and families — later

| Feature | What it does | Release |
| --- | --- | --- |
| Highlight submissions | Submit photos/clips for commissioner approval | v2 |
| Personal weekly card | Shareable weekly summary of a player's stats | v2 |

### Venues — gyms and fields (free to list; marketplace is later)

Launch has venue *pages* (address, map, court/field). A venue *marketplace* is v2/v3:
venue profiles with courts/fields, sports, photos, amenities (v2); open availability slots
(v2); search by sport/location/date/time (v2); in-app messaging with venue staff, adults
only — players cannot message venues (v2); booking requests accepted/declined in-app (v2);
accepted bookings flowing into the schedule builder (v2); online booking and payment (v3);
venue reviews (v3). Listing is free at first to build supply; revenue would come from
featured listings (v2) and a booking fee (v3).

### Version themes

- **v2 — Smarter scheduling and league operations.** Venue marketplace, AI schedule
  requests, schedule repair, rainout workflow, registration with waivers, referee
  assignments, discipline tracking, AI weekly recaps, highlights, first wave of Pro
  analytics (power ratings, predictions, playoff scenarios, shot/spray charts, pitch counts).
- **v3 — Deeper analytics, more sports, payments.** Lineup chemistry/simulation, video clip
  tagging, practice planning, flag football, registration fee collection, online venue
  booking/payment.
- **v4 — Live game day.** Live scorekeeping on a phone, offline-capable, syncing later, with
  live scores on the public league site. (This is the GameChanger-shaped feature; it comes
  last because the paper-first loop is the wedge.)

## Appendix B. Implementation notes (v1.0 as built)

- **Stack:** Next.js 14 (App Router) on Vercel; Supabase (Postgres with Row Level Security,
  Auth with Google OAuth, Storage, Edge Functions); OpenAI; Stripe in **test mode**.
- **AI score-sheet reader** (`supabase/functions/read-scoresheet`): photo from the private
  `scoresheets` storage bucket → `gpt-4o` vision (`OPENAI_VISION_MODEL`, `detail: "high"`,
  structured JSON output) with jersey numbers only → matched to roster players by team +
  jersey; ambiguous/unmatched rows reported, never forced; nothing saved until the
  commissioner reviews and saves. Advanced tier only, commissioner only.
- **AI scouting report** (`supabase/functions/scouting-report`): facts computed by our code
  from recorded stats, each with an ID; `gpt-4o-mini` (`OPENAI_MODEL`) writes a preview
  citing fact IDs; claims citing unknown facts are dropped and displayed numbers come from
  our calculation, not the model. Pro teams only; requires ≥2 recorded games per side.
- **Stat checker** (`lib/sports.ts`): errors block, warnings warn (§4), including the team
  assists ≤ team field goals made check at box-score level.
- **Notifications:** in-app alerts (bell/inbox), created by database triggers when a game's
  time, place, or status changes or a final score is saved. No email/SMS/push at launch —
  do not claim otherwise.
- **Calendar sync:** subscribed ICS feed per team (`/api/calendar/[teamId]`).
- **Weather:** Open-Meteo (free, no key) for outdoor venues, ~16 days ahead.
- **Storage:** `logos` bucket public (league/team logos); `scoresheets` bucket private
  (score-sheet photos).
- **Payments (test mode):** Advanced upgrade, Pro per team, Pro for every team (25% off),
  Basic for a returning (cloned) season. Prices in code: $79 / $149 / $39.

### Class requirements

| Requirement | Where it appears |
| --- | --- |
| Supabase database | Leagues, teams, players, games, scores, stats, polls, messages, notifications, purchases |
| Vercel hosting | https://leaguedesk-snowy.vercel.app |
| Stripe payments (test mode) | Advanced upgrade, Pro per team/all teams, Basic in a returning season |
| OpenAI feature | AI score-sheet reader and AI scouting report |
| Google sign-in | Supabase Auth with Google OAuth |
| Supabase Storage | Score-sheet photos (private) and team/league logos (public) |

---

### Sources for pricing and cost comparisons

Competitor prices were checked December 1, 2026 for the original draft; vendor cost inputs
were re-checked December 15, 2026. Listing-site figures should be confirmed on each
vendor's own site before being quoted to a customer.

- GameChanger Team Pass ($239 Plus / $449 Premium per team per season): https://gc.com/pricing/team-pass
- LeagueSquare ($29–$54/month, third-party listing): https://www.capterra.com/p/10001479/LeagueSquare/pricing/
- Jersey Watch / league-management listings: https://www.softwareadvice.com/sports-league-management/
- LeagueApps overview: https://www.guideflow.com/blog/league-management-software
- TeamSnap: https://www.teamsnap.com/pricing
- Hudl: https://www.hudl.com/pricing/club/basketball
- OpenAI `gpt-4o` $2.50/$10.00 and `gpt-4o-mini` $0.15/$0.60 per 1M tokens; high-detail
  image billing 85 + 170/tile: OpenAI pricing and vision docs (list prices as tracked
  December 2026; `gpt-4o` family retirement listed as January 14, 2027 by third-party
  price trackers — confirm on OpenAI's site)
- Stripe standard US pricing 2.9% + 30¢ per transaction: https://stripe.com/pricing
- Supabase Free (500 MB DB, 1 GB storage, 5 GB egress, pauses after 1 week inactive) /
  Pro from $25/month (8 GB DB, 100 GB storage, 250 GB egress): https://supabase.com/pricing
- Vercel Hobby $0 (non-commercial, 100 GB transfer) / Pro $20/month per deploying seat
  with $20 usage credit: https://vercel.com/pricing
