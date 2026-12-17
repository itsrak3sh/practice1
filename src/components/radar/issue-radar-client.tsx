"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_ISSUE_FILTERS,
  filterAndSortIssues,
} from "@/lib/scoring";
import { useLocalStorage } from "@/lib/use-local-storage";
import { cn, formatRelativeDays, getScoreTone } from "@/lib/utils";
import type {
  CommentBucket,
  IssueFilters,
  IssueType,
  RadarIssue,
  SavedPreset,
  ScopeSize,
  SortOption,
} from "@/types/gsoc";
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileCode2,
  Filter,
  GitPullRequest,
  MessageSquare,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

interface IssueRadarClientProps {
  issues: RadarIssue[];
  source: "supabase" | "seed";
  generatedAt: string;
  orgCount: number;
}

const STATIC_BEGINNER_LABELS = new Set([
  "good first issue",
  "good-first-issue",
  "first-timers-only",
  "beginner",
  "beginner-friendly",
]);

export function IssueRadarClient({
  issues,
  source,
  generatedAt,
  orgCount,
}: IssueRadarClientProps) {
  const [filters, setFilters] = useState<IssueFilters>(DEFAULT_ISSUE_FILTERS);
  const [bookmarks, setBookmarks] = useLocalStorage<string[]>(
    "gsoc_radar_bookmarks",
    []
  );
  const [presets, setPresets] = useLocalStorage<SavedPreset[]>(
    "gsoc_radar_presets",
    []
  );
  const [presetName, setPresetName] = useState("");
  const [expandedScores, setExpandedScores] = useState<Record<string, boolean>>(
    {}
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const bookmarkedSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const availableLanguages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const issue of issues) {
      for (const lang of issue.languages) {
        counts.set(lang, (counts.get(lang) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([lang]) => lang);
  }, [issues]);

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const issue of issues) {
      for (const topic of issue.topics) set.add(topic);
    }
    return Array.from(set).sort();
  }, [issues]);

  const filteredIssues = useMemo(
    () => filterAndSortIssues(issues, filters, bookmarkedSet),
    [issues, filters, bookmarkedSet]
  );

  const unlabeledGemsCount = useMemo(
    () =>
      filteredIssues.filter(
        (issue) =>
          issue.beginner_score >= 70 &&
          !issue.labels.some((l) => STATIC_BEGINNER_LABELS.has(l.toLowerCase()))
      ).length,
    [filteredIssues]
  );

  function toggleBookmark(id: string) {
    setBookmarks((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSavePreset() {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    const next: SavedPreset = {
      id: `${Date.now()}`,
      name: trimmed,
      filters,
      createdAt: new Date().toISOString(),
    };
    setPresets((prev) => [next, ...prev.slice(0, 5)]);
    setPresetName("");
  }

  function updateFilter<K extends keyof IssueFilters>(
    key: K,
    value: IssueFilters[K]
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">Dynamic Signal Radar</Badge>
            <Badge variant="secondary">
              {source === "supabase" ? "Live Supabase DB" : "Local Seed Snapshot"}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Synced {formatRelativeDays(generatedAt)}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Beginner-Friendly Issue Radar
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Filters real open issues across {orgCount} GSoC organizations by{" "}
            <span className="font-medium text-foreground">
              availability, low comment competition, repo health, and file hints
            </span>{" "}
            — never relying on static{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              good first issue
            </code>{" "}
            labels alone.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:min-w-[300px]">
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Matching</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums">
              {filteredIssues.length}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Unlabeled Gems</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-emerald-500">
              {unlabeledGemsCount}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Bookmarked</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums">
              {bookmarks.length}
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Mobile filter toggle */}
        <div className="flex items-center justify-between lg:hidden">
          <Button
            variant="outline"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <Filter className="h-4 w-4" />
            {mobileFiltersOpen ? "Hide Filters" : "Show Dynamic Filters"}
          </Button>
          <span className="text-xs text-muted-foreground">
            {filteredIssues.length} results
          </span>
        </div>

        {/* Filter Sidebar */}
        <aside
          className={cn(
            "space-y-4 lg:col-span-4 xl:col-span-3",
            mobileFiltersOpen ? "block" : "hidden lg:block"
          )}
        >
          <Card>
            <CardContent className="space-y-5 p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Filter className="h-4 w-4 text-emerald-500" />
                  Dynamic Filters
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilters(DEFAULT_ISSUE_FILTERS)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search title, repo, file path..."
                  value={filters.search}
                  onChange={(e) => updateFilter("search", e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Min Score */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Min Beginner Score</span>
                  <span className="font-mono font-semibold text-emerald-500">
                    {filters.minScore}/100
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={95}
                  step={5}
                  value={filters.minScore}
                  onChange={(e) =>
                    updateFilter("minScore", Number(e.target.value))
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              {/* Availability Toggles */}
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Availability & Health
                </div>
                {(
                  [
                    ["unassignedOnly", "Unassigned issues only"],
                    ["noLinkedPrOnly", "No linked open PRs"],
                    ["hasContributingOnly", "Has CONTRIBUTING.md"],
                    ["bookmarkedOnly", "Bookmarked only"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={filters[key]}
                      onChange={(e) => updateFilter(key, e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                  </label>
                ))}
              </div>

              {/* Comment Competition */}
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Comment Competition
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["all", "0", "1-2", "3-5"] as CommentBucket[]).map(
                    (bucket) => (
                      <button
                        key={bucket}
                        type="button"
                        onClick={() => updateFilter("commentBucket", bucket)}
                        className={cn(
                          "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                          filters.commentBucket === bucket
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                            : "border-border hover:bg-muted"
                        )}
                      >
                        {bucket === "all" ? "Any" : bucket}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Scope & Type */}
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Scope</span>
                  <select
                    value={filters.scope}
                    onChange={(e) =>
                      updateFilter("scope", e.target.value as ScopeSize | "all")
                    }
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                  >
                    <option value="all">All scopes</option>
                    <option value="micro">Micro</option>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Type</span>
                  <select
                    value={filters.issueType}
                    onChange={(e) =>
                      updateFilter(
                        "issueType",
                        e.target.value as IssueType | "all"
                      )
                    }
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                  >
                    <option value="all">All types</option>
                    <option value="bug">Bug</option>
                    <option value="test">Test</option>
                    <option value="docs">Docs</option>
                    <option value="typo">Typo</option>
                    <option value="feature">Feature</option>
                  </select>
                </label>
              </div>

              {/* Language & Topic */}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">
                    Language
                  </span>
                  <select
                    value={filters.language}
                    onChange={(e) => updateFilter("language", e.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                  >
                    <option value="all">All languages</option>
                    {availableLanguages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Topic</span>
                  <select
                    value={filters.topic}
                    onChange={(e) => updateFilter("topic", e.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                  >
                    <option value="all">All topics</option>
                    {availableTopics.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Freshness & Org Streak */}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">
                    Updated within
                  </span>
                  <select
                    value={filters.maxDaysSinceUpdate ?? "any"}
                    onChange={(e) =>
                      updateFilter(
                        "maxDaysSinceUpdate",
                        e.target.value === "any" ? null : Number(e.target.value)
                      )
                    }
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                  >
                    <option value="any">Any time</option>
                    <option value="7">7 days</option>
                    <option value="14">14 days</option>
                    <option value="30">30 days</option>
                    <option value="45">45 days</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">
                    Org GSoC Years
                  </span>
                  <select
                    value={filters.minOrgYears}
                    onChange={(e) =>
                      updateFilter("minOrgYears", Number(e.target.value))
                    }
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
                  >
                    <option value={0}>Any history</option>
                    <option value={5}>5+ years</option>
                    <option value={10}>10+ (Evergreen)</option>
                    <option value={15}>15+ years</option>
                  </select>
                </label>
              </div>

              {/* Saved Filter Presets */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Saved Presets
                </div>
                <div className="flex gap-1.5">
                  <Input
                    placeholder="Preset name (e.g. Python Tests)"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleSavePreset}
                    disabled={!presetName.trim()}
                  >
                    <Save className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {presets.length > 0 && (
                  <div className="space-y-1.5">
                    {presets.map((preset) => (
                      <div
                        key={preset.id}
                        className="flex items-center justify-between rounded-lg border border-border px-2.5 py-1.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setFilters(preset.filters)}
                          className="truncate text-left font-medium hover:text-emerald-500 cursor-pointer"
                        >
                          {preset.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete preset ${preset.name}`}
                          onClick={() =>
                            setPresets((prev) =>
                              prev.filter((p) => p.id !== preset.id)
                            )
                          }
                          className="text-muted-foreground hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Results Feed */}
        <div className="space-y-4 lg:col-span-8 xl:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <span className="text-sm text-muted-foreground">
              Showing{" "}
              <strong className="text-foreground">
                {filteredIssues.length}
              </strong>{" "}
              of {issues.length} indexed issues
            </span>
            <label className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Sort by</span>
              <select
                value={filters.sortBy}
                onChange={(e) =>
                  updateFilter("sortBy", e.target.value as SortOption)
                }
                className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
              >
                <option value="score">Beginner Score (High → Low)</option>
                <option value="updated">Recently Updated</option>
                <option value="comments">Lowest Competition</option>
                <option value="org_streak">Longest Org Streak</option>
              </select>
            </label>
          </div>

          {filteredIssues.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="text-sm font-medium">
                  No issues match your current dynamic filters.
                </p>
                <p className="max-w-md text-xs text-muted-foreground">
                  Try lowering the minimum beginner score or widening the update
                  freshness window.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFilters(DEFAULT_ISSUE_FILTERS)}
                >
                  Reset Filters
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredIssues.map((issue) => {
                const tone = getScoreTone(issue.beginner_score);
                const isBookmarked = bookmarkedSet.has(issue.id);
                const hasStaticBeginnerLabel = issue.labels.some((l) =>
                  STATIC_BEGINNER_LABELS.has(l.toLowerCase())
                );
                const breakdownOpen = Boolean(expandedScores[issue.id]);

                return (
                  <Card
                    key={issue.id}
                    className="transition-colors hover:border-emerald-500/40"
                  >
                    <CardContent className="space-y-3 p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <Link
                              href={`/orgs/${issue.org_id}`}
                              className="font-semibold text-foreground hover:text-emerald-500"
                            >
                              {issue.org_name}
                            </Link>
                            <span>·</span>
                            <span className="font-mono">
                              {issue.repo_name}#{issue.issue_number}
                            </span>
                            <Badge variant="outline">
                              {issue.org_total_years}y in GSoC
                            </Badge>
                            {!hasStaticBeginnerLabel &&
                              issue.beginner_score >= 70 && (
                                <Badge variant="success">
                                  <Sparkles className="h-3 w-3" />
                                  Unlabeled Gem
                                </Badge>
                              )}
                          </div>

                          <a
                            href={issue.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-start gap-1.5 text-base font-semibold leading-snug hover:text-emerald-500"
                          >
                            <span>{issue.title}</span>
                            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 opacity-60" />
                          </a>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedScores((prev) => ({
                                ...prev,
                                [issue.id]: !prev[issue.id],
                              }))
                            }
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums cursor-pointer",
                              tone.badgeClass
                            )}
                          >
                            <span>{issue.beginner_score}/100</span>
                            <span className="hidden sm:inline">
                              · {tone.label}
                            </span>
                            {breakdownOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <Button
                            variant="outline"
                            size="icon"
                            aria-label="Bookmark issue"
                            onClick={() => toggleBookmark(issue.id)}
                          >
                            <Bookmark
                              className={cn(
                                "h-4 w-4",
                                isBookmarked &&
                                  "fill-emerald-500 text-emerald-500"
                              )}
                            />
                          </Button>
                        </div>
                      </div>

                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {issue.body_preview}
                      </p>

                      {/* Dynamic Metadata Chips */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {issue.languages.map((lang) => (
                          <Badge key={lang} variant="info">
                            {lang}
                          </Badge>
                        ))}
                        <Badge variant="secondary">
                          scope: {issue.estimated_scope}
                        </Badge>
                        <Badge variant="secondary">
                          type: {issue.issue_type}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <MessageSquare className="h-3.5 w-3.5" />
                          {issue.comment_count} comments
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />
                          updated {formatRelativeDays(issue.issue_updated_at)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <GitPullRequest className="h-3.5 w-3.5" />
                          {issue.has_linked_pr ? "PR linked" : "No open PR"}
                        </span>
                      </div>

                      {issue.mentioned_files.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <FileCode2 className="h-3.5 w-3.5 text-emerald-500" />
                          <span className="text-muted-foreground">
                            Entry points:
                          </span>
                          {issue.mentioned_files.map((file) => (
                            <code
                              key={file}
                              className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]"
                            >
                              {file}
                            </code>
                          ))}
                        </div>
                      )}

                      {breakdownOpen && (
                        <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/40 p-3 sm:grid-cols-2">
                          {issue.score_breakdown.map((item) => (
                            <div
                              key={item.key}
                              className="flex items-start gap-2 text-xs"
                            >
                              {item.met ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                              ) : (
                                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              )}
                              <div>
                                <div className="font-medium">
                                  {item.label}{" "}
                                  <span className="font-mono text-muted-foreground">
                                    (+{item.points}/{item.maxPoints})
                                  </span>
                                </div>
                                <div className="text-muted-foreground">
                                  {item.reason}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
