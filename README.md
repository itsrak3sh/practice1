# GSoC Prep & Issue Radar (2010–Present)

Full-stack Google Summer of Code preparation platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Recharts**, **Supabase (with automatic seed fallback)**, and **Python + GitHub Actions GraphQL sync**.

## Core Features

1. **Dynamic Issue Radar (`/`)** — Computes a **0–100 Beginner-Friendliness Score** from real availability (`unassigned` + `no linked open PR`), low comment competition (`0–2` comments), repository health (`CONTRIBUTING.md` + recent commits), structured file pointers, and update recency—catching beginner-friendly issues even without `good first issue` labels.
2. **Org Explorer (`/orgs` & `/orgs/[slug]`)** — Searchable directory of GSoC organizations from **2010 to present** with 17-year participation timelines, returning streaks, maintainer response times, and annual project history charts.
3. **Trends Dashboard (`/trends`)** — Recharts analytics for rising vs. declining tech stacks, evergreen organizations (`10+` editions), 14-day commit velocity early signals, and First-Timer Friendly rankings.
4. **Prep Hub (`/prep`)** — Interactive October–May timeline and persistent `localStorage` checklist.

## Local Development

```bash
npm install
npm run dev
```

The app runs immediately out of the box using `src/data/seed.json`. To connect a live **Supabase** database:

1. Run `supabase/schema.sql` in your Supabase SQL Editor.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Data Ingestion & CI/CD

- **History Normalization:** `python3 scripts/fetch_gsoc_history.py --start-year 2010 --upsert-supabase`
- **GitHub GraphQL Issue Sync:** `python3 scripts/sync_github_issues.py --upsert-supabase`
- **CI (`.github/workflows/ci.yml`):** Runs lint, typecheck, unit tests (`npm test`), Python syntax check, and `npm run build` on every push/PR to `main`.
- **Scheduled Sync (`.github/workflows/sync-issues.yml`):** Refreshes issue scores and trends every 8 hours.
