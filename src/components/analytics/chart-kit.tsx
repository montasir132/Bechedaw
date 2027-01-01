"use client";

/**
 * Shared Recharts building blocks for the admin / seller / buyer analytics
 * views: brand palette, compact formatters, a card wrapper with title +
 * loading/empty fallbacks, and a consistently styled tooltip.
 */

import type { ReactNode } from "react";
import { Tooltip } from "recharts";
import { formatPrice } from "@/lib/marketplace-api";

export const CHART_COLORS = {
  // Muted premium tones legible on both the light card and the soft-dark
  // card (#303742): desaturated so charts feel calm in dark mode without
  // disappearing on white.
  primary: "#5FA87C",
  secondary: "#D9A85C",
  success: "#5FA87C",
  danger: "#D97070",
  blue: "#7AA2D8",
  violet: "#A78BDB",
  rose: "#E08A9B",
  teal: "#6FB3AE",
  slate: "#929AA6",
} as const;

/** Stable colour sequence for status breakdowns. */
export const STATUS_COLORS: Record<string, string> = {
  pending: CHART_COLORS.secondary,
  approved: CHART_COLORS.primary,
  confirmed: CHART_COLORS.blue,
  preparing: CHART_COLORS.violet,
  shipped: CHART_COLORS.teal,
  delivered: CHART_COLORS.success,
  sold: CHART_COLORS.success,
  cancelled: CHART_COLORS.slate,
  rejected: CHART_COLORS.danger,
  refunded: CHART_COLORS.rose,
  inactive: CHART_COLORS.slate,
  paid: CHART_COLORS.primary,
};

export const AXIS_TICK = { fontSize: 11, fill: "var(--muted-foreground)" } as const;
export const GRID_STROKE = "var(--border)";

/** Compact currency for axis ticks: $1.2k / $850. */
export function compactMoney(n: number): string {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(1)}k`;
  return `$${Math.round(v)}`;
}

/** "2026-12-31" → "Dec 31". */
export function shortDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** "2026-12" → "Dec 26". */
export function shortMonth(month: string): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return month;
  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "var(--card)",
  color: "var(--foreground)",
  fontSize: 12,
  fontWeight: 600,
  boxShadow: "0 10px 25px -12px rgba(0,0,0,0.25)",
} as const;

interface ChartTooltipProps {
  /** Format values as currency. */
  money?: boolean;
  /** Custom value formatter (overrides `money`). */
  format?: (value: number) => string;
  /** Custom label formatter (dates, months). */
  labelFormat?: (label: string) => string;
}

/** Styled Recharts tooltip with consistent currency/number formatting. */
export function ChartTooltip({ money = false, format, labelFormat }: ChartTooltipProps) {
  return (
    <Tooltip
      contentStyle={TOOLTIP_STYLE}
      labelStyle={{ color: "var(--foreground)", fontWeight: 800, marginBottom: 4 }}
      itemStyle={{ padding: 0 }}
      cursor={{ fill: "rgba(22, 101, 52, 0.06)" }}
      labelFormatter={(label) => (labelFormat ? labelFormat(String(label)) : String(label))}
      formatter={(value) => {
        const n = Number(value) || 0;
        return format ? format(n) : money ? formatPrice(n) : n.toLocaleString("en-US");
      }}
    />
  );
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  /** Right-aligned header extra (e.g. total badge). */
  badge?: ReactNode;
  /** When true renders an empty-state message instead of children. */
  empty?: boolean;
  emptyText?: string;
  children: ReactNode;
  className?: string;
}

/** Card shell around one chart. */
export function ChartCard({ title, subtitle, badge, empty = false, emptyText = "No data yet", children, className }: ChartCardProps) {
  return (
    <section className={`rounded-2xl border border-border bg-card p-5 ${className ?? ""}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-foreground">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      {empty ? (
        <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center text-sm text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <div className="h-[260px] w-full">{children}</div>
      )}
    </section>
  );
}

/** Small count + label legend row used under status breakdowns. */
export function ChartLegend({ items }: { items: { label: string; value: number; color: string }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <span className="size-2.5 rounded-full" style={{ background: it.color }} aria-hidden="true" />
          <span className="capitalize text-foreground">{it.label}</span>
          <span className="tabular-nums">{it.value.toLocaleString("en-US")}</span>
        </li>
      ))}
    </ul>
  );
}
