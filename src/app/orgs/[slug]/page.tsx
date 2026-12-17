import { OrgDetailCharts } from "@/components/orgs/org-detail-charts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getOrganizationBySlug } from "@/lib/db";
import { formatRelativeDays, getScoreTone } from "@/lib/utils";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Flame,
  GitCommitHorizontal,
  Globe,
  MessageCircle,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function OrgDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getOrganizationBySlug(slug);

  if (!result) {
    notFound();
  }

  const { org, issues } = result;

  return (
    <div className="space-y-6">
      <Link
        href="/orgs"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Org Explorer
      </Link>

      {/* Org Overview */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{org.name}</h1>
              {org.total_years >= 10 && (
                <Badge variant="success">Evergreen ({org.total_years} yrs)</Badge>
              )}
              <Badge variant="info">
                <Flame className="h-3 w-3" />
                {org.returning_streak}y streak
              </Badge>
            </div>
            <p className="max-w-3xl text-sm text-muted-foreground">
              {org.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {org.website_url && (
              <a
                href={org.website_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
              >
                <Globe className="h-3.5 w-3.5" />
                Website
              </a>
            )}
            {org.irc_or_chat_url && (
              <a
                href={org.irc_or_chat_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Community Chat
              </a>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">First Appearance</div>
            <div className="mt-1 text-lg font-bold tabular-nums">
              {org.first_year}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Total Editions</div>
            <div className="mt-1 text-lg font-bold tabular-nums">
              {org.total_years} years
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Median Reply</div>
            <div className="mt-1 flex items-center gap-1 text-lg font-bold tabular-nums">
              <Clock className="h-4 w-4 text-sky-500" />
              {org.median_response_hours}h
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">14d Commit Velocity</div>
            <div className="mt-1 flex items-center gap-1 text-lg font-bold tabular-nums">
              <GitCommitHorizontal className="h-4 w-4 text-emerald-500" />
              {org.recent_commits_14d}
            </div>
          </div>
        </div>
      </section>

      <OrgDetailCharts history={org.history} />

      {/* Open Radar Issues */}
      <Card>
        <CardHeader>
          <CardTitle>
            Indexed Beginner-Friendly Issues ({issues.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {issues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No open issues synced yet for this organization.
            </p>
          ) : (
            issues.map((issue) => {
              const tone = getScoreTone(issue.beginner_score);
              return (
                <div
                  key={issue.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="font-mono text-xs text-muted-foreground">
                      {issue.repo_name}#{issue.issue_number}
                    </div>
                    <a
                      href={issue.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-emerald-500"
                    >
                      <span>{issue.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                    </a>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {issue.comment_count} comments
                      </span>
                      <span>·</span>
                      <span>scope: {issue.estimated_scope}</span>
                      <span>·</span>
                      <span>updated {formatRelativeDays(issue.issue_updated_at)}</span>
                    </div>
                  </div>
                  <Badge className={tone.badgeClass}>
                    {issue.beginner_score}/100 · {tone.label}
                  </Badge>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Historical Archive Table */}
      <Card>
        <CardHeader>
          <CardTitle>Annual Archive Ledger (2010–Present)</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="py-2 pr-4">Year</th>
                <th className="py-2 pr-4">Projects</th>
                <th className="py-2 pr-4">Tech Stack</th>
                <th className="py-2">Archive</th>
              </tr>
            </thead>
            <tbody>
              {[...org.history].reverse().map((row) => (
                <tr key={row.year} className="border-b border-border/60">
                  <td className="py-2.5 pr-4 font-mono font-semibold">
                    {row.year}
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {row.projects_accepted}
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="flex flex-wrap gap-1">
                      {row.tech_tags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5">
                    <a
                      href={row.archive_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:underline"
                    >
                      GSoC {row.year}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
