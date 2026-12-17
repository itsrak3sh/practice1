import { TrendsDashboardClient } from "@/components/trends/trends-dashboard-client";
import { getTrendsAnalytics } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TrendsPage() {
  const analytics = await getTrendsAnalytics();

  return (
    <TrendsDashboardClient
      source={analytics.source}
      evergreenOrgs={analytics.evergreenOrgs}
      techTrends={analytics.techTrends}
      earlySignals={analytics.earlySignals}
      firstTimerRanks={analytics.firstTimerRanks}
      yearlyOrgCounts={analytics.yearlyOrgCounts}
    />
  );
}
