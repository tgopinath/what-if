# WHAT IF?

A universal possibility, reality and consequence simulator. Ask any "what if" question; get a
real model where one exists — with every number traceable to its equation — and an honest,
labelled qualitative exploration where one doesn't.

## Run

```bash
npm install
npm run dev        # http://localhost:3210
npm test           # engine tests (vitest)
npm run build      # production build of the web app
```

Optional: copy `apps/web/.env.example` to `apps/web/.env.local` and set `OPENAI_API_KEY` to enable
the AI explorer for questions no model covers. Everything else runs offline.

## Android app

The APK bundles the whole app, so it works offline. The engine runs on the phone; only the optional AI explorer needs a server, and it shows as off in the APK.

```bash
zsh android-app/build.sh   # → android-app/what-if.apk (stop `npm run dev` first; both use apps/web/.next)
```

On phones the web app itself behaves like an app too: installable (web manifest), top app bar and bottom tabs, safe-area spacing, no tap-zoom, Android back button support.

## Deploy (Vercel)

The Vercel project `what-if` has root directory `apps/web`. Build locally and deploy the prebuilt output.
`GIT_DIR` is pointed away so the commit author (a work email not on the Vercel account) isn't attached, which Vercel would block:

```bash
npx vercel build --prod && GIT_DIR=/nonexistent npx vercel deploy --prebuilt --prod
```

## Layout

```
apps/web            Next.js app (Home, Explore, Lab, Parallel Futures, My Simulations, Discover, Profile, Model registry)
android-app         Capacitor shell that packages the offline web build as an APK
packages/engine     Shared TypeScript simulation engine: contracts, pipeline, plugins, tests
supabase/migrations Postgres schema with row-level security
docs/ARCHITECTURE.md Product architecture, pipeline, contracts, design system, roadmap
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how to add a new simulation model.
