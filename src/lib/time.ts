export type LifeStats = {
  age: number;
  /** Life expectancy in years, as configured. Grids size themselves from this. */
  life: number;
  daysLived: number;
  daysLeft: number;
  totalDaysInLife: number;
  daysInCurrentYear: number;
  currentOngoingDayIndex: number;
  daysLeftThisYear: number;
  daysLeftThisWeek: number;
  weekDayIndex: number;
  /** Today's local date, YYYY-MM-DD, in the configured zone. */
  today: string;
};

/** Minutes east of UTC. 420 = GMT+7 (Asia/Bangkok), the original hardcoded rollover. */
export const DEFAULT_TZ_MINUTES = 420;
export const MIN_TZ_MINUTES = -720;
export const MAX_TZ_MINUTES = 840;

export const MS_PER_DAY = 1000 * 60 * 60 * 24;
const MS_PER_MINUTE = 1000 * 60;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Strict YYYY-MM-DD validator. Rejects impossible dates (2023-02-30, 0000-00-00),
 * anything Date.parse cannot read, and dates more than a day in the future.
 */
export function isBirthday(value: string, nowMs = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return false;
  if (new Date(t).toISOString().slice(0, 10) !== value) return false;
  return t <= nowMs + MS_PER_DAY;
}

/** Local (tz-shifted) epoch ms. Read UTC fields from a Date built on this to get local calendar fields. */
export function toLocalMs(nowMs: number, tzMinutes: number): number {
  return nowMs + tzMinutes * MS_PER_MINUTE;
}

/** Seconds until the next local midnight in the given zone. Never below 60. */
export function secondsUntilNextMidnight(tzMinutes = DEFAULT_TZ_MINUTES, nowMs = Date.now()): number {
  const local = toLocalMs(nowMs, tzMinutes);
  const intoDay = ((local % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY;
  return Math.max(60, Math.ceil((MS_PER_DAY - intoDay) / 1000));
}

export function computeLifeStats(
  birthdayStr: string,
  lifeExpectancy: number,
  nowMs = Date.now(),
  tzMinutes = DEFAULT_TZ_MINUTES,
): LifeStats {
  const birthday = new Date(birthdayStr);
  const birthYear = birthday.getUTCFullYear();
  const birthMonth = birthday.getUTCMonth();
  const birthDate = birthday.getUTCDate();

  const localMs = toLocalMs(nowMs, tzMinutes);
  const now = new Date(localMs);
  const nowYear = now.getUTCFullYear();
  const nowMonth = now.getUTCMonth();
  const nowDate = now.getUTCDate();

  const daysLived = Math.floor((localMs - birthday.getTime()) / MS_PER_DAY);
  const totalDaysInLife = lifeExpectancy * 365.25;
  const daysLeft = Math.max(0, Math.floor(totalDaysInLife - daysLived));

  let age = nowYear - birthYear;
  if (nowMonth < birthMonth || (nowMonth === birthMonth && nowDate < birthDate)) {
    age--;
  }

  const daysInCurrentYear = isLeapYear(nowYear) ? 366 : 365;
  const startOfYearMs = Date.UTC(nowYear, 0, 1);
  const currentOngoingDayIndex = Math.floor((localMs - startOfYearMs) / MS_PER_DAY);
  const daysLeftThisYear = Math.max(0, daysInCurrentYear - currentOngoingDayIndex - 1);

  const mondayBased = (now.getUTCDay() + 6) % 7;
  const daysLeftThisWeek = Math.max(0, 7 - mondayBased - 1);

  return {
    age,
    life: lifeExpectancy,
    daysLived,
    daysLeft,
    totalDaysInLife,
    daysInCurrentYear,
    currentOngoingDayIndex,
    daysLeftThisYear,
    daysLeftThisWeek,
    weekDayIndex: mondayBased,
    today: now.toISOString().slice(0, 10),
  };
}

/** Whole days from one YYYY-MM-DD date to another; negative when `to` is earlier. NaN for unreadable input. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / MS_PER_DAY);
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** Calendar parts of a YYYY-MM-DD date, without going through the machine's time zone. */
export function dateParts(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split("-").map(Number);
  return { year: year || 1970, month: clampInt(month, 1, 12) - 1, day: clampInt(day, 1, 31) };
}

function clampInt(n: number, min: number, max: number): number {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
}

/** A real calendar date as YYYY-MM-DD, past or future (unlike `isBirthday`, which rejects the future). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(value);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value;
}
