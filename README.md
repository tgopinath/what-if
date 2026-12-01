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

## Layout

```
apps/web            Next.js app (Home, Explore, Lab, Parallel Futures, My Simulations, Discover, Profile, Model registry)
packages/engine     Shared TypeScript simulation engine: contracts, pipeline, plugins, tests
supabase/migrations Postgres schema with row-level security
docs/ARCHITECTURE.md Product architecture, pipeline, contracts, design system, roadmap
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how to add a new simulation model.
