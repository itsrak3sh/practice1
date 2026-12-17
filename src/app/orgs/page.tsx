import { OrgExplorerClient } from "@/components/orgs/org-explorer-client";
import { getOrganizationsWithHistory } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function OrgsPage() {
  const { orgs, source } = await getOrganizationsWithHistory();
  return <OrgExplorerClient orgs={orgs} source={source} />;
}
