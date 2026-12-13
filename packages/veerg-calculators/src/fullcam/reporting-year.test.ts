import {
  isInReportingYear,
  reportingYearOfDate,
  reportingYearStartDate,
} from './reporting-year';

describe('FullCAM reporting years', () => {
  it('puts July to December in the financial year ending the following June', () => {
    expect(reportingYearOfDate(new Date('2023-06-30'), 6)).toBe(2023);
    expect(reportingYearOfDate(new Date('2023-07-01'), 6)).toBe(2024);
    expect(reportingYearOfDate(new Date('2023-12-31'), 6)).toBe(2024);
  });

  it('uses the calendar year for a reporting year ending in December', () => {
    expect(reportingYearOfDate(new Date('2023-01-01'), 12)).toBe(2023);
    expect(reportingYearOfDate(new Date('2023-12-31'), 12)).toBe(2023);
  });

  it('matches the months in the reporting year', () => {
    expect(isInReportingYear(2023, 7, 2024, 6)).toBe(true);
    expect(isInReportingYear(2024, 6, 2024, 6)).toBe(true);
    expect(isInReportingYear(2024, 7, 2024, 6)).toBe(false);
    expect(isInReportingYear(2024, 1, 2024, 12)).toBe(true);
    expect(isInReportingYear(2023, 12, 2024, 12)).toBe(false);
  });

  it('starts the reporting year in July for a financial year, otherwise January', () => {
    expect(reportingYearStartDate(2024, 6)).toBe('2023-07-01');
    expect(reportingYearStartDate(2024, 12)).toBe('2024-01-01');
  });
});
