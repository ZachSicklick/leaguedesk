# LeagueDesk — Design Document

**Team:** Zachary Sicklick, Kobi Luzhanskiy, Yoni Pomerantz
**Live app:** https://leaguedesk-snowy.vercel.app · **Repository:** https://github.com/ZachSicklick/leaguedesk
**Version:** 1.0 (class submission and first product release)

---

## 1. The problem

Most recreational and youth leagues run on spreadsheets, group chats and volunteer time. A
league organizer rebuilds the schedule every season, chases coaches for scores, retypes
paper score sheets, updates standings by hand, and answers the same "when do we play?"
messages every week. When a gym closes or a field floods, rescheduling is manual. Players
and families have no single place to check games, scores and stats.

Existing tools mostly serve one side of this:

- **League tools** such as LeagueSquare, Jersey Watch, LeagueApps and TeamSnap handle
  registration, schedules and scores, but most offer little in the way of stats or analytics.
- **Coach analytics tools** such as GameChanger and Hudl offer deep stats and video, but they
  are built around a single team, not the league running the games.

LeagueDesk puts both in one place: the tools an organizer needs to run the league, and the
stats and analytics that make players, families and coaches want to use it. This is a
hypothesis we are validating through customer interviews (Section 8).

## 2. Customers and users

LeagueDesk serves **U16 and U18 youth leagues** and **adult recreational leagues** of any
size, from a single 6-team league to a campus or community organization running several
sports.

| Who | Role | What they need |
| --- | --- | --- |
| **League organizers** (commissioners) | Paying customer | Less time on schedules, scores and messages; a professional league site |
| **Organizations running several leagues** (rec centers, campus rec, youth associations) | Paying customer | Run every league and sport from one account |
| **Coaches and captains** | Paying customer (Pro tier) | Stats and scouting to prepare for games |
| **Players** | User | Schedules, scores, standings and personal stats |
| **Parents and guardians** (youth leagues) | User | Game times, scores, and control over their child's information |
| **Fans** | Viewer | Public scores and standings, no sign-in needed |
| **Gyms and field owners** | Partner (future paying customer) | Fill open time slots by renting them to leagues and teams |

**Sports at launch:** basketball, baseball and softball. Baseball and softball share one set
of stat rules. Flag football follows in version 3.

## 3. Why even a single league would sign up

A one-league organizer today typically pieces together a spreadsheet, a group chat, a free
website builder and paper score sheets. LeagueDesk replaces all of them:

- **Set up in minutes.** Import teams and rosters from a spreadsheet, or clone last season.
- **A real league website on day one.** Branded pages with schedule, scores, standings and
  stats that look professional to players, parents and sponsors.
- **Stop retyping score sheets.** Photograph the sheet and AI fills in the box score for review.
- **Fewer messages.** Players and parents check the site instead of texting the commissioner.
- **Stats players care about.** Every player gets a profile with season stats, which most
  league tools don't offer.
- **Low risk.** The first season is free, and Basic costs less than $1 per player per season
  for a typical league (see Section 6).

## 4. Features

Each tier includes everything in the tier below it. **Launch** features are in the version we
are submitting. Features marked **v2** and **v3** are planned for future releases (Section 7).

### Basic — the league website

| Feature | What it does | Release |
| --- | --- | --- |
| Branded league site | League name, logo and colors on public pages | Launch |
| Teams and rosters | A page for every team with its roster and record | Launch |
| Schedule | Every game with date, time, venue and court or field | Launch |
| Scores and box scores | Final scores and full box scores for every game | Launch |
| Standings | Win-loss records and tiebreakers, updated automatically | Launch |
| Playoff bracket | Public bracket that updates as games finish | Launch |
| Player profiles | Season stats for every player | Launch |
| League leaders | Top players in each stat category | Launch |
| Venue pages | Address, map link and court or field number | Launch |
| Announcements | League news posted by the commissioner | Launch |
| Calendar sync | Add a team's games to Google or Apple Calendar | Launch |
| Team notifications | Alerts for schedule changes and final scores | Launch |
| Shareable links | Share scores and standings to group chats and social media | Launch |
| Mobile-friendly design | Works on phones without an app download | Launch |
| League rulebook page | The league's rules in one place | Launch |
| Season archive | Past seasons' standings, stats and champions | v2 |

### Advanced — commissioner tools

| Feature | What it does | Release |
| --- | --- | --- |
| Schedule builder | Create and edit the season schedule | Launch |
| Conflict warnings | Flags double-booked venues, and players on two teams with overlapping games | Launch |
| Score and stat entry | Enter results and stats by hand | Launch |
| AI score-sheet reader | Photograph a score sheet and AI reads it into a box score for review. Unreadable cells stay blank; the AI never guesses. | Launch |
| Spreadsheet import | Upload rosters, schedules and results from CSV templates | Launch |
| Stat error checker | Catches impossible stats, like more shots made than attempted, before they're saved | Launch |
| Weather forecast | Forecast on outdoor game pages to plan for rainouts | Launch |
| Player polls | Quick polls, like "Which night works for the makeup game?" | Launch |
| League messaging | Send messages to every team, or only to coaches | Launch |
| Playoff seeding | Seeds the bracket automatically from the standings and tiebreakers | Launch |
| Forfeits and postponements | Record forfeits, postponements and cancellations with a reason | Launch |
| Season setup wizard | Step-by-step setup, or clone last season | Launch |
| Online registration with waivers | Teams and free agents sign up and sign waivers online. Guardians sign for minors. | v2 |
| AI schedule requests | Type "Blue can't play before 8 on Tuesdays" and AI turns it into scheduling rules for review | v2 |
| Schedule repair | When a venue closes, proposes up to three fixed schedules that avoid conflicts | v2 |
| Rainout workflow | Postpone, notify everyone and reschedule in one flow | v2 |
| Late-cancellation alerts | Warns when a team may not have enough players for a game | v2 |
| Substitute finder | Finds eligible, available substitutes for short-handed teams | v2 |
| Schedule fairness report | Shows late games, rest days and repeat matchups for each team | v2 |
| Referee and scorekeeper assignments | Assign officials to games based on their availability | v2 |
| Discipline tracker | Records ejections and suspensions, and blocks suspended players automatically | v2 |
| Free-agent pool and draft | Collects unassigned players and runs a draft | v2 |
| Sportsmanship ratings | Teams rate opponents after each game | v2 |
| Highlights moderation | Approve or reject player-submitted photos and clips before they go public | v2 |
| AI weekly recap | AI drafts a league recap from verified results for the commissioner to approve | v2 |
| Upset of the week | Highlights the most surprising result, based on pregame predictions | v2 |
| Sponsor placements | Sponsor logos and ads on public league pages | v2 |
| League reports | Participation, forfeits and venue usage, exported as CSV or PDF | v2 |
| Registration fee collection | Leagues collect player fees through LeagueDesk | v3 |

### Pro — coach and captain tools

| Feature | What it does | Release |
| --- | --- | --- |
| Advanced stats | Basketball: effective field goal percentage and assist-to-turnover ratio. Baseball and softball: batting average, on-base percentage and slugging. | Launch |
| AI scouting report | AI drafts a matchup preview from the two teams' recorded stats. Every claim links to its stats, and the report says when there is too little data. | Launch |
| Head-to-head history | Past results and stats against each opponent | Launch |
| Player trends | Recent games compared with the season average | Launch |
| Game-day attendance | Shows which players have confirmed for each game | Launch |
| Team power ratings | Ratings that adjust for opponent strength | v2 |
| Game predictions | Win probability for upcoming games | v2 |
| Playoff scenarios | What each team needs to make the playoffs | v2 |
| Shot charts and spray charts | Where shots and batted balls go, by zone | v2 |
| Opponent tendencies | Patterns in how each opponent scores | v2 |
| Lineup builder | Set batting orders, rotations, starters and bench | v2 |
| Playing-time tracker | Keeps minutes and innings balanced across the roster | v2 |
| Pitch count tracker | Tracks pitch counts and required rest for baseball and softball pitchers | v2 |
| Ask Your League | Ask a stats question in plain English and get an answer from the league's data | v2 |
| Printable game plan | A one-page matchup sheet for game day | v2 |
| Private AI post-game summary | A short game summary for the team only | v2 |
| Lineup chemistry | How different player combinations perform together | v3 |
| Lineup simulator | Estimates how a missing player changes a matchup | v3 |
| Turning-point timeline | The key runs and lead changes in each game | v3 |
| Practice planner | Schedule and plan practices | v3 |
| Player development goals | Set and track individual goals | v3 |
| Video clip tagging | Link video clips to specific plays | v3 |
| Prediction report card | How accurate the game predictions have been | v3 |

### Players and families (free with every tier)

| Feature | What it does | Release |
| --- | --- | --- |
| Follow a team | Sign in with Google to follow a team and get alerts | Launch |
| Game RSVP | Confirm or decline each game | Launch |
| Personal stats | A player's own stats and game log | Launch |
| Guardian controls | Parents manage what is shown publicly about their child | Launch |
| Highlight submissions | Submit photos or clips for the commissioner to approve | v2 |
| Personal weekly card | A shareable weekly summary of a player's stats | v2 |

### Venues — gyms and fields (free to list)

| Feature | What it does | Release |
| --- | --- | --- |
| Venue profiles | Gyms and fields list their courts or fields, sports supported, photos, location and amenities | v2 |
| Open availability | Venues post the time slots they have open for rental | v2 |
| Venue search | Commissioners and coaches search by sport, location, date and time | v2 |
| Venue messaging | Commissioners and coaches message venue staff directly in the app. Messaging is limited to adults; players cannot message venues. | v2 |
| Booking requests | Request a time slot; the venue accepts or declines in the app | v2 |
| Booked slots in the schedule | Accepted bookings flow straight into the schedule builder | v2 |
| Online booking and payment | Leagues book and pay for venue time through LeagueDesk | v3 |
| Venue reviews | Leagues rate venues after using them | v3 |

### How version 1.0 implements the launch features

- **Basic leagues can still add games and enter scores and box scores by hand**, one game at
  a time, because a league website needs results. Advanced adds the time-savers: the
  round-robin schedule builder, conflict warnings, spreadsheet import, the AI score-sheet
  reader and automatic playoff seeding (Basic leagues choose seeds by hand).
- **The stat error checker runs for every league** before stats are saved, so impossible
  numbers never reach public pages. Impossible stats block saving; unusual ones (for
  example, players' points not adding up to the final score) are warnings.
- **Team notifications** are in-app alerts (the bell and the inbox), sent automatically by
  the database when a game's time, place or status changes or a final score is saved.
- **Calendar sync** is a subscribed calendar feed per team, so calendars update by
  themselves when games move.
- **Conflict warnings** check every league the commissioner runs, so one person playing in
  two leagues is caught.
- **Weather** comes from Open-Meteo (free, no key) for outdoor venues, up to about 16 days ahead.
- **Demo leagues**: a new user can create a made-up league with half a season of results,
  for trying the app and for the class demo.

## 5. Youth league safeguards

U16 and U18 leagues mean storing information about minors. LeagueDesk treats youth leagues
differently from adult leagues:

- **Limited public profiles by default.** Minors appear publicly with first name, last initial
  and jersey number. Full names and photos appear only with a guardian's permission.
- **Guardian accounts.** Parents and guardians link to their child's profile and control what
  is public.
- **No accounts for players under 13.** Younger players are managed by the league and their
  guardians.
- **No public contact details** for any minor.
- **Photos and highlights of minors** require guardian consent and commissioner approval
  before publishing.
- **AI features receive only game stats** and anonymous player IDs, never names or contact
  details.

How the app enforces these: the `players` table is private (Row Level Security lets only
the commissioner, the team's coach, the player and the guardian read it). Public pages read
a `public_players` view that shortens minors' last names unless a guardian has turned on the
full name, and never includes emails or birth years. Players link their account with a code;
the database refuses a player account when the birth year shows the player may be under 13.
The AI score-sheet reader and scouting report send jersey numbers, never names.

Before any youth league uses LeagueDesk, we will have these policies reviewed by a qualified
lawyer. Children's privacy laws (such as the FTC's COPPA rule for children under 13), state
laws and school policies may require more.

## 6. How the business makes money

The paying customer is the league or the team, never the player or the family. Public pages
are always free to view.

| Tier | Who pays | Proposed price | Unit |
| --- | --- | --- | --- |
| Basic | League | $79 | per league, per season |
| Advanced | League | $149 | per league, per season |
| Pro | Team, or the league for all its teams | $39 per team (25% off when the league buys for every team) | per team, per season |

**Every new league gets its first season free.**

**Why per season:** leagues run in seasons and charge their own players per season. Season
pricing matches how organizers budget and avoids cancellations in the off-season.
Organizations that run leagues year-round can buy an annual plan.

**Why Pro is per team:** its value goes to each team that uses it, and the coach or captain is
the person who benefits.

**Cost per player:** a typical league of 8 teams with about 12 players each has about 96
players, so Basic costs roughly $0.82 per player per season.

**How these prices compare:** listing sites show LeagueSquare at $29–$54 per month for small
leagues and GameChanger's team passes at $239–$449 per season. Our prices are hypotheses to
test with customers, not final numbers.

**Future revenue:**

- A small processing fee on registration fees collected through LeagueDesk (v3), a model
  LeagueApps uses
- Revenue sharing on sponsor placements (v2)
- Paid featured listings for venues (v2)
- A small booking fee on venue rentals paid through LeagueDesk (v3)

Listing a venue is free at first, so we can build up enough gyms and fields for leagues to
find useful.

### How the class requirements are met

| Requirement | Where it appears |
| --- | --- |
| Supabase database | Leagues, teams, players, games, scores, stats, polls, messages, notifications, purchases |
| Vercel hosting | The live app at the public URL above |
| Stripe payments (test mode) | Upgrading a league to Advanced, adding Pro for a team (or every team), and paying for Basic in a returning season |
| OpenAI feature | AI score-sheet reader and AI scouting report |
| Google sign-in | Supabase Auth with Google OAuth |
| Supabase Storage | Score-sheet photos (private) and team and league logos (public) |

## 7. Plans for future versions

**Version 2 — Smarter scheduling and league operations.** A venue marketplace where gyms and
fields list open time and leagues message them and request bookings. Plus AI schedule
requests, schedule repair, rainout workflow, online registration with waivers, referee
assignments, discipline tracking, AI weekly recaps, highlights, and the first wave of Pro
analytics: power ratings, predictions, playoff scenarios, shot and spray charts, and pitch
count tracking.

**Version 3 — Deeper analytics, more sports, and payments.** Lineup chemistry and simulation,
video clip tagging, practice planning, flag football, registration fee collection, and online
venue booking and payment.

**Version 4 — Live game day.** Live scorekeeping on a phone that works offline and syncs later,
with live scores on the public league site.

## 8. Validation plan

Before charging real customers, we will interview at least five league organizers (including
youth and adult leagues) and five coaches or captains. We will ask:

- How many hours a week scheduling and score-keeping take
- How often they reschedule, and how they handle it today
- What tools they use now and what those cost
- Whether players, parents or coaches ask for stats
- Who approves purchases, and what they would pay

We will track: sign-up to first published schedule, number of score sheets uploaded, upgrades
from Basic, and whether coaches buy Pro.

## 9. Path to a real product

1. **Pilot** with two or three local leagues for one free season, including at least one
   youth league once the legal review is done.
2. **Before charging real money:** switch Stripe to live mode in a separate production
   environment, publish a privacy policy and terms of service, and form a business entity.
3. **Grow from pilot feedback.** Build v2 features in the order pilot leagues ask for them.

---

### Sources for pricing comparisons

Prices were checked on December 1, 2026. Several came from third-party listing sites and
should be confirmed on each vendor's own site.

- LeagueSquare: https://www.capterra.com/p/10001479/LeagueSquare/pricing/
- Jersey Watch: https://www.softwareadvice.com/sports-league-management/
- LeagueApps: https://www.guideflow.com/blog/league-management-software
- TeamSnap: https://www.teamsnap.com/pricing
- GameChanger: https://gc.com/pricing/team-pass
- Hudl: https://www.hudl.com/pricing/club/basketball
