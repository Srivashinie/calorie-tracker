interface Macro {
  label: string;
  eaten: number;
  target: number;
  color: string;
}

/** Eaten vs target for protein, carbs and fat. */
export function MacroBars({ macros }: { macros: Macro[] }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {macros.map((m) => {
        const pct = m.target > 0 ? Math.min((m.eaten / m.target) * 100, 100) : 0;
        const over = m.eaten > m.target;
        return (
          <div key={m.label} className="space-y-1">
            <div className="text-xs text-zinc-500">{m.label}</div>
            <div
              className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
              role="progressbar"
              aria-label={m.label}
              aria-valuemin={0}
              aria-valuemax={m.target}
              aria-valuenow={Math.round(m.eaten)}
            >
              <div className={`h-full rounded-full transition-[width] duration-500 ${over ? "bg-red-500" : m.color}`}
                style={{ width: `${pct}%` }} />
            </div>
            <div className="text-xs tabular-nums">
              <span className={over ? "font-medium text-red-600 dark:text-red-400" : "font-medium"}>
                {Math.round(m.eaten)}
              </span>
              <span className="text-zinc-500"> / {m.target} g</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
