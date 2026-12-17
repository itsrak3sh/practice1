import seedData from "@/data/seed.json";
import { computeBeginnerScore } from "@/lib/scoring";
import { createClient } from "@supabase/supabase-js";
import type {
  EarlySignalOrg,
  FirstTimerOrgRank,
  GsocDataset,
  OrgHistoryEntry,
  Organization,
  OrganizationWithHistory,
  RadarIssue,
  TechTrendSummary,
  TrendSnapshot,
} from "@/types/gsoc";

function hydrateIssues(
  rawIssues: RadarIssue[],
  orgsById: Map<string, Organization>
): RadarIssue[] {
  return rawIssues.map((issue) => {
    const org = orgsById.get(issue.org_id);
    const computed = computeBeginnerScore({
      title: issue.title,
      body: issue.body_preview,
      labels: issue.labels,
      isAssigned: issue.is_assigned,
      hasLinkedPr: issue.has_linked_pr,
      commentCount: issue.comment_count,
      hasContributingMd: issue.has_contributing_md,
      repoRecentCommits14d: issue.repo_recent_commits_14d,
      issueUpdatedAt: issue.issue_updated_at,
    });

    return {
      ...issue,
      org_name: org?.name ?? issue.org_name,
      org_total_years: org?.total_years ?? issue.org_total_years,
      org_returning_streak: org?.returning_streak ?? issue.org_returning_streak,
      org_median_response_hours:
        org?.median_response_hours ?? issue.org_median_response_hours,
      beginner_score:
        issue.score_breakdown && issue.score_breakdown.length > 0
          ? issue.beginner_score
          : computed.beginnerScore,
      score_breakdown:
        issue.score_breakdown && issue.score_breakdown.length > 0
          ? issue.score_breakdown
          : computed.breakdown,
      has_structured_hints:
        issue.has_structured_hints ?? computed.hasStructuredHints,
      mentioned_files:
        issue.mentioned_files && issue.mentioned_files.length > 0
          ? issue.mentioned_files
          : computed.mentionedFiles,
      estimated_scope: issue.estimated_scope || computed.estimatedScope,
      issue_type: issue.issue_type || computed.issueType,
    };
  });
}

function getSeedDataset(): GsocDataset {
  const raw = seedData as unknown as GsocDataset;
  const orgsById = new Map(raw.organizations.map((o) => [o.id, o]));
  return {
    source: "seed",
    generated_at: raw.generated_at,
    organizations: raw.organizations,
    org_history: raw.org_history,
    issues: hydrateIssues(raw.issues, orgsById),
    trends_snapshot: raw.trends_snapshot,
  };
}

/**
 * Loads dataset from Supabase when NEXT_PUBLIC_SUPABASE_URL & ANON_KEY are set;
 * automatically falls back to local seed data if unconfigured or empty.
 */
export async function getDataset(): Promise<GsocDataset> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return getSeedDataset();
  }

  try {
    const supabase = createClient(url, anonKey);
    const [orgsRes, historyRes, issuesRes, trendsRes] = await Promise.all([
      supabase.from("organizations").select("*").order("total_years", { ascending: false }),
      supabase.from("org_history").select("*").order("year", { ascending: true }),
      supabase.from("issues").select("*").order("beginner_score", { ascending: false }),
      supabase.from("trends_snapshot").select("*").order("year", { ascending: true }),
    ]);

    if (
      orgsRes.error ||
      historyRes.error ||
      issuesRes.error ||
      trendsRes.error ||
      !orgsRes.data?.length
    ) {
      return getSeedDataset();
    }

    const organizations = orgsRes.data as Organization[];
    const orgsById = new Map(organizations.map((o) => [o.id, o]));

    return {
      source: "supabase",
      generated_at: new Date().toISOString(),
      organizations,
      org_history: (historyRes.data ?? []) as OrgHistoryEntry[],
      issues: hydrateIssues((issuesRes.data ?? []) as RadarIssue[], orgsById),
      trends_snapshot: (trendsRes.data ?? []) as TrendSnapshot[],
    };
  } catch {
    return getSeedDataset();
  }
}

export async function getOrganizationsWithHistory(): Promise<{
  source: "supabase" | "seed";
  orgs: OrganizationWithHistory[];
}> {
  const dataset = await getDataset();
  const historyByOrg = new Map<string, OrgHistoryEntry[]>();
  for (const row of dataset.org_history) {
    const list = historyByOrg.get(row.org_id) ?? [];
    list.push(row);
    historyByOrg.set(row.org_id, list);
  }

  const issuesByOrg = new Map<string, RadarIssue[]>();
  for (const issue of dataset.issues) {
    const list = issuesByOrg.get(issue.org_id) ?? [];
    list.push(issue);
    issuesByOrg.set(issue.org_id, list);
  }

  const orgs: OrganizationWithHistory[] = dataset.organizations.map((org) => {
    const history = (historyByOrg.get(org.id) ?? []).sort(
      (a, b) => a.year - b.year
    );
    const orgIssues = issuesByOrg.get(org.id) ?? [];
    const avgScore = orgIssues.length
      ? Math.round(
          orgIssues.reduce((sum, i) => sum + i.beginner_score, 0) /
            orgIssues.length
        )
      : 0;

    return {
      ...org,
      history,
      open_issue_count: orgIssues.length,
      avg_beginner_score: avgScore,
    };
  });

  return { source: dataset.source, orgs };
}

export async function getOrganizationBySlug(slug: string): Promise<{
  source: "supabase" | "seed";
  org: OrganizationWithHistory;
  issues: RadarIssue[];
} | null> {
  const dataset = await getDataset();
  const org = dataset.organizations.find((o) => o.id === slug);
  if (!org) return null;

  const history = dataset.org_history
    .filter((h) => h.org_id === slug)
    .sort((a, b) => a.year - b.year);
  const issues = dataset.issues
    .filter((i) => i.org_id === slug)
    .sort((a, b) => b.beginner_score - a.beginner_score);

  const avgScore = issues.length
    ? Math.round(
        issues.reduce((sum, i) => sum + i.beginner_score, 0) / issues.length
      )
    : 0;

  return {
    source: dataset.source,
    org: {
      ...org,
      history,
      open_issue_count: issues.length,
      avg_beginner_score: avgScore,
    },
    issues,
  };
}

export async function getTrendsAnalytics(): Promise<{
  source: "supabase" | "seed";
  generatedAt: string;
  evergreenOrgs: OrganizationWithHistory[];
  techTrends: TechTrendSummary[];
  earlySignals: EarlySignalOrg[];
  firstTimerRanks: FirstTimerOrgRank[];
  yearlyOrgCounts: { year: number; orgs: number; projects: number }[];
}> {
  const [{ orgs }, dataset] = await Promise.all([
    getOrganizationsWithHistory(),
    getDataset(),
  ]);

  const evergreenOrgs = orgs
    .filter((o) => o.total_years >= 10)
    .sort((a, b) => b.total_years - a.total_years || b.returning_streak - a.returning_streak);

  const byTag = new Map<string, TrendSnapshot[]>();
  for (const row of dataset.trends_snapshot) {
    const list = byTag.get(row.tech_tag) ?? [];
    list.push(row);
    byTag.set(row.tech_tag, list);
  }

  const years = Array.from(
    new Set(dataset.trends_snapshot.map((t) => t.year))
  ).sort((a, b) => a - b);
  const latestYear = years[years.length - 1] ?? 2026;
  const previousYear = years[years.length - 2] ?? latestYear - 1;

  const techTrends: TechTrendSummary[] = Array.from(byTag.entries())
    .map(([tech_tag, rows]) => {
      const sorted = rows.sort((a, b) => a.year - b.year);
      const curr = sorted.find((r) => r.year === latestYear);
      const prev = sorted.find((r) => r.year === previousYear);
      const current_orgs = curr?.org_count ?? 0;
      const previous_orgs = prev?.org_count ?? 0;
      const growth_pct =
        curr?.growth_pct ??
        (previous_orgs > 0
          ? Number(
              (((current_orgs - previous_orgs) / previous_orgs) * 100).toFixed(1)
            )
          : 0);

      return {
        tech_tag,
        current_orgs,
        previous_orgs,
        growth_pct,
        total_projects: sorted.reduce((s, r) => s + r.project_count, 0),
        series: sorted.map((r) => ({
          year: r.year,
          org_count: r.org_count,
          project_count: r.project_count,
        })),
      };
    })
    .sort((a, b) => b.growth_pct - a.growth_pct || b.current_orgs - a.current_orgs);

  const issuesByOrg = new Map<string, RadarIssue[]>();
  for (const issue of dataset.issues) {
    const list = issuesByOrg.get(issue.org_id) ?? [];
    list.push(issue);
    issuesByOrg.set(issue.org_id, list);
  }

  const earlySignals: EarlySignalOrg[] = dataset.organizations
    .map((org) => ({
      org_id: org.id,
      org_name: org.name,
      github_org: org.github_org,
      recent_commits_14d: org.recent_commits_14d,
      open_beginner_issues: (issuesByOrg.get(org.id) ?? []).filter(
        (i) => !i.is_assigned && !i.has_linked_pr && i.beginner_score >= 65
      ).length,
      returning_streak: org.returning_streak,
      primary_languages: org.primary_languages,
    }))
    .sort((a, b) => b.recent_commits_14d - a.recent_commits_14d);

  const firstTimerRanks: FirstTimerOrgRank[] = dataset.organizations
    .map((org) => {
      const orgIssues = issuesByOrg.get(org.id) ?? [];
      const lowComp = orgIssues.filter(
        (i) => !i.is_assigned && !i.has_linked_pr && i.comment_count <= 2
      );
      const avgScore = orgIssues.length
        ? Math.round(
            orgIssues.reduce((s, i) => s + i.beginner_score, 0) /
              orgIssues.length
          )
        : 0;
      return {
        org_id: org.id,
        org_name: org.name,
        median_response_hours: org.median_response_hours,
        unassigned_low_comp_issues: lowComp.length,
        avg_beginner_score: avgScore,
        has_contributing_md: org.has_contributing_md,
        total_years: org.total_years,
      };
    })
    .sort(
      (a, b) =>
        a.median_response_hours - b.median_response_hours ||
        b.unassigned_low_comp_issues - a.unassigned_low_comp_issues
    );

  const yearlyMap = new Map<number, { orgs: Set<string>; projects: number }>();
  for (const row of dataset.org_history) {
    const entry = yearlyMap.get(row.year) ?? { orgs: new Set(), projects: 0 };
    entry.orgs.add(row.org_id);
    entry.projects += row.projects_accepted;
    yearlyMap.set(row.year, entry);
  }

  const yearlyOrgCounts = Array.from(yearlyMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([year, val]) => ({
      year,
      orgs: val.orgs.size,
      projects: val.projects,
    }));

  return {
    source: dataset.source,
    generatedAt: dataset.generated_at,
    evergreenOrgs,
    techTrends,
    earlySignals,
    firstTimerRanks,
    yearlyOrgCounts,
  };
}
