import { ExecutionContext } from '@/calculators/executionContext';
import { selectConstant } from '@/tools/constants';
import { num } from '@/tools/containers';
import { zeroCH4, zeroMassCarbon, zeroN2O } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import {
  extractActivityValues,
  IntensityFilter,
  LandUseActivityResult,
} from './activity-calculations';
import { ConstantsForLULUCF } from './constants';
export const calculate_16_2_1_2_ChangesInWoodyCarbonStocks = (
  results: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
) => {
  /*
    CLUC,j,y = SUM ∆Ci,j,y * Cg,CO2 * -1
    ∆Ci,j,y = (∆Ct,i,j,y + ∆Cd,i,j,y) * ai,j,y
    ∆Ct,i,j,y = Ct,i,j,y - Ct,i,j,y-1
    ∆Cd,i,j,y = Cd,i,j,y - Cd,i,j,y-1
  */
  const CgCO2 = selectConstant(
    context.constants.COMMON,
    'ELEMENTAL_TO_MOLECULAR_CO2',
  );

  return sum(
    extractActivityValues(results, 'woodyCarbonStocksChange', intensityFilter),
    zeroMassCarbon,
  )
    .multiply(CgCO2)
    .multiply(num(-1))
    .named('CLUC,j,y')
    .reference('16.2.1.2 (1)');
};

export const calculate_16_2_1_4_BiomassBurningCH4 = (
  results: LandUseActivityResult[],
  _context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
) => {
  /*
  ELUC,g,j,y = SUM (Eg,i,j,y * ag,i,j,y)
  */
  return sum(
    extractActivityValues(results, 'biomassBurningCH4', intensityFilter),
    zeroCH4,
  ).named('ELUC,g=ch4,j,y');
};

export const calculate_16_2_1_4_BiomassBurningN2O = (
  results: LandUseActivityResult[],
  _context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
) => {
  /*
  ELUC,g,j,y = SUM (Eg,i,j,y * ag,i,j,y)
  */
  return sum(
    extractActivityValues(results, 'biomassBurningN2O', intensityFilter),
    zeroN2O,
  ).named('ELUC,g=n2o,j,y');
};

/**
 * 16.2.1.4 biomass burning allocated to intensities. Each activity's value has already left out
 * debris burns on cleared land and applied the activity's fraction, so it is summed as is.
 */
export const calculate_16_2_1_4_AllocatedBiomassBurningCH4 = (
  results: LandUseActivityResult[],
) =>
  sum(
    results.map((r) => r.allocatedBiomassBurningCH4),
    zeroCH4,
  ).named('ELUC,g=ch4,j,y allocated');

export const calculate_16_2_1_4_AllocatedBiomassBurningN2O = (
  results: LandUseActivityResult[],
) =>
  sum(
    results.map((r) => r.allocatedBiomassBurningN2O),
    zeroN2O,
  ).named('ELUC,g=n2o,j,y allocated');

export const calculate_16_2_1_5_SoilOrganicStockLosses = (
  results: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
) => {
  /*
  SLUC,j=1-3,y = SUM ∆Si,j=1-3,y * Cg,CO2
  ∆Si,j=1-3,y = Or * ai,j=1-3,y
  */
  const CgCO2 = selectConstant(
    context.constants.COMMON,
    'ELEMENTAL_TO_MOLECULAR_CO2',
  );

  return sum(
    extractActivityValues(
      results,
      'soilOrganicStockLossCarbon',
      intensityFilter,
    ),
    zeroMassCarbon,
  )
    .multiply(CgCO2)
    .multiply(num(-1))
    .named('SLUC,j=1-3,y')
    .reference('16.2.1.5 (1)');
};

export const calculate_16_2_1_7_HarvestedWoodProducts = (
  results: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
) => {
  /*
  CHWP,j=6-7,y = SUM (Cp,i,j=6-7,y * ai,j=6-7,y) * Cg,CO2 * -1
  */
  const CgCO2 = selectConstant(
    context.constants.COMMON,
    'ELEMENTAL_TO_MOLECULAR_CO2',
  );

  return sum(
    extractActivityValues(
      results,
      'harvestedWoodProductsCarbon',
      intensityFilter,
    ),
    zeroMassCarbon,
  )
    .multiply(CgCO2)
    .multiply(num(-1))
    .named('CHWP,j=6-7,y')
    .reference('16.2.1.7 (1)');
};
