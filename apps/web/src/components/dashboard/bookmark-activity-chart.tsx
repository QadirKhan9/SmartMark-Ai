"use client";

import * as React from "react";
import type { Bookmark } from "@smartmark/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface BookmarkActivityChartProps {
  bookmarks: Bookmark[];
}

export function BookmarkActivityChart({
  bookmarks,
}: BookmarkActivityChartProps) {
  const [range, setRange] = React.useState<"7d" | "30d" | "90d">("30d");

  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;

  const series = React.useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const buckets: { label: string; count: number }[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dayStart = d.getTime();
      const dayEnd = dayStart + 86_400_000;

      const count = bookmarks.filter((b) => {
        const ts = b.dateAdded ?? b.updatedAt;
        return ts >= dayStart && ts < dayEnd;
      }).length;

      buckets.push({
        label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        count,
      });
    }
    return buckets;
  }, [bookmarks, days]);

  const maxCount = Math.max(1, ...series.map((s) => s.count));
  const totalInRange = series.reduce((acc, s) => acc + s.count, 0);

  const width = 920;
  const height = 260;
  const padX = 16;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = series.map((item, idx) => {
    const x =
      series.length <= 1
        ? padX
        : padX + (idx / (series.length - 1)) * innerW;
    const y = padY + innerH - (item.count / maxCount) * innerH;
    return { x, y, ...item };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
      : "";

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-medium">Library Activity</CardTitle>
          <CardDescription className="tabular-nums">
            {totalInRange} bookmark{totalInRange === 1 ? "" : "s"} saved in the
            last {days} days
          </CardDescription>
        </div>
        <Tabs
          value={range}
          onValueChange={(v) => setRange(v as "7d" | "30d" | "90d")}
          className="space-y-0"
        >
          <TabsList>
            <TabsTrigger value="7d">Last 7 days</TabsTrigger>
            <TabsTrigger value="30d">Last 30 days</TabsTrigger>
            <TabsTrigger value="90d">Last 90 days</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent>
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-64 w-full"
            role="img"
            aria-label="Bookmark activity chart"
          >
            <defs>
              <linearGradient id="bookmarkAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-brand)" stopOpacity="0.20" />
                <stop offset="100%" stopColor="var(--accent-brand)" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((step) => {
              const y = padY + innerH * (1 - step);
              return (
                <line
                  key={step}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#bookmarkAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--accent-brand)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {points.map(
              (p, i) =>
                p.count > 0 && (
                  <circle
                    key={`${p.label}-${i}`}
                    cx={p.x}
                    cy={p.y}
                    r="3.5"
                    fill="var(--card)"
                    stroke="var(--accent-brand)"
                    strokeWidth="2"
                  >
                    <title>{`${p.label}: ${p.count} bookmark${p.count === 1 ? "" : "s"}`}</title>
                  </circle>
                )
            )}
          </svg>
        </div>
        <div className="mt-2 flex justify-between font-mono text-xs text-[var(--muted-foreground)] tabular-nums">
          <span>{series[0]?.label}</span>
          <span>{series[Math.floor(series.length / 2)]?.label}</span>
          <span>{series[series.length - 1]?.label}</span>
        </div>
      </CardContent>
    </Card>
  );
}
