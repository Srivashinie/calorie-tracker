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
- Hosting (Phase 8): Vercel free tier.

## Repository
- GitHub: https://github.com/Srivashinie/calorie-tracker (**private**; may go public later for the portfolio). Branch `main`.
- Commit messages: **no `Co-Authored-By` / AI attribution lines.** Before every push, check that `.env.local` isn't
  tracked and scan for keys.

## Commands
- `npm run dev`: dev server at http://localhost:3000 (restart after editing `.env.local`)
- `npm run lint`, `npm run test` (Vitest), `npm run build`
- `npx next typegen`: generates the global route types (`PageProps`, `LayoutProps`). Run it before a standalone
  `npx tsc --noEmit`; `dev` and `build` generate them automatically.

## Environment (`.env.local`, git-ignored; template in `.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase → Project Settings → API
- `LLM_PROVIDER=gemini`, `GEMINI_API_KEY`: still a placeholder; needed from Phase 5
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
app/login/login-form.tsx      client form (useActionState): idle / sending / sent / error states
app/login/actions.ts          server action sendMagicLink: Zod email check, signInWithOtp with shouldCreateUser:false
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
app/onboarding/page.tsx       loads the existing profile (inside Suspense) → pre-fills the form (doubles as "edit profile")
app/onboarding/onboarding-form.tsx  client wizard: About you (units, sex, DOB, height, weight) → Activity → Goal + rate →
                              review the computed BMR/TDEE/targets (editable, "Reset to recommended")
app/onboarding/actions.ts     server action saveProfile(input): Zod-validates, upserts profiles (id = JWT sub), redirect("/")
lib/nutrition.ts              pure math: ageOn, bmr, tdee, dailyAdjustment, calorieTarget (1200 F / 1500 M floor,
                              rounded to 10), macroTargets (protein 1.8 g/kg, fat 25%, carbs the rest), unit conversions
lib/nutrition.test.ts         19 Vitest tests with hand-checked reference values
lib/schemas.ts                Zod profileInputSchema (metric; age 13–100; maintain forces rate 0) and foodEntryInputSchema
lib/profile.ts                Profile row type + getProfile() (null when onboarding isn't done; throws on DB errors)
supabase/migrations/0001_init.sql  profiles, food_entries, weight_logs + RLS "Owner has full access" + updated_at trigger
vitest.config.mts             node env, `@` alias, passWithNoTests (.mts avoids a Vite ESM warning)
```

## Supabase dashboard configuration (done manually, not in code)
- Authentication → Sign In / Providers: Email enabled, **"Allow new users to sign up" OFF**.
- Authentication → URL Configuration: Site URL `http://localhost:3000`; Redirect URL
  `http://localhost:3000/auth/confirm`. **Add the Vercel URL here too when deploying (Phase 8).**
- Users are added via **Users → Add user → Create new user** with **Auto Confirm** ticked.
  Do NOT use "Invite user": invite emails use the implicit (#access_token) flow, which `/auth/confirm` doesn't handle.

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
- `@types/node` was bumped to `^22` (Vitest 5 requires it; the local Node is 22.13).

## Auth behaviour and known quirks
- Magic links use PKCE: **the link must be opened in the same browser that requested it.**
- Supabase's built-in email sender is limited to a few emails per hour; use custom SMTP if that becomes a problem.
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
- Applied so far: `0001_init.sql`, `0002_grants.sql` (keep this list current).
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
| 5 | NLP logging: `/api/parse-meal` → `MealParser` (Gemini) → editable preview card → save; parse cache, rate limit, 429 fallback to manual entry | Planned |
| 6 | History & progress: weight log, charts (Recharts), weekly averages, streaks | Planned |
| 7 | Quality of life: recent foods/favorites, copy yesterday, water, exercise calories | Planned |
| 8 | PWA manifest/icons + Vercel deploy | Planned |
| 9 | Optional: friends, demo mode, README polish, GitHub Actions CI | Optional |

Backlog: barcode scan (Open Food Facts), photo → macros, recipes, reminders, CSV export, weekly AI summary,
USDA FoodData Central grounding for LLM estimates.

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
  Redirect URL wasn't allow-listed (config only, no code change; see "Auth behaviour").
