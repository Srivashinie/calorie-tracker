import type { WeekAverage } from "@/lib/progress";

const weekLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

/** Weekly averages (Monday-based), newest first. Averages are over logged days only. */
export function WeeklyTable({ weeks, targetKcal }: { weeks: WeekAverage[]; targetKcal: number }) {
  const rows = [...weeks].reverse();
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">Weekly averages</h2>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm tabular-nums">
          <thead className="text-xs text-zinc-500">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="col" className="px-3 py-2 text-left font-normal">Week of</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">kcal</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">P</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">C</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">F</th>
              <th scope="col" className="px-3 py-2 text-right font-normal">Days</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.weekStart} className="border-b border-zinc-100 last:border-0 dark:border-zinc-900">
                <th scope="row" className="px-3 py-2 text-left font-normal">{weekLabel(w.weekStart)}</th>
                {w.days > 0 ? (
                  <>
                    <td className={`px-2 py-2 text-right ${w.kcal > targetKcal ? "text-red-600 dark:text-red-400" : ""}`}>
                      {w.kcal.toLocaleString()}
                    </td>
                    <td className="px-2 py-2 text-right">{w.proteinG}</td>
                    <td className="px-2 py-2 text-right">{w.carbsG}</td>
                    <td className="px-2 py-2 text-right">{w.fatG}</td>
                  </>
                ) : (
                  <td colSpan={4} className="px-2 py-2 text-right text-zinc-400">—</td>
                )}
                <td className="px-3 py-2 text-right text-zinc-500">{w.days}/{w.daysInRange}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500">Macros in grams. Days without entries are left out of the averages.</p>
    </section>
  );
}
