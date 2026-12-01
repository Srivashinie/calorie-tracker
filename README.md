# Calorie Tracker

A personal calorie and macro tracker built to use every day from a phone. You describe what you ate in plain
English, an LLM turns it into calories, protein, carbs and fat, and the app always shows how many calories you
have left for today. Everything runs on free tiers.

> **Status:** in active development. Phases 1–2 (project setup + login) are complete.
> See the [Roadmap](#roadmap).

## Features

**Working now**

- Passwordless sign-in with an emailed magic link (invite-only: no public sign-ups)
- Every page is protected: signed-out visitors are redirected to the login page
- Clear login feedback: link sent, unregistered email, expired link, rate limited

**Coming next**

- Onboarding: weight, height, age, sex, activity level and goal → a personal daily calorie and macro target
- A Today dashboard with a "calories remaining" ring and macro bars that update after every entry
- Natural-language food logging ("2 eggs and toast with butter") with an editable preview before saving
- Weight tracking, history, charts, favorites, and installing it on your phone as an app

## Tech stack

| Layer                  | Choice                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------- |
| Framework              | [Next.js 16](https://nextjs.org) (App Router, Cache Components) + React 19 + TypeScript |
| Styling                | Tailwind CSS v4                                                                         |
| Auth & database        | [Supabase](https://supabase.com) (magic-link auth, Postgres, Row Level Security)        |
| Meal parsing (planned) | Google Gemini API free tier, behind a swappable provider interface                      |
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
   └─ email link ──► /auth/confirm ──► exchange code for session ──► /
```

## Getting started

### Prerequisites

- Node.js 22+ and npm
- A free Supabase project
- (From Phase 5) a free Gemini API key from Google AI Studio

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
  page.tsx                  Today page (placeholder until the dashboard phase)
  login/                    login page, form and the send-magic-link server action
  auth/confirm/route.ts     handles the emailed sign-in link
  auth/signout/route.ts     sign out
lib/supabase/               Supabase clients for browser, server and proxy
```

## Roadmap

| #   | Phase                                                           | Status   |
| --- | --------------------------------------------------------------- | -------- |
| 1   | Project setup: Next.js, Tailwind, Supabase clients, Vitest      | Done     |
| 2   | Magic-link login and route protection                           | Done     |
| 3   | Database schema + onboarding + calorie/macro target calculation | ⏭ Next  |
| 4   | Manual food logging + "calories remaining" dashboard            | Planned  |
| 5   | Natural-language food logging with an LLM                       | Planned  |
| 6   | Weight log, history and charts                                  | Planned  |
| 7   | Favorites, copy yesterday, water and exercise                   | Planned  |
| 8   | Installable PWA + deploy to Vercel                              | Planned  |
| 9   | Demo mode, CI, portfolio polish                                 | Optional |

## How the calorie target will be calculated (Phase 3)

- **BMR** (Mifflin–St Jeor): `10 × kg + 6.25 × cm − 5 × age + 5` (male) or `− 161` (female)
- **TDEE** = BMR × activity factor (1.2 sedentary → 1.9 very active)
- **Daily target** = TDEE ± an adjustment for your goal rate (about 7700 kcal per kg), with a safe minimum
- **Macros:** protein 1.6–2.0 g per kg of body weight, fat 25–30% of calories, carbs the rest

_Estimates only: this is not medical advice._
