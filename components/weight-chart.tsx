"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipContentProps } from "recharts";
import { addDays, dayLabel } from "@/lib/dates";
import type { WeightPoint, WeightUnit } from "@/lib/progress";

const BLUE = "#0ea5e9"; // sky-500
const GRID = "rgba(128,128,128,0.18)";

/** Weigh-ins over the range on an evenly spaced day axis (gaps between weigh-ins stay proportional). */
export function WeightChart({
  points,
  start,
  rangeDays,
  unit,
  today,
}: {
  points: WeightPoint[];
  start: string;
  rangeDays: number;
  unit: WeightUnit;
  today: string;
}) {
  const label = (day: number) => {
    const iso = addDays(start, day);
    return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
  };
  const weights = points.map((p) => p.weight);
  const pad = unit === "lb" ? 2 : 1;
  const yMin = Math.floor(Math.min(...weights) - pad);
  const yMax = Math.ceil(Math.max(...weights) + pad);

  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-medium">Weight ({unit})</figcaption>
      <div className="h-44 text-zinc-500" role="img" aria-label={`Line chart of ${points.length} weigh-ins in ${unit}`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 176 }}>
          <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              type="number"
              dataKey="day"
              domain={[0, rangeDays - 1]}
              tickFormatter={label}
              tick={{ fill: "currentColor", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              minTickGap={16}
            />
            <YAxis
              domain={[yMin, yMax]}
              allowDecimals={false}
              tick={{ fill: "currentColor", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={48}
            />
            <Tooltip
              cursor={{ stroke: GRID }}
              content={(props: TooltipContentProps) => <WeightTooltip {...props} unit={unit} today={today} />}
            />
            <Line
              type="monotone"
              dataKey="weight"
              stroke={BLUE}
              strokeWidth={2}
              dot={{ r: 4, fill: BLUE, strokeWidth: 0 }}
              activeDot={{ r: 6 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function WeightTooltip({ active, payload, unit, today }: TooltipContentProps & { unit: WeightUnit; today: string }) {
  const point = payload?.[0]?.payload as WeightPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="font-medium text-zinc-900 dark:text-zinc-100">{dayLabel(point.date, today)}</div>
      <div className="tabular-nums text-zinc-900 dark:text-zinc-100">
        {point.weight} {unit}
      </div>
    </div>
  );
}
