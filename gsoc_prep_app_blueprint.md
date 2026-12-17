# GSoC Preparation & Issue Radar — Project Blueprint

> **Purpose:** Help students preparing for Google Summer of Code (GSoC) discover beginner-friendly organizations, dynamically filter real open issues (without relying solely on static labels), explore **full organization history from 2010 to the present**, analyze upcoming trends, and follow structured preparation tips.

---

## 1. Conversation Summary & Key Decisions

### Initial Goal (User)
- Build an app for **GSoC preparation**.
- Help students find **good first issues** and **beginner-friendly organizations**.
- Display **historical data** of organizations that appeared in past GSoC editions.
- Highlight **upcoming trends** (tech stacks, returning orgs, active repos).
- Provide **preparation tips, guides, and timelines**.
- Export the entire plan and conversation into a **Markdown (`.md`) file**.

### Finalized Decisions (User)
1. **Tech Stack:** Choose the best stack strictly according to use case.
2. **Issue Discovery:** Provide **dynamic, computed filters** — *not* just static GitHub labels (since many beginner-friendly issues aren't tagged `good first issue`).
3. **Historical Depth:** Include GSoC organization history starting from **2010 to present**.
4. **Deliverable:** Generate a complete `.md` specification file.

---

## 2. Recommended Tech Stack (Chosen for Use Case)

| Layer | Choice | Why It Fits This Use Case |
| :--- | :--- | :--- |
| **Frontend + App Framework** | **Next.js (App Router) + TypeScript** | Server Components allow fast SSR/ISR for SEO-friendly org history pages (2010–present), while Client Components power instant, snappy issue filtering. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Rapid, clean, developer-focused dashboard UI (dark/light mode, crisp filter bars, data tables, badges). |
| **Data Visualization** | **Recharts** | Lightweight React charts for visualizing org participation streaks (2010–2026), project counts per year, and rising tech trends. |
| **Database & Caching** | **PostgreSQL (via Supabase)** | Relational queries make filtering across 16+ years of org history, tech stacks, and dynamically scored issues fast and reliable. |
| **Data Ingestion & Sync** | **Python + GitHub Actions (Cron)** | Python excels at scraping/normalizing historical GSoC archive data (2010–present). Scheduled GitHub Actions fetch fresh GitHub issues every 6–12 hours so the app never hits live GitHub API rate limits. |
| **Issue Fetching** | **GitHub GraphQL API** | Fetches issue metadata, assignees, linked PRs, comment counts, reactions, and repo languages in a single request. |
| **Hosting** | **Vercel** | Seamless deployment for Next.js with zero-config previews and edge caching. |
| **Auth (v2 Optional)** | **Supabase Auth (GitHub OAuth)** | Keep **v1 login-free** (`localStorage` bookmarks) to ship fast; add GitHub OAuth in v2 for synced bookmarks and contribution tracking. |

---

## 3. Core Architecture: Dynamic Filtering (Not Static Labels)

Many GSoC repositories do **not** consistently use `good first issue`. Instead of relying on static labels, the ingestion pipeline computes a **Dynamic Beginner-Friendliness Score (0–100)** and exposes real multi-dimensional filters.

### Dynamic Filter Dimensions
- **Availability:** Unassigned only · No linked open PRs · Not stale (updated in last `N` days)
- **Competition Level:** Comment count (`0`, `1–2`, `3–5`) · Unique participants
- **Scope / Complexity Signals:**
  - *Issue body length* (concise, well-scoped vs. massive epic)
  - *Mentions of specific files/functions* (signals a clear starting point)
  - *Issue type heuristic* (Docs / Typo / Test / Bug / Feature)
- **Tech Stack & Domain:** Language (`Python`, `TypeScript`, `C++`, `Go`, `Rust`, `Java`) · Topic (`AI/ML`, `Web`, `Cloud`, `Science`, `Security`, `Embedded`)
- **Organization Reliability:** Years in GSoC (e.g., `5+ years`) · Returning streak · Accepted projects trend
- **Repository Health:** Recent commit activity · Median maintainer response time · Has `CONTRIBUTING.md`

### Sample Beginner-Friendliness Scoring Logic
```text
Score (0–100) =
  +25  if unassigned AND no linked open PR
  +20  if comment_count <= 2 (low competition)
  +15  if repo has CONTRIBUTING.md and recent commits (< 14 days)
  +15  if issue body contains structured hints (repro steps, file paths, expected behavior)
  +15  if updated recently (< 30 days)
  +10  if author/maintainer added any helpful keyword/label (bonus, NOT required)
```

---

## 4. Historical Data Schema (2010 – Present)

To support fast filtering and trend analysis from **2010 onward**, normalize the database into four core tables:

### `organizations`
- `id` (UUID / slug)
- `name` (text)
- `github_org` (text, nullable)
- `website_url`, `irc_or_chat_url` (text)
- `first_year` (int, min 2010)
- `last_year` (int)
- `total_years` (int)
- `returning_streak` (int)
- `primary_languages` (text[])
- `categories` (text[])

### `org_history` (One row per org per year, 2010–present)
- `id` (UUID)
- `org_id` (FK → `organizations.id`)
- `year` (int: `2010..2026+`)
- `projects_accepted` (int)
- `tech_tags` (text[])
- `topics` (text[])
- `archive_url` (text)

### `issues` (Synced via GitHub Actions + GraphQL)
- `id` (bigint / GitHub node ID)
- `org_id` (FK → `organizations.id`)
- `repo_name` (text)
- `title`, `url`, `body_preview` (text)
- `languages` (text[])
- `comment_count` (int)
- `is_assigned` (boolean)
- `has_linked_pr` (boolean)
- `beginner_score` (int, 0–100)
- `estimated_scope` (`micro` | `small` | `medium`)
- `issue_created_at`, `issue_updated_at` (timestamp)

### `trends_snapshot` (Pre-computed analytics)
- `year` (int)
- `tech_tag` (text)
- `org_count` (int)
- `growth_pct` (float)

---

## 5. Upcoming Trends & Analytics Module

Using `org_history` (2010–present) + live GitHub activity:
1. **Evergreen Organizations:** Orgs appearing in 10+ editions since 2010 (high reliability for early prep).
2. **Rising vs. Declining Tech Stacks:** Year-over-year percentage change in orgs adopting Rust, TypeScript, AI/ML, WebAssembly, Python, C++, etc.
3. **High-Activity Early Signals:** Orgs with surging PR/commit velocity between October and January (before official org announcements).
4. **First-Timer Friendly Index:** Orgs ranked by average maintainer response speed + number of unassigned, low-competition issues.

---

## 6. Preparation Hub (Tips & Guides)

Structured into a timeline + actionable checklists:
- **Oct – Dec (Discovery):** Pick 2–3 tech stacks, shortlist 3–5 returning orgs, join their Discord/Zulip/Matrix.
- **Jan – Feb (First Contributions):** Set up local dev environment, read `CONTRIBUTING.md`, solve 2–3 unassigned/low-competition issues found via the dynamic filter.
- **Feb – Mar (Org Announcement & Proposal):** Verify shortlisted orgs, discuss project ideas with mentors, draft proposal with clear milestones and weekly deliverables.
- **Apr – May (Review & Community Bonding):** Get early mentor feedback on your proposal, stay active in PR reviews and discussions.

---

## 7. Phased Build Roadmap

### Phase 1: Data Foundation (Week 1)
- Write Python scripts to collect and normalize GSoC organization history from **2010 to present**.
- Seed `organizations` and `org_history` in Supabase (or start with a local `gsoc_history_2010_2026.json`).

### Phase 2: Dynamic Issue Ingestion (Week 2)
- Build a GitHub Actions workflow calling the **GitHub GraphQL API** for top active orgs.
- Implement the `beginner_score` heuristic and save unassigned, open-PR-free issues to Postgres.

### Phase 3: Web App MVP (Week 3)
- Build the Next.js + Tailwind + shadcn/ui interface with 4 core views:
  1. **Issue Radar:** Dynamic filter bar (no static labels required).
  2. **Org Explorer:** Searchable directory with 2010–present history timelines.
  3. **Trends Dashboard:** Recharts visualizations of rising tech stacks & evergreen orgs.
  4. **Prep Hub:** Interactive GSoC timeline & contribution checklist.

### Phase 4: Polish & v2 (Week 4+)
- Add `localStorage` bookmarks and saved filter presets.
- Optional: GitHub OAuth login to track personal PRs and proposal checklists.
- Deploy to Vercel.