import type { Average, Streaks, WeightUnit } from "@/lib/progress";

interface Props {
  streaks: Streaks;
  average: Average;
  rangeDays: number;
  targetKcal: number;
  weightChange: number | null;
  unit: WeightUnit;
}

/** Headline numbers: streaks, average calories and weight change over the selected range. */
export function StatCards({ streaks, average, rangeDays, targetKcal, weightChange, unit }: Props) {
  const avgDiff = average.kcal - targetKcal;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <div className="grid grid-cols-2 gap-3">
      <Card
        label="Current streak"
        value={plural(streaks.current, "day")}
        note={
          streaks.loggedToday
            ? "Logged today ✓"
            : streaks.current > 0
              ? "Log today to keep it going"
              : "Log a meal to start one"
        }
      />
      <Card label="Longest streak" value={plural(streaks.longest, "day")} note="In the last year" />
      <Card
        label="Average / day"
        value={average.days > 0 ? `${average.kcal.toLocaleString()} kcal` : "—"}
        note={
          average.days > 0
            ? `${Math.abs(avgDiff)} ${avgDiff > 0 ? "over" : "under"} target · ${average.days}/${rangeDays} days logged`
            : "Nothing logged yet"
        }
        warn={average.days > 0 && avgDiff > 0}
      />
      <Card
        label="Weight change"
        value={weightChange === null ? "—" : `${weightChange > 0 ? "+" : weightChange < 0 ? "−" : ""}${Math.abs(weightChange)} ${unit}`}
        note={weightChange === null ? "Needs 2 weigh-ins in this range" : `Over the last ${rangeDays} days`}
      />
    </div>
  );
}

function Card({ label, value, note, warn = false }: { label: string; value: string; note: string; warn?: boolean }) {
  return (
    <div className="space-y-0.5 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className={`text-xs ${warn ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>{note}</div>
    </div>
  );
}
