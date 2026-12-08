import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AddFoodForm } from "@/components/add-food-form";
import { ExerciseCard } from "@/components/exercise-card";
import { WaterCard } from "@/components/water-card";
import { DateNav } from "@/components/date-nav";
import { MacroBars } from "@/components/macro-bars";
import { MealSection } from "@/components/meal-section";
import { RemainingRing } from "@/components/remaining-ring";
import { exerciseCredit, totalBurned, waterProgress, waterUnitFor } from "@/lib/activity";
import { addDays, dayLabel, hourIn, isISODate, todayIn } from "@/lib/dates";
import { getEntries, getExerciseEntries, getFavorites, getRecentFoodRows, getWaterLogs } from "@/lib/entries";
import { getProfile } from "@/lib/profile";
import { nameKey, recentFoods } from "@/lib/quick-foods";
import { groupByMeal, mealForHour, sumTotals } from "@/lib/totals";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Calorie Tracker</h1>
        <div className="flex items-center gap-1">
          <Link href="/progress" className="rounded-lg px-2 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900">
            Progress
          </Link>
          <Link href="/onboarding" className="rounded-lg px-2 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900">
            Profile
          </Link>
          <form action="/auth/signout" method="post">
            <button type="submit" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">
              Sign out
            </button>
          </form>
        </div>
      </header>
      {/* Session, profile and ?date= are request-time data → stream in behind Suspense. */}
      <Suspense fallback={<p className="py-20 text-center text-sm text-zinc-400">Loading your day…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const profile = await getProfile();
  if (!profile) redirect("/onboarding"); // first visit: no profile yet

  const now = new Date();
  const today = todayIn(profile.timezone, now);
  const { date: requested } = await searchParams;
  // Only past days or today; anything else (missing, malformed, future) shows today.
  const date = isISODate(requested) && requested <= today ? requested : today;

  const dayBefore = addDays(date, -1);
  const [entries, previousEntries, favorites, recentRows, waterLogs, exercise] = await Promise.all([
    getEntries(date),
    getEntries(dayBefore),
    getFavorites(),
    getRecentFoodRows(addDays(today, -30)),
    getWaterLogs(date),
    getExerciseEntries(date),
  ]);
  const totals = sumTotals(entries);
  const meals = groupByMeal(entries);
  const previousMeals = groupByMeal(previousEntries);
  const favoriteIds = Object.fromEntries(favorites.map((f) => [nameKey(f.name), f.id]));
  const defaultMeal = date === today ? mealForHour(hourIn(profile.timezone, now)) : "snack";

  return (
    <div className="flex flex-col gap-5">
      <DateNav date={date} today={today} />
      <RemainingRing target={profile.target_kcal} eaten={totals.kcal} exerciseCredit={exerciseCredit(totalBurned(exercise))} />
      <MacroBars
        macros={[
          { label: "Protein", eaten: totals.proteinG, target: profile.target_protein_g, color: "bg-sky-500" },
          { label: "Carbs", eaten: totals.carbsG, target: profile.target_carbs_g, color: "bg-amber-500" },
          { label: "Fat", eaten: totals.fatG, target: profile.target_fat_g, color: "bg-violet-500" },
        ]}
      />
      {/* key resets the form's meal choice when switching days */}
      <AddFoodForm key={date} entryDate={date} defaultMeal={defaultMeal} favorites={favorites}
        recent={recentFoods(recentRows, favorites)} />
      <div className="flex flex-col gap-3">
        {meals.map((m, i) => {
          const prev = previousMeals[i]; // same MEALS order
          return (
            <MealSection
              key={m.meal}
              meal={m.meal}
              entries={m.entries}
              totals={m.totals}
              favoriteIds={favoriteIds}
              copy={{ fromDate: dayBefore, toDate: date, fromLabel: dayLabel(dayBefore, today), count: prev.entries.length, kcal: prev.totals.kcal }}
            />
          );
        })}
      </div>
      {/* key resets the cards' local state (errors, goal editor, form) when switching days */}
      <WaterCard key={`water-${date}`} date={date} unit={waterUnitFor(profile.unit_system)} adds={waterLogs.length}
        progress={waterProgress(waterLogs, profile.water_goal_ml ?? 2000)} />
      <ExerciseCard key={`exercise-${date}`} date={date} entries={exercise} />
    </div>
  );
}
