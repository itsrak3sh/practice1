#!/usr/bin/env python3
"""
Fetch and normalize GSoC organization history from 2010 to present.

Supports two modes:
  1. Live fetch from community GSoC archive JSON / Summer of Code API endpoints.
  2. Normalization + trend aggregation into seed JSON and/or Supabase Postgres.

Usage:
  python3 scripts/fetch_gsoc_history.py --start-year 2010 --end-year 2026 --output src/data/seed.json
  python3 scripts/fetch_gsoc_history.py --upsert-supabase
"""

from __future__ import annotations

import argparse
import json
import os
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    def load_dotenv() -> None:
        return None

load_dotenv()

ARCHIVE_BASE_URLS = [
    "https://api.gsocorganizations.dev/{year}.json",
    "https://raw.githubusercontent.com/gsoc-org-history/archive/main/{year}.json",
]


def slugify(name: str) -> str:
    cleaned = "".join(ch.lower() if ch.isalnum() else "-" for ch in name.strip())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")


def compute_returning_streak(years: list[int], latest_year: int) -> int:
    year_set = set(years)
    streak = 0
    cursor = latest_year
    while cursor in year_set:
        streak += 1
        cursor -= 1
    return streak


def fetch_year_archive(year: int, timeout: int = 12) -> list[dict[str, Any]]:
    """Attempts to download normalized GSoC organization records for a given year."""
    for template in ARCHIVE_BASE_URLS:
        url = template.format(year=year)
        try:
            resp = requests.get(url, timeout=timeout)
            if resp.status_code == 200:
                payload = resp.json()
                if isinstance(payload, dict) and "organizations" in payload:
                    return list(payload["organizations"])
                if isinstance(payload, list):
                    return payload
        except requests.RequestException:
            continue
    return []


def compute_trends_snapshot(history_rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Computes year-over-year tech stack adoption counts and growth percentages."""
    year_tag_orgs: dict[tuple[int, str], set[str]] = defaultdict(set)
    year_tag_projects: dict[tuple[int, str], int] = defaultdict(int)

    for row in history_rows:
        year = int(row["year"])
        org_id = str(row["org_id"])
        projects = int(row.get("projects_accepted", 0))
        for tag in row.get("tech_tags", []):
            key = (year, str(tag))
            year_tag_orgs[key].add(org_id)
            year_tag_projects[key] += projects

    snapshots: list[dict[str, Any]] = []
    for (year, tag), orgs in sorted(year_tag_orgs.items()):
        prev_count = len(year_tag_orgs.get((year - 1, tag), set()))
        curr_count = len(orgs)
        growth_pct = (
            round(((curr_count - prev_count) / prev_count) * 100.0, 1)
            if prev_count > 0
            else (100.0 if curr_count > 0 else 0.0)
        )
        snapshots.append(
            {
                "year": year,
                "tech_tag": tag,
                "org_count": curr_count,
                "project_count": year_tag_projects[(year, tag)],
                "growth_pct": growth_pct,
            }
        )
    return snapshots


def merge_archives_into_seed(
    seed_path: Path, start_year: int, end_year: int
) -> dict[str, Any]:
    if seed_path.exists():
        dataset = json.loads(seed_path.read_text(encoding="utf-8"))
    else:
        dataset = {
            "source": "seed",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "organizations": [],
            "org_history": [],
            "issues": [],
            "trends_snapshot": [],
        }

    orgs_by_id: dict[str, dict[str, Any]] = {
        o["id"]: o for o in dataset.get("organizations", [])
    }
    history_by_key: dict[tuple[str, int], dict[str, Any]] = {
        (h["org_id"], int(h["year"])): h for h in dataset.get("org_history", [])
    }

    fetched_years = 0
    for year in range(start_year, end_year + 1):
        records = fetch_year_archive(year)
        if not records:
            continue
        fetched_years += 1
        for rec in records:
            name = str(rec.get("name", "")).strip()
            if not name:
                continue
            org_id = slugify(name)
            tech_tags = [str(t) for t in rec.get("technologies", [])][:8]
            topics = [str(t) for t in rec.get("topics", [])][:6]
            projects = rec.get("projects", [])
            projects_count = (
                len(projects)
                if isinstance(projects, list)
                else int(rec.get("projects_accepted", 0) or 0)
            )

            if org_id not in orgs_by_id:
                orgs_by_id[org_id] = {
                    "id": org_id,
                    "name": name,
                    "github_org": rec.get("github_org"),
                    "website_url": rec.get("url", ""),
                    "irc_or_chat_url": rec.get("irc_channel", "") or rec.get("contact_email", ""),
                    "description": rec.get("description", ""),
                    "first_year": year,
                    "last_year": year,
                    "total_years": 1,
                    "returning_streak": 1,
                    "primary_languages": tech_tags[:4],
                    "categories": [rec.get("category", "Open Source")] if rec.get("category") else topics[:3],
                    "has_contributing_md": True,
                    "median_response_hours": 24.0,
                    "recent_commits_14d": 0,
                }

            history_by_key[(org_id, year)] = {
                "org_id": org_id,
                "year": year,
                "projects_accepted": projects_count,
                "tech_tags": tech_tags,
                "topics": topics,
                "archive_url": rec.get(
                    "archive_url",
                    f"https://summerofcode.withgoogle.com/archive/{year}/organizations/{org_id}",
                ),
            }

    # Recompute organization career stats across 2010–present
    years_by_org: dict[str, list[int]] = defaultdict(list)
    for org_id, year in history_by_key:
        years_by_org[org_id].append(year)

    for org_id, org in orgs_by_id.items():
        years = sorted(set(years_by_org.get(org_id, [org["first_year"]])))
        org["first_year"] = min(years)
        org["last_year"] = max(years)
        org["total_years"] = len(years)
        org["returning_streak"] = compute_returning_streak(years, end_year)

    all_history = sorted(
        history_by_key.values(), key=lambda r: (r["org_id"], int(r["year"]))
    )
    dataset["generated_at"] = datetime.now(timezone.utc).isoformat()
    dataset["organizations"] = sorted(
        orgs_by_id.values(), key=lambda o: (-o["total_years"], o["name"])
    )
    dataset["org_history"] = all_history
    dataset["trends_snapshot"] = compute_trends_snapshot(all_history)
    dataset["fetched_live_years"] = fetched_years
    return dataset


def upsert_to_supabase(dataset: dict[str, Any]) -> None:
    url = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        print("Skipping Supabase upsert: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing.")
        return

    from supabase import create_client

    client = create_client(url, key)
    orgs = dataset.get("organizations", [])
    history = dataset.get("org_history", [])
    trends = dataset.get("trends_snapshot", [])

    if orgs:
        client.table("organizations").upsert(orgs, on_conflict="id").execute()
    if history:
        client.table("org_history").upsert(history, on_conflict="org_id,year").execute()
    if trends:
        client.table("trends_snapshot").upsert(trends, on_conflict="year,tech_tag").execute()
    print(
        f"Upserted {len(orgs)} organizations, {len(history)} history rows, and {len(trends)} trend rows."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Normalize GSoC 2010–present archive data.")
    parser.add_argument("--start-year", type=int, default=2010)
    parser.add_argument("--end-year", type=int, default=datetime.now().year)
    parser.add_argument("--output", type=Path, default=Path("src/data/seed.json"))
    parser.add_argument("--upsert-supabase", action="store_true")
    args = parser.parse_args()

    dataset = merge_archives_into_seed(args.output, args.start_year, args.end_year)
    dataset.pop("fetched_live_years", None)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(dataset, indent=2) + "\n", encoding="utf-8")
    print(
        f"Wrote {len(dataset['organizations'])} orgs and {len(dataset['org_history'])} history entries to {args.output}"
    )

    if args.upsert_supabase:
        upsert_to_supabase(dataset)


if __name__ == "__main__":
    main()
