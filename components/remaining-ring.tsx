import { remaining } from "@/lib/totals";

const SIZE = 200;
const STROKE = 16;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

/**
 * Circular progress showing calories left for the day (red when over).
 * `exerciseCredit` (kcal, see EXERCISE_CREDIT_SHARE) raises the day's budget; 0 = no change.
 */
export function RemainingRing({ target, eaten, exerciseCredit = 0 }: { target: number; eaten: number; exerciseCredit?: number }) {
  const budget = target + exerciseCredit;
  const left = remaining(budget, eaten);
  const over = left < 0;
  const fraction = budget > 0 ? Math.min(eaten / budget, 1) : 0;
  const fmt = (n: number) => Math.abs(n).toLocaleString("en-US");

  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="-rotate-90"
          role="img"
          aria-label={over ? `${fmt(left)} calories over target` : `${fmt(left)} calories left`}
        >
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={STROKE}
            className="stroke-zinc-200 dark:stroke-zinc-800" />
          <circle
            cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={STROKE} strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
            className={`transition-[stroke-dashoffset] duration-500 ${
              over ? "stroke-red-500" : "stroke-emerald-500"
            }`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-4xl font-semibold tabular-nums ${over ? "text-red-600 dark:text-red-400" : ""}`}>
            {fmt(left)}
          </span>
          <span className="text-sm text-zinc-500">{over ? "kcal over" : "kcal left"}</span>
        </div>
      </div>
      <figcaption className="text-sm text-zinc-500 tabular-nums">
        {fmt(Math.round(eaten))} eaten · {fmt(target)} target
        {exerciseCredit > 0 && <> + {fmt(exerciseCredit)} exercise</>}
      </figcaption>
    </figure>
  );
}
