import { ExecutionContext } from '@/calculators/executionContext';
import { selectConstant } from '@/tools/constants';
import { br, num } from '@/tools/containers';
import { zeroCH4, zeroCO2, zeroN2O } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { ConstantsForLULUCF } from './constants';
import { LULUCFParentInputTransformed } from './input';
import { isLandClearingActivity } from './land-use-change-activity-input';

export const calculateLulucfEmissionsForIntensities = (
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const { constants } = context;
  const landClearingActivities =
    input.landUse?.activities?.filter(isLandClearingActivity) ?? [];

  const CgCO2 = selectConstant(constants.COMMON, 'ELEMENTAL_TO_MOLECULAR_CO2');

  const emissionsRecords = landClearingActivities.map((activity) => {
    const ai = activity.activityAreaHectares;

    // ∆Ct,i,j=1-3 = Ct,i,j=1-3,after - Ct,i,j=1-3,before
    const Ctbefore =
      activity.carbonMassInTreesYearBeforeClearingTonnesPerHectare;
    const Ctafter =
      activity.carbonMassInTrees20YearsAfterClearingTonnesPerHectare;

    const Ct = Ctafter.minus(Ctbefore);

    // ∆Cd,i,j=1-3 = Cd,i,j=1-3,after - Cd,i,j=1-3,before
    const Cdbefore =
      activity.carbonMassInDebrisYearBeforeClearingTonnesPerHectare;
    const Cdafter =
      activity.carbonMassInDebris20YearsAfterClearingTonnesPerHectare;

    const Cd = Cdafter.minus(Cdbefore);

    // Ci,j=1-3 = (∆Ct,i,j=1-3 + ∆Cd,i,j=1-3) * ai * Cg,CO2 * -1
    const ci = br(Ct.plus(Cd)).multiply(ai).multiply(CgCO2).multiply(num(-1));

    const Ds = selectConstant(
      constants.LULUCF,
      'DISCOUNT_FACTORS',
      activity.yearsSinceClearing,
    );

    // Ci,j=1-3,y = Ci,j=1-3 * Ds
    const woodyStocksCO2 = ci.multiply(Ds);

    const EgCH4 = activity.massCH4FromBiomassBurningTonnesPerHectare;
    const EgN2O = activity.massN2OFromBiomassBurningTonnesPerHectare;

    const ag = activity.areaBurntHectares;

    // Eg,i,j=1-3 = SUM (Eg,i,j=1-3,y * ag,i,j=1-3,y)
    // Eg,i,j=1-3,y = Eg,i,j=1-3 * Ds
    const burningCH4 = activity.burningOccurredWithinThreeYearsOfClearing
      ? EgCH4.multiply(ag).multiply(Ds)
      : zeroCH4;

    const burningN2O = activity.burningOccurredWithinThreeYearsOfClearing
      ? EgN2O.multiply(ag).multiply(Ds)
      : zeroN2O;

    const { fractionToAllocateToIntensities } = activity;

    if (fractionToAllocateToIntensities) {
      return {
        woodyStocksCO2: woodyStocksCO2.multiply(
          fractionToAllocateToIntensities,
        ),
        burningCH4: burningCH4.multiply(fractionToAllocateToIntensities),
        burningN2O: burningN2O.multiply(fractionToAllocateToIntensities),
      };
    }

    return { woodyStocksCO2, burningCH4, burningN2O };
  });

  const woodyStocksCO2 = sum(
    emissionsRecords.map((r) => r.woodyStocksCO2),
    zeroCO2,
  );

  const burningCH4 = sum(
    emissionsRecords.map((r) => r.burningCH4),
    zeroCH4,
  );

  const burningN2O = sum(
    emissionsRecords.map((r) => r.burningN2O),
    zeroN2O,
  );

  return {
    woodyCarbonStocksLandClearingCO2: woodyStocksCO2,
    biomassBurningLandClearingCH4: burningCH4,
    biomassBurningLandClearingN2O: burningN2O,
  };
};
