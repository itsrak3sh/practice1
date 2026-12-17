import type {
  IssueFilters,
  IssueType,
  RadarIssue,
  ScoreBreakdownItem,
  ScopeSize,
} from "@/types/gsoc";

export interface ScoringInput {
  title: string;
  body: string;
  labels: string[];
  isAssigned: boolean;
  hasLinkedPr: boolean;
  commentCount: number;
  hasContributingMd: boolean;
  repoRecentCommits14d: number;
  issueUpdatedAt: string | Date;
}

export interface ScoringResult {
  beginnerScore: number;
  breakdown: ScoreBreakdownItem[];
  hasStructuredHints: boolean;
  mentionedFiles: string[];
  estimatedScope: ScopeSize;
  issueType: IssueType;
}

const HELPFUL_LABELS = new Set([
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
]);

const HELPFUL_TEXT_PATTERN =
  /\b(good first|beginner|starter|welcome|walkthrough|mentor|happy to review|easy fix)\b/i;

const FILE_PATH_PATTERN =
  /(?:^|\s|`|\()([a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)+\.[a-zA-Z0-9]{1,8}|[a-zA-Z0-9_.-]+\.(?:py|ts|tsx|js|jsx|rs|go|cpp|cc|h|hpp|java|md|yml|yaml|toml|json))\b/g;

const STRUCTURED_SECTION_PATTERN =
  /(steps to reproduce|reproduction|expected behavior|actual behavior|how to reproduce|acceptance criteria|suggested fix|root cause|file:|```)/i;

/**
 * Extracts referenced file paths and checks whether the issue body contains
 * concrete starting points (repro steps, expected behavior, code blocks, or paths).
 */
export function detectStructuredHints(body: string): {
  hasStructuredHints: boolean;
  mentionedFiles: string[];
} {
  const matches = new Set<string>();
  const normalized = body || "";
  for (const match of normalized.matchAll(FILE_PATH_PATTERN)) {
    const candidate = match[1]?.trim();
    if (candidate && candidate.length <= 80) {
      matches.add(candidate);
    }
    if (matches.size >= 5) break;
  }

  const hasSection = STRUCTURED_SECTION_PATTERN.test(normalized);
  const hasFunctionHint = /`[a-zA-Z_][a-zA-Z0-9_]{2,}\(\)`/.test(normalized);
  const hasStructuredHints =
    matches.size > 0 || hasSection || hasFunctionHint;

  return {
    hasStructuredHints,
    mentionedFiles: Array.from(matches),
  };
}

/**
 * Estimates implementation scope without relying on issue labels.
 */
export function estimateScope(title: string, body: string): ScopeSize {
  const combined = `${title}\n${body}`.trim();
  const lower = combined.toLowerCase();
  const length = combined.length;

  if (
    /\b(typo|broken link|readme|docstring|warning|lint|formatting)\b/.test(
      lower
    ) &&
    length < 900
  ) {
    return "micro";
  }

  if (
    /\b(architecture|refactor entire|redesign|migration|rewrite|epic|overhaul)\b/.test(
      lower
    ) ||
    length > 1800
  ) {
    return "medium";
  }

  return length < 420 ? "micro" : "small";
}

/**
 * Infers issue category from title, body, and labels.
 */
export function classifyIssueType(
  title: string,
  body: string,
  labels: string[] = []
): IssueType {
  const lowerLabels = labels.map((l) => l.toLowerCase());
  const text = `${title} ${body}`.toLowerCase();

  if (/\b(typo|spelling|grammar|broken link)\b/.test(text)) {
    return "typo";
  }
  if (
    lowerLabels.some((l) => l.includes("doc")) ||
    /\b(docs?|documentation|readme|guide|tutorial|docstring)\b/.test(text)
  ) {
    return "docs";
  }
  if (
    lowerLabels.some((l) => l.includes("test")) ||
    /\b(unit test|pytest|jest|vitest|test coverage|flaky test|add tests?)\b/.test(
      text
    )
  ) {
    return "test";
  }
  if (
    lowerLabels.some((l) => l.includes("bug")) ||
    /\b(bug|error|crash|exception|fail|broken|regression|incorrect|fix)\b/.test(
      text
    )
  ) {
    return "bug";
  }
  return "feature";
}

/**
 * Computes the 0–100 Dynamic Beginner-Friendliness Score per the blueprint:
 * +25 Unassigned AND no linked open PR
 * +20 Comment count <= 2 (low competition)
 * +15 Repo has CONTRIBUTING.md and recent commits (< 14 days)
 * +15 Issue body contains structured hints (repro steps, file paths, expected behavior)
 * +15 Updated recently (< 30 days)
 * +10 Helpful keyword/label bonus (optional, never required)
 */
export function computeBeginnerScore(
  input: ScoringInput,
  referenceDate: Date = new Date()
): ScoringResult {
  const updatedMs = new Date(input.issueUpdatedAt).getTime();
  const daysSinceUpdate = Number.isFinite(updatedMs)
    ? Math.max(0, (referenceDate.getTime() - updatedMs) / (1000 * 60 * 60 * 24))
    : 999;

  const isAvailable = !input.isAssigned && !input.hasLinkedPr;
  const lowCompetition = input.commentCount <= 2;
  const healthyRepo =
    input.hasContributingMd && input.repoRecentCommits14d > 0;
  const { hasStructuredHints, mentionedFiles } = detectStructuredHints(
    input.body
  );
  const recentlyUpdated = daysSinceUpdate < 30;

  const normalizedLabels = input.labels.map((l) => l.trim().toLowerCase());
  const hasHelpfulLabel = normalizedLabels.some((l) => HELPFUL_LABELS.has(l));
  const hasHelpfulCopy = HELPFUL_TEXT_PATTERN.test(
    `${input.title} ${input.body}`
  );
  const hasHelpfulBonus = hasHelpfulLabel || hasHelpfulCopy;

  const breakdown: ScoreBreakdownItem[] = [
    {
      key: "availability",
      label: "Unassigned & no linked PR",
      points: isAvailable ? 25 : 0,
      maxPoints: 25,
      met: isAvailable,
      reason: isAvailable
        ? "No assignee and no competing open PR"
        : input.isAssigned
          ? "Issue already has an assignee"
          : "An open PR is already linked",
    },
    {
      key: "competition",
      label: "Low comment competition (≤ 2)",
      points: lowCompetition ? 20 : 0,
      maxPoints: 20,
      met: lowCompetition,
      reason: lowCompetition
        ? `${input.commentCount} comment(s) — minimal crowding`
        : `${input.commentCount} comments — active discussion`,
    },
    {
      key: "repo_health",
      label: "CONTRIBUTING.md & active commits",
      points: healthyRepo ? 15 : 0,
      maxPoints: 15,
      met: healthyRepo,
      reason: healthyRepo
        ? `CONTRIBUTING.md present & ${input.repoRecentCommits14d} commits in 14d`
        : !input.hasContributingMd
          ? "Missing CONTRIBUTING.md guide"
          : "No recent commits in the past 14 days",
    },
    {
      key: "structured_hints",
      label: "Structured hints / file pointers",
      points: hasStructuredHints ? 15 : 0,
      maxPoints: 15,
      met: hasStructuredHints,
      reason:
        mentionedFiles.length > 0
          ? `Mentions ${mentionedFiles.slice(0, 2).join(", ")}`
          : hasStructuredHints
            ? "Includes reproduction steps or code snippets"
            : "Lacks explicit file paths or reproduction template",
    },
    {
      key: "recency",
      label: "Updated within 30 days",
      points: recentlyUpdated ? 15 : 0,
      maxPoints: 15,
      met: recentlyUpdated,
      reason: recentlyUpdated
        ? `Updated ${Math.floor(daysSinceUpdate)}d ago`
        : `Stale (${Math.floor(daysSinceUpdate)}d since last update)`,
    },
    {
      key: "helpful_bonus",
      label: "Helpful starter cues (bonus)",
      points: hasHelpfulBonus ? 10 : 0,
      maxPoints: 10,
      met: hasHelpfulBonus,
      reason: hasHelpfulLabel
        ? "Tagged with beginner/help-wanted label"
        : hasHelpfulCopy
          ? "Maintainer copy welcomes new contributors"
          : "No static starter label (still valid via dynamic signals)",
    },
  ];

  const beginnerScore = breakdown.reduce((sum, item) => sum + item.points, 0);

  return {
    beginnerScore,
    breakdown,
    hasStructuredHints,
    mentionedFiles,
    estimatedScope: estimateScope(input.title, input.body),
    issueType: classifyIssueType(input.title, input.body, input.labels),
  };
}

export const DEFAULT_ISSUE_FILTERS: IssueFilters = {
  search: "",
  minScore: 45,
  unassignedOnly: true,
  noLinkedPrOnly: true,
  maxDaysSinceUpdate: 45,
  commentBucket: "all",
  scope: "all",
  issueType: "all",
  language: "all",
  topic: "all",
  minOrgYears: 0,
  hasContributingOnly: false,
  bookmarkedOnly: false,
  sortBy: "score",
};

/**
 * Applies multi-dimensional dynamic filters & sorting to radar issues.
 */
export function filterAndSortIssues(
  issues: RadarIssue[],
  filters: IssueFilters,
  bookmarkedIds: Set<string> = new Set(),
  referenceDate: Date = new Date()
): RadarIssue[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = issues.filter((issue) => {
    if (issue.beginner_score < filters.minScore) return false;
    if (filters.unassignedOnly && issue.is_assigned) return false;
    if (filters.noLinkedPrOnly && issue.has_linked_pr) return false;
    if (filters.hasContributingOnly && !issue.has_contributing_md) return false;
    if (filters.bookmarkedOnly && !bookmarkedIds.has(issue.id)) return false;
    if (issue.org_total_years < filters.minOrgYears) return false;

    if (filters.maxDaysSinceUpdate !== null) {
      const updatedMs = new Date(issue.issue_updated_at).getTime();
      const days =
        (referenceDate.getTime() - updatedMs) / (1000 * 60 * 60 * 24);
      if (days > filters.maxDaysSinceUpdate) return false;
    }

    if (filters.commentBucket === "0" && issue.comment_count !== 0) {
      return false;
    }
    if (
      filters.commentBucket === "1-2" &&
      (issue.comment_count < 1 || issue.comment_count > 2)
    ) {
      return false;
    }
    if (
      filters.commentBucket === "3-5" &&
      (issue.comment_count < 3 || issue.comment_count > 5)
    ) {
      return false;
    }

    if (filters.scope !== "all" && issue.estimated_scope !== filters.scope) {
      return false;
    }
    if (filters.issueType !== "all" && issue.issue_type !== filters.issueType) {
      return false;
    }

    if (
      filters.language !== "all" &&
      !issue.languages.some(
        (lang) => lang.toLowerCase() === filters.language.toLowerCase()
      )
    ) {
      return false;
    }

    if (
      filters.topic !== "all" &&
      !issue.topics.some(
        (topic) => topic.toLowerCase() === filters.topic.toLowerCase()
      )
    ) {
      return false;
    }

    if (query) {
      const haystack = [
        issue.title,
        issue.body_preview,
        issue.org_name,
        issue.repo_name,
        ...issue.languages,
        ...issue.topics,
        ...issue.mentioned_files,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    switch (filters.sortBy) {
      case "updated":
        return (
          new Date(b.issue_updated_at).getTime() -
          new Date(a.issue_updated_at).getTime()
        );
      case "comments":
        return a.comment_count - b.comment_count || b.beginner_score - a.beginner_score;
      case "org_streak":
        return (
          b.org_returning_streak - a.org_returning_streak ||
          b.beginner_score - a.beginner_score
        );
      case "score":
      default:
        return (
          b.beginner_score - a.beginner_score ||
          new Date(b.issue_updated_at).getTime() -
            new Date(a.issue_updated_at).getTime()
        );
    }
  });
}
