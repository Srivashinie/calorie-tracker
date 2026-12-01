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
app/page.tsx                  placeholder "Today" page: "Signed in as …" + Sign out (becomes the dashboard in Phase 4)
vitest.config.ts              node env, `@` alias, passWithNoTests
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
- `cookies()`, `headers()` and `searchParams` are all async (await them).
- `AGENTS.md` is generated and maintained by `next dev`; keep it committed.
- `@types/node` was bumped to `^22` (Vitest 5 requires it; the local Node is 22.13).

## Auth behaviour and known quirks
- Magic links use PKCE: **the link must be opened in the same browser that requested it.**
- Supabase's built-in email sender is limited to a few emails per hour; use custom SMTP if that becomes a problem.
- For an unknown email Supabase returns `422 otp_disabled "Signups not allowed for otp"`.
- **Pending fix (proposed, not yet approved):** `app/login/actions.ts` maps *every* non-429 error to "isn't
  registered". It should show that only for `otp_disabled`, show the error code otherwise, and `console.error` the details.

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
| 3 | Schema migration (`profiles`, `food_entries`, `weight_logs` + RLS), `lib/nutrition.ts` (Mifflin–St Jeor BMR, TDEE, goal deficit/surplus with a 1200/1500 kcal floor, macros: protein 1.6–2.0 g/kg, fat 25–30%, carbs the rest) + tests, onboarding wizard, redirect to /onboarding when there's no profile | ⏭ Next (proposed) |
| 4 | Manual food logging + Today dashboard (remaining ring, macro bars, meals, date navigation) | Planned |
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
  Supabase project; once the user was created, a real login worked end to end.
