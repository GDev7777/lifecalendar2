export type LifeStats = {
  age: number;
  daysLived: number;
  daysLeft: number;
  totalDaysInLife: number;
  daysInCurrentYear: number;
  currentOngoingDayIndex: number;
  daysLeftThisYear: number;
  daysLeftThisWeek: number;
  weekDayIndex: number;
};

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

export function computeLifeStats(
  birthdayStr: string,
  lifeExpectancy: number,
  nowMs = Date.now(),
): LifeStats {
  const birthday = new Date(birthdayStr);
  const birthYear = birthday.getUTCFullYear();
  const birthMonth = birthday.getUTCMonth();
  const birthDate = birthday.getUTCDate();

  const bangkokTimeMs = nowMs + BANGKOK_OFFSET_MS;
  const now = new Date(bangkokTimeMs);
  const nowYear = now.getUTCFullYear();
  const nowMonth = now.getUTCMonth();
  const nowDate = now.getUTCDate();

  const daysLived = Math.floor((bangkokTimeMs - birthday.getTime()) / MS_PER_DAY);
  const totalDaysInLife = lifeExpectancy * 365.25;
  const daysLeft = Math.max(0, Math.floor(totalDaysInLife - daysLived));

  let age = nowYear - birthYear;
  if (nowMonth < birthMonth || (nowMonth === birthMonth && nowDate < birthDate)) {
    age--;
  }

  const daysInCurrentYear = isLeapYear(nowYear) ? 366 : 365;
  const startOfYearMs = Date.UTC(nowYear, 0, 1);
  const currentOngoingDayIndex = Math.floor((bangkokTimeMs - startOfYearMs) / MS_PER_DAY);
  const daysLeftThisYear = Math.max(0, daysInCurrentYear - currentOngoingDayIndex - 1);

  const mondayBased = (now.getUTCDay() + 6) % 7;
  const daysLeftThisWeek = Math.max(0, 7 - mondayBased - 1);

  return {
    age,
    daysLived,
    daysLeft,
    totalDaysInLife,
    daysInCurrentYear,
    currentOngoingDayIndex,
    daysLeftThisYear,
    daysLeftThisWeek,
    weekDayIndex: mondayBased,
  };
}
