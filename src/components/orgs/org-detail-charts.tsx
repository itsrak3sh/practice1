"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { OrgHistoryEntry } from "@/types/gsoc";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function OrgDetailCharts({ history }: { history: OrgHistoryEntry[] }) {
  const data = history.map((h) => ({
    year: String(h.year),
    projects: h.projects_accepted,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Accepted Projects Per Year (2010–Present)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
              <XAxis dataKey="year" fontSize={12} />
              <YAxis fontSize={12} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "0.75rem",
                  color: "var(--foreground)",
                }}
              />
              <Bar
                dataKey="projects"
                name="Accepted Projects"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
