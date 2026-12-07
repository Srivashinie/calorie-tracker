"use client";

import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { ResponsiveContainer } from "recharts";
import type { TooltipContentProps } from "recharts";
import { dayLabel } from "@/lib/dates";
import type { DayTotal } from "@/lib/progress";

const GREEN = "#10b981"; // emerald-500, same as the remaining ring
const RED = "#ef4444"; // red-500 = over target
const GRID = "rgba(128,128,128,0.18)";

const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/** Daily kcal bars against the calorie target (dashed line). Bars over target are red. */
export function CalorieChart({ days, target, today }: { days: DayTotal[]; target: number; today: string }) {
  const max = Math.max(target, ...days.map((d) => d.kcal));
  const yMax = Math.ceil((max * 1.1) / 500) * 500;

  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-medium">Calories per day</figcaption>
      <div className="h-52 text-zinc-500" role="img" aria-label={`Bar chart of daily calories against a target of ${target} kcal`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 208 }}>
          <BarChart data={days} margin={{ top: 8, right: 4, bottom: 0, left: -12 }} barCategoryGap={days.length > 40 ? 1 : 2}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={{ fill: "currentColor", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              domain={[0, yMax]}
              tick={{ fill: "currentColor", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={48}
            />
            <Tooltip
              cursor={{ fill: "rgba(128,128,128,0.12)" }}
              content={(props: TooltipContentProps) => <DayTooltip {...props} target={target} today={today} />}
            />
            <ReferenceLine
              y={target}
              stroke="currentColor"
              strokeDasharray="4 4"
              label={{ value: `Target ${target}`, position: "insideTopRight", fill: "currentColor", fontSize: 11 }}
            />
            <Bar dataKey="kcal" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
              {days.map((d) => (
                <Cell key={d.date} fill={d.kcal > target ? RED : GREEN} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function DayTooltip({ active, payload, target, today }: TooltipContentProps & { target: number; today: string }) {
  const day = payload?.[0]?.payload as DayTotal | undefined;
  if (!active || !day) return null;
  const diff = Math.round(day.kcal - target);
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="font-medium text-zinc-900 dark:text-zinc-100">{dayLabel(day.date, today)}</div>
      {day.logged ? (
        <>
          <div className="tabular-nums text-zinc-900 dark:text-zinc-100">{Math.round(day.kcal).toLocaleString()} kcal</div>
          <div className={`tabular-nums ${diff > 0 ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>
            {diff > 0 ? `${diff} over target` : `${-diff} under target`}
          </div>
          <div className="tabular-nums text-zinc-500">
            P {Math.round(day.proteinG)} · C {Math.round(day.carbsG)} · F {Math.round(day.fatG)} g
          </div>
        </>
      ) : (
        <div className="text-zinc-500">Nothing logged</div>
      )}
    </div>
  );
}
