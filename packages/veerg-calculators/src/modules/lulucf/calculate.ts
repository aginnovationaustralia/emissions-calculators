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
import { zeroCO2e } from '@/tools/sentinels';
import { exposeKeysOnOutput } from '@/tools/totals';
import { Mass } from '@/tools/units';
import {
  calculate_16_2_1_2_ChangesInWoodyCarbonStocks,
  calculate_16_2_1_4_AllocatedBiomassBurningCH4,
  calculate_16_2_1_4_AllocatedBiomassBurningN2O,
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
  calculatePerennialCropsForIntensities,
} from './16.6-perennial-crops';
import {
  calculateLandUseActivities,
  IntensityFilter,
  LandUseActivityResult,
} from './activity-calculations';
import { ConstantsForLULUCF } from './constants';
import { LULUCFParentInputTransformed } from './input';
import { isRevegetationOrRegenerationActivity } from './land-use-change-activity-input';
import {
  calculateLulucfEmissionsForIntensities,
  isActivityIncludedInIntensities,
} from './intensities';
import {
  LULUCFEmissionsOutput,
  LULUCFIntensitiesOutput,
  LULUCFOutput,
} from './output';

function calculateLulucfEmissions(
  input: LULUCFParentInputTransformed,
  activities: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
): IntermediateScope1<LULUCFEmissionsOutput> {
  const woodyCarbonStocksCO2 = calculate_16_2_1_2_ChangesInWoodyCarbonStocks(
    activities,
    context,
  );
  const biomassBurningCH4 = calculate_16_2_1_4_BiomassBurningCH4(
    activities,
    context,
  );
  const biomassBurningN2O = calculate_16_2_1_4_BiomassBurningN2O(
    activities,
    context,
  );
  const soilOrganicStockLossesCO2 = calculate_16_2_1_5_SoilOrganicStockLosses(
    activities,
    context,
  );

  const nitrogenMineralisationSoilLossesN2O =
    calculate_16_3_1_1_NitrogenMineralisationSoilLosses(activities, context);
  const leachingAndRunoffSoilLossesN2O =
    calculate_16_4_1_1_NitrogenLeachingAndRunoff(activities, context);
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

function calculateLulucfIntensities(
  input: LULUCFParentInputTransformed,
  allActivities: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
): IntermediateScope1<LULUCFIntensitiesOutput> {
  // Every intensities calculation below works from this filtered input, and filtered activities
  const activities = allActivities.filter(({ activity }) =>
    isActivityIncludedInIntensities(activity),
  );

  // Each activity's values are allocated to intensities by its fractionToAllocateToIntensities
  const allocated: IntensityFilter = { applyAllocation: true };

  // Land clearing activities are handled separately for intensities (chapter 16 A 2.6), so the
  // regular 16.2 calculations only see the activities that are not land clearing
  const allocatedWithoutClearing: IntensityFilter = {
    clearing: false,
    applyAllocation: true,
  };

  const woodyCarbonStocksNonLandClearingCO2 =
    calculate_16_2_1_2_ChangesInWoodyCarbonStocks(
      activities,
      context,
      allocatedWithoutClearing,
    );
  // Debris burns on cleared land are left out here, as they are allocated through the clearing
  // simulation below. Other burns on cleared land, such as a later wildfire, are included.
  const biomassBurningNonLandClearingCH4 =
    calculate_16_2_1_4_AllocatedBiomassBurningCH4(activities);
  const biomassBurningNonLandClearingN2O =
    calculate_16_2_1_4_AllocatedBiomassBurningN2O(activities);

  // Land clearing activities, discounted over the years since clearing (chapter 16 A 2.6)
  const {
    woodyCarbonStocksLandClearingCO2,
    biomassBurningLandClearingCH4,
    biomassBurningLandClearingN2O,
    landClearingAdjustmentCO2e,
  } = calculateLulucfEmissionsForIntensities(input, context);

  // The remaining keys are calculated the same way as the emissions keys
  const soilOrganicStockLossesCO2 = calculate_16_2_1_5_SoilOrganicStockLosses(
    activities,
    context,
    allocated,
  );
  const nitrogenMineralisationSoilLossesN2O =
    calculate_16_3_1_1_NitrogenMineralisationSoilLosses(
      activities,
      context,
      allocated,
    );
  const leachingAndRunoffSoilLossesN2O =
    calculate_16_4_1_1_NitrogenLeachingAndRunoff(
      activities,
      context,
      allocated,
    );

  const includeSavanna =
    input.landUse?.includeSavannaBurningInIntensities?.unit !== false;

  const savannaFireWoodyCarbonStocksCO2e = includeSavanna
    ? calculate_16_5_1_2_SavannaCarbonChange(input, context)
    : zeroCO2e;
  const savannaFireBiomassBurningCO2e = includeSavanna
    ? calculate_16_5_1_4_SavannaBiomassBurning(input, context)
    : zeroCO2e;

  // Perennial woody crops are averaged over their rotation for intensities (CRF 10.3), instead of
  // the reporting year's removals and clearing emissions (16.6.1.1 and 16.6.1.3)
  const {
    perennialWoodyCropsRotationCO2,
    perennialWoodyCropsRotationBurningCH4,
    perennialWoodyCropsRotationBurningN2O,
  } = calculatePerennialCropsForIntensities(input, context);

  return {
    woodyCarbonStocksNonLandClearingCO2,
    woodyCarbonStocksLandClearingCO2,
    biomassBurningNonLandClearingCH4,
    biomassBurningLandClearingCH4,
    biomassBurningNonLandClearingN2O,
    biomassBurningLandClearingN2O,
    landClearingAdjustmentCO2e,
    soilOrganicStockLossesCO2,
    nitrogenMineralisationSoilLossesN2O,
    leachingAndRunoffSoilLossesN2O,
    savannaFireWoodyCarbonStocksCO2e,
    savannaFireBiomassBurningCO2e,
    perennialWoodyCropsRotationCO2,
    perennialWoodyCropsRotationBurningCH4,
    perennialWoodyCropsRotationBurningN2O,
  };
}

/** LULUCF results in container form, before totals are added and everything is serialised */
export type LULUCFResult = {
  emissions: IntermediateScope1<LULUCFEmissionsOutput>;
  intensities: IntermediateScope1<LULUCFIntensitiesOutput>;
  /** The total of `intensities`, without environmental plantings and human-induced regeneration */
  intensitiesTotalExcludingRegeneration: TypedContainer<Mass<'CO2e'>>;
  harvestedWoodProductsCO2: TypedContainer<Mass<'CO2'>>;
};

export function calculateLULUCF(
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
): LULUCFResult {
  // Each land use activity is calculated once, and shared by emissions and intensities
  const activities = calculateLandUseActivities(input, context);

  const emissions = calculateLulucfEmissions(input, activities, context);
  const intensities = calculateLulucfIntensities(input, activities, context);
  // CRF 10.3 also needs the intensities without environmental plantings and human-induced
  // regeneration. Those only contribute through their activities, so the intensities are
  // calculated again without them, and only the total is kept.
  const intensitiesTotalExcludingRegeneration = sumCO2e(
    Object.values(
      calculateLulucfIntensities(
        input,
        activities.filter(
          ({ activity }) => !isRevegetationOrRegenerationActivity(activity),
        ),
        context,
      ),
    ),
  );
  const harvestedWoodProductsCO2 = calculate_16_2_1_7_HarvestedWoodProducts(
    activities,
    context,
  );

  return {
    emissions,
    intensities,
    intensitiesTotalExcludingRegeneration,
    harvestedWoodProductsCO2,
  };
}

/** The LULUCF totals, in CO2e. None includes harvested wood products. */
export function totalLULUCF(lulucf: LULUCFResult) {
  return {
    emissions: sumCO2e(Object.values(lulucf.emissions)),
    intensities: sumCO2e(Object.values(lulucf.intensities)),
    intensitiesExcludingRegeneration: lulucf.intensitiesTotalExcludingRegeneration,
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
      intensitiesTotalExcludingRegeneration:
        total.intensitiesTotalExcludingRegeneration.plus(
          result.intensitiesTotalExcludingRegeneration,
        ),
      harvestedWoodProductsCO2: total.harvestedWoodProductsCO2.plus(
        result.harvestedWoodProductsCO2,
      ),
    }),
    zero,
  );
}

/**
 * Serialises LULUCF to the `LULUCFOutputSchema` shape, with a total on emissions and intensities,
 * and on intensities also the total without environmental plantings and human-induced regeneration
 */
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
      {
        emissions: lulucf.intensities,
        totals: {
          total: totals.intensities,
          totalExcludingRegeneration: totals.intensitiesExcludingRegeneration,
        },
      },
      1,
    ),
    harvestedWoodProductsCO2: exposeKeysOnOutput(
      output('harvestedWoodProductsCO2', 1, lulucf.harvestedWoodProductsCO2),
    ),
  } satisfies LULUCFOutput;
}
