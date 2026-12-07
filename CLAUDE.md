# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

30 Day Sleep Coach is a CBT-I-inspired sleep behavior coach: a short daily check-in, wearable sleep data in the background, and an AI coach that picks one behavior to practice tonight. The repository has three surfaces that share one Supabase backend:

- **Mobile app** (`mobile/`): Expo / React Native, the main product focus. iOS reads Apple Health (HealthKit), Android reads Health Connect, and both can connect Oura. Being prepared for the App Store (iOS) with an Android preview build.
- **Web app** (`index.html` at the repo root): a single-file app with no build step, auto-deployed by Netlify. It has been trimmed to match the iOS app.
- **Backend** (`supabase/`): Postgres migrations, Auth, and Deno Edge Functions.

Voice check-in and text-to-speech have been removed from both clients. The `elevenlabs-transcribe` and `elevenlabs-tts` Edge Functions are still in the repo but nothing calls them; they are being retired.

## Repository Layout

| Path | What it is |
|---|---|
| `index.html` | Web app: all HTML, CSS and JavaScript (~3,900 lines) |
| `landing.css`, `landing.js`, `web-navy.css` | Landing page and web theme styles |
| `lib/sleep-utils.mjs` | Standalone sleep helpers covered by `tests/sleep-utils.test.mjs` |
| `admin/` | Static admin page for creating and managing test users (see `docs/ADMIN_TEST_USERS.md`) |
| `beta/`, `support.html`, `privacy.html`, `reset-password/` | Static web pages (beta signup, App Store support URL, privacy policy, password reset) |
| `mobile/` | Expo app; has its own `README.md`, `AGENTS.md` and `APP_STORE_READINESS.md` |
| `supabase/functions/` | Edge Functions; shared code in `_shared/` |
| `supabase/migrations/`, `supabase/tests/` | Database migrations and SQL tests |
| `tests/` | Vitest unit tests for mobile, web and admin code |
| `docs/` | `MOBILE_DATA_MODEL.md` (canonical data model), `LLM_USAGE.md`, `ADMIN_TEST_USERS.md` |
| `ROADMAP.md` | Product strategy and current priorities |

## Running Locally

**Web app**

```bash
python3 -m http.server 8000
# Visit http://localhost:8000
```

**Mobile app** (Expo SDK 57; Expo Go does not support it, so use a development build — see `mobile/README.md`)

```bash
cd mobile
pnpm install
pnpm start          # Metro for the dev client; pnpm start:tunnel if the phone can't reach it
```

Before writing mobile code, read `mobile/AGENTS.md`: Expo APIs have changed, so check the versioned docs for SDK 57.

## Tests

```bash
# App unit tests (Vitest, tests/**). Install mobile deps first: the tests import mobile code.
cd mobile && pnpm install && cd ..
pnpm install
pnpm test

# Edge Function unit tests (Deno)
cd supabase
deno test --node-modules-dir=none --allow-env functions/_shared/*_test.ts
```

CI runs App Tests and Edge Function tests on pull requests only. Direct pushes to `main` skip them.

## Deployment

- **Web:** pushing to `main` auto-deploys via Netlify to [30daysleepcoach.com](https://30daysleepcoach.com), typically within 30 seconds.
- **Backend:** pushing to `main` with changes under `supabase/**` runs GitHub Actions that deploy all Edge Functions (`supabase functions deploy`) and apply migrations (`supabase db push`). `supabase functions deploy <name>` deploys one function by hand.
- **Mobile:** EAS builds. `pnpm build:ios:production` (in `mobile/`) builds and submits to the App Store; `pnpm build:android:preview` builds the Android preview.

## Backend

Web config is hardcoded near the top of the `<script>` block in `index.html`: `SUPABASE_URL`, `SUPABASE_KEY` and `SUPABASE_PUBLISHABLE_KEY` (public keys, intentional), and `COACH_ENDPOINT` (the `sleep-coach` function). Mobile config lives in `mobile/supabase.ts` and `mobile/app.config.js`.

**Edge Functions**

| Function | Purpose |
|---|---|
| `sleep-coach` | Daily coaching, check-in replies, greetings, recommendations and coach chat (streams via SSE) |
| `oura-oauth-start`, `oura-oauth-callback`, `oura-oauth-status`, `oura-oauth-disconnect` | Oura OAuth connection flow |
| `oura-proxy` | Server-side Oura API access; provider tokens never reach clients |
| `send-push-notifications` | Scheduled check-in reminders via Expo push |
| `delete-account` | Account deletion, including long-term coaching memory |
| `admin-test-users` | Backs the admin test-user page |
| `elevenlabs-transcribe`, `elevenlabs-tts` | Legacy voice endpoints, unused, being retired |

**Edge Function secrets**

- `ANTHROPIC_API_KEY`: required by `sleep-coach`.
- `MEM0_API_KEY`: required by `sleep-coach` (long-term coaching memory) and `delete-account`; optional for `admin-test-users` (seeding memories).
- `CONFIGCAT_SDK_KEY`: optional. `sleep-coach` evaluates the `useSonnet5` flag per user: `claude-sonnet-5-5` when on, `claude-sonnet-4-6` otherwise, including when the key is missing or ConfigCat is unreachable.
- `CHECKIN_MODEL`, `CHECKIN_EFFORT`: optional overrides for the check-in reply model.
- `BRAINTRUST_API_KEY`: optional LLM tracing.
- `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET`, `OURA_REDIRECT_URI`: Oura OAuth (see `OURA_OAUTH_SETUP.md`).
- `EXPO_ACCESS_TOKEN`, `PUSH_CRON_SECRET`: `send-push-notifications`.
- `TEST_USER_EMAIL_DOMAIN`: `admin-test-users`.
- `ELEVENLABS_API_KEY`: only needed by the legacy voice functions while they remain deployed.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: auto-injected by Supabase.

Set secrets with `supabase secrets set NAME=value`.

**Data model.** `docs/MOBILE_DATA_MODEL.md` is the contract. The canonical tables are `sleep_profiles`, `daily_checkins`, `sleep_nights` (normalized wearable sleep), `behavior_commitments`, `coach_recommendations` and `coach_profile_summaries`. The legacy `entries` table (`hrv`, `sleep_score`, `bedtime`, `wake_time`, `night_wake`, `positive_tags[]`, `negative_tags[]`, `notes`) is still read and written by the web app only. `oura_connections` holds provider credentials and is accessed only through Edge Functions.

## Mobile App

Entry point `mobile/App.tsx` → `product/ProductApp.tsx`, with tabs **Coach**, **Progress** and **Settings**.

| Folder | Purpose |
|---|---|
| `onboarding/` | Intake quiz and sleep profile |
| `today/`, `coach/` | Daily check-in, coaching and chat |
| `progress/` | Journey and progress insights |
| `coaching/` | Weekly experiment logic |
| `healthkit/` | Apple Health integration and sleep aggregation/scoring |
| `healthconnect/` | Android Health Connect integration |
| `oura/` | Oura connection and sleep mapping |
| `sleep/` | Shared daily sleep contract across sources |
| `featureFlags/` | ConfigCat client |
| `notifications.ts` | Push reminders |

## Web App

**Auth flow:** `checkSession()` (IIFE on load) → `tryAuth()` → `hideLandingPage()` → `initApp()` → `loadEntries()` → `renderHistory()`

**Views** (switched by `setView()`; nav labels differ from the element ids):
- **Tonight** (`view-coach`): 30-second check-in with Oura auto-fill, then the coaching response
- **Progress** (`view-history`): 7-day baseline, stats, charts, weekly breakdown, entry log
- **Coach** (`view-data`): one recommended behavior for tonight (`renderCoach()`)
- `view-stress`: Oura stress view; `view-log`: legacy log form, hidden

| Function | Purpose |
|---|---|
| `loadEntries()` | Fetch the user's entries from Supabase REST |
| `saveEntry()` | Save a check-in; refreshes views |
| `renderHistory()` | Re-renders Progress stats, charts and log |
| `calc7DayTrend()` | Compares the last 7 scored days with the previous 7 |
| `renderCoach()` | Coach view states (ready, empty, loading, error) |
| `generateCoachResponse()` | Coaching response after a Tonight check-in |
| `streamCoachResponse()` | SSE streaming from `sleep-coach` |
| `hydrateLogFromOura()` | Pre-fills the check-in from Oura data |

## Product Context

**Stage:** MVP, validating a consumer product with real users. See `ROADMAP.md` for strategy.

**Target audience:** quantified-self / biohacker community and busy professionals who already use wearables.

**Positioning:** a behavioral coaching layer on top of wearable data, not competing on biometric tracking itself.

**Explicitly out of scope for MVP:**
- Gamification and leaderboards
- B2B / HR dashboards
- Kajabi course content

## Common Changes

- **Coaching behavior or prompts:** `supabase/functions/sleep-coach/index.ts` and `supabase/functions/_shared/`
- **New mobile data field:** add a migration, update `docs/MOBILE_DATA_MODEL.md`, then the mobile repository/UI code
- **New wearable field:** map it in each source (`healthkit/`, `healthconnect/`, `oura/`) through `sleep/dailySleepContract.ts`
- **Web trend logic:** `calc7DayTrend()`, used by Progress
- **Web styling:** use the existing CSS custom properties (`--accent`, `--green`, `--yellow`, `--red`, `--bg`, `--card`, etc.)
