import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TZ_MINUTES,
  MAX_TZ_MINUTES,
  MIN_TZ_MINUTES,
  MS_PER_DAY,
  computeLifeStats,
  isBirthday,
  isLeapYear,
  secondsUntilNextMidnight,
  toLocalMs,
} from "./time.ts";

const TZ = DEFAULT_TZ_MINUTES;
const BIRTHDAY = "1990-06-15";
const LIFE = 80;

const utc = (y: number, month: number, d: number, h = 0, min = 0, s = 0, ms = 0) =>
  Date.UTC(y, month - 1, d, h, min, s, ms);

const at = (nowMs: number, tz = TZ, birthday = BIRTHDAY, life = LIFE) =>
  computeLifeStats(birthday, life, nowMs, tz);

describe("constants", () => {
  it("pins the tz range and day length", () => {
    assert.equal(DEFAULT_TZ_MINUTES, 420);
    assert.equal(MIN_TZ_MINUTES, -720);
    assert.equal(MAX_TZ_MINUTES, 840);
    assert.equal(MS_PER_DAY, 86_400_000);
  });
});

describe("isLeapYear", () => {
  it("follows the Gregorian rules", () => {
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2000), true);
    assert.equal(isLeapYear(1900), false);
    assert.equal(isLeapYear(2100), false);
    assert.equal(isLeapYear(2025), false);
  });
});

describe("toLocalMs", () => {
  it("shifts by whole minutes east of UTC", () => {
    assert.equal(toLocalMs(0, 420), 25_200_000);
    assert.equal(toLocalMs(1_000, 0), 1_000);
    assert.equal(toLocalMs(3_600_000, -60), 0);
  });
});

describe("isBirthday", () => {
  const NOW = utc(2026, 9, 2, 12);

  it("rejects impossible dates", () => {
    assert.equal(isBirthday("9999-99-99", NOW), false);
    assert.equal(isBirthday("0000-00-00", NOW), false);
    assert.equal(isBirthday("2023-02-30", NOW), false);
    assert.equal(isBirthday("2001-02-29", NOW), false);
    assert.equal(isBirthday("2026-13-01", NOW), false);
  });

  it("rejects anything that is not exactly YYYY-MM-DD", () => {
    for (const bad of ["", "1990-6-15", "1990/06/15", "1990-06-15T00:00:00Z", " 1990-06-15", "15-06-1990", "1990-06-15 "]) {
      assert.equal(isBirthday(bad, NOW), false, bad);
    }
  });

  it("accepts real past dates, including a leap day", () => {
    assert.equal(isBirthday("1990-06-15", NOW), true);
    assert.equal(isBirthday("2000-02-29", NOW), true);
  });

  it("accepts today and tomorrow, rejects two or more days out", () => {
    assert.equal(isBirthday("2026-09-02", NOW), true);
    assert.equal(isBirthday("2026-09-03", NOW), true);
    assert.equal(isBirthday("2026-09-04", NOW), false);
    assert.equal(isBirthday("2026-09-05", NOW), false);
  });

  it("treats exactly one day ahead as the inclusive boundary", () => {
    const midnight = utc(2026, 9, 2);
    assert.equal(isBirthday("2026-09-03", midnight), true);
    assert.equal(isBirthday("2026-09-03", midnight - 1), false);
    assert.equal(isBirthday("2026-09-04", midnight), false);
  });

  it("defaults nowMs to the current time", () => {
    assert.equal(isBirthday("1990-06-15"), true);
    assert.equal(isBirthday("2999-01-01"), false);
  });
});

describe("secondsUntilNextMidnight", () => {
  it("is a full day at local midnight for GMT+7 (17:00Z)", () => {
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 17, 0, 0)), 86_400);
  });

  it("is 60 one minute before local midnight", () => {
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 16, 59, 0)), 60);
  });

  it("never drops below 60", () => {
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 16, 59, 30)), 60);
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 16, 59, 59, 999)), 60);
  });

  it("rounds a partial second up", () => {
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 17, 0, 0, 1)), 86_400);
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 17, 0, 0, 999)), 86_400);
    assert.equal(secondsUntilNextMidnight(420, utc(2026, 1, 1, 17, 0, 1)), 86_399);
  });

  it("uses the given zone", () => {
    assert.equal(secondsUntilNextMidnight(0, utc(2026, 1, 1, 0, 0)), 86_400);
    assert.equal(secondsUntilNextMidnight(0, utc(2026, 1, 1, 23, 0)), 3_600);
    assert.equal(secondsUntilNextMidnight(840, utc(2026, 1, 1, 10, 0)), 86_400);
    assert.equal(secondsUntilNextMidnight(-720, utc(2026, 1, 1, 12, 0)), 86_400);
  });

  it("handles a negative local epoch (western zone before 1970)", () => {
    assert.equal(secondsUntilNextMidnight(-720, utc(1970, 1, 1, 0, 30)), 41_400);
  });

  it("defaults the zone to GMT+7", () => {
    const now = utc(2026, 3, 10, 5, 12, 7);
    assert.equal(secondsUntilNextMidnight(undefined, now), secondsUntilNextMidnight(420, now));
  });

  it("stays within [60, 86400] across a day in every zone", () => {
    const start = utc(2026, 1, 1);
    for (const tz of [MIN_TZ_MINUTES, -300, 0, 420, MAX_TZ_MINUTES]) {
      for (let t = start; t < start + MS_PER_DAY; t += 7 * 60_000) {
        const s = secondsUntilNextMidnight(tz, t);
        assert.ok(s >= 60 && s <= 86_400, `tz ${tz} at ${new Date(t).toISOString()} gave ${s}`);
      }
    }
  });
});

describe("computeLifeStats", () => {
  describe("day index and year at the GMT+7 midnight boundary", () => {
    it("Dec 31 16:59Z is still Dec 31 locally", () => {
      const s = at(utc(2025, 12, 31, 16, 59), 420, "2000-01-01");
      assert.equal(s.daysInCurrentYear, 365);
      assert.equal(s.currentOngoingDayIndex, 364);
      assert.equal(s.daysLeftThisYear, 0);
      assert.equal(s.age, 25);
    });

    it("Dec 31 17:01Z is already Jan 1 locally", () => {
      const s = at(utc(2025, 12, 31, 17, 1), 420, "2000-01-01");
      assert.equal(s.daysInCurrentYear, 365);
      assert.equal(s.currentOngoingDayIndex, 0);
      assert.equal(s.daysLeftThisYear, 364);
      assert.equal(s.age, 26);
    });

    it("Jan 1 16:59Z is still Jan 1 locally", () => {
      const s = at(utc(2026, 1, 1, 16, 59));
      assert.equal(s.currentOngoingDayIndex, 0);
      assert.equal(s.daysLeftThisYear, 364);
    });

    it("Jan 1 17:01Z is Jan 2 locally", () => {
      const s = at(utc(2026, 1, 1, 17, 1));
      assert.equal(s.currentOngoingDayIndex, 1);
      assert.equal(s.daysLeftThisYear, 363);
    });

    it("a western zone flips the year at its own midnight instead", () => {
      const before = at(utc(2026, 1, 1, 4, 59), -300, "2000-01-01");
      assert.equal(before.currentOngoingDayIndex, 364);
      assert.equal(before.age, 25);
      const after = at(utc(2026, 1, 1, 5, 1), -300, "2000-01-01");
      assert.equal(after.currentOngoingDayIndex, 0);
      assert.equal(after.age, 26);
    });
  });

  describe("leap years", () => {
    it("reports 366 days in a leap year and 365 otherwise", () => {
      assert.equal(at(utc(2024, 6, 15, 12)).daysInCurrentYear, 366);
      assert.equal(at(utc(2025, 6, 15, 12)).daysInCurrentYear, 365);
    });

    it("Dec 31 of a leap year is index 365 with nothing left", () => {
      const s = at(utc(2024, 12, 31, 5));
      assert.equal(s.currentOngoingDayIndex, 365);
      assert.equal(s.daysLeftThisYear, 0);
    });

    it("day index + days left + today always equals the year length", () => {
      for (const now of [utc(2024, 1, 1, 5), utc(2024, 2, 29, 5), utc(2024, 12, 31, 5), utc(2025, 1, 1, 5), utc(2025, 12, 31, 5)]) {
        const s = at(now);
        assert.equal(s.currentOngoingDayIndex + s.daysLeftThisYear + 1, s.daysInCurrentYear);
      }
    });
  });

  describe("age", () => {
    const NOON_JUN_15 = utc(2026, 6, 15, 5);

    it("counts the anniversary day itself", () => {
      assert.equal(at(NOON_JUN_15, 420, "1990-06-15").age, 36);
    });

    it("is one less when the anniversary is tomorrow", () => {
      assert.equal(at(NOON_JUN_15, 420, "1990-06-16").age, 35);
    });

    it("is full when the anniversary was yesterday", () => {
      assert.equal(at(NOON_JUN_15, 420, "1990-06-14").age, 36);
    });

    it("flips at local midnight, not UTC midnight", () => {
      assert.equal(at(utc(2026, 6, 14, 16, 59), 420, "1990-06-15").age, 35);
      assert.equal(at(utc(2026, 6, 14, 17, 1), 420, "1990-06-15").age, 36);
    });

    it("a Feb 29 birthday ages on Mar 1 in a non-leap year", () => {
      assert.equal(at(utc(2025, 2, 28, 5), 420, "2000-02-29").age, 24);
      assert.equal(at(utc(2025, 3, 1, 5), 420, "2000-02-29").age, 25);
    });

    it("a Feb 29 birthday ages on Feb 29 in a leap year", () => {
      assert.equal(at(utc(2028, 2, 28, 5), 420, "2000-02-29").age, 27);
      assert.equal(at(utc(2028, 2, 29, 5), 420, "2000-02-29").age, 28);
    });
  });

  describe("week", () => {
    it("Sunday is the last day of a Monday-based week", () => {
      const s = at(utc(2026, 6, 14, 5));
      assert.equal(s.weekDayIndex, 6);
      assert.equal(s.daysLeftThisWeek, 0);
    });

    it("Monday starts a new week", () => {
      const s = at(utc(2026, 6, 15, 5));
      assert.equal(s.weekDayIndex, 0);
      assert.equal(s.daysLeftThisWeek, 6);
    });

    it("flips from Sunday to Monday at local midnight", () => {
      const sunday = at(utc(2026, 6, 14, 16, 59));
      assert.equal(sunday.weekDayIndex, 6);
      assert.equal(sunday.daysLeftThisWeek, 0);
      const monday = at(utc(2026, 6, 14, 17, 1));
      assert.equal(monday.weekDayIndex, 0);
      assert.equal(monday.daysLeftThisWeek, 6);
    });

    it("index and days left always sum to six", () => {
      for (let d = 0; d < 7; d++) {
        const s = at(utc(2026, 6, 15 + d, 5));
        assert.equal(s.weekDayIndex, d);
        assert.equal(s.weekDayIndex + s.daysLeftThisWeek, 6);
      }
    });
  });

  describe("life span", () => {
    it("returns the configured life expectancy", () => {
      const s = at(utc(2026, 6, 15, 5), 420, BIRTHDAY, 85);
      assert.equal(s.life, 85);
      assert.equal(s.totalDaysInLife, 85 * 365.25);
      assert.equal(at(utc(2026, 6, 15, 5), 420, BIRTHDAY, 1).life, 1);
    });

    it("counts whole local days lived since the birthday", () => {
      assert.equal(at(utc(2000, 1, 1, 16, 59), 420, "2000-01-01").daysLived, 0);
      assert.equal(at(utc(2000, 1, 1, 17, 0), 420, "2000-01-01").daysLived, 1);
    });

    it("days left is the floored remainder of the life span", () => {
      assert.equal(at(utc(2000, 1, 1, 16, 59), 420, "2000-01-01").daysLeft, 29_220);
      assert.equal(at(utc(2000, 1, 1, 17, 0), 420, "2000-01-01").daysLeft, 29_219);
    });

    it("days left never goes negative", () => {
      assert.equal(at(utc(2026, 6, 15, 5), 420, "1900-01-01", 1).daysLeft, 0);
    });
  });

  it("defaults the zone to GMT+7", () => {
    const now = utc(2026, 3, 10, 17, 1);
    assert.deepEqual(computeLifeStats(BIRTHDAY, LIFE, now), computeLifeStats(BIRTHDAY, LIFE, now, 420));
    assert.notDeepEqual(computeLifeStats(BIRTHDAY, LIFE, now), computeLifeStats(BIRTHDAY, LIFE, now, 0));
  });
});
