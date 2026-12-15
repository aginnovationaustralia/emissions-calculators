import { ExecutionContext } from '@/calculators/executionContext';
import {
  toYearSinceClearing,
  YearsSinceClearing,
  YearSinceClearing,
} from '@/constants/enums';
import { selectConstant } from '@/tools/constants';
import { br, num } from '@/tools/containers';
import { sumCO2e } from '@/tools/ledger';
import { zeroCH4, zeroCO2, zeroCO2e, zeroN2O } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { ConstantsForLULUCF } from './constants';
import {
  addYears,
  ReportingPeriod,
  reportingPeriodFrom,
  yearsSinceClearingFor,
} from './dates';
import { LULUCFParentInputTransformed } from './input';
import {
  ClearingSimulationInputTransformed,
  isLandClearingActivity,
  LandUseChangeActivityInputTransformed,
  PreviousClearingAssessmentInputTransformed,
} from './land-use-change-activity-input';

type ClearingContext = {
  index: number;
  areaOfActivity: LandUseChangeActivityInputTransformed['activityAreaHectares'];
  context: ExecutionContext<ConstantsForLULUCF>;
};

/**
 * The total emissions of a clearing over 20 years, from a FullCAM simulation
 * - CO2: Ci,j=1-3 = (∆Ct,i,j=1-3 + ∆Cd,i,j=1-3) * ai * Cg,CO2 * -1, A2.6.1 (1) to (3)
 * - CH4 and N2O: Eg,i,j=1-3 = SUM (Eg,i,j=1-3,y * ag,i,j=1-3,y) over the debris burns, A2.6.1 (4)
 */
const totalsFromSimulation = (
  simulation: ClearingSimulationInputTransformed,
  { index, areaOfActivity, context }: ClearingContext,
  label: string,
) => {
  const CgCO2 = selectConstant(
    context.constants.COMMON,
    'ELEMENTAL_TO_MOLECULAR_CO2',
  );

  const changeInTrees =
    simulation.carbonMassInTrees20YearsAfterClearingTonnesPerHectare
      .minus(simulation.carbonMassInTreesBeforeClearingTonnesPerHectare)
      .reference('A2.6.1 (2)');
  const changeInDebris =
    simulation.carbonMassInDebris20YearsAfterClearingTonnesPerHectare
      .minus(simulation.carbonMassInDebrisBeforeClearingTonnesPerHectare)
      .reference('A2.6.1 (3)');

  const burns = simulation.debrisBurns ?? [];

  return {
    CO2: br(changeInTrees.plus(changeInDebris))
      .multiply(areaOfActivity)
      .multiply(CgCO2)
      .multiply(num(-1))
      .reference('A2.6.1 (1)')
      .attach({
        intermediate: true,
        name: `Ci,j=1-3 ${label} (i=${index + 1})`,
      }),
    CH4: sum(
      burns.map((b) => b.massCH4TonnesPerHectare.multiply(b.areaBurntHectares)),
      zeroCH4,
    )
      .reference('A2.6.1 (4)')
      .attach({
        intermediate: true,
        name: `Eg=ch4,i,j=1-3 ${label} (i=${index + 1})`,
      }),
    N2O: sum(
      burns.map((b) => b.massN2OTonnesPerHectare.multiply(b.areaBurntHectares)),
      zeroN2O,
    )
      .reference('A2.6.1 (4)')
      .attach({
        intermediate: true,
        name: `Eg=n2o,i,j=1-3 ${label} (i=${index + 1})`,
      }),
  };
};

type ClearingTotals = ReturnType<typeof totalsFromSimulation>;

/** An assessment's total over the 20 years in CO2e, Ci,j=1-3 + Eg,i,j=1-3 */
const totalCO2e = (totals: ClearingTotals) =>
  sumCO2e([totals.CO2, totals.CH4, totals.N2O]);

const previousTotalCO2e = (
  previous: PreviousClearingAssessmentInputTransformed,
  clearing: ClearingContext,
) =>
  'simulation' in previous
    ? totalCO2e(totalsFromSimulation(previous.simulation, clearing, 'previous'))
    : previous.totalCO2eTonnes;

const discountFactor = (
  context: ExecutionContext<ConstantsForLULUCF>,
  yearsSinceClearing: YearSinceClearing,
) =>
  selectConstant(
    context.constants.LULUCF,
    'DISCOUNT_FACTORS',
    yearsSinceClearing,
  );

/**
 * The years since clearing that were reported with the previous assessment: every year of the
 * clearing that starts before the end of the last period reported with it, and before this period
 */
const yearsReportedWithPreviousAssessment = (
  clearingDate: Date,
  lastReportedPeriodStartDate: Date,
  yearsSinceClearing: YearSinceClearing,
) => {
  const endOfLastReported = addYears(lastReportedPeriodStartDate, 1);

  return YearsSinceClearing.slice(0, Number(yearsSinceClearing)).filter(
    (year) => addYears(clearingDate, Number(year)) < endOfLastReported,
  );
};

/**
 * The emissions of one clearing allocated to this reporting period (chapter 16 A2.6.1)
 *
 * Ci,j=1-3,y = Ci,j=1-3 * Ds and Eg,i,j=1-3,y = Eg,i,j=1-3 * Ds, A2.6.1 (5) and (6)
 *
 * When the burn plans changed since the clearing was last reported, the difference between the
 * current and previous assessments' totals in CO2e, discounted for every year already reported, is
 * added to this period as an adjustment, as in Box 16.4. Each result is then multiplied by the
 * activity's fraction to allocate to intensities.
 */
const calculateClearingForIntensities = (
  activity: Extract<
    LandUseChangeActivityInputTransformed,
    { productIntensity: unknown }
  >,
  index: number,
  period: ReportingPeriod,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const yearsSinceClearingCount = yearsSinceClearingFor(
    activity.clearingDate,
    period,
  );
  const yearsSinceClearing =
    yearsSinceClearingCount === undefined
      ? undefined
      : toYearSinceClearing(yearsSinceClearingCount);

  // A clearing more than 19 years before the period is no longer allocated to products. A clearing
  // after the period is rejected when the input is validated.
  if (yearsSinceClearing === undefined) {
    return { CO2: zeroCO2, CH4: zeroCH4, N2O: zeroN2O, adjustment: zeroCO2e };
  }

  const clearing: ClearingContext = {
    index,
    areaOfActivity: activity.activityAreaHectares,
    context,
  };
  const { simulation, previousAssessment } = activity.productIntensity;
  const current = totalsFromSimulation(simulation, clearing, 'current');

  const Ds = discountFactor(context, yearsSinceClearing);

  const CO2 = current.CO2.multiply(Ds).reference('A2.6.1 (5)');
  const CH4 = current.CH4.multiply(Ds).reference('A2.6.1 (6)');
  const N2O = current.N2O.multiply(Ds).reference('A2.6.1 (6)');

  let adjustment = zeroCO2e;

  if (previousAssessment) {
    const years = yearsReportedWithPreviousAssessment(
      activity.clearingDate,
      previousAssessment.lastReportedPeriodStartDate,
      yearsSinceClearing,
    );
    const difference = br(
      totalCO2e(current).minus(previousTotalCO2e(previousAssessment, clearing)),
    );

    adjustment = sum(
      years.map((year) => difference.multiply(discountFactor(context, year))),
      zeroCO2e,
    )
      .reference('Box 16.4')
      .attach({
        intermediate: true,
        name: `Adjustment for earlier years (i=${index + 1})`,
      });
  }

  const fraction = activity.fractionToAllocateToIntensities;

  return fraction
    ? {
        CO2: CO2.multiply(fraction),
        CH4: CH4.multiply(fraction),
        N2O: N2O.multiply(fraction),
        adjustment: adjustment.multiply(fraction),
      }
    : { CO2, CH4, N2O, adjustment };
};

/**
 * Intensities leave out every activity whose reductions or removals have been transferred to
 * another party as a carbon credit. Emissions include all activities, regardless of status.
 */
export const isActivityIncludedInIntensities = (
  activity: LandUseChangeActivityInputTransformed,
) => activity.carbonCreditStatus?.unit !== 'Transferred';

/**
 * The emissions of land clearing activities allocated to intensities for the reporting period
 * (chapter 16 A2.6.1). Activities that `isIncluded` rejects, such as those whose reductions are
 * transferred as carbon credits, are left out.
 */
export const calculateLulucfEmissionsForIntensities = (
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const start = input.landUse?.reportingPeriodStartDate;
  const activities = input.landUse?.activities ?? [];

  const records =
    start === undefined
      ? []
      : activities.flatMap((activity, index) =>
          isLandClearingActivity(activity) &&
          isActivityIncludedInIntensities(activity)
            ? [
                calculateClearingForIntensities(
                  activity,
                  index,
                  reportingPeriodFrom(start),
                  context,
                ),
              ]
            : [],
        );

  return {
    woodyCarbonStocksLandClearingCO2: sum(
      records.map((r) => r.CO2),
      zeroCO2,
    ),
    biomassBurningLandClearingCH4: sum(
      records.map((r) => r.CH4),
      zeroCH4,
    ),
    biomassBurningLandClearingN2O: sum(
      records.map((r) => r.N2O),
      zeroN2O,
    ),
    landClearingAdjustmentCO2e: sum(
      records.map((r) => r.adjustment),
      zeroCO2e,
    ),
  };
};
