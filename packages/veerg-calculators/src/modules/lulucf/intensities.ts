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
    const Ctbefore = activity.carbonMassInTreesSimulationStartTonnesPerHectare;
    const Ctafter = activity.carbonMassInTreesSimulationEndTonnesPerHectare;

    const Ct = Ctafter.minus(Ctbefore);

    // ∆Cd,i,j=1-3 = Cd,i,j=1-3,after - Cd,i,j=1-3,before
    const Cdbefore = activity.carbonMassInDebrisSimulationStartTonnesPerHectare;
    const Cdafter = activity.carbonMassInDebrisSimulationEndTonnesPerHectare;

    const Cd = Cdafter.minus(Cdbefore);

    // Ci,j=1-3 = (∆Ct,i,j=1-3 + ∆Cd,i,j=1-3) * ai * Cg,CO2 * -1
    const ci = br(Ct.plus(Cd)).multiply(ai).multiply(CgCO2).multiply(num(-1));

    const Ds = selectConstant(
      constants.LULUCF,
      'DISCOUNT_FACTORS',
      activity.yearsSinceClearing,
    );

    // Ci,j=1-3,y = Ci,j=1-3 * Ds
    const clearingWoodyStocksCO2 = ci.multiply(Ds);

    const EgCH4 = activity.massCH4FromBiomassBurningTonnesPerHectare;
    const EgN2O = activity.massN2OFromBiomassBurningTonnesPerHectare;

    const ag = activity.areaBurntHectares;

    // Eg,i,j=1-3 = SUM (Eg,i,j=1-3,y * ag,i,j=1-3,y)
    // Eg,i,j=1-3,y = Eg,i,j=1-3 * Ds
    const clearingBurningCH4 =
      activity.burningOccurredWithinThreeYearsOfClearing
        ? EgCH4.multiply(ag).multiply(Ds)
        : zeroCH4;

    const clearingBurningN2O =
      activity.burningOccurredWithinThreeYearsOfClearing
        ? EgN2O.multiply(ag).multiply(Ds)
        : zeroN2O;

    return { clearingWoodyStocksCO2, clearingBurningCH4, clearingBurningN2O };
  });

  const clearingWoodyStocksCO2 = sum(
    emissionsRecords.map((r) => r.clearingWoodyStocksCO2),
    zeroCO2,
  );

  const clearingBurningCH4 = sum(
    emissionsRecords.map((r) => r.clearingBurningCH4),
    zeroCH4,
  );

  const clearingBurningN2O = sum(
    emissionsRecords.map((r) => r.clearingBurningN2O),
    zeroN2O,
  );

  return { clearingWoodyStocksCO2, clearingBurningCH4, clearingBurningN2O };
};
