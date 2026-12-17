"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLocalStorage } from "@/lib/use-local-storage";
import { cn } from "@/lib/utils";
import type { OrganizationWithHistory } from "@/types/gsoc";
import {
  ArrowRight,
  Clock,
  Flame,
  Globe,
  MessageCircle,
  Search,
  Star,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

const YEARS = Array.from({ length: 17 }, (_, i) => 2010 + i);

interface OrgExplorerClientProps {
  orgs: OrganizationWithHistory[];
  source: "supabase" | "seed";
}

export function OrgExplorerClient({ orgs, source }: OrgExplorerClientProps) {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [category, setCategory] = useState("all");
  const [minYears, setMinYears] = useState(0);
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [shortlist, setShortlist] = useLocalStorage<string[]>(
    "gsoc_shortlisted_orgs",
    []
  );

  const shortlistSet = useMemo(() => new Set(shortlist), [shortlist]);

  const languages = useMemo(() => {
    const s = new Set<string>();
    for (const o of orgs) for (const l of o.primary_languages) s.add(l);
    return Array.from(s).sort();
  }, [orgs]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    for (const o of orgs) for (const c of o.categories) s.add(c);
    return Array.from(s).sort();
  }, [orgs]);

  const filteredOrgs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orgs.filter((org) => {
      if (org.total_years < minYears) return false;
      if (shortlistedOnly && !shortlistSet.has(org.id)) return false;
      if (
        language !== "all" &&
        !org.primary_languages.some(
          (l) => l.toLowerCase() === language.toLowerCase()
        )
      ) {
        return false;
      }
      if (
        category !== "all" &&
        !org.categories.some((c) => c.toLowerCase() === category.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = [
          org.name,
          org.description,
          ...org.primary_languages,
          ...org.categories,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orgs, query, language, category, minYears, shortlistedOnly, shortlistSet]);

  function toggleShortlist(id: string) {
    setShortlist((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">2010–2026 Archive</Badge>
            <Badge variant="secondary">
              {source === "supabase" ? "Live Supabase DB" : "Local Seed Snapshot"}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            GSoC Organization Explorer
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Track 17 editions of Google Summer of Code participation from{" "}
            <strong className="text-foreground">2010 to present</strong>,
            compare returning streaks, and shortlist reliable organizations.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:min-w-[240px]">
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Organizations</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums">
              {filteredOrgs.length}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xs text-muted-foreground">Shortlisted</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-amber-500">
              {shortlist.length}
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search organizations, stacks, domains..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
          >
            <option value="all">All Languages</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
          >
            <option value="all">All Domains</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={minYears}
              onChange={(e) => setMinYears(Number(e.target.value))}
              className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm"
            >
              <option value={0}>Any Years</option>
              <option value={5}>5+ Years</option>
              <option value={10}>10+ (Evergreen)</option>
              <option value={15}>15+ Veterans</option>
            </select>
            <Button
              variant={shortlistedOnly ? "default" : "outline"}
              size="icon"
              aria-label="Filter shortlisted organizations"
              onClick={() => setShortlistedOnly((v) => !v)}
            >
              <Star
                className={cn(
                  "h-4 w-4",
                  shortlistedOnly && "fill-current"
                )}
              />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Organization Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredOrgs.map((org) => {
          const yearMap = new Map(org.history.map((h) => [h.year, h]));
          const isShortlisted = shortlistSet.has(org.id);

          return (
            <Card
              key={org.id}
              className="flex flex-col justify-between transition-colors hover:border-emerald-500/40"
            >
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/orgs/${org.id}`}
                        className="text-lg font-semibold hover:text-emerald-500"
                      >
                        {org.name}
                      </Link>
                      {org.total_years >= 10 && (
                        <Badge variant="success">Evergreen</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {org.description}
                    </p>
                  </div>

                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Shortlist ${org.name}`}
                    onClick={() => toggleShortlist(org.id)}
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        isShortlisted && "fill-amber-400 text-amber-400"
                      )}
                    />
                  </Button>
                </div>

                {/* Key Stats */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                    <Flame className="h-3.5 w-3.5 text-amber-500" />
                    {org.returning_streak}y active streak ({org.total_years} total)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />~
                    {org.median_response_hours}h median reply
                  </span>
                  <span>
                    <strong className="text-emerald-500">
                      {org.open_issue_count}
                    </strong>{" "}
                    open issues
                  </span>
                </div>

                {/* 2010–2026 Participation Timeline */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Participation Timeline (2010–2026)</span>
                    <span>
                      {org.first_year}–{org.last_year}
                    </span>
                  </div>
                  <div className="grid grid-cols-9 gap-1 sm:grid-cols-17">
                    {YEARS.map((yr) => {
                      const entry = yearMap.get(yr);
                      return (
                        <div
                          key={yr}
                          title={
                            entry
                              ? `${yr}: ${entry.projects_accepted} projects`
                              : `${yr}: Not listed`
                          }
                          className={cn(
                            "flex h-6 items-center justify-center rounded text-[10px] font-mono tabular-nums",
                            entry
                              ? "bg-emerald-500/20 font-semibold text-emerald-600 ring-1 ring-emerald-500/35 dark:text-emerald-400"
                              : "bg-muted/50 text-muted-foreground/45"
                          )}
                        >
                          {String(yr).slice(2)}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Languages & Links */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {org.primary_languages.map((lang) => (
                      <Badge key={lang} variant="info">
                        {lang}
                      </Badge>
                    ))}
                    {org.categories.slice(0, 2).map((cat) => (
                      <Badge key={cat} variant="secondary">
                        {cat}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    {org.website_url && (
                      <a
                        href={org.website_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        Web
                      </a>
                    )}
                    {org.irc_or_chat_url && (
                      <a
                        href={org.irc_or_chat_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Chat
                      </a>
                    )}
                    <Link
                      href={`/orgs/${org.id}`}
                      className="inline-flex items-center gap-1 font-medium text-emerald-500 hover:underline"
                    >
                      History
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
