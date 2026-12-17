"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  EarlySignalOrg,
  FirstTimerOrgRank,
  OrganizationWithHistory,
  TechTrendSummary,
} from "@/types/gsoc";
import {
  Activity,
  Award,
  Clock,
  Flame,
  TrendingUp,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const LINE_COLORS = [
  "#10b981",
  "#38bdf8",
  "#f59e0b",
  "#a855f7",
  "#f43f5e",
  "#14b8a6",
];

interface TrendsDashboardClientProps {
  source: "supabase" | "seed";
  evergreenOrgs: OrganizationWithHistory[];
  techTrends: TechTrendSummary[];
  earlySignals: EarlySignalOrg[];
  firstTimerRanks: FirstTimerOrgRank[];
  yearlyOrgCounts: { year: number; orgs: number; projects: number }[];
}

export function TrendsDashboardClient({
  source,
  evergreenOrgs,
  techTrends,
  earlySignals,
  firstTimerRanks,
  yearlyOrgCounts,
}: TrendsDashboardClientProps) {
  const topTags = useMemo(
    () => techTrends.slice(0, 6).map((t) => t.tech_tag),
    [techTrends]
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(topTags.slice(0, 5));

  const techChartData = useMemo(() => {
    const years = Array.from({ length: 17 }, (_, i) => 2010 + i);
    return years.map((year) => {
      const point: Record<string, number | string> = { year: String(year) };
      for (const tag of selectedTags) {
        const summary = techTrends.find((t) => t.tech_tag === tag);
        const match = summary?.series.find((s) => s.year === year);
        point[tag] = match?.org_count ?? 0;
      }
      return point;
    });
  }, [selectedTags, techTrends]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.length > 1
          ? prev.filter((t) => t !== tag)
          : prev
        : [...prev, tag].slice(0, 6)
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">2010–Present Analytics</Badge>
          <Badge variant="secondary">
            {source === "supabase" ? "Live Supabase DB" : "Local Seed Snapshot"}
          </Badge>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          GSoC Trends & Early-Signal Radar
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Analyze 16+ years of returning organization reliability, rising tech
          stacks, early October–January commit surges, and maintainer
          responsiveness.
        </p>
      </section>

      {/* Top Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Tech Stack Adoption Over Time */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              Tech Stack Adoption (2010–2026)
            </CardTitle>
            <CardDescription>
              Toggle tags to compare organization adoption trajectories.
            </CardDescription>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {techTrends.slice(0, 10).map((t) => {
                const active = selectedTags.includes(t.tech_tag);
                return (
                  <button
                    key={t.tech_tag}
                    type="button"
                    onClick={() => toggleTag(t.tech_tag)}
                    className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                        : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {t.tech_tag}
                  </button>
                );
              })}
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={techChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                  <XAxis dataKey="year" fontSize={11} />
                  <YAxis fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      color: "var(--foreground)",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {selectedTags.map((tag, idx) => (
                    <Line
                      key={tag}
                      type="monotone"
                      dataKey={tag}
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Historical Cohort Volume */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-500" />
              Tracked Projects & Org Cohort (2010–2026)
            </CardTitle>
            <CardDescription>
              Accepted project volume across indexed GSoC editions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={yearlyOrgCounts}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                  <XAxis dataKey="year" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      color: "var(--foreground)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="projects"
                    name="Accepted Projects"
                    stroke="#38bdf8"
                    fill="#38bdf8"
                    fillOpacity={0.18}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Early Commit Signals Bar Chart + Rising Stacks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" />
              High-Activity Early Signals (14d Commits)
            </CardTitle>
            <CardDescription>
              Organizations shipping rapidly ahead of official announcements.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={earlySignals.slice(0, 8)}
                  layout="vertical"
                  margin={{ left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                  <XAxis type="number" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="org_name"
                    width={140}
                    fontSize={11}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      color: "var(--foreground)",
                    }}
                  />
                  <Bar
                    dataKey="recent_commits_14d"
                    name="Commits (14d)"
                    fill="#10b981"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* First-Timer Friendly Index */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-500" />
              First-Timer Friendly Index
            </CardTitle>
            <CardDescription>
              Ranked by median maintainer response time & low-competition issues.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {firstTimerRanks.slice(0, 7).map((item, idx) => (
              <Link
                key={item.org_id}
                href={`/orgs/${item.org_id}`}
                className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 transition-colors hover:border-emerald-500/40 hover:bg-muted/40"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="text-sm font-medium">{item.org_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.unassigned_low_comp_issues} low-competition issues ·{" "}
                      {item.total_years}y GSoC
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <Badge variant="success">
                    ~{item.median_response_hours}h reply
                  </Badge>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    avg {item.avg_beginner_score}/100
                  </div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Evergreen Organizations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500" />
            Evergreen Organizations (10+ Editions Since 2010)
          </CardTitle>
          <CardDescription>
            High-reliability organizations ideal for starting contributions early
            between October and January.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {evergreenOrgs.map((org) => (
            <Link
              key={org.id}
              href={`/orgs/${org.id}`}
              className="rounded-xl border border-border p-4 transition-colors hover:border-emerald-500/40 hover:bg-muted/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{org.name}</span>
                <Badge variant="success">{org.total_years} yrs</Badge>
              </div>
              <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                  {org.returning_streak}y streak
                </span>
                <span>{org.open_issue_count} radar issues</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1">
                {org.primary_languages.map((lang) => (
                  <Badge key={lang} variant="secondary">
                    {lang}
                  </Badge>
                ))}
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
