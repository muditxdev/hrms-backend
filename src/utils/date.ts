/**
 * Date utilities using UTC storage with Asia/Kolkata (IST, UTC+05:30) calendar alignment.
 * All attendance and leave dates are stored as UTC midnight (00:00:00.000Z) for the intended calendar day.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Parses a YYYY-MM-DD string or Date into UTC midnight (00:00:00.000Z) of that calendar date.
 */
export const normalizeDateUTC = (input: string | Date): Date => {
  if (typeof input === 'string') {
    const datePart = input.split('T')[0];
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
    if (match) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      return new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
    }
  }
  const d = new Date(input);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

/**
 * Returns today's calendar date in Asia/Kolkata as a UTC midnight Date object.
 */
export const getTodayISTAsUTC = (): Date => {
  const nowIST = new Date(Date.now() + IST_OFFSET_MS);
  return new Date(Date.UTC(nowIST.getUTCFullYear(), nowIST.getUTCMonth(), nowIST.getUTCDate(), 0, 0, 0, 0));
};

/**
 * Calculates inclusive calendar days between two dates.
 */
export const calculateInclusiveDays = (start: Date, end: Date): number => {
  const s = normalizeDateUTC(start).getTime();
  const e = normalizeDateUTC(end).getTime();
  const diffDays = Math.round((e - s) / (1000 * 60 * 60 * 24));
  return diffDays + 1;
};

/**
 * Returns start (inclusive) and end (inclusive) UTC midnight Dates for a given year and 1-based month.
 */
export const getMonthDateRange = (year: number, month: number): { start: Date; end: Date } => {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
};

/**
 * Formats a Date to YYYY-MM-DD in UTC.
 */
export const formatDateYMD = (date: Date): string => {
  return date.toISOString().split('T')[0];
};
