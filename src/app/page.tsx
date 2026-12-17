import { IssueRadarClient } from "@/components/radar/issue-radar-client";
import { getDataset } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const dataset = await getDataset();

  return (
    <IssueRadarClient
      issues={dataset.issues}
      source={dataset.source}
      generatedAt={dataset.generated_at}
      orgCount={dataset.organizations.length}
    />
  );
}
