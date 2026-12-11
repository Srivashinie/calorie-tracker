@AGENTS.md

# Calorie Tracker

A personal daily calorie and macro tracker, installable on a phone as a PWA. Food is logged in plain English
("2 eggs, toast with butter") and an LLM parses it into calories and macros. The app always shows
**calories remaining today**. Goal: **$0 running cost** (every service on a free tier). Primary user: the owner
(daily use). Optional and later: share with ~4 friends, and show it on GitHub as a portfolio piece.

## Working agreement (always follow)
1. **Before** any change: list the files to create or modify and what each change does, then **wait for approval**.
2. **After** the change: summarize what actually changed (file by file), call out anything that differed from
   the proposal, and give **how to test it**: commands, pages to open, and the expected result.
3. One phase (or a smaller slice) at a time. **Never commit or push without asking.**
4. When a phase is finished, update the "Progress log" below.

## Stack
- **Next.js 16.4 (App Router) + React 19.3 + TypeScript + Tailwind v4.** This Next version is newer than most
  training data: read `node_modules/next/dist/docs/` before using Next APIs (see "Next 16 gotchas").
- **Supabase:** Auth (email magic link, public sign-ups disabled) + Postgres with Row Level Security.
- **LLM (Phase 5):** a provider-neutral `MealParser` in `lib/llm/`, chosen by the `LLM_PROVIDER` env var. The default
  is `gemini` (Google Gemini API free tier, `@google/genai`); `groq` or `claude` (Haiku) can be swapped in later.
- **Zod 4** for validation (note: `z.email()`, not `z.string().email()`), **Vitest 5** for unit tests.
- Hosting (Phase 8): Vercel free (Hobby) tier, deployed from GitHub `main` (every push redeploys). See "Deployment".

## Repository
- GitHub: https://github.com/Srivashinie/calorie-tracker (**private**; may go public later for the portfolio). Branch `main`.
- Commit messages: **no `Co-Authored-By` / AI attribution lines.** Before every push, check that `.env.local` isn't
  tracked and scan for keys. The user's Gemini key uses the newer `AQ.` format, not `AIza…`, so the scan must check that
  the actual values from `.env.local` don't appear in staged content, not just known prefixes.

## Commands
- `npm run dev`: dev server at http://localhost:3000 (restart after editing `.env.local`)
- `npm run lint`, `npm run test` (Vitest), `npm run build`
- `npx next typegen`: generates the global route types (`PageProps`, `LayoutProps`). Run it before a standalone
  `npx tsc --noEmit`; `dev` and `build` generate them automatically.

## Environment (`.env.local`, git-ignored; template in `.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase → Project Settings → API
- `LLM_PROVIDER=gemini`, `GEMINI_API_KEY` (from aistudio.google.com → Get API key; free, no card)
- Optional: `GEMINI_MODEL` (code default `gemini-3.8-flash`), `GEMINI_FALLBACK_MODEL` (unset = off), `PARSE_DAILY_LIMIT` (default 50).
  **The user's `.env.local` uses `GEMINI_MODEL=gemini-3.5-flash-lite` and `GEMINI_FALLBACK_MODEL=gemini-3.8-flash`**: 3.8 Flash was
  overloaded (503) on every free-tier try, and `gemini-2.5-flash-lite` returns 404 "no longer available to new users" even though
  `models.get` still lists it. Verify a model with a real generateContent call, not models.get.
- API keys are server-only: never give them a `NEXT_PUBLIC_` prefix.

## Current file layout
```
proxy.ts                      Next 16 "proxy" (formerly middleware): calls updateSession on every non-static request
lib/supabase/client.ts        browser Supabase client (Client Components)
lib/supabase/server.ts        server Supabase client (one per request; async because cookies() is async)
lib/supabase/proxy.ts         updateSession(): refreshes the session cookie via getClaims(), redirects
                              signed-out users to /login and signed-in users away from /login.
                              Public paths: /login, /auth/*
app/login/page.tsx            server page; reads ?error=link inside <Suspense>
app/login/login-form.tsx      client form (useActionState): email step → code step (6-digit code, "Send a new code",
                              "Use a different email" = remount via key). The emailed link still works as a fallback
app/login/actions.ts          server actions sendMagicLink (Zod email check, signInWithOtp with shouldCreateUser:false) and
                              verifyCode (verifyOtp type "email", 6–10 digits; otp_expired = wrong or expired → redirect("/"))
app/auth/confirm/route.ts     magic-link landing: handles ?code= (PKCE, the default template) and ?token_hash=&type=;
                              on failure redirects to /login?error=link
app/auth/signout/route.ts     POST → signOut → 303 to /login
app/page.tsx                  Today dashboard. Static header (Profile, Sign out) + <Suspense> Dashboard: no profile → /onboarding;
                              ?date=YYYY-MM-DD (past or today only, else today) → DateNav, RemainingRing, MacroBars,
                              AddFoodForm (key=date), 4 MealSections
app/food-actions.ts           server actions addFoodEntry(input) / deleteFoodEntry(id): Zod → Supabase → refresh()
components/remaining-ring.tsx SVG ring: kcal left (green) / over (red), eaten · target caption
components/macro-bars.tsx     protein/carbs/fat eaten vs target bars (red when over)
components/meal-section.tsx   one meal: entries (name, amount, P/C/F, kcal) + subtotal
components/delete-entry-button.tsx  client: calls deleteFoodEntry in a transition
components/date-nav.tsx       ‹ prev · Today/Yesterday/"Mon, Dec 1" · next › (next hidden on today); "/" means today
components/add-food-form.tsx  client: meal tabs (default from the local hour), name + kcal, optional macros/amount in <details>
lib/dates.ts                  todayIn(tz) / hourIn(tz) via Intl (invalid tz → UTC), addDays, isISODate, dayLabel (+ tests)
lib/totals.ts                 MEALS, FoodEntry type, sumTotals, groupByMeal, remaining, mealForHour (+ tests)
lib/entries.ts                getEntries(date): the user's food_entries for a local date (server only)
components/add-food-form.tsx  (Phase 5) card with meal tabs + "Describe it" (SmartAdd, default) / "Manual" (ManualEntry) tabs;
                              SmartAdd's onFallback switches to Manual and shows an amber notice
components/smart-add.tsx      textarea → parseMeal → editable preview rows (name, qty, unit, kcal, P/C/F, confidence badge,
                              assumptions, ✕ remove) → addParsedEntries. Enter submits, Shift+Enter is a newline
app/parse-actions.ts          parseMeal(text): validate (≤500 chars) → profile → parse_cache hit (free) → consume_parse_quota RPC
                              (PARSE_DAILY_LIMIT, default 50/day, user's local date) → getMealParser().parse → cleanParseResult →
                              cache upsert. Errors return {kind: input|limit|config|quota|unavailable|invalid}
app/food-actions.ts           + addParsedEntries({entryDate, meal, rawText, items}): one atomic multi-row insert, source "ai"
lib/llm/types.ts              ParsedItem Zod schema (all fields required, no nulls: providers handle that better), MealParser
                              interface, ParserError(kind)
lib/llm/prompt.ts             SYSTEM_PROMPT + PARSE_JSON_SCHEMA (provider-neutral)
lib/llm/validate.ts           cleanParseResult (drops bad items, rounds; >20 items or a bad shape → ParserError "invalid"),
                              normalizeMealText (cache key)
lib/llm/gemini.ts             createGeminiParser({apiKey, model, fallbackModel, generate?, sleep?}): @google/genai generateContent
                              with responseMimeType JSON + responseJsonSchema. Retries temporary errors (500/503/504/network)
                              after 1s then 2s (3 attempts), then tries GEMINI_FALLBACK_MODEL once if set. Maps ApiError
                              429→quota (never retried), 400 api-key/401/403/404→config, else unavailable.
                              gemini.test.ts drives it with a fake `generate` (no network)
components/smart-add.tsx note: config/quota/limit → switch to Manual; unavailable/invalid → stay, keep text, "Try again".
                              (5b) If every item is "sure" (source table, or AI confidence high) → auto-add via
                              addParsedEntries + a green "✓ Added N kcal · Undo" banner for 10 s (Undo = deleteFoodEntries(ids),
                              puts the text back). Otherwise the editable preview, with a "table" or "AI · confidence" tag per row
app/parse-actions.ts note:    (5b) parseMeal = quickParse (food table) first; if everything matched, no AI and no quota. Otherwise
                              only the unmatched parts (or the full text if nothing matched) go to parseWithAI. If the AI fails but
                              table items exist → ok with a `notice`. A failed AI call is refunded via refund_parse_quota (0004).
                              Items carry source "table" | "ai" (type ParsedFood)
lib/foods/table.ts            ~150 foods: kcal/P/C/F per 100 g (basis "g") or per 100 ml ("ml"), USDA-rounded; aliases
                              (lowercase, incl. Indian names); optional piece {grams,label}; note (assumption); alcohol flag.
                              Ambiguous names map to the common form ("rice" = cooked white rice, "chicken" = cooked breast)
lib/foods/quick-parse.ts      quickParse(text) → {items, unmatched}. Splits on , ; + & and/with/plus, and before each amount
                              ("250g rice 100g chicken"). Amount first or last; g/kg/oz/lb/ml/l; counts/slice/piece/scoop need
                              food.piece; number words (a, two, half). findFood: exact alias → singular → neutral words dropped
                              (grilled, boiled…). "2%" isn't an amount. ml of a solid food → unmatched
lib/foods/quick-parse.test.ts 22 tests incl. table integrity (unique ids/aliases, 4/4/9 macro check within max(20 kcal, 18%))
app/food-actions.ts note:     addParsedEntries returns {ok, ids}; items carry source; deleteFoodEntries(ids ≤ 20) for Undo
lib/llm/index.ts              getMealParser() from LLM_PROVIDER (only "gemini" for now; placeholder key → config error)
app/onboarding/page.tsx       loads the existing profile (inside Suspense) → pre-fills the form (doubles as "edit profile")
app/onboarding/onboarding-form.tsx  client wizard: About you (units, sex, DOB, height, weight) → Activity → Goal + rate →
                              review the computed BMR/TDEE/targets (editable, "Reset to recommended")
app/onboarding/actions.ts     server action saveProfile(input): Zod-validates, upserts profiles (id = JWT sub), redirect("/")
lib/nutrition.ts              pure math: ageOn, bmr, tdee, dailyAdjustment, calorieTarget (1200 F / 1500 M floor,
                              rounded to 10), macroTargets (protein 1.8 g/kg, fat 25%, carbs the rest), unit conversions
lib/nutrition.test.ts         19 Vitest tests with hand-checked reference values
lib/schemas.ts                Zod profileInputSchema (metric; age 13–100; maintain forces rate 0) and foodEntryInputSchema
lib/profile.ts                Profile row type + getProfile() (null when onboarding isn't done; throws on DB errors)
app/progress/page.tsx         (Phase 6) Progress page: ?range=7|30|90 (default 30) → StatCards, CalorieChart, WeightChart,
                              WeightForm, profile-drift hint (latest weigh-in > 2 kg from profile weight), WeeklyTable
app/progress/weight-actions.ts  logWeight({date, weight, unit}) (Zod, no future dates, upsert on user_id+log_date) /
                              deleteWeightLog(id). Weigh-ins do NOT change the profile weight or targets
lib/progress.ts               pure: parseRange, dailySeries (zero-fills), averageOfLogged (skips unlogged days), weekStart (Monday),
                              weeklyAverages, streaks (current counts from yesterday if today isn't logged; longest), weight series/change
lib/progress.test.ts          18 tests
lib/history.ts                server: getEntryRows(start,end), getLoggedDates(since) (365 days for streaks), getWeightLogs,
                              getRecentWeightLogs. Paged in 1000-row chunks (PostgREST's default max rows)
components/calorie-chart.tsx  client, Recharts BarChart: daily kcal, dashed target line, red when over, hover tooltip
components/weight-chart.tsx   client, Recharts LineChart on a numeric day axis (uneven gaps stay proportional)
components/stat-cards.tsx     current/longest streak, average kcal per logged day vs target, weight change in range
components/weekly-table.tsx   weekly averages (kcal, P/C/F, days logged), newest first
components/weight-form.tsx    client: date + weight in kg/lb (from profile unit_system), last 10 weigh-ins with delete
lib/quick-foods.ts            (7a) pure: QuickFood/FavoriteFood types, nameKey, foodKey (name+qty+unit, case-insensitive),
                              recentFoods (dedupe newest-first, skip favourite names, cap 12), amountLabel (+ 9 tests)
lib/entries.ts note:          (7a) + getRecentFoodRows(since) (last 30 days, ≤300 rows) and getFavorites()
app/food-actions.ts note:     (7a) + relogFood (keeps the original source), addFavorite(entryId) (upsert on user_id,name_key:
                              same name replaces), removeFavorite(id), copyMeal({fromDate,toDate,meal}) (server reads the source
                              rows; refuses when the target meal isn't empty, so a double tap can't copy twice)
components/quick-add.tsx      (7a) "Recent" tab: favourites (★ removes) then recent foods; tap = log to the selected meal
components/favorite-button.tsx  ☆/★ on each entry row (matched to a favourite by name key)
components/copy-meal-button.tsx  on an empty meal: "Copy yesterday's lunch (3 items · 650 kcal)" from the day before the viewed date
lib/activity.ts               (7b) pure: EXERCISE_CREDIT_SHARE (0 = exercise doesn't change the budget, the user's choice;
                              0.5/1 to eat some or all back), exerciseCredit, totalBurned, waterProgress, WATER_UNIT = "ml" (water is always ml,
                              even for imperial profiles; weight still follows the profile), ml↔fl oz helpers kept, WATER_PRESETS (+ 10 tests)
app/activity-actions.ts       (7b) addWater({date, ml ≤ 2000}), undoLastWater(date) (deletes the newest add), setWaterGoal (500–10000 ml,
                              profiles.water_goal_ml), addExercise({date, name, minutes?, kcal}), deleteExercise(id)
lib/entries.ts note:          (7b) + getWaterLogs(date), getExerciseEntries(date)
components/water-card.tsx     (7b) bar, +250/+500 ml (always ml, see WATER_UNIT), Undo last, "Change goal"
components/exercise-card.tsx  (7b) activity form (name, optional min, kcal) + list with delete + kcal burned total
components/remaining-ring.tsx note: optional exerciseCredit raises the budget (caption "+ N exercise"); 0 while the share is 0
app/manifest.ts               (Phase 8) PWA manifest → /manifest.webmanifest (standalone, portrait, icons below)
app/layout.tsx note:          real title/description, appleWebApp (title "Calories"), apple-touch-icon, themeColor per
                              color scheme, viewportFit "cover" (+ safe-area padding on body in globals.css)
proxy.ts note:                the matcher also skips manifest.webmanifest / *.webmanifest: phones fetch the manifest while
                              signed out, and a redirect to /login would break "Install"
scripts/make-icons.mjs        renders the icon design (sharp) → public/icon.svg, icon-192/512.png, icon-maskable-512.png
                              (ring inside the 80% safe zone), apple-touch-icon.png (180, full-bleed). PNGs are committed
supabase/migrations/0001_init.sql  profiles, food_entries, weight_logs + RLS "Owner has full access" + updated_at trigger
vitest.config.mts             node env, `@` alias, passWithNoTests (.mts avoids a Vite ESM warning)
```

## Supabase dashboard configuration (done manually, not in code)
- Authentication → Sign In / Providers: Email enabled, **"Allow new users to sign up" OFF**.
- Authentication → URL Configuration: Site URL = the Vercel URL; Redirect URLs = `https://calorie-tracker-mu-hazel.vercel.app/auth/confirm`
  and `http://localhost:3000/auth/confirm` (plus the LAN one if used). Only the link fallback needs these; the code login doesn't.
- **Custom SMTP** (Authentication → Emails → SMTP Settings): Gmail, `smtp.gmail.com`, port 465, a Gmail **app password**
  (needs 2-Step Verification). Supabase only allows editing email templates once custom SMTP is on.
- Email Templates → **Magic Link** shows `{{ .Token }}` (the sign-in code) plus the `{{ .ConfirmationURL }}` link.
- Users are added via **Users → Add user → Create new user** with **Auto Confirm** ticked.
  Do NOT use "Invite user": invite emails use the implicit (#access_token) flow, which `/auth/confirm` doesn't handle.

## Deployment (Phase 8, done manually in dashboards)
- **Live URL: https://calorie-tracker-mu-hazel.vercel.app** (Vercel Hobby, auto-deploys on push to `main`).
- **Vercel:** Add New → Project → import `Srivashinie/calorie-tracker` (framework auto-detected, no build settings to change).
  Environment Variables (Production + Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `LLM_PROVIDER`,
  `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` (same values as `.env.local`). Changing a variable needs a redeploy.
  Settings → Functions → region: pick the one nearest the Supabase project's region (every page makes several DB queries).
- **Supabase → Authentication → URL Configuration:** Site URL = the Vercel URL; Redirect URLs = `https://<app>.vercel.app/auth/confirm`
  **plus** the existing `http://localhost:3000/auth/confirm` (and the LAN one if still used). The magic link's redirect comes from
  the request's Origin header (`app/login/actions.ts`), so each origin used must be allow-listed.
- **Phone install:** open the Vercel URL → sign in → iPhone: Safari Share → Add to Home Screen; Android: Chrome ⋮ → Install app.
  No service worker / offline mode (the app needs the network anyway); installing works without one.

## Next 16 gotchas (learned the hard way)
- `middleware.ts` is deprecated → use `proxy.ts`, exporting `proxy()`.
- `cacheComponents: true` is on (`next.config.ts`), so any component that reads `cookies()`, `headers()` or
  `searchParams` must render inside `<Suspense>`, or the **build fails** ("blocking-prerender-dynamic").
  Pattern: a static page shell, with an async child component inside `<Suspense>`. See `app/page.tsx` and `app/login/page.tsx`.
- `partialPrefetching: true` is also on: it prerenders session (cookie) content into the App Shell, so code that
  reads the clock after `cookies()` (Supabase session validation does) errors with "`Date.now()` while
  prerendering". Fix: `lib/supabase/server.ts` calls `await connection()` first, so all Supabase server
  access is request-time only. Keep that line.
- `cookies()`, `headers()` and `searchParams` are all async (await them).
- After a mutation in a server action, call `refresh()` from `next/cache` to re-render the current page.
- `new Date()` in a server component must come **after** a request-time call (e.g. `getProfile()` → `connection()`),
  or the prerender errors.
- Keep pure logic (`lib/dates.ts`, `lib/totals.ts`, `lib/nutrition.ts`) free of server imports so Vitest can
  import it; server data access lives in `lib/entries.ts` / `lib/profile.ts`.
- `AGENTS.md` is generated and maintained by `next dev`; keep it committed.
- "Server Action unavailable" (409) in dev = the page and the server's action manifest are out of sync (dev server started
  before an actions file changed, or `npm run build` ran alongside it). Restart `npm run dev` and reload the page.
- `@types/node` was bumped to `^22` (Vitest 5 requires it; the local Node is 22.13).

## Auth behaviour and known quirks
- **Sign-in is by emailed code** (added 2026-12-10). Needs `{{ .Token }}` in Supabase → Authentication → Email Templates →
  Magic Link. Why: on iPhone the Gmail app opens links in its own in-app browser (same user agent as Safari, separate
  cookies), so the PKCE link failed. Supabase logs showed /verify hits with no /token exchange = code verifier cookie missing.
- Magic links use PKCE: **the link must be opened in the same browser that requested it.**
- Emails go through custom SMTP (Gmail, ~500/day). The per-hour email cap is under Authentication → Rate Limits.
- **Testing on a phone over Wi-Fi** (`http://<LAN-IP>:3000`, the "Network" address `npm run dev` prints, currently
  `10.0.0.166`): add `http://<LAN-IP>:3000/auth/confirm` to Supabase Redirect URLs. Otherwise Supabase falls back to the
  Site URL `localhost`, which on a phone means the phone itself ("can't open page"). Request a new link after
  changing it, and open the link in the same browser (not the Gmail in-app browser). The LAN IP can change after a router
  restart. Phase 8 (an HTTPS Vercel URL) is the permanent fix.
- For an unknown email Supabase returns `422 otp_disabled "Signups not allowed for otp"`. `app/login/actions.ts` shows
  "isn't registered" only for that code, shows "Too many attempts" for 429, and otherwise shows the error code and
  `console.error`s the details.

## Database
- The schema lives in `supabase/migrations/*.sql` and is applied **manually** (Supabase → SQL Editor → paste → Run).
  There's no Supabase CLI yet. When adding a migration, create `0002_….sql` and never edit an applied one.
- PostgREST error `PGRST205` = the table doesn't exist (migration not run).
- PostgREST error `42501 permission denied for table` = missing GRANTs. This project does **not** auto-grant new
  tables to the API roles, so every new table needs an explicit
  `grant select, insert, update, delete on public.<table> to authenticated;` (see `0002_grants.sql`). Never grant to `anon`.
- Applied so far: `0001_init.sql` … `0007_water_exercise.sql` (all seven; keep this list current). 0007 adds `profiles.water_goal_ml` (default 2000), `water_logs` (one row per add) and `exercise_entries`.
  Postgres `42703` (undefined column) on `water_goal_ml` = 0007 not run. 0006 adds `favorite_foods` (generated `name_key` = lower(btrim(name)), unique user_id+name_key, RLS, grants).
  0005 changes the `food_entries.source` check to manual | ai | table (Postgres error 23514 if it isn't run). 0003 adds `parse_cache` (per-user, PK user_id+text_key), `parse_usage` (PK user_id+usage_date)
  and the `consume_parse_quota(p_date, p_limit)` function (security invoker, atomic upsert; EXECUTE revoked from anon/public).
- PostgREST `PGRST202` = function not found (migration not run).
- RLS policies use `(select auth.uid())` (cached per statement, the Supabase-recommended form).
- `food_entries.user_id` / `weight_logs.user_id` default to `auth.uid()`, so inserts can omit them.

## Conventions
- Store data in metric units; convert for display only.
- `entry_date` is the user's local date (from the profile timezone), not UTC.
- AI parse results are drafts: the user confirms or edits them before anything is saved.
- Server data access goes through `lib/supabase/server.ts`; RLS (`user_id = auth.uid()`) on every table.

## Roadmap
| Phase | Scope | Status |
|---|---|---|
| 1 | Scaffold: Next.js, Tailwind, Supabase clients, env, Vitest, git | ✅ Done |
| 2 | Auth: magic-link login, proxy route protection, sign-out | ✅ Done (tested with a real login) |
| 3 | Schema migration + RLS, `lib/nutrition.ts` + tests, onboarding wizard, redirect to /onboarding when there's no profile | ✅ Done (tested by the user 2026-12-01) |
| 4 | Manual food logging + Today dashboard (remaining ring, macro bars, meals, date navigation) | ✅ Done (tested by the user 2026-12-02) |
| 5 | NLP logging: `parseMeal` server action (not an API route) → `MealParser` (Gemini) → editable preview → save; parse cache, daily limit, fallback to manual entry | ✅ Done incl. 5b food table + auto-add/Undo (tested by the user 2026-12-02) |
| 6 | History & progress: weight log, charts (Recharts), weekly averages, streaks | ✅ Done (tested by the user 2026-12-07) |
| 7 | Quality of life: 7a recent foods/favorites, copy yesterday · 7b water, exercise calories | ✅ Done: 7a + 7b (tested by the user 2026-12-07) |
| 8 | PWA manifest/icons + Vercel deploy | ✅ Done (live, installed on the user's iPhone 2026-12-10) |
| 9 | Optional: friends, demo mode, README polish, GitHub Actions CI | Optional |

Backlog: barcode scan (Open Food Facts), photo → macros, recipes, reminders, CSV export, weekly AI summary,
USDA FoodData Central grounding for LLM estimates.

## Next steps (as of 2026-12-10)
The app is complete for daily personal use (Phases 1–8). Everything below is optional; pick one at a time.
1. **Use it daily for a week or two** and note annoyances: real use is the best guide to what to build next.
2. **Phase 9a, GitHub Actions CI:** on push/PR run `npm ci`, lint, `npx next typegen` + `tsc --noEmit`, `npm run test`, `npm run build`
   (build needs dummy `NEXT_PUBLIC_SUPABASE_*` env values). Small, and a good portfolio signal.
3. **Phase 9b, README:** what it does, screenshots (dashboard, smart add, progress, phone install), stack, architecture
   (parse pipeline: food table → cache → quota → Gemini), setup (env, migrations 0001–0007, Supabase dashboard steps), $0 cost notes.
4. **Phase 9c, friends (~4):** dashboard only: Supabase Users → Add user (Auto Confirm), send them the URL; they sign in with a code.
   Gemini free quota is shared; `PARSE_DAILY_LIMIT` (50/user/day) caps it.
5. **Phase 9d, going public:** scan the full git history for secrets before switching the repo to public; optionally a demo account.
6. **Backlog ideas** (see above), most useful first: CSV export, barcode scan, reminders, weekly AI summary.

## Progress log
- **2026-11-30, Phase 1:** scaffolded with create-next-app (Next 16.4.6); added Supabase, Zod, @google/genai and Vitest;
  `.gitignore` allows `.env.example`.
- **2026-11-30, Phase 2:** magic-link auth with `proxy.ts` route protection. Hit the Next 16 Suspense build error and fixed it
  with Suspense boundaries. A login test failed with "isn't registered" because the user didn't exist yet in the
  Supabase project; once the user was created, a real login worked end to end. Committed as `273f0ad` (no co-author trailer:
  the user doesn't want AI attribution in commits).
- **2026-11-30, login fix:** error messages are now mapped by Supabase error code (see "Auth behaviour").
- **2026-11-30, Phase 3:** migration, nutrition math (19 tests), onboarding wizard, targets on the home page. The no-profile
  redirect lives in `app/page.tsx`, not in the proxy (avoids a DB query on every request). Renamed
  `vitest.config.ts` → `.mts`.
- **2026-12-01:** created the private GitHub repo and pushed `273f0ad` (Phases 1–2) to `main`. Phase 3 testing found two bugs:
  `42501 permission denied` (missing grants → `0002_grants.sql`) and "`Date.now()` while prerendering"
  (→ `connection()` in `lib/supabase/server.ts`). Both fixed. Phase 3 tested by the user; committed and pushed as `301fea2`.
- **2026-12-02, Phase 4:** Today dashboard with manual logging, delete, ring, macro bars and date navigation. No new migration
  (`food_entries` already existed). Pure helpers are split into `lib/totals.ts` (tested) and server fetching into `lib/entries.ts`.
  34 tests in total. User-tested: all dashboard checks passed. The phone magic link failed with "can't open page" because the LAN
  Redirect URL wasn't allow-listed (config only, no code change; see "Auth behaviour"). Committed as `a3d6a19` (not pushed yet).
- **2026-12-02, Phase 5:** AI meal parsing via a server action. The provider layer lives in `lib/llm/`, and tests use canned
  responses (no live API calls). 43 tests. Built before the user had a Gemini key, so the live parse is untested.
- **2026-12-02, Phase 5 hardening:** the first live call got `503 UNAVAILABLE "high demand"` (free-tier overload; the key itself
  is valid). Added retry with backoff, an optional fallback model, "Try again" instead of a forced switch to Manual, and a
  quota refund for failed calls (0004). 54 tests.
- **2026-12-02, Phase 5b:** the user still got no values from the free tier (see the model notes in Environment), and wants
  "250g of rice 100g of chicken" to calculate and log reliably. A direct test with gemini-3.5-flash-lite returned 325 + 165 kcal
  in 1.7 s. The user chose a built-in food table + auto-add with Undo (they did not pick model-list fallback or Groq). Added
  `lib/foods/`, migration 0005, auto-add/Undo. 76 tests. The user confirmed everything works, including live AI output.
- **2026-12-07, Phase 6:** `/progress` page (Progress link in the dashboard header): streaks, average kcal, weight change,
  a daily calorie bar chart, a weight line chart, weight logging and weekly averages. Added `recharts@3.11.3`. No migration
  (`weight_logs` and its grants already existed in 0001/0002). 94 tests; lint, typecheck and build pass. Tested by the user: all checks passed.
- **2026-12-07, Phase 7a:** split Phase 7 into 7a (recent foods, favourites, copy yesterday) and 7b (water, exercise). Built 7a:
  a "Recent" tab in Add food, ☆/★ on entries, a per-meal "Copy yesterday's …" button, and migration 0006. 103 tests; lint,
  typecheck and build pass. Tested by the user: all checks passed. The user chose exercise credit
  "none" for 7b.
- **2026-12-07, Phase 7b:** water card (quick adds, Undo last, editable goal) and exercise card on the dashboard, migration 0007.
  Exercise is recorded only (EXERCISE_CREDIT_SHARE = 0, the user's choice); the ring supports a credit for later. The Progress page
  still uses the base target. 112 tests; lint, typecheck and build pass. Tested by the user: all checks passed.
- **2026-12-07, water unit fix:** the user's profile is imperial, so water showed in oz. The user wants ml: water is now always
  shown in ml (`WATER_UNIT`); weight still follows the profile (lb). Display only: water was always stored in ml.
- **2026-12-07, Phase 8 (code):** manifest, icons (generated by `scripts/make-icons.mjs`), layout metadata/viewport, safe-area padding,
  and a proxy fix so the manifest loads while signed out (checked with `next start` + curl: manifest and icons 200, `/` → 307 /login).
  113 tests; lint, typecheck and build pass. Deploying to Vercel and the Supabase URL settings are dashboard steps for the user.
- **2026-12-07, Phase 8 (deploy):** deployed to https://calorie-tracker-mu-hazel.vercel.app. A first "Internal Server Error" went away
  after the environment variables were set and redeployed. Checked with curl: `/` → 307 /login, /login 200, manifest and all icons 200.
- **2026-12-10, code login:** the magic link failed on iPhone ("invalid or expired"): the Gmail app's in-app browser has no PKCE
  verifier cookie. Added sign-in with the emailed one-time code (`verifyCode`); the link remains as a fallback. Needs `{{ .Token }}`
  in the Magic Link email template, which Supabase only allows with custom SMTP (set up with a Gmail app password).
  113 tests; lint, typecheck and build pass. Tested by the user on the iPhone over LAN: works.
- **2026-12-10, Phase 8 done:** code login live on Vercel (`82c39b9`). The user installed the app on iPhone (Add to Home Screen with
  "Open as Web App" on), signed in with a code inside the installed app, and confirmed everything works.
