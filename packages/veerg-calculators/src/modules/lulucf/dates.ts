import { z } from 'zod';

/**
 * Date handling for LULUCF. Dates are supplied as ISO dates (YYYY-MM-DD) and held as UTC midnight,
 * so adding months or years never shifts them across a day boundary.
 */

/** An ISO date input (YYYY-MM-DD), parsed to a Date at UTC midnight */
export const isoDateInput = (description: string) =>
  z.iso
    .date()
    .meta({ description })
    .transform((value) => new Date(value));

/** Formats a date held as UTC midnight back to an ISO date (YYYY-MM-DD) */
export const toIsoDate = (date: Date): string => {
  const pad = (value: number) => value.toString().padStart(2, '0');

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

/**
 * Adds whole months to a date. A day that doesn't exist in the target month is moved back to the
 * last day of that month, as Excel's EDATE does (e.g. 29 Feb + 12 months = 28 Feb).
 */
export const addMonths = (date: Date, months: number): Date => {
  const target = date.getUTCMonth() + months;
  const year = date.getUTCFullYear() + Math.floor(target / 12);
  const month = ((target % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
};

export const addYears = (date: Date, years: number): Date =>
  addMonths(date, years * 12);

/** A reporting period of 12 months, from its start date (inclusive) to its end (exclusive) */
export type ReportingPeriod = { start: Date; end: Date };

export const reportingPeriodFrom = (start: Date): ReportingPeriod => ({
  start,
  end: addYears(start, 1),
});

export const isInPeriod = (date: Date, period: ReportingPeriod) =>
  date >= period.start && date < period.end;

/**
 * The years since clearing (s) for a reporting period: the number of whole years after the clearing
 * date at which an anniversary of the clearing falls in the period. A clearing within the period is
 * year 0. The result is undefined if the clearing is after the period.
 *
 * This matches the way the VEERG workbooks date each year of the 20 year allocation of a clearing.
 */
export const yearsSinceClearingFor = (
  clearingDate: Date,
  period: ReportingPeriod,
): number | undefined => {
  if (clearingDate >= period.end) {
    return undefined;
  }

  let years = Math.max(
    0,
    period.start.getUTCFullYear() - clearingDate.getUTCFullYear(),
  );

  while (addYears(clearingDate, years) < period.start) {
    years += 1;
  }

  while (years > 0 && addYears(clearingDate, years - 1) >= period.start) {
    years -= 1;
  }

  return years;
};
