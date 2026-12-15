import {
  calculate_16_2_1_4_BiomassBurningCH4,
  calculate_16_2_1_4_BiomassBurningN2O,
} from '@/modules/lulucf/16.2-land-use-change-forestry';
import {
  LULUCFParentInput,
  LULUCFParentInputSchema,
  LULUCFParentInputTransformed,
} from '@/modules/lulucf/input';
import { LandClearingForestToGrasslandInput } from '@/modules/lulucf/land-use-change-activity-input';
import { getSheet } from '@/test/common/sheets';
import { nv } from '@/tools/inputs';
import XLSX from 'xlsx-populate';
import { fromLulucfInput } from './lulucf-domain';
import {
  compareInputsAndOutputs,
  createSheetExtractor,
} from '../sheet-comparison';

const columnMassCH4PerHectare = 'B';
const columnMassN2OPerHectare = 'C';
const columnAreaBurnt = 'D';

const getCalculatorInput = (
  sheet: XLSX.Sheet,
  row: number,
): LULUCFParentInputTransformed | undefined => {
  const cell = (column: string, offset: number = 0) =>
    sheet
      .cell(`${column}${row + offset}`)
      .value()
      ?.toString();

  if (cell('A') === undefined) {
    return undefined;
  }

  const massCH4PerHectare = Number(cell(columnMassCH4PerHectare));
  const massN2OPerHectare = Number(cell(columnMassN2OPerHectare));
  const areaBurnt = Number(cell(columnAreaBurnt));

  const activity: LandClearingForestToGrasslandInput = {
    isInLeachingZone: false,
    pastureProductionSystem: 'Irrigated pasture',
    type: 'landClearingForestToGrassland',
    carbonMassInTreesCurrentYearTonnesPerHectare: nv(0),
    carbonMassInTreesPreviousYearTonnesPerHectare: nv(0),
    carbonMassInDebrisCurrentYearTonnesPerHectare: nv(0),
    carbonMassInDebrisPreviousYearTonnesPerHectare: nv(0),
    clearingDate: '2025-01-01',
    productIntensity: {
      simulation: {
        carbonMassInTreesBeforeClearingTonnesPerHectare: nv(0),
        carbonMassInTrees20YearsAfterClearingTonnesPerHectare: nv(0),
        carbonMassInDebrisBeforeClearingTonnesPerHectare: nv(0),
        carbonMassInDebris20YearsAfterClearingTonnesPerHectare: nv(0),
      },
    },
    burns: [
      {
        date: '2025-06-01',
        fireType: 'plannedBurn',
        areaBurntHectares: nv(areaBurnt),
        massCH4TonnesPerHectare: nv(massCH4PerHectare),
        massN2OTonnesPerHectare: nv(massN2OPerHectare),
      },
    ],
    region: 'Arnhem Coast',
    activityAreaHectares: nv(100),
  };

  const lulucfInput: LULUCFParentInput = {
    landUse: {
      reportingPeriodStartDate: '2025-01-01',
      activities: [activity],
    },
  };

  return LULUCFParentInputSchema.parse(lulucfInput);
};

const getExpectedOutputCH4 = (sheet: XLSX.Sheet, row: number): number => {
  return Number(sheet.cell(`E${row}`).value());
};

const getExpectedOutputN2O = (sheet: XLSX.Sheet, row: number): number => {
  return Number(sheet.cell(`F${row}`).value());
};

const extractInputsAndOutputCH4 = createSheetExtractor(
  getCalculatorInput,
  getExpectedOutputCH4,
);

const extractInputsAndOutputN2O = createSheetExtractor(
  getCalculatorInput,
  getExpectedOutputN2O,
);

describe('16.2.1.4 Biomass Burning', () => {
  it('method 2 scenarios match spreadsheet results for CH4', async () => {
    const sheet = await getSheet(
      './src/modules/test/16-lulucf/16.2-lulucf.xlsx',
      '16.2.1.4',
    );

    const inputsAndOutputs = extractInputsAndOutputCH4(sheet, 11, '2');

    compareInputsAndOutputs(
      inputsAndOutputs,
      fromLulucfInput(calculate_16_2_1_4_BiomassBurningCH4),
      '16.2',
    );
  });

  it('method 2 scenarios match spreadsheet results for N2O', async () => {
    const sheet = await getSheet(
      './src/modules/test/16-lulucf/16.2-lulucf.xlsx',
      '16.2.1.4',
    );

    const inputsAndOutputs = extractInputsAndOutputN2O(sheet, 11, '2');

    compareInputsAndOutputs(
      inputsAndOutputs,
      fromLulucfInput(calculate_16_2_1_4_BiomassBurningN2O),
      '16.2',
    );
  });
});
