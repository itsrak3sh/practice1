export type ScopeSize = "micro" | "small" | "medium";

export type IssueType = "docs" | "typo" | "test" | "bug" | "feature";

export type CommentBucket = "all" | "0" | "1-2" | "3-5";

export type SortOption = "score" | "updated" | "comments" | "org_streak";

export interface ScoreBreakdownItem {
  key:
    | "availability"
    | "competition"
    | "repo_health"
    | "structured_hints"
    | "recency"
    | "helpful_bonus";
  label: string;
  points: number;
  maxPoints: number;
  met: boolean;
  reason: string;
}

export interface Organization {
  id: string;
  name: string;
  github_org: string | null;
  website_url: string;
  irc_or_chat_url: string;
  description: string;
  first_year: number;
  last_year: number;
  total_years: number;
  returning_streak: number;
  primary_languages: string[];
  categories: string[];
  has_contributing_md: boolean;
  median_response_hours: number;
  recent_commits_14d: number;
}

export interface OrgHistoryEntry {
  id?: string;
  org_id: string;
  year: number;
  projects_accepted: number;
  tech_tags: string[];
  topics: string[];
  archive_url: string;
}

export interface OrganizationWithHistory extends Organization {
  history: OrgHistoryEntry[];
  open_issue_count: number;
  avg_beginner_score: number;
}

export interface RadarIssue {
  id: string;
  org_id: string;
  org_name: string;
  org_total_years: number;
  org_returning_streak: number;
  org_median_response_hours: number;
  repo_name: string;
  issue_number: number;
  title: string;
  url: string;
  body_preview: string;
  languages: string[];
  topics: string[];
  labels: string[];
  comment_count: number;
  participant_count: number;
  is_assigned: boolean;
  has_linked_pr: boolean;
  has_contributing_md: boolean;
  repo_recent_commits_14d: number;
  beginner_score: number;
  score_breakdown: ScoreBreakdownItem[];
  estimated_scope: ScopeSize;
  issue_type: IssueType;
  has_structured_hints: boolean;
  mentioned_files: string[];
  issue_created_at: string;
  issue_updated_at: string;
}

export interface TrendSnapshot {
  year: number;
  tech_tag: string;
  org_count: number;
  project_count: number;
  growth_pct: number;
}

export interface TechTrendSummary {
  tech_tag: string;
  current_orgs: number;
  previous_orgs: number;
  growth_pct: number;
  total_projects: number;
  series: { year: number; org_count: number; project_count: number }[];
}

export interface EarlySignalOrg {
  org_id: string;
  org_name: string;
  github_org: string | null;
  recent_commits_14d: number;
  open_beginner_issues: number;
  returning_streak: number;
  primary_languages: string[];
}

export interface FirstTimerOrgRank {
  org_id: string;
  org_name: string;
  median_response_hours: number;
  unassigned_low_comp_issues: number;
  avg_beginner_score: number;
  has_contributing_md: boolean;
  total_years: number;
}

export interface IssueFilters {
  search: string;
  minScore: number;
  unassignedOnly: boolean;
  noLinkedPrOnly: boolean;
  maxDaysSinceUpdate: number | null;
  commentBucket: CommentBucket;
  scope: ScopeSize | "all";
  issueType: IssueType | "all";
  language: string;
  topic: string;
  minOrgYears: number;
  hasContributingOnly: boolean;
  bookmarkedOnly: boolean;
  sortBy: SortOption;
}

export interface SavedPreset {
  id: string;
  name: string;
  filters: IssueFilters;
  createdAt: string;
}

export interface GsocDataset {
  source: "supabase" | "seed";
  generated_at: string;
  organizations: Organization[];
  org_history: OrgHistoryEntry[];
  issues: RadarIssue[];
  trends_snapshot: TrendSnapshot[];
}
