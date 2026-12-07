import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CalorieChart } from "@/components/calorie-chart";
import { StatCards } from "@/components/stat-cards";
import { WeeklyTable } from "@/components/weekly-table";
import { WeightChart } from "@/components/weight-chart";
import { WeightForm } from "@/components/weight-form";
import { addDays, todayIn } from "@/lib/dates";
import { getEntryRows, getLoggedDates, getRecentWeightLogs, getWeightLogs } from "@/lib/history";
import { getProfile } from "@/lib/profile";
import {
  PROFILE_DRIFT_KG,
  RANGES,
  averageOfLogged,
  dailySeries,
  displayWeight,
  parseRange,
  streaks,
  weeklyAverages,
  weightChange,
  weightSeries,
  weightUnitFor,
} from "@/lib/progress";

export default function ProgressPage({ searchParams }: PageProps<"/progress">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Progress</h1>
        <Link href="/" className="rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900">
          ‹ Today
        </Link>
      </header>
      {/* Session, profile and ?range= are request-time data → stream in behind Suspense. */}
      <Suspense fallback={<p className="py-20 text-center text-sm text-zinc-400">Loading your progress…</p>}>
        <ProgressContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ProgressContent({ searchParams }: Pick<PageProps<"/progress">, "searchParams">) {
  const profile = await getProfile();
  if (!profile) redirect("/onboarding");

  const today = todayIn(profile.timezone, new Date());
  const range = parseRange((await searchParams).range);
  const start = addDays(today, -(range - 1));
  const unit = weightUnitFor(profile.unit_system);

  const [entryRows, loggedDates, weightLogs, recentWeights] = await Promise.all([
    getEntryRows(start, today),
    getLoggedDates(addDays(today, -365)),
    getWeightLogs(start),
    getRecentWeightLogs(10),
  ]);

  const days = dailySeries(entryRows, start, today);
  const points = weightSeries(weightLogs, start, today, unit);
  const latest = recentWeights[0];
  const drift = latest ? Math.abs(Number(latest.weight_kg) - Number(profile.weight_kg)) : 0;

  return (
    <div className="flex flex-col gap-5">
      <nav className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-900" aria-label="Date range">
        {RANGES.map((r) => (
          <Link
            key={r}
            href={r === 30 ? "/progress" : `/progress?range=${r}`}
            aria-current={r === range ? "page" : undefined}
            className={`rounded-md py-1.5 text-center ${r === range ? "bg-white font-medium shadow-sm dark:bg-zinc-800" : "text-zinc-500"}`}
          >
            {r} days
          </Link>
        ))}
      </nav>

      <StatCards
        streaks={streaks(loggedDates, today)}
        average={averageOfLogged(days)}
        rangeDays={range}
        targetKcal={profile.target_kcal}
        weightChange={weightChange(points)}
        unit={unit}
      />

      <CalorieChart days={days} target={profile.target_kcal} today={today} />

      {points.length > 0 ? (
        <WeightChart points={points} start={start} rangeDays={range} unit={unit} today={today} />
      ) : (
        <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-sm text-zinc-500 dark:border-zinc-700">
          No weigh-ins in the last {range} days. Log one below to start your weight chart.
        </p>
      )}

      <WeightForm key={today} today={today} unit={unit} recent={recentWeights} />

      {drift > PROFILE_DRIFT_KG && (
        <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Your latest weigh-in ({displayWeight(latest.weight_kg, unit)} {unit}) is more than{" "}
          {displayWeight(PROFILE_DRIFT_KG, unit)} {unit} away from your profile weight (
          {displayWeight(profile.weight_kg, unit)} {unit}).{" "}
          <Link href="/onboarding" className="font-medium underline">Update your profile</Link> to recalculate your targets.
        </p>
      )}

      <WeeklyTable weeks={weeklyAverages(days)} targetKcal={profile.target_kcal} />
    </div>
  );
}
