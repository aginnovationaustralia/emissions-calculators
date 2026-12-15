import { isDefined } from '@/common/filters';
import { FullCAMAreaInputTransformed } from './input';
import { isInReportingYear, reportingYearOfDate } from './reporting-year';
import { Result } from './result';
import {
  AreaPlotContent,
  FullCAMAreaResult,
  FullCAMOutputLine,
  FullCAMResult,
  FullCAMSubmission,
  InputAreaWithOutputKeyFields,
} from './types';

function extractFloatByColumnIndex(
  lineValues: string[],
  index: number,
): number {
  const value = lineValues[index];
  if (value === undefined) {
    return 0;
  }
  return parseFloat(value);
}

export const generateCsvLines = (
  csvString: string,
): FullCAMResult<FullCAMOutputLine[]> => {
  const lines = csvString.split('\n');

  if (lines.length < 2) {
    return Result.err({
      step: 'extract-results',
      message: 'Invalid CSV output: no data',
    });
  }

  const csvHeader = lines[0];
  const columnNames = csvHeader.split(',');
  // console.log('columnNames', columnNames);
  const firstLineValues = lines[1].split(',');
  if (columnNames.length === 3) {
    return Result.err({
      step: 'extract-results',
      message: `Batch error: ${firstLineValues[2] ?? firstLineValues}`,
    });
  }

  const indexCMassOfTrees = columnNames.indexOf('"C mass of trees  (tC/ha)"');
  const indexCH4EmittedDueToFire = columnNames.indexOf(
    '"CH4 emitted due to fire (tCH4/ha)"',
  );
  const indexN2OEmittedDueToFire = columnNames.indexOf(
    '"N2O emitted due to fire (tN2O/ha)"',
  );
  const indexCMassOfForestDebris = columnNames.indexOf(
    '"C mass of forest debris  (tC/ha)"',
  );

  const indexCMassOfForestProducts = columnNames.indexOf(
    '"C mass of forest products  (tC/ha)"',
  );

  // console.log(columnNames);
  // console.log(indexCMassOfForestProducts);

  const indexYear = columnNames.indexOf('Year');
  const indexMonth = columnNames.indexOf('Step In Year');
  const indexDecimalYear = columnNames.indexOf('Dec. Year');

  const summary = lines
    .map((line): FullCAMOutputLine | undefined => {
      if (line === '') {
        return undefined;
      }
      const values = line.split(',');

      const valueYear = values[indexYear];
      const valueMonth = values[indexMonth];
      const valueDecimalYear = values[indexDecimalYear];

      return {
        year: parseInt(valueYear),
        month: parseInt(valueMonth),
        decimalYear: parseFloat(valueDecimalYear),
        carbonMassOfTreesTCPerHectare: extractFloatByColumnIndex(
          values,
          indexCMassOfTrees,
        ),
        ch4EmittedDueToFireTCH4PerHectare: extractFloatByColumnIndex(
          values,
          indexCH4EmittedDueToFire,
        ),
        n2oEmittedDueToFireTN2OPerHectare: extractFloatByColumnIndex(
          values,
          indexN2OEmittedDueToFire,
        ),
        carbonMassOfForestDebrisTCPerHectare: extractFloatByColumnIndex(
          values,
          indexCMassOfForestDebris,
        ),
        carbonMassOfForestProductsTCPerHectare: extractFloatByColumnIndex(
          values,
          indexCMassOfForestProducts,
        ),
      };
    })
    .filter(isDefined);

  return Result.ok(summary);
};

/*
Summary field definitions: see FullCAMOutputKeyFields in ./types.ts

Determining tree and debris carbon for plantings, regeneration, farm forestry and commercial plantation forestry

To determine Ct,i,j,y and Cd,i,j,y, find the last row for the year y in their respective columns of
the output CSV as indicated in Table 11.
The last entry will be the last month of the year. This will be where the “Step In Year”
column contains 6 (for financial year) or 12 (for calendar year).

To determine Ct,i,j,y-1 and Cd,i,j,y-1, find the last row for the year before y in their respective
columns of the output CSV as indicated in Table 11. For example, if y is the financial year
2015-16, then y-1 is the financial year 2014-15. Alternatively, if y is the calendar year 2016,
then y-1 is the calendar year 2015.

To determine Cp,i,j=6-7,y, find the row corresponding to the date of the clearing with
product recovery event. If this is the first clearing with product recovery event, then
Cp,i,j=6-7,y is equal to the value in this cell. If the simulation contains an earlier clearing
with product recovery event, then there may be some carbon in the “C mass of forest
products (tC/ha)” column remaining from the previous clearing event. In that case,
Cp,i,j=6-7,y is equal to the difference between the value in the highlighted and previous
rows. (Not implemented: CSV line type has no forest-products column yet; returns 0.)

Determining emissions from biomass burning

To determine Eg,i,j,y where g = CH4, sum all the rows in the “CH4 emitted due to fire (tCH4/ha)” column within the year y.
To determine Eg,i,j,y where g = N2O, sum all the rows in the “N2O emitted due to fire (tN2O/ha)” column within the year y.
*/

export type ExtractionOptions = {
  startYear: number;
  startMonth: number;
  endYear: number;
  endMonth: number;
};

function findLastRowForYearMonth(
  lines: FullCAMOutputLine[],
  year: number,
  month: number,
): FullCAMOutputLine | undefined {
  let found: FullCAMOutputLine | undefined;
  for (const line of lines) {
    if (line.year === year && line.month === month) {
      found = line;
    }
  }
  return found;
}

function findRequiredRow(
  lines: FullCAMOutputLine[],
  year: number,
  month: number,
  label: string,
): FullCAMResult<FullCAMOutputLine> {
  const row = findLastRowForYearMonth(lines, year, month);
  if (!row) {
    return Result.err({
      step: 'extract-results',
      message: `FullCAM summary: no output row for ${label} at year=${year}, month=${month} (terminal month per reporting period).`,
    });
  }
  return Result.ok(row);
}

function isInReportingYearForEmissions(
  line: FullCAMOutputLine,
  endYear: number,
  endMonth: number,
): boolean {
  return isInReportingYear(line.year, line.month, endYear, endMonth);
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function sumFireForReportingYear(
  lines: FullCAMOutputLine[],
  endYear: number,
  endMonth: number,
): { ch4: number; n2o: number } {
  let ch4 = 0;
  let n2o = 0;
  for (const line of lines) {
    if (!isInReportingYearForEmissions(line, endYear, endMonth)) {
      continue;
    }
    ch4 += finiteOrZero(line.ch4EmittedDueToFireTCH4PerHectare);
    n2o += finiteOrZero(line.n2oEmittedDueToFireTN2OPerHectare);
  }
  return { ch4, n2o };
}

/*
To determine Cp,i,j=6-7,y, find the row corresponding to the date of the clearing with
product recovery event. If this is the first clearing with product recovery event, then
Cp,i,j=6-7,y is equal to the value in this cell. If the simulation contains an earlier clearing
with product recovery event, then there may be some carbon in the “C mass of forest
products (tC/ha)” column remaining from the previous clearing event. In that case,
Cp,i,j=6-7,y is equal to the difference between the value in the highlighted and previous
rows.

NOTE: We don't always have the clearing event details. Just search through lines until the first row with a non zero value for the "C mass of forest products (tC/ha)" column.
*/
const findCarbonMassInForestProductsForEvent = (
  lines: FullCAMOutputLine[],
): FullCAMResult<number> => {
  const firstRowWithProducts = lines.find(
    (line) => line.carbonMassOfForestProductsTCPerHectare > 0,
  );

  return Result.ok(
    firstRowWithProducts?.carbonMassOfForestProductsTCPerHectare ?? 0,
  );
};

/** The reporting year the clearing falls in, e.g. 2024 for a clearing in September 2023 when reporting financial years */
const getClearingEventYear = (input: FullCAMAreaInputTransformed) => {
  if (input.initialTrees === false || input.clearingEvent === undefined) {
    return undefined;
  }

  return reportingYearOfDate(input.clearingEvent.clearingDate, input.endMonth);
};

const getKeyValuesForLandClearing = (
  lines: FullCAMOutputLine[],
  endMonth: number,
  area: AreaPlotContent,
) => {
  const clearingYear = getClearingEventYear(area.input);

  if (!clearingYear) {
    return Result.ok({
      carbonMassInTreesYearBeforeClearingTonnesPerHectare: 0,
      carbonMassInTrees20YearsAfterClearingTonnesPerHectare: 0,
      carbonMassInDebrisYearBeforeClearingTonnesPerHectare: 0,
      carbonMassInDebris20YearsAfterClearingTonnesPerHectare: 0,
    });
  }

  const yearBeforeClearing = clearingYear - 1;
  const after20Years = clearingYear + 19;

  const rowYearBeforeClearing = findRequiredRow(
    lines,
    yearBeforeClearing,
    endMonth,
    'year before clearing',
  );
  const rowAfter20Years = findRequiredRow(
    lines,
    after20Years,
    endMonth,
    '20 years after clearing',
  );

  if (rowYearBeforeClearing.isErr) {
    return Result.err({ area, error: rowYearBeforeClearing.error });
  }

  if (rowAfter20Years.isErr) {
    return Result.err({ area, error: rowAfter20Years.error });
  }

  return Result.ok({
    carbonMassInTreesYearBeforeClearingTonnesPerHectare:
      rowYearBeforeClearing.value.carbonMassOfTreesTCPerHectare,
    carbonMassInTrees20YearsAfterClearingTonnesPerHectare:
      rowAfter20Years.value.carbonMassOfTreesTCPerHectare,
    carbonMassInDebrisYearBeforeClearingTonnesPerHectare:
      rowYearBeforeClearing.value.carbonMassOfForestDebrisTCPerHectare,
    carbonMassInDebris20YearsAfterClearingTonnesPerHectare:
      rowAfter20Years.value.carbonMassOfForestDebrisTCPerHectare,
  });
};

/**
 * Builds {@link FullCAMOutputKeyFields} from sorted monthly FullCAM lines. See block comment above
 * {@link ExtractionOptions} for methodology; calendar vs financial year follows `endMonth` (12 vs 6).
 */
export const generateSummaryFromLines = (
  lines: FullCAMOutputLine[],
  area: AreaPlotContent,
): FullCAMAreaResult<InputAreaWithOutputKeyFields> => {
  const { endYear, endMonth } = area.input;

  // NOTE: Guidelines chapter implies end month should always be a terminal, but example plots include other final months
  const terminalMonth = endMonth;
  const prevYear = endYear - 1;

  const rowY = findRequiredRow(lines, endYear, terminalMonth, 'current year y');
  if (rowY.isErr) {
    return Result.err({ area, error: rowY.error });
  }

  const rowY1 = findRequiredRow(
    lines,
    prevYear,
    terminalMonth,
    'previous year y-1',
  );
  if (rowY1.isErr) {
    return Result.err({ area, error: rowY1.error });
  }

  const { ch4, n2o } = sumFireForReportingYear(lines, endYear, endMonth);

  const carbonMassInForestProductsPerHectareResult =
    findCarbonMassInForestProductsForEvent(lines);

  if (carbonMassInForestProductsPerHectareResult.isErr) {
    return Result.err({
      area,
      error: carbonMassInForestProductsPerHectareResult.error,
    });
  }

  const carbonMassInForestProductsPerHectare =
    carbonMassInForestProductsPerHectareResult.value;

  const keyFieldsForLandClearing = getKeyValuesForLandClearing(
    lines,
    endMonth,
    area,
  );

  if (keyFieldsForLandClearing.isErr) {
    return keyFieldsForLandClearing;
  }

  return Result.ok({
    area,
    keyFields: {
      carbonMassInTreesPerHectare: rowY.value.carbonMassOfTreesTCPerHectare, // Ct,i,j,y
      carbonMassInDebrisPerHectare:
        rowY.value.carbonMassOfForestDebrisTCPerHectare, // Cd,i,j,y
      carbonMassInTreesPerHectarePrevYear:
        rowY1.value.carbonMassOfTreesTCPerHectare, // Ct,i,j,y-1
      carbonMassInDebrisPerHectarePrevYear:
        rowY1.value.carbonMassOfForestDebrisTCPerHectare, // Cd,i,j,y-1
      carbonMassInForestProductsPerHectare, // Cp,i,j=6-7
      ch4FromBiomassBurningPerHectare: ch4, // Eg,i,j,y for g = CH4
      n2oFromBiomassBurningPerHectare: n2o, // Eg,i,j,y for g = N2O
      ...keyFieldsForLandClearing.value,
    },
  });
};

export const extractKeyFieldsFromFullCAMOutput = (
  submission: FullCAMSubmission,
): FullCAMAreaResult<InputAreaWithOutputKeyFields> => {
  const { area, outputCsv } = submission;
  const linesResult = generateCsvLines(outputCsv);
  if (linesResult.isErr) {
    return Result.err({
      area,
      error: linesResult.error,
    });
  }

  return generateSummaryFromLines(linesResult.value, area);
};
