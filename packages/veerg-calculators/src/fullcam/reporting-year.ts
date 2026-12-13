/**
 * The reporting years FullCAM results are extracted for. A reporting year ending in June is a
 * financial year (July to June). Any other end month is treated as a calendar year, matching the
 * extraction of the reporting year's values from the FullCAM output.
 */

const isFinancialYear = (endMonth: number) => endMonth === 6;

/**
 * The year that the reporting year containing a month ends in. For a financial year, July to
 * December belong to the year ending the following June.
 *
 * @param month 1 (January) to 12 (December)
 */
export const reportingYearOf = (
  year: number,
  month: number,
  endMonth: number,
): number => (isFinancialYear(endMonth) && month >= 7 ? year + 1 : year);

export const isInReportingYear = (
  year: number,
  month: number,
  endYear: number,
  endMonth: number,
): boolean => reportingYearOf(year, month, endMonth) === endYear;

/** The year a date, held as UTC midnight, is reported in */
export const reportingYearOfDate = (date: Date, endMonth: number): number =>
  reportingYearOf(date.getUTCFullYear(), date.getUTCMonth() + 1, endMonth);

/** The first day of the reporting year ending in endYear, as an ISO date (YYYY-MM-DD) */
export const reportingYearStartDate = (
  endYear: number,
  endMonth: number,
): string =>
  isFinancialYear(endMonth) ? `${endYear - 1}-07-01` : `${endYear}-01-01`;
