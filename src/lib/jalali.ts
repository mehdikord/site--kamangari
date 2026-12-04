// Jalali (Solar Hijri) calendar arithmetic and Tehran wall-clock helpers.
// Dates are always stored as UTC timestamps; only what the admin sees and picks is Jalali, in Iran time.
// Conversion follows the jalaali-js algorithm (Borkowski / Pournader breaks table).

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

const div = (a: number, b: number) => ~~(a / b);
const mod = (a: number, b: number) => a - ~~(a / b) * b;

function jalCal(jy: number) {
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;
  for (let i = 1; i < BREAKS.length; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number) {
  const d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number) {
  const { gy, march } = jalCal(jy);
  return g2d(gy, 3, march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number) {
  const { gy } = d2g(jdn);
  let jy = gy - 621;
  const r = jalCal(jy);
  let k = jdn - g2d(gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export interface JalaliDate {
  jy: number;
  /** 1–12 */
  jm: number;
  jd: number;
}

export const toJalali = (gy: number, gm: number, gd: number): JalaliDate => d2j(g2d(gy, gm, gd));

export function toGregorian(jy: number, jm: number, jd: number) {
  const { gy, gm, gd } = d2g(j2d(jy, jm, jd));
  return { gy, gm, gd };
}

export const isLeapJalaliYear = (jy: number) => jalCal(jy).leap === 0;

export const jalaliMonthLength = (jy: number, jm: number) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isLeapJalaliYear(jy) ? 30 : 29);

/** 0 = Saturday … 6 = Friday (the Iranian week starts on Saturday). */
export function jalaliWeekday(jy: number, jm: number, jd: number) {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return (new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay() + 1) % 7;
}

export const JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
export const WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
export const WEEKDAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

/* ─── Iran time ──────────────────────────────────────────── */

export const IRAN_TIME_ZONE = "Asia/Tehran";

const wallParts = new Intl.DateTimeFormat("en-US", {
  timeZone: IRAN_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** What a clock in Tehran shows at this instant (Gregorian). */
function tehranWall(date: Date) {
  const get = Object.fromEntries(wallParts.formatToParts(date).map((p) => [p.type, Number(p.value)]));
  return { gy: get.year, gm: get.month, gd: get.day, hour: get.hour % 24, minute: get.minute, second: get.second };
}

export interface JalaliDateTime extends JalaliDate {
  hour: number;
  minute: number;
}

/** A UTC instant as Jalali date and time in Iran. */
export function toJalaliDateTime(date: Date): JalaliDateTime {
  const w = tehranWall(date);
  return { ...toJalali(w.gy, w.gm, w.gd), hour: w.hour, minute: w.minute };
}

/** The UTC instant of a Jalali date and time in Iran (handles the historical daylight-saving offsets too). */
export function fromJalaliDateTime({ jy, jm, jd, hour, minute }: JalaliDateTime): Date {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  const wanted = Date.UTC(gy, gm - 1, gd, hour, minute);
  let utc = wanted - 210 * 60_000; // +03:30
  for (let i = 0; i < 3; i += 1) {
    const w = tehranWall(new Date(utc));
    const diff = Date.UTC(w.gy, w.gm - 1, w.gd, w.hour, w.minute) - wanted;
    if (diff === 0) break;
    utc -= diff;
  }
  return new Date(utc);
}

export const todayJalali = () => toJalaliDateTime(new Date());
