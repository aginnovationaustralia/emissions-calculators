import { ExecutionContext } from '@/calculators/executionContext';
import { isInLeachingZoneToFracWET } from '@/constants/translations';
import { selectConstant } from '@/tools/constants';
import { br, Container, num } from '@/tools/containers';
import { captureMethod1Or2Value } from '@/tools/multi';
import { zeroCH4, zeroMassCarbon, zeroN, zeroN2O } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { Mass, massPerMass, Substance, voidUnit } from '@/tools/units';
import { ConstantsForLULUCF } from './constants';
import { isInPeriod, ReportingPeriod, reportingPeriodFrom } from './dates';
import { LULUCFParentInputTransformed } from './input';
import {
  isCarbonMassOfWoodProductsFromFullCAM,
  isForestryActivity,
  isLandClearingActivity,
  isLandClearingForestToCropland,
  LandClearingForestToCroplandInputTransformed,
  LandClearingForestToGrasslandInputTransformed,
  LandClearingForestToSettlementsInputTransformed,
  LandUseChangeActivityInputTransformed,
} from './land-use-change-activity-input';

/** Ni,j=1,y: nitrogen mineralised from soil carbon lost when clearing forest to cropland */
const calculateMineralisedNitrogenFromClearingToCrops = (
  activity: LandClearingForestToCroplandInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const { constants } = context;
  const { region, activityAreaHectares } = activity;

  const R = selectConstant(constants.LULUCF, 'CARBON_TO_NITROGEN_RATIO');
  const Or = selectConstant(
    constants.LULUCF,
    'ORGANIC_STOCK_LOSS_FACTORS',
    region,
  );

  const organicCarbonChange =
    Or.multiply(activityAreaHectares).named('∆Si,j=1,y');

  return organicCarbonChange
    .multiply(num(-1))
    .divide(R)
    .named('Ni,j=1,y')
    .reference('16.3.1.1 (2)');
};

/** Ni,j=2-3,y: nitrogen mineralised from soil carbon lost when clearing forest to grassland or settlements */
const calculateMineralisedNitrogenFromClearingToOpen = (
  activity:
    | LandClearingForestToGrasslandInputTransformed
    | LandClearingForestToSettlementsInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const { constants } = context;
  const { region, activityAreaHectares } = activity;

  const R = selectConstant(constants.LULUCF, 'CARBON_TO_NITROGEN_RATIO');
  const Or = selectConstant(
    constants.LULUCF,
    'ORGANIC_STOCK_LOSS_FACTORS',
    region,
  );

  const organicCarbonChange = Or.multiply(num(-1))
    .multiply(activityAreaHectares)
    .named('∆Si,j=2-3,y');

  return organicCarbonChange.divide(R).named('Ni,j=2-3,y');
};

/** Settings from the land use input that apply to every activity */
export type LandUseSettings = {
  /** Only burns dated in the period are included. The input requires it whenever there are burns. */
  period?: ReportingPeriod;
  excludeWildfires: boolean;
};

export const landUseSettingsFrom = (
  input: LULUCFParentInputTransformed,
): LandUseSettings => {
  const start = input.landUse?.reportingPeriodStartDate;

  return {
    period: start ? reportingPeriodFrom(start) : undefined,
    excludeWildfires: input.landUse?.excludeWildfires?.unit === true,
  };
};

/**
 * 16.2.1.4 Biomass burning for an activity: Eg,i,j,y * ag,i,j,y summed over its burns in the
 * reporting period. Wildfires are left out when the settings exclude them.
 *
 * The values for intensities leave out every burn of an activity whose reductions are transferred
 * as carbon credits, and debris burns on cleared land, which are allocated through the clearing
 * simulation (A2.6.1). They are multiplied by the activity's fraction to allocate to intensities.
 */
const calculateActivityBurning = (
  activity: LandUseChangeActivityInputTransformed,
  settings: LandUseSettings,
) => {
  const { period, excludeWildfires } = settings;

  const counted = (activity.burns ?? []).filter(
    (burn) =>
      period !== undefined &&
      isInPeriod(burn.date, period) &&
      !(excludeWildfires && burn.fireType.unit === 'wildfire'),
  );

  const withMasses = counted.map((burn) => ({
    burn,
    CH4: burn.massCH4TonnesPerHectare
      .multiply(burn.areaBurntHectares)
      .reference('16.2.1.4 (1)'),
    N2O: burn.massN2OTonnesPerHectare
      .multiply(burn.areaBurntHectares)
      .reference('16.2.1.4 (1)'),
  }));

  // Transferred activities are left out of intensities, as are debris burns on cleared land
  const isTransferred = activity.carbonCreditStatus?.unit === 'Transferred';
  const fraction = activity.fractionToAllocateToIntensities;
  const forIntensities = isTransferred
    ? []
    : withMasses
        .filter(
          ({ burn }) =>
            !(
              isLandClearingActivity(activity) &&
              burn.fireType.unit === 'debrisBurn'
            ),
        )
        .map(({ CH4, N2O }) =>
          fraction
            ? { CH4: CH4.multiply(fraction), N2O: N2O.multiply(fraction) }
            : { CH4, N2O },
        );

  return {
    biomassBurningCH4: sum(
      withMasses.map((m) => m.CH4),
      zeroCH4,
    ),
    biomassBurningN2O: sum(
      withMasses.map((m) => m.N2O),
      zeroN2O,
    ),
    allocatedBiomassBurningCH4: sum(
      forIntensities.map((m) => m.CH4),
      zeroCH4,
    ),
    allocatedBiomassBurningN2O: sum(
      forIntensities.map((m) => m.N2O),
      zeroN2O,
    ),
  };
};

/**
 * The per activity values for chapters 16.2 to 16.4, before they are summed across activities.
 * Values that don't apply to an activity's type are zero.
 */
const calculateLandUseActivity = (
  activity: LandUseChangeActivityInputTransformed,
  index: number,
  context: ExecutionContext<ConstantsForLULUCF>,
  settings: LandUseSettings,
) => {
  const { constants } = context;
  const { activityAreaHectares } = activity;

  // 16.2.1.2 Changes in woody carbon stocks
  // ∆Ci,j,y = (∆Ct,i,j,y + ∆Cd,i,j,y) * ai,j,y
  const changeInTrees = activity.carbonMassInTreesCurrentYearTonnesPerHectare
    .minus(activity.carbonMassInTreesPreviousYearTonnesPerHectare)
    .reference('16.2.1.1 (3)');
  const changeInDebris = activity.carbonMassInDebrisCurrentYearTonnesPerHectare
    .minus(activity.carbonMassInDebrisPreviousYearTonnesPerHectare)
    .reference('16.2.1.1 (4)');

  // Each activity's change is reported as an intermediate, numbered in input order (i=1, 2, ...), so a share of the
  // total can be assigned per activity
  const woodyCarbonStocksChange = br(changeInTrees.plus(changeInDebris))
    .multiply(activityAreaHectares)
    .reference('16.2.1.2 (2)')
    .attach({ intermediate: true, name: `∆Ci,j,y (i=${index + 1})` });

  // 16.2.1.4 Biomass burning
  // SUM Eg,i,j,y * ag,i,j,y over the activity's burns
  const {
    biomassBurningCH4,
    biomassBurningN2O,
    allocatedBiomassBurningCH4,
    allocatedBiomassBurningN2O,
  } = calculateActivityBurning(activity, settings);

  // 16.2.1.7 Harvested wood products, forestry activities only
  // Cp,i,j=6-7,y * ai,j=6-7,y
  let harvestedWoodProductsCarbon = zeroMassCarbon;
  if (isForestryActivity(activity)) {
    const { carbonMassOfWoodProducts } = activity;

    // There are separate, mandatory inputs needed for both method 1 and 2. Users will not be supplying both of the needed values.
    // So it's not possible to calculate both of these methods at the same time.
    const massPerHectare = isCarbonMassOfWoodProductsFromFullCAM(
      carbonMassOfWoodProducts,
    )
      ? captureMethod1Or2Value(
          carbonMassOfWoodProducts.carbonMassFromFullCAMTonnesPerHectare,
          undefined,
        )
      : captureMethod1Or2Value(
          voidUnit(),
          carbonMassOfWoodProducts.carbonMassFromRecordsTonnesPerHectare,
        );

    harvestedWoodProductsCarbon = massPerHectare.multiply(activityAreaHectares);
  }

  // Chapters 16.2.1.5, 16.3 and 16.4 only apply to land clearing activities
  if (!isLandClearingActivity(activity)) {
    return {
      activity,
      woodyCarbonStocksChange,
      biomassBurningCH4,
      biomassBurningN2O,
      allocatedBiomassBurningCH4,
      allocatedBiomassBurningN2O,
      soilOrganicStockLossCarbon: zeroMassCarbon,
      harvestedWoodProductsCarbon,
      nitrogenMineralisationN2O: zeroN2O,
      leachingMineralisedNitrogen: zeroN,
    };
  }

  // 16.2.1.5 Soil organic stock losses
  // ∆Si,j=1-3,y = Or * ai,j=1-3,y
  const Or = selectConstant(
    constants.LULUCF,
    'ORGANIC_STOCK_LOSS_FACTORS',
    activity.region,
  );
  const soilOrganicStockLossCarbon =
    Or.multiply(activityAreaHectares).reference('16.2.1.5 (2)');

  // 16.3.1.1 Nitrogen mineralisation from soil losses
  // Ni,j=1,y * EF crop, or Ni,j=2-3,y * EF pasture
  const mineralisedNitrogen = isLandClearingForestToCropland(activity)
    ? calculateMineralisedNitrogenFromClearingToCrops(activity, context)
    : calculateMineralisedNitrogenFromClearingToOpen(activity, context);

  const EF = isLandClearingForestToCropland(activity)
    ? selectConstant(
        constants.CROP,
        'EF_N2O_ATMOSPHERIC_DEPOSITION_PRODUCTION_SYSTEM',
        activity.cropProductionSystem,
      )
        .switchUnit((val) => massPerMass('N2O', 'N', val.store))
        .named('EFcrop')
    : selectConstant(
        constants.CROP,
        'EF_N2O_ATMOSPHERIC_DEPOSITION_PRODUCTION_SYSTEM',
        activity.pastureProductionSystem,
      ).switchUnit((val) => massPerMass('N2O', 'N', val.store));

  const nitrogenMineralisationN2O = mineralisedNitrogen.multiply(EF);

  // 16.4.1.1 Nitrogen leaching and runoff
  // Ni,j=1-3,y * FracWET
  const FracWET = isInLeachingZoneToFracWET(activity.isInLeachingZone);
  const leachingMineralisedNitrogen = mineralisedNitrogen.multiply(FracWET);

  return {
    activity,
    woodyCarbonStocksChange,
    biomassBurningCH4,
    biomassBurningN2O,
    allocatedBiomassBurningCH4,
    allocatedBiomassBurningN2O,
    soilOrganicStockLossCarbon,
    harvestedWoodProductsCarbon,
    nitrogenMineralisationN2O,
    leachingMineralisedNitrogen,
  };
};

export type LandUseActivityResult = ReturnType<typeof calculateLandUseActivity>;

/**
 * Calculates every land use activity once, with a key per chapter 16.2 to 16.4 value. The chapter
 * functions then extract their key from each activity and sum across activities.
 */
export const calculateLandUseActivities = (
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
): LandUseActivityResult[] => {
  const settings = landUseSettingsFrom(input);

  return (input.landUse?.activities ?? []).map((activity, index) =>
    calculateLandUseActivity(activity, index, context, settings),
  );
};

/** The per activity values that a chapter function can extract and sum */
type ActivityValueKey = Exclude<keyof LandUseActivityResult, 'activity'>;

/** The substance of a mass container, e.g. 'N2O' for `Container<Mass<'N2O'>>` */
type SubstanceOf<C> = C extends Container<Mass<infer S>> ? S : never;

/** The substance of the mass held under one key of the activity results */
type ActivityValueSubstance<K extends ActivityValueKey> = SubstanceOf<
  LandUseActivityResult[K]
>;

/**
 * An activity result, seen only through its activity and the mass under key K. Typing the results
 * this way lets TS treat the value as a single `Container<Mass<S>>`, rather than the union of
 * every value in the result.
 */
type ActivityResultWith<K extends ActivityValueKey, S extends Substance> = Pick<
  LandUseActivityResult,
  'activity'
> &
  Record<K, Container<Mass<S>>>;

/**
 * Options for the chapter functions when calculating intensities
 * - `clearing`: when set, only land clearing (true) or only non land clearing (false) activities are
 *   included. When left out, every activity is included.
 * - `applyAllocation`: multiplies each activity's value by its `fractionToAllocateToIntensities`,
 *   when one has been entered
 */
export type IntensityFilter = { clearing?: boolean; applyAllocation: boolean };

const filterResults = <R extends Pick<LandUseActivityResult, 'activity'>>(
  results: R[],
  intensityFilter?: IntensityFilter,
) => {
  if (intensityFilter?.clearing === undefined) {
    return results;
  }

  const { clearing } = intensityFilter;

  return results.filter((r) => isLandClearingActivity(r.activity) === clearing);
};

/**
 * Extracts one chapter's value from each activity result, ready to be summed. With an intensity
 * filter, activities can be filtered by type and each value allocated to intensities.
 *
 * The substance S comes from the key alone (NoInfer stops TS widening it from the results).
 */
export const extractActivityValues = <
  K extends ActivityValueKey,
  S extends Substance = ActivityValueSubstance<K>,
>(
  results: ActivityResultWith<K, NoInfer<S>>[],
  key: K,
  intensityFilter?: IntensityFilter,
): Container<Mass<S>>[] =>
  filterResults(results, intensityFilter).map((r) => {
    const value = r[key];
    const fraction = r.activity.fractionToAllocateToIntensities;

    return intensityFilter?.applyAllocation && fraction
      ? value.multiply(fraction)
      : value;
  });
