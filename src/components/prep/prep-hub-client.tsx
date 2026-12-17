"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocalStorage } from "@/lib/use-local-storage";
import { cn } from "@/lib/utils";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Compass,
  FileText,
  GitPullRequest,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";

interface PrepPhase {
  id: string;
  window: string;
  title: string;
  summary: string;
  tasks: { id: string; label: string; tip: string }[];
}

const PREP_PHASES: PrepPhase[] = [
  {
    id: "discovery",
    window: "Oct – Dec",
    title: "Discovery & Shortlisting",
    summary:
      "Use 2010–present org history to pick reliable returning organizations before competition spikes.",
    tasks: [
      {
        id: "disc-1",
        label: "Pick 2–3 primary tech stacks you enjoy debugging",
        tip: "Check the Trends tab to spot growing ecosystems like Python, Rust, TypeScript, or Go.",
      },
      {
        id: "disc-2",
        label: "Shortlist 3–5 Evergreen organizations (10+ GSoC editions)",
        tip: "Evergreen orgs in Org Explorer almost always return and maintain structured onboarding docs.",
      },
      {
        id: "disc-3",
        label: "Join each org's Zulip, Discord, Discourse, or Matrix",
        tip: "Introduce yourself briefly after reading recent threads — avoid asking 'give me an issue'.",
      },
      {
        id: "disc-4",
        label: "Clone repositories and run the test suite locally",
        tip: "Document any setup friction — fixing outdated setup docs is often a high-impact first PR.",
      },
    ],
  },
  {
    id: "first-prs",
    window: "Jan – Feb",
    title: "First Contributions (Dynamic Signals)",
    summary:
      "Build credibility by landing 2–3 clean, well-tested PRs on unassigned, low-competition issues.",
    tasks: [
      {
        id: "pr-1",
        label: "Read CONTRIBUTING.md and commit/PR formatting rules",
        tip: "Issue Radar rewards repositories that actively maintain CONTRIBUTING.md.",
      },
      {
        id: "pr-2",
        label: "Filter Issue Radar for Score ≥ 70 with 0 linked PRs",
        tip: "Focus on Unlabeled Gems — maintainers rarely label every beginner-friendly bug.",
      },
      {
        id: "pr-3",
        label: "Ship 2–3 small PRs (tests, edge-case fixes, or docs)",
        tip: "Include before/after test output and keep diffs focused on a single concern.",
      },
    ],
  },
  {
    id: "proposal",
    window: "Feb – Mar",
    title: "Org Announcement & Proposal Drafting",
    summary:
      "Confirm selected organizations, align on project scope with mentors, and structure weekly deliverables.",
    tasks: [
      {
        id: "prop-1",
        label: "Verify your shortlisted orgs in the official GSoC announcement",
        tip: "Cross-check active mentors and project ideas pages immediately on announcement day.",
      },
      {
        id: "prop-2",
        label: "Discuss architecture & edge cases with mentors before writing",
        tip: "Ask targeted technical questions referencing exact files and functions.",
      },
      {
        id: "prop-3",
        label: "Draft proposal with weekly milestones, tests, and buffer weeks",
        tip: "Link your merged PRs at the top of the proposal to prove codebase familiarity.",
      },
    ],
  },
  {
    id: "review",
    window: "Apr – May",
    title: "Proposal Review & Community Bonding",
    summary:
      "Iterate on mentor feedback early and remain helpful in reviews and issue triage.",
    tasks: [
      {
        id: "rev-1",
        label: "Submit draft proposal at least 10 days before deadline for review",
        tip: "Mentors give the sharpest feedback before the final 72-hour rush.",
      },
      {
        id: "rev-2",
        label: "Help review/reproduce newcomer issues in your target repo",
        tip: "Showing community stewardship stands out strongly during final slot allocation.",
      },
    ],
  },
];

const ALL_TASK_IDS = PREP_PHASES.flatMap((p) => p.tasks.map((t) => t.id));

export function PrepHubClient() {
  const [completed, setCompleted] = useLocalStorage<string[]>(
    "gsoc_prep_checklist",
    []
  );

  const completedSet = new Set(completed);
  const progressPct = Math.round(
    (completedSet.size / ALL_TASK_IDS.length) * 100
  );

  function toggleTask(taskId: string) {
    setCompleted((prev) =>
      prev.includes(taskId)
        ? prev.filter((id) => id !== taskId)
        : [...prev, taskId]
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <Badge variant="success">Interactive Roadmap</Badge>
          <h1 className="text-2xl font-bold tracking-tight">
            GSoC Preparation Hub
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            A structured October–May execution timeline combining historical
            reliability, dynamic issue selection, and proposal best practices.
          </p>
        </div>

        <div className="min-w-[230px] rounded-xl border border-border bg-background p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Checklist Progress</span>
            <span className="font-mono font-semibold text-emerald-500">
              {completedSet.size}/{ALL_TASK_IDS.length} ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {completedSet.size > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 h-7 px-2 text-xs"
              onClick={() => setCompleted([])}
            >
              <RotateCcw className="h-3 w-3" />
              Reset progress
            </Button>
          )}
        </div>
      </section>

      {/* Playbook Highlights */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Compass className="h-4 w-4 text-emerald-500" />
              Why Ignore Static Labels?
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Maintainers often skip{" "}
            <code className="rounded bg-muted px-1 py-0.5">
              good first issue
            </code>{" "}
            tags, while popular labeled issues get 5+ competing PRs within
            hours. Use <Link href="/" className="text-emerald-500 hover:underline">Issue Radar</Link>{" "}
            to target unassigned issues with 0–2 comments and clear file paths.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <GitPullRequest className="h-4 w-4 text-sky-500" />
              First-PR Etiquette
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Reproduce the bug locally first, check if an open PR already exists,
            and open a clean PR referencing the issue with unit tests and concise
            notes on how you verified the fix.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4 text-amber-500" />
              Proposal Structure
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Lead with Problem Statement, Architecture/Design Diagram, Weekly
            Deliverables (12-week or extended), Test Plan, and your Merged PRs
            in that organization.
          </CardContent>
        </Card>
      </div>

      {/* Phase Cards */}
      <div className="space-y-4">
        {PREP_PHASES.map((phase) => {
          const doneCount = phase.tasks.filter((t) =>
            completedSet.has(t.id)
          ).length;

          return (
            <Card key={phase.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Badge variant="info">
                      <Calendar className="h-3 w-3" />
                      {phase.window}
                    </Badge>
                    <CardTitle>{phase.title}</CardTitle>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {doneCount}/{phase.tasks.length} complete
                  </span>
                </div>
                <CardDescription>{phase.summary}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-2.5">
                {phase.tasks.map((task) => {
                  const isDone = completedSet.has(task.id);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                        isDone
                          ? "border-emerald-500/30 bg-emerald-500/8"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      {isDone ? (
                        <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Circle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-muted-foreground" />
                      )}
                      <div className="space-y-1">
                        <div
                          className={cn(
                            "text-sm font-medium",
                            isDone && "line-through text-muted-foreground"
                          )}
                        >
                          {task.label}
                        </div>
                        <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                          <span>{task.tip}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
