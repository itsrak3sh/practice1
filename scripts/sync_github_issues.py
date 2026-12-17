#!/usr/bin/env python3
"""
Sync live open GitHub issues for tracked GSoC organizations using GitHub GraphQL API,
compute the 0–100 Dynamic Beginner-Friendliness Score (without requiring static labels),
and persist results to Supabase and/or src/data/seed.json.
"""

from __future__ import annotations

import argparse
import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import requests

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    def load_dotenv() -> None:
        return None

load_dotenv()

GITHUB_GRAPHQL_URL = "https://api.github.com/graphql"

HELPFUL_LABELS = {
    "good first issue",
    "good-first-issue",
    "help wanted",
    "easy",
    "starter",
    "beginner",
    "beginner-friendly",
    "first-timers-only",
    "up-for-grabs",
    "low-hanging-fruit",
    "documentation",
}

HELPFUL_TEXT_RE = re.compile(
    r"\b(good first|beginner|starter|welcome|walkthrough|mentor|happy to review|easy fix)\b",
    re.IGNORECASE,
)

FILE_PATH_RE = re.compile(
    r"(?:^|\s|`|\()([a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)+\.[a-zA-Z0-9]{1,8}|[a-zA-Z0-9_.-]+\.(?:py|ts|tsx|js|jsx|rs|go|cpp|cc|h|hpp|java|md|yml|yaml|toml|json))\b"
)

STRUCTURED_SECTION_RE = re.compile(
    r"(steps to reproduce|reproduction|expected behavior|actual behavior|how to reproduce|acceptance criteria|suggested fix|root cause|file:|```)",
    re.IGNORECASE,
)

GRAPHQL_QUERY = """
query OrgRadarIssues($org: String!, $since: GitTimestamp!) {
  organization(login: $org) {
    repositories(first: 6, orderBy: {field: PUSHED_AT, direction: DESC}, isArchived: false) {
      nodes {
        nameWithOwner
        primaryLanguage { name }
        languages(first: 4, orderBy: {field: SIZE, direction: DESC}) {
          nodes { name }
        }
        repositoryTopics(first: 5) {
          nodes { topic { name } }
        }
        contributingFile: object(expression: "HEAD:CONTRIBUTING.md") {
          __typename
        }
        defaultBranchRef {
          target {
            ... on Commit {
              history(since: $since) {
                totalCount
              }
            }
          }
        }
        issues(first: 10, states: OPEN, orderBy: {field: UPDATED_AT, direction: DESC}) {
          nodes {
            id
            number
            title
            url
            body
            createdAt
            updatedAt
            assignees(first: 1) { totalCount }
            comments { totalCount }
            participants { totalCount }
            labels(first: 8) { nodes { name } }
            timelineItems(first: 5, itemTypes: [CROSS_REFERENCED_EVENT, CONNECTED_EVENT]) {
              nodes {
                ... on CrossReferencedEvent {
                  source {
                    ... on PullRequest { state }
                  }
                }
                ... on ConnectedEvent {
                  subject {
                    ... on PullRequest { state }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
"""


def score_issue(
    *,
    title: str,
    body: str,
    labels: list[str],
    is_assigned: bool,
    has_linked_pr: bool,
    comment_count: int,
    has_contributing_md: bool,
    recent_commits_14d: int,
    updated_at: str,
) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    updated_dt = datetime.fromisoformat(updated_at.replace("Z", "+00:00"))
    days_since_update = max(0.0, (now - updated_dt).total_seconds() / 86400.0)

    mentioned_files: list[str] = []
    for match in FILE_PATH_RE.finditer(body or ""):
        cand = match.group(1).strip()
        if cand not in mentioned_files and len(cand) <= 80:
            mentioned_files.append(cand)
        if len(mentioned_files) >= 5:
            break

    has_structured_hints = bool(
        mentioned_files
        or STRUCTURED_SECTION_RE.search(body or "")
        or re.search(r"`[a-zA-Z_][a-zA-Z0-9_]{2,}\(\)`", body or "")
    )
    is_available = (not is_assigned) and (not has_linked_pr)
    low_competition = comment_count <= 2
    healthy_repo = has_contributing_md and recent_commits_14d > 0
    recently_updated = days_since_update < 30
    has_helpful_bonus = any(l.lower() in HELPFUL_LABELS for l in labels) or bool(
        HELPFUL_TEXT_RE.search(f"{title} {body}")
    )

    breakdown = [
        {
            "key": "availability",
            "label": "Unassigned & no linked PR",
            "points": 25 if is_available else 0,
            "maxPoints": 25,
            "met": is_available,
            "reason": "No assignee and no competing open PR"
            if is_available
            else "Assigned or already has a linked open PR",
        },
        {
            "key": "competition",
            "label": "Low comment competition (≤ 2)",
            "points": 20 if low_competition else 0,
            "maxPoints": 20,
            "met": low_competition,
            "reason": f"{comment_count} comment(s)",
        },
        {
            "key": "repo_health",
            "label": "CONTRIBUTING.md & active commits",
            "points": 15 if healthy_repo else 0,
            "maxPoints": 15,
            "met": healthy_repo,
            "reason": f"CONTRIBUTING.md={has_contributing_md}, commits_14d={recent_commits_14d}",
        },
        {
            "key": "structured_hints",
            "label": "Structured hints / file pointers",
            "points": 15 if has_structured_hints else 0,
            "maxPoints": 15,
            "met": has_structured_hints,
            "reason": ", ".join(mentioned_files[:2]) if mentioned_files else "Structured template check",
        },
        {
            "key": "recency",
            "label": "Updated within 30 days",
            "points": 15 if recently_updated else 0,
            "maxPoints": 15,
            "met": recently_updated,
            "reason": f"Updated {int(days_since_update)}d ago",
        },
        {
            "key": "helpful_bonus",
            "label": "Helpful starter cues (bonus)",
            "points": 10 if has_helpful_bonus else 0,
            "maxPoints": 10,
            "met": has_helpful_bonus,
            "reason": "Helpful label or welcoming copy" if has_helpful_bonus else "No static label",
        },
    ]

    combined = f"{title}\n{body}".lower()
    if any(k in combined for k in ("typo", "broken link", "readme", "docstring")) and len(combined) < 900:
        scope = "micro"
    elif any(k in combined for k in ("architecture", "refactor entire", "migration", "rewrite")) or len(combined) > 1800:
        scope = "medium"
    else:
        scope = "micro" if len(combined) < 420 else "small"

    if any(k in combined for k in ("typo", "spelling", "broken link")):
        issue_type = "typo"
    elif any(k in combined for k in ("docs", "documentation", "readme", "guide")):
        issue_type = "docs"
    elif any(k in combined for k in ("unit test", "pytest", "jest", "vitest", "test coverage")):
        issue_type = "test"
    elif any(k in combined for k in ("bug", "error", "crash", "fail", "fix")):
        issue_type = "bug"
    else:
        issue_type = "feature"

    return {
        "beginner_score": sum(item["points"] for item in breakdown),
        "score_breakdown": breakdown,
        "has_structured_hints": has_structured_hints,
        "mentioned_files": mentioned_files,
        "estimated_scope": scope,
        "issue_type": issue_type,
    }


def fetch_org_issues(org: dict[str, Any], token: str) -> list[dict[str, Any]]:
    github_org = org.get("github_org")
    if not github_org:
        return []

    since = (datetime.now(timezone.utc) - timedelta(days=14)).isoformat()
    resp = requests.post(
        GITHUB_GRAPHQL_URL,
        json={"query": GRAPHQL_QUERY, "variables": {"org": github_org, "since": since}},
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        timeout=20,
    )
    resp.raise_for_status()
    payload = resp.json()
    repos = (
        payload.get("data", {})
        .get("organization", {})
        .get("repositories", {})
        .get("nodes", [])
    )
    results: list[dict[str, Any]] = []
    for repo in repos:
        if not repo:
            continue
        langs = [n["name"] for n in repo.get("languages", {}).get("nodes", []) if n]
        topics = [
            n["topic"]["name"]
            for n in repo.get("repositoryTopics", {}).get("nodes", [])
            if n and n.get("topic")
        ]
        has_contributing = repo.get("contributingFile") is not None
        recent_commits = (
            repo.get("defaultBranchRef", {})
            .get("target", {})
            .get("history", {})
            .get("totalCount", 0)
            if repo.get("defaultBranchRef")
            else 0
        )

        for issue in repo.get("issues", {}).get("nodes", []):
            if not issue:
                continue
            labels = [n["name"] for n in issue.get("labels", {}).get("nodes", []) if n]
            is_assigned = issue.get("assignees", {}).get("totalCount", 0) > 0
            timeline = issue.get("timelineItems", {}).get("nodes", [])
            has_linked_pr = any(
                (item.get("source") or item.get("subject") or {}).get("state") == "OPEN"
                for item in timeline
                if item
            )
            comment_count = issue.get("comments", {}).get("totalCount", 0)
            body = issue.get("body") or ""
            scored = score_issue(
                title=issue["title"],
                body=body,
                labels=labels,
                is_assigned=is_assigned,
                has_linked_pr=has_linked_pr,
                comment_count=comment_count,
                has_contributing_md=has_contributing,
                recent_commits_14d=recent_commits,
                updated_at=issue["updatedAt"],
            )
            results.append(
                {
                    "id": issue["id"],
                    "org_id": org["id"],
                    "org_name": org["name"],
                    "org_total_years": org["total_years"],
                    "org_returning_streak": org["returning_streak"],
                    "org_median_response_hours": org.get("median_response_hours", 24),
                    "repo_name": repo["nameWithOwner"],
                    "issue_number": issue["number"],
                    "title": issue["title"],
                    "url": issue["url"],
                    "body_preview": body[:320].replace("\n", " ").strip(),
                    "languages": langs or org.get("primary_languages", []),
                    "topics": topics or org.get("categories", []),
                    "labels": labels,
                    "comment_count": comment_count,
                    "participant_count": issue.get("participants", {}).get("totalCount", 1),
                    "is_assigned": is_assigned,
                    "has_linked_pr": has_linked_pr,
                    "has_contributing_md": has_contributing,
                    "repo_recent_commits_14d": recent_commits,
                    **scored,
                    "issue_created_at": issue["createdAt"],
                    "issue_updated_at": issue["updatedAt"],
                }
            )
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync live GitHub issues via GraphQL.")
    parser.add_argument("--seed", type=Path, default=Path("src/data/seed.json"))
    parser.add_argument("--upsert-supabase", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    dataset = json.loads(args.seed.read_text(encoding="utf-8"))
    token = os.getenv("GITHUB_TOKEN")

    if not token or args.dry_run:
        print(
            f"Dry run / no GITHUB_TOKEN set: verified {len(dataset.get('issues', []))} seed issues."
        )
        return

    synced_issues: list[dict[str, Any]] = []
    for org in dataset.get("organizations", []):
        if org.get("github_org"):
            try:
                synced_issues.extend(fetch_org_issues(org, token))
            except Exception as exc:  # noqa: BLE001
                print(f"Warning: failed syncing {org['name']}: {exc}")

    if synced_issues:
        dataset["issues"] = sorted(
            synced_issues, key=lambda x: (-x["beginner_score"], x["comment_count"])
        )
        dataset["generated_at"] = datetime.now(timezone.utc).isoformat()
        args.seed.write_text(json.dumps(dataset, indent=2) + "\n", encoding="utf-8")
        print(f"Synced {len(synced_issues)} live GitHub issues into {args.seed}")

    if args.upsert_supabase and synced_issues:
        url = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        if url and key:
            from supabase import create_client

            client = create_client(url, key)
            db_rows = [
                {
                    k: v
                    for k, v in row.items()
                    if k
                    not in {
                        "org_name",
                        "org_total_years",
                        "org_returning_streak",
                        "org_median_response_hours",
                        "has_structured_hints",
                        "mentioned_files",
                    }
                }
                for row in synced_issues
            ]
            client.table("issues").upsert(db_rows, on_conflict="id").execute()
            print(f"Upserted {len(db_rows)} issues to Supabase.")


if __name__ == "__main__":
    main()
