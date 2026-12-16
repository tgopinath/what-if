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

## Story view and goals

- **Story:** in the Lab, "How it unfolds over time" has a Timeline / Story switch. Story retells the run in time
  order (the question and headline, then immediately, short, medium and long term, what stays the same, and the
  main assumptions). It only rearranges the model's own output (`packages/engine/src/story.ts`), adds no facts or
  numbers, and shows the weakest evidence level behind each part.
- **Goals and achievements:** eleven goals on the Profile page (ask 10 questions, explore 8 domains, branch a
  future, compare futures, open 5 calculations and so on), with progress bars and a toast when one is earned.
  They reward exploring, never a particular answer, and are worked out in this browser
  (`packages/engine/src/achievements.ts`, `apps/web/lib/progress.ts`).

Community sharing is still the Discover page only: public sharing needs the Supabase backend switched on.

## Android app

The APK bundles the whole app, so it works offline. The engine runs on the phone; only the optional AI explorer needs a server, and it shows as off in the APK.

```bash
zsh android-app/build.sh   # → android-app/what-if.apk (stop `npm run dev` first; both use apps/web/.next)
```

On phones the web app itself behaves like an app too: installable (web manifest), top app bar and bottom tabs, safe-area spacing, no tap-zoom, Android back button support.

## Deploy (Vercel)

Pushing to `main` deploys automatically. The Vercel project `what-if` builds from root directory `apps/web` (Next.js, Node 24).
Commits in this repo use the GitHub noreply address, which Vercel recognises; a work email as commit author would be blocked.

## Layout

```
apps/web            Next.js app (Home, Explore, Lab, Parallel Futures, My Simulations, Discover, Profile, Model registry)
android-app         Capacitor shell that packages the offline web build as an APK
packages/engine     Shared TypeScript simulation engine: contracts, pipeline, plugins, tests
supabase/migrations Postgres schema with row-level security
docs/ARCHITECTURE.md Product architecture, pipeline, contracts, design system, roadmap
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how to add a new simulation model.
