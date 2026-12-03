# Calorie Tracker

A personal calorie and macro tracker built to use every day from a phone. You describe what you ate in plain
English, an LLM turns it into calories, protein, carbs and fat, and the app always shows how many calories you
have left for today. Everything runs on free tiers.

> **Status:** in active development. Phases 1–5 (setup, login, onboarding and targets, food logging dashboard,
> AI food logging) are complete.
> See the [Roadmap](#roadmap).

## Features

**Working now**

- Passwordless sign-in with an emailed magic link (invite-only: no public sign-ups)
- Every page is protected: signed-out visitors are redirected to the login page
- Clear login feedback: link sent, unregistered email, expired link, rate limited
- Step-by-step onboarding: units (metric or imperial), sex, date of birth, height, weight, activity level, and goal
  with a weekly pace
- A personal daily calorie and macro target, with BMR and TDEE shown. Every target can be adjusted, with a
  "Reset to recommended" option, and a safe calorie minimum is enforced with a warning
- A **Today dashboard**: a "calories left" ring (it turns red when you're over) and protein/carbs/fat progress bars
  that update after every entry
- Manual food logging into Breakfast, Lunch, Dinner or Snacks (the right meal is pre-selected by time of day), with
  optional macros and amount, and one-tap delete
- Day navigation to review or back-fill past days. "Today" follows **your** timezone, not UTC
- "Profile" to update your details and targets at any time
- Private data: every database table has per-user Row Level Security

- **Type amounts like "250g rice, 100g chicken"** and the app calculates them instantly from a built-in table of about 150 common
  foods (USDA reference values, including Indian staples such as roti, dal, paneer and idli). No AI is involved, and the food
  is added straight to your log with an **Undo** button
- **Describe anything else** ("2 eggs and toast with butter", "a plate of biryani") and an LLM (Google Gemini, free tier)
  estimates it, with a confidence level and its assumptions. Confident results are added immediately (with Undo); uncertain
  ones open an editable preview first. Mixed input uses the table where it can and the AI only for the rest
- Repeated descriptions are answered from a per-user cache (instant, no AI call), with a daily AI limit per user
- If the AI is briefly overloaded, the app retries automatically (and can fall back to a second model). If it's still
  down you get a "Try again" button; failed attempts don't count against your daily limit
- If AI isn't configured or the quota is used up, the app switches to manual entry automatically

**Coming next**

- Weight tracking, history, charts, favorites, and installing it on your phone as an app

## Tech stack

| Layer                  | Choice                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------- |
| Framework              | [Next.js 16](https://nextjs.org) (App Router, Cache Components) + React 19 + TypeScript |
| Styling                | Tailwind CSS v4                                                                         |
| Auth & database        | [Supabase](https://supabase.com) (magic-link auth, Postgres, Row Level Security)        |
| Meal parsing           | Google Gemini API free tier (`@google/genai`), behind a swappable provider interface    |
| Validation / tests     | Zod 4 / Vitest 5                                                                        |
| Hosting (planned)      | Vercel                                                                                  |

## How it works

```
Browser / phone
   │
   ├─ every request ──► proxy.ts ── refreshes the Supabase session cookie
   │                                 ├─ signed out → redirect to /login
   │                                 └─ signed in  → continue
   │
   ├─ /login ─ server action ──► Supabase Auth: send magic link (never creates new users)
   │
   ├─ email link ──► /auth/confirm ──► exchange code for session ──► /
   │
   ├─ / ──► no profile yet? ──► /onboarding ──► saveProfile (Zod-validated) ──► profiles table
   │
   └─ /?date=… ──► Today dashboard ──► food_entries for that local date ──► totals, ring, macro bars
                      └─ add / delete (server actions) ──► refresh()

"250g rice, a plate of biryani" ──► parseMeal (server action)
     ├─ built-in food table: "250g rice" ──► 325 kcal (source = table)
     └─ the rest ("a plate of biryani") ──► AI:
            ├─ parse_cache hit? ──► return saved items (free)
            └─ consume_parse_quota (daily limit) ──► Gemini (JSON schema) ──► Zod validation ──► cache
   all sure? ──► added immediately + Undo   ·   otherwise ──► editable preview ──► food_entries
```

## Getting started

### Prerequisites

- Node.js 22+ and npm
- A free Supabase project
- A free Gemini API key from Google AI Studio (for AI food logging; manual logging works without it)

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. Configure Supabase

1. **Project Settings → API:** copy the Project URL and the `anon` public key into `.env.local`.
2. **Authentication → Sign In / Providers:** keep Email enabled and turn **off** "Allow new users to sign up".
3. **Authentication → URL Configuration:** Site URL `http://localhost:3000`, plus the Redirect URL
   `http://localhost:3000/auth/confirm`.
4. **Authentication → Users → Add user → Create new user:** enter your email and tick **Auto Confirm User**.
   (Don't use "Invite user": invite links use a flow this app doesn't handle.)
5. **SQL Editor:** run each file in `supabase/migrations/` **in order** (`0001_init.sql`, `0002_grants.sql`,
   `0003_parse_cache.sql`, `0004_refund_parse_quota.sql`, `0005_food_table_source.sql`).
   They create the tables and access rules. Without `0002`, every query fails with "permission denied".

### 3. Run

```bash
npm run dev
```

Open http://localhost:3000, enter your email, and open the sign-in link in the same browser.

## Environment variables

| Variable                        | Where to find it                  | Needed from |
| ------------------------------- | --------------------------------- | ----------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Supabase → Project Settings → API | Phase 2     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | Phase 2     |
| `LLM_PROVIDER`                  | `gemini` (default)                | Phase 5     |
| `GEMINI_API_KEY`                | Google AI Studio → Get API key    | Phase 5     |
| `GEMINI_MODEL` (optional)       | default `gemini-3.8-flash`        | Phase 5     |
| `GEMINI_FALLBACK_MODEL` (opt.)  | a "Flash-Lite" model from AI Studio | Phase 5   |
| `PARSE_DAILY_LIMIT` (optional)  | default `50` AI parses/user/day   | Phase 5     |

`.env.local` is git-ignored. Never commit real keys.

## Scripts

| Command                       | What it does                |
| ----------------------------- | --------------------------- |
| `npm run dev`                 | Start the dev server        |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint`                | ESLint                      |
| `npm run test`                | Unit tests (Vitest)         |

## Project structure

```
proxy.ts                    route protection + session refresh (Next 16's replacement for middleware)
app/
  page.tsx                  Today dashboard (?date=YYYY-MM-DD for past days)
  food-actions.ts           add / bulk-add (AI) / delete food entry server actions
  parse-actions.ts          parseMeal: cache → daily limit → LLM → validation
  onboarding/               profile wizard (also used to edit the profile) + saveProfile server action
  login/                    login page, form and the send-magic-link server action
  auth/confirm/route.ts     handles the emailed sign-in link
  auth/signout/route.ts     sign out
components/                 remaining ring, macro bars, meal sections, add-food card (AI + manual), date navigation
lib/
  nutrition.ts              BMR / TDEE / target / macro math and unit conversion (pure functions)
  dates.ts                  timezone-aware "today", day arithmetic and labels
  totals.ts                 daily and per-meal totals, calories remaining
  entries.ts                loads a day's food entries
  foods/                    built-in food table (per-100 g values) + quick parser for "250g rice"-style input
  llm/                      provider-neutral meal parser (types, prompt, validation) + Gemini adapter
  *.test.ts                 unit tests (76)
  schemas.ts                Zod validation for the profile
  profile.ts                loads the signed-in user's profile
  supabase/                 Supabase clients for browser, server and proxy
supabase/migrations/        SQL schema, Row Level Security policies and grants (run in order)
```

## Roadmap

| #   | Phase                                                           | Status   |
| --- | --------------------------------------------------------------- | -------- |
| 1   | Project setup: Next.js, Tailwind, Supabase clients, Vitest      | Done     |
| 2   | Magic-link login and route protection                           | Done     |
| 3   | Database schema + onboarding + calorie/macro target calculation | Done     |
| 4   | Manual food logging + "calories remaining" dashboard            | Done     |
| 5   | Natural-language food logging with an LLM                       | Done     |
| 6   | Weight log, history and charts                                  | ⏭ Next  |
| 7   | Favorites, copy yesterday, water and exercise                   | Planned  |
| 8   | Installable PWA + deploy to Vercel                              | Planned  |
| 9   | Demo mode, CI, portfolio polish                                 | Optional |

## How the calorie target is calculated

- **BMR** (Mifflin–St Jeor): `10 × kg + 6.25 × cm − 5 × age + 5` (male) or `− 161` (female)
- **TDEE** = BMR × activity factor (1.2 sedentary, 1.375 light, 1.55 moderate, 1.725 active, 1.9 very active)
- **Daily target** = TDEE ± `rate × 7700 / 7` kcal (e.g. losing 0.5 kg/week = −550 kcal/day), rounded to 10 kcal,
  never below **1200 kcal (female) / 1500 kcal (male)**
- **Macros:** protein 1.8 g per kg of body weight, fat 25% of calories, carbs the rest

Example: a 30-year-old man, 80 kg, 180 cm, moderately active, losing 0.5 kg/week → BMR 1780, TDEE 2759,
**target 2210 kcal**: 144 g protein, 271 g carbs, 61 g fat. This case is covered by the unit tests.

_Estimates only: this is not medical advice._
