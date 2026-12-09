import {
  entriesFromObject,
  ObjectEntry,
  objectFromEntries,
} from '@/calculators/common/tools/object';
import { ExecutionContext } from '@/calculators/executionContext';
import { IntermediateScope1 } from '@/tools/calculators';
import { TypedContainer } from '@/tools/containers';
import { serialiseScope, sumCO2e } from '@/tools/ledger';
import { output } from '@/tools/outputs';
import { exposeKeysOnOutput } from '@/tools/totals';
import { Mass } from '@/tools/units';
import {
  calculate_16_2_1_2_ChangesInWoodyCarbonStocks,
  calculate_16_2_1_4_BiomassBurningCH4,
  calculate_16_2_1_4_BiomassBurningN2O,
  calculate_16_2_1_5_SoilOrganicStockLosses,
  calculate_16_2_1_7_HarvestedWoodProducts,
} from './16.2-land-use-change-forestry';
import { calculate_16_3_1_1_NitrogenMineralisationSoilLosses } from './16.3-nitrogen-soil-losses';
import { calculate_16_4_1_1_NitrogenLeachingAndRunoff } from './16.4-nitrogen-leaching-runoff';
import {
  calculate_16_5_1_2_SavannaCarbonChange,
  calculate_16_5_1_4_SavannaBiomassBurning,
} from './16.5-burning';
import {
  calculate_16_6_1_1_RemovalsFromPerennialCrops,
  calculate_16_6_1_3_EmissionsFromPerennialCrops,
} from './16.6-perennial-crops';
import { ConstantsForLULUCF } from './constants';
import { LULUCFParentInputTransformed } from './input';
import { calculateLulucfEmissionsForIntensities } from './intensities';
import {
  isLandClearingActivity,
  LandUseChangeActivityInputTransformed,
} from './land-use-change-activity-input';
import {
  LULUCFEmissionsOutput,
  LULUCFIntensitiesOutput,
  LULUCFOutput,
} from './output';

function calculateLulucfEmissions(
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
): IntermediateScope1<LULUCFEmissionsOutput> {
  const woodyCarbonStocksCO2 = calculate_16_2_1_2_ChangesInWoodyCarbonStocks(
    input,
    context,
  );
  const biomassBurningCH4 = calculate_16_2_1_4_BiomassBurningCH4(
    input,
    context,
  );
  const biomassBurningN2O = calculate_16_2_1_4_BiomassBurningN2O(
    input,
    context,
  );
  const soilOrganicStockLossesCO2 = calculate_16_2_1_5_SoilOrganicStockLosses(
    input,
    context,
  );

  const nitrogenMineralisationSoilLossesN2O =
    calculate_16_3_1_1_NitrogenMineralisationSoilLosses(input, context);
  const leachingAndRunoffSoilLossesN2O =
    calculate_16_4_1_1_NitrogenLeachingAndRunoff(input, context);
  const savannaFireWoodyCarbonStocksCO2e =
    calculate_16_5_1_2_SavannaCarbonChange(input, context);
  const savannaFireBiomassBurningCO2e =
    calculate_16_5_1_4_SavannaBiomassBurning(input, context);
  const perennialWoodyCropsRemovalsCO2 =
    calculate_16_6_1_1_RemovalsFromPerennialCrops(input, context);
  const perennialWoodyCropsEmissionsCO2 =
    calculate_16_6_1_3_EmissionsFromPerennialCrops(input, context);

  return {
    woodyCarbonStocksCO2,
    biomassBurningCH4,
    biomassBurningN2O,
    soilOrganicStockLossesCO2,
    nitrogenMineralisationSoilLossesN2O,
    leachingAndRunoffSoilLossesN2O,
    savannaFireWoodyCarbonStocksCO2e,
    savannaFireBiomassBurningCO2e,
    perennialWoodyCropsRemovalsCO2,
    perennialWoodyCropsEmissionsCO2,
  };
}

/** The input with only the land use activities that match the predicate */
function filterLandUseActivities(
  input: LULUCFParentInputTransformed,
  predicate: (activity: LandUseChangeActivityInputTransformed) => boolean,
): LULUCFParentInputTransformed {
  return {
    ...input,
    landUse: input.landUse && {
      ...input.landUse,
      activities: input.landUse.activities?.filter(predicate),
    },
  };
}

/**
 * Intensities leave out every activity whose reductions or removals have been transferred to
 * another party as a carbon credit. Emissions include all activities, regardless of status.
 */
const isIncludedInIntensities = (
  activity: LandUseChangeActivityInputTransformed,
) => activity.carbonCreditStatus?.unit !== 'Transferred';

function calculateLulucfIntensities(
  fullInput: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
): IntermediateScope1<LULUCFIntensitiesOutput> {
  // Every intensities calculation below works from this filtered input
  const input = filterLandUseActivities(fullInput, isIncludedInIntensities);

  // Land clearing activities are handled separately for intensities (chapter 16 A 2.6), so the
  // regular 16.2 calculations only see the activities that are not land clearing
  const landUseWithoutClearing = filterLandUseActivities(
    input,
    (activity) => !isLandClearingActivity(activity),
  );

  const woodyCarbonStocksNonLandClearingCO2 =
    calculate_16_2_1_2_ChangesInWoodyCarbonStocks(
      landUseWithoutClearing,
      context,
    );
  const biomassBurningNonLandClearingCH4 = calculate_16_2_1_4_BiomassBurningCH4(
    landUseWithoutClearing,
    context,
  );
  const biomassBurningNonLandClearingN2O = calculate_16_2_1_4_BiomassBurningN2O(
    landUseWithoutClearing,
    context,
  );

  // Land clearing activities, discounted over the years since clearing (chapter 16 A 2.6)
  const {
    woodyCarbonStocksLandClearingCO2,
    biomassBurningLandClearingCH4,
    biomassBurningLandClearingN2O,
  } = calculateLulucfEmissionsForIntensities(input, context);

  // The remaining keys are calculated the same way as the emissions keys
  const soilOrganicStockLossesCO2 = calculate_16_2_1_5_SoilOrganicStockLosses(
    input,
    context,
  );
  const nitrogenMineralisationSoilLossesN2O =
    calculate_16_3_1_1_NitrogenMineralisationSoilLosses(input, context);
  const leachingAndRunoffSoilLossesN2O =
    calculate_16_4_1_1_NitrogenLeachingAndRunoff(input, context);
  const savannaFireWoodyCarbonStocksCO2e =
    calculate_16_5_1_2_SavannaCarbonChange(input, context);
  const savannaFireBiomassBurningCO2e =
    calculate_16_5_1_4_SavannaBiomassBurning(input, context);
  const perennialWoodyCropsRemovalsCO2 =
    calculate_16_6_1_1_RemovalsFromPerennialCrops(input, context);
  const perennialWoodyCropsEmissionsCO2 =
    calculate_16_6_1_3_EmissionsFromPerennialCrops(input, context);

  return {
    woodyCarbonStocksNonLandClearingCO2,
    woodyCarbonStocksLandClearingCO2,
    biomassBurningNonLandClearingCH4,
    biomassBurningLandClearingCH4,
    biomassBurningNonLandClearingN2O,
    biomassBurningLandClearingN2O,
    soilOrganicStockLossesCO2,
    nitrogenMineralisationSoilLossesN2O,
    leachingAndRunoffSoilLossesN2O,
    savannaFireWoodyCarbonStocksCO2e,
    savannaFireBiomassBurningCO2e,
    perennialWoodyCropsRemovalsCO2,
    perennialWoodyCropsEmissionsCO2,
  };
}

/** LULUCF results in container form, before totals are added and everything is serialised */
export type LULUCFResult = {
  emissions: IntermediateScope1<LULUCFEmissionsOutput>;
  intensities: IntermediateScope1<LULUCFIntensitiesOutput>;
  harvestedWoodProductsCO2: TypedContainer<Mass<'CO2'>>;
};

export function calculateLULUCF(
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
): LULUCFResult {
  const emissions = calculateLulucfEmissions(input, context);
  const intensities = calculateLulucfIntensities(input, context);
  const harvestedWoodProductsCO2 = calculate_16_2_1_7_HarvestedWoodProducts(
    input,
    context,
  );

  return {
    emissions,
    intensities,
    harvestedWoodProductsCO2,
  };
}

/** The LULUCF totals, in CO2e. Neither includes harvested wood products. */
export function totalLULUCF(lulucf: LULUCFResult) {
  return {
    emissions: sumCO2e(Object.values(lulucf.emissions)),
    intensities: sumCO2e(Object.values(lulucf.intensities)),
  };
}

/** Adds each key of one set of LULUCF containers to the same key of another */
const addContainers = <T extends Record<string, TypedContainer<Mass>>>(
  a: T,
  b: T,
) =>
  objectFromEntries<T>(
    entriesFromObject(a).map(([key, value]): ObjectEntry<T> => [
      key,
      // plus keeps the gas of the key, which TS can't follow through the generic T
      value.plus(b[key]) as T[keyof T],
    ]),
  );

/** Sums LULUCF results, e.g. from several activities that are each calculated on their own */
export function sumLULUCF(results: LULUCFResult[], zero: LULUCFResult) {
  return results.reduce<LULUCFResult>(
    (total, result) => ({
      emissions: addContainers(total.emissions, result.emissions),
      intensities: addContainers(total.intensities, result.intensities),
      harvestedWoodProductsCO2: total.harvestedWoodProductsCO2.plus(
        result.harvestedWoodProductsCO2,
      ),
    }),
    zero,
  );
}

/** Serialises LULUCF to the `LULUCFOutputSchema` shape, with a total on emissions and intensities */
export function serialiseLULUCF(
  lulucf: LULUCFResult,
  totals: ReturnType<typeof totalLULUCF> = totalLULUCF(lulucf),
) {
  return {
    emissions: serialiseScope(
      { emissions: lulucf.emissions, totals: { total: totals.emissions } },
      1,
    ),
    intensities: serialiseScope(
      { emissions: lulucf.intensities, totals: { total: totals.intensities } },
      1,
    ),
    harvestedWoodProductsCO2: exposeKeysOnOutput(
      output('harvestedWoodProductsCO2', 1, lulucf.harvestedWoodProductsCO2),
    ),
  } satisfies LULUCFOutput;
}
