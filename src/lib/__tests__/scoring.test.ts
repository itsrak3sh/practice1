import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_ISSUE_FILTERS,
  computeBeginnerScore,
  detectStructuredHints,
  filterAndSortIssues,
} from "../scoring.ts";
import type { RadarIssue } from "../../types/gsoc.ts";

const NOW = new Date("2026-12-17T12:00:00Z");

test("computeBeginnerScore gives 90 without any static labels when dynamic signals match", () => {
  const result = computeBeginnerScore(
    {
      title: "Fix type hint mismatch in parser module",
      body: "Steps to reproduce:\n1. Open src/parser/tokenizer.py\nExpected behavior: returns TokenList",
      labels: [],
      isAssigned: false,
      hasLinkedPr: false,
      commentCount: 1,
      hasContributingMd: true,
      repoRecentCommits14d: 24,
      issueUpdatedAt: "2026-12-10T12:00:00Z",
    },
    NOW
  );

  assert.equal(result.beginnerScore, 90);
  assert.equal(result.hasStructuredHints, true);
  assert.ok(result.mentionedFiles.includes("src/parser/tokenizer.py"));
  assert.equal(result.issueType, "bug");
});

test("computeBeginnerScore penalizes assigned issues, linked PRs, and high competition", () => {
  const result = computeBeginnerScore(
    {
      title: "Major architecture rewrite for scheduler",
      body: "Needs overhaul",
      labels: ["good first issue"],
      isAssigned: true,
      hasLinkedPr: true,
      commentCount: 9,
      hasContributingMd: false,
      repoRecentCommits14d: 0,
      issueUpdatedAt: "2026-08-01T12:00:00Z",
    },
    NOW
  );

  assert.equal(result.beginnerScore, 10);
  assert.equal(result.estimatedScope, "medium");
});

test("detectStructuredHints finds file paths and function hints", () => {
  const hints = detectStructuredHints(
    "Check `resolveDependencies()` inside packages/core/graph.ts for details."
  );
  assert.equal(hints.hasStructuredHints, true);
  assert.deepEqual(hints.mentionedFiles, ["packages/core/graph.ts"]);
});

test("filterAndSortIssues filters dynamically by comment bucket, language, and availability", () => {
  const sample: RadarIssue[] = [
    {
      id: "1",
      org_id: "sympy",
      org_name: "SymPy",
      org_total_years: 17,
      org_returning_streak: 17,
      org_median_response_hours: 6,
      repo_name: "sympy/sympy",
      issue_number: 101,
      title: "Add unit test for matrix inverse",
      url: "https://github.com/sympy/sympy/issues/101",
      body_preview: "See sympy/matrices/dense.py",
      languages: ["Python"],
      topics: ["Science"],
      labels: [],
      comment_count: 1,
      participant_count: 1,
      is_assigned: false,
      has_linked_pr: false,
      has_contributing_md: true,
      repo_recent_commits_14d: 40,
      beginner_score: 90,
      score_breakdown: [],
      estimated_scope: "small",
      issue_type: "test",
      has_structured_hints: true,
      mentioned_files: ["sympy/matrices/dense.py"],
      issue_created_at: "2026-12-01T00:00:00Z",
      issue_updated_at: "2026-12-15T00:00:00Z",
    },
    {
      id: "2",
      org_id: "llvm",
      org_name: "LLVM",
      org_total_years: 17,
      org_returning_streak: 17,
      org_median_response_hours: 14,
      repo_name: "llvm/llvm-project",
      issue_number: 202,
      title: "Refactor pass manager",
      url: "https://github.com/llvm/llvm-project/issues/202",
      body_preview: "Large change",
      languages: ["C++"],
      topics: ["Compilers"],
      labels: ["good first issue"],
      comment_count: 4,
      participant_count: 3,
      is_assigned: false,
      has_linked_pr: true,
      has_contributing_md: true,
      repo_recent_commits_14d: 120,
      beginner_score: 45,
      score_breakdown: [],
      estimated_scope: "medium",
      issue_type: "feature",
      has_structured_hints: false,
      mentioned_files: [],
      issue_created_at: "2026-12-01T00:00:00Z",
      issue_updated_at: "2026-12-14T00:00:00Z",
    },
  ];

  const filtered = filterAndSortIssues(
    sample,
    {
      ...DEFAULT_ISSUE_FILTERS,
      language: "Python",
      commentBucket: "1-2",
    },
    new Set(),
    NOW
  );

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "1");
});
