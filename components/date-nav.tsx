import Link from "next/link";
import { addDays, dayLabel } from "@/lib/dates";

/** ‹ previous day · label · next day ›  (no navigating past today). */
export function DateNav({ date, today }: { date: string; today: string }) {
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const href = (d: string) => (d === today ? "/" : `/?date=${d}`);
  const arrow = "rounded-lg px-3 py-1.5 text-lg leading-none hover:bg-zinc-100 dark:hover:bg-zinc-900";

  return (
    <nav className="flex items-center justify-between" aria-label="Choose day">
      <Link href={href(prev)} className={arrow} aria-label={`Previous day (${dayLabel(prev, today)})`}>
        ‹
      </Link>
      <div className="text-center">
        <div className="font-medium">{dayLabel(date, today)}</div>
        {date !== today && (
          <Link href="/" className="text-xs text-zinc-500 underline">
            Back to today
          </Link>
        )}
      </div>
      {date < today ? (
        <Link href={href(next)} className={arrow} aria-label={`Next day (${dayLabel(next, today)})`}>
          ›
        </Link>
      ) : (
        <span className={`${arrow} invisible`} aria-hidden="true">›</span>
      )}
    </nav>
  );
}
