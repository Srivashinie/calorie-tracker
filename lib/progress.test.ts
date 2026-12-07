import { describe, expect, it } from "vitest";
import {
  averageOfLogged,
  dailySeries,
  dateRange,
  displayWeight,
  parseRange,
  streaks,
  weekStart,
  weeklyAverages,
  weightChange,
  weightSeries,
  type EntryRow,
} from "./progress";

const row = (entry_date: string, kcal: number, p = 0, c = 0, f = 0): EntryRow => ({
  entry_date,
  kcal,
  protein_g: p,
  carbs_g: c,
  fat_g: f,
});

describe("parseRange", () => {
  it("accepts 7, 30 and 90", () => {
    expect(parseRange("7")).toBe(7);
    expect(parseRange("90")).toBe(90);
  });
  it("falls back to 30 for anything else", () => {
    expect(parseRange(undefined)).toBe(30);
    expect(parseRange("14")).toBe(30);
    expect(parseRange(["7", "90"])).toBe(30);
  });
});

describe("dateRange", () => {
  it("includes both ends and crosses month boundaries", () => {
    expect(dateRange("2026-11-29", "2026-12-02")).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
  });
  it("is empty when start is after end", () => {
    expect(dateRange("2026-12-02", "2026-12-01")).toEqual([]);
  });
});

describe("dailySeries", () => {
  it("fills days without entries with zeros", () => {
    const s = dailySeries([row("2026-12-01", 500, 20, 50, 10), row("2026-12-01", 300.25), row("2026-12-03", 100)], "2026-12-01", "2026-12-03");
    expect(s).toEqual([
      { date: "2026-12-01", kcal: 800.3, proteinG: 20, carbsG: 50, fatG: 10, logged: true },
      { date: "2026-12-02", kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, logged: false },
      { date: "2026-12-03", kcal: 100, proteinG: 0, carbsG: 0, fatG: 0, logged: true },
    ]);
  });
  it("ignores rows outside the range and accepts numeric strings", () => {
    const fromDb = { entry_date: "2026-12-01", kcal: "250", protein_g: "1", carbs_g: "2", fat_g: "3" };
    const s = dailySeries([row("2026-11-30", 999), fromDb as unknown as EntryRow], "2026-12-01", "2026-12-01");
    expect(s).toEqual([{ date: "2026-12-01", kcal: 250, proteinG: 1, carbsG: 2, fatG: 3, logged: true }]);
  });
});

describe("averageOfLogged", () => {
  it("skips unlogged days instead of counting them as 0", () => {
    const s = dailySeries([row("2026-12-01", 2000, 100), row("2026-12-03", 1500, 81)], "2026-12-01", "2026-12-04");
    expect(averageOfLogged(s)).toEqual({ days: 2, kcal: 1750, proteinG: 91, carbsG: 0, fatG: 0 });
  });
  it("is all zeros with nothing logged", () => {
    expect(averageOfLogged(dailySeries([], "2026-12-01", "2026-12-07"))).toEqual({ days: 0, kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
});

describe("weekStart", () => {
  it("returns the Monday of the week", () => {
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Monday
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday → previous Monday
    expect(weekStart("2026-12-02")).toBe("2026-11-30"); // Wednesday, across a month end
  });
});

describe("weeklyAverages", () => {
  it("groups Monday-based weeks, including partial ones", () => {
    // Sat 2026-11-28 … Tue 2026-12-08
    const s = dailySeries(
      [row("2026-11-28", 1800), row("2026-11-30", 2000), row("2026-12-01", 2200), row("2026-12-08", 1600)],
      "2026-11-28",
      "2026-12-08",
    );
    const w = weeklyAverages(s);
    expect(w.map((x) => [x.weekStart, x.daysInRange, x.days, x.kcal])).toEqual([
      ["2026-11-23", 2, 1, 1800],
      ["2026-11-30", 7, 2, 2100],
      ["2026-12-07", 2, 1, 1600],
    ]);
  });
});

describe("streaks", () => {
  const today = "2026-12-07";
  it("counts back from today when today is logged", () => {
    expect(streaks(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-07"], today)).toEqual({ current: 3, longest: 3, loggedToday: true });
  });
  it("keeps yesterday's streak alive when today isn't logged yet", () => {
    expect(streaks(["2026-12-05", "2026-12-06"], today)).toEqual({ current: 2, longest: 2, loggedToday: false });
  });
  it("is 0 when neither today nor yesterday is logged", () => {
    expect(streaks(["2026-12-04", "2026-12-05"], today).current).toBe(0);
  });
  it("finds the longest run anywhere, in any order, across a month end", () => {
    const dates = ["2026-12-07", "2026-11-29", "2026-12-01", "2026-11-30", "2026-11-28", "2026-12-03"];
    expect(streaks(dates, today)).toEqual({ current: 1, longest: 4, loggedToday: true });
  });
  it("ignores future dates and handles no data", () => {
    expect(streaks(["2026-12-08"], today)).toEqual({ current: 0, longest: 0, loggedToday: false });
    expect(streaks([], today)).toEqual({ current: 0, longest: 0, loggedToday: false });
  });
});

describe("weight", () => {
  const logs = [
    { id: "b", log_date: "2026-12-05", weight_kg: 79.5 },
    { id: "a", log_date: "2026-12-01", weight_kg: 80.3 },
    { id: "z", log_date: "2026-11-01", weight_kg: 85 }, // outside the range
  ];
  it("converts to lb with one decimal", () => {
    expect(displayWeight(80, "lb")).toBe(176.4);
    expect(displayWeight(80.3, "kg")).toBe(80.3);
  });
  it("builds an evenly spaced series inside the range, oldest first", () => {
    expect(weightSeries(logs, "2026-11-30", "2026-12-07", "kg")).toEqual([
      { date: "2026-12-01", day: 1, weight: 80.3 },
      { date: "2026-12-05", day: 5, weight: 79.5 },
    ]);
  });
  it("change is last minus first, null with fewer than two weigh-ins", () => {
    expect(weightChange(weightSeries(logs, "2026-11-30", "2026-12-07", "kg"))).toBe(-0.8);
    expect(weightChange(weightSeries(logs, "2026-12-05", "2026-12-07", "kg"))).toBeNull();
  });
});
