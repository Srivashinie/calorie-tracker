import { describe, expect, it } from "vitest";
import { addDays, dayLabel, hourIn, isISODate, todayIn } from "./dates";

describe("todayIn", () => {
  // 2026-12-02 03:30 UTC
  const now = new Date(Date.UTC(2026, 11, 2, 3, 30));

  it("UTC is already Dec 2", () => {
    expect(todayIn("UTC", now)).toBe("2026-12-02");
  });
  it("Chicago (UTC−6) is still Dec 1 at 21:30", () => {
    expect(todayIn("America/Chicago", now)).toBe("2026-12-01");
    expect(hourIn("America/Chicago", now)).toBe(21);
  });
  it("Kolkata (UTC+5:30) is Dec 2 at 09:00", () => {
    expect(todayIn("Asia/Kolkata", now)).toBe("2026-12-02");
    expect(hourIn("Asia/Kolkata", now)).toBe(9);
  });
  it("falls back to UTC for an invalid timezone", () => {
    expect(todayIn("Not/A_Zone", now)).toBe("2026-12-02");
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29"); // leap year
  });
});

describe("isISODate", () => {
  it("accepts real dates only", () => {
    expect(isISODate("2026-12-02")).toBe(true);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("2026-1-2")).toBe(false);
    expect(isISODate("hello")).toBe(false);
    expect(isISODate(undefined)).toBe(false);
  });
});

describe("dayLabel", () => {
  const today = "2026-12-02";
  it("names nearby days", () => {
    expect(dayLabel("2026-12-02", today)).toBe("Today");
    expect(dayLabel("2026-12-01", today)).toBe("Yesterday");
    expect(dayLabel("2026-12-03", today)).toBe("Tomorrow");
  });
  it("formats other days, adding the year only when it differs", () => {
    expect(dayLabel("2026-11-27", today)).toBe("Fri, Nov 27");
    expect(dayLabel("2025-11-27", today)).toBe("Thu, Nov 27, 2025");
  });
});
