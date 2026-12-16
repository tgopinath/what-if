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

## Community sharing

- **Share** in the Lab publishes the question with your current model settings (inputs, scenario, seed), an optional
  note and an optional display name. Posts hold settings, never results: whoever opens one (`/lab?shared=<id>`)
  re-runs the same deterministic model on their own device, so every number still comes from the engine.
- **Discover → From the community** lists the latest posts. Anyone can **Report** a post (one report per person,
  with a reason); once 3 different people report it, it's hidden until a moderator looks. Authors can delete their own posts.
- **Before publishing** (`packages/engine/src/community.ts`, tested): no links, email addresses or phone numbers,
  a short abuse filter, and no questions the safety review marks as restricted (harm, self-harm). Length limits match the rules.
- **Moderation** (`/moderate`, linked from the Model registry page): hidden posts with their reports, open reports on
  live posts; put back, remove or dismiss. Moderators are listed by hand in the `wi_mods` collection; the page shows
  the id to add.
- **Backend:** Cloud Firestore in the shared Firebase project with anonymous sign-in (`apps/web/lib/community.ts`),
  chosen over the dormant Supabase schema because it needs no server or new project and also works from the offline
  Android build when online. Post ids sort newest first, so the feed needs no composite index.
- **Switch-on step (needs approval):** publish the block in `firebase/what-if.rules` into the shared Firestore rules
  (between the `WHAT IF (begin/end)` markers, leaving other apps' blocks untouched). Until then Discover says
  "Community sharing isn't switched on yet" and Share reports that it isn't allowed.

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
