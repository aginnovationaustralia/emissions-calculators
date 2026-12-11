import { LandUseChangeActivityInput } from '@/modules/lulucf';
import {
  FarmForestryInput,
  HumanInducedNationalRegenerationInput,
  LandClearingForestToCroplandInput,
  LandClearingForestToGrasslandInput,
  LandClearingForestToSettlementsInput,
} from '@/modules/lulucf/land-use-change-activity-input';
import { nv } from '@/tools/inputs';
import {
  FullCAMAreaInputTransformed,
  FullCAMResults,
  isAreaClearable,
} from './input';
import { isInPeriod, reportingPeriodFrom } from '@/modules/lulucf/dates';
import type {
  FullCAMOutputKeyFields,
  InputAreaWithOutputKeyFields,
} from './types';

const carbonMassFields = (keyFields: FullCAMOutputKeyFields) => ({
  carbonMassInDebrisCurrentYearTonnesPerHectare: nv(
    keyFields.carbonMassInDebrisPerHectare,
  ),
  carbonMassInDebrisPreviousYearTonnesPerHectare: nv(
    keyFields.carbonMassInDebrisPerHectarePrevYear,
  ),
  carbonMassInTreesCurrentYearTonnesPerHectare: nv(
    keyFields.carbonMassInTreesPerHectare,
  ),
  carbonMassInTreesPreviousYearTonnesPerHectare: nv(
    keyFields.carbonMassInTreesPerHectarePrevYear,
  ),
});

/** The start of the reporting year FullCAM extracted results for: a financial year when it ends in June */
const reportingPeriodStartDate = (input: FullCAMAreaInputTransformed) =>
  input.endMonth === 6
    ? `${input.endYear - 1}-07-01`
    : `${input.endYear}-01-01`;

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The fire emissions FullCAM simulated for the reporting year, as one burn over the whole area.
 * FullCAM sums the year's fires, so the burn is dated by the area's fire event in the reporting
 * year when there is exactly one, and otherwise by the start of the reporting year. It is a
 * wildfire only when every fire event in the reporting year is a wildfire.
 */
const burnFields = (
  input: FullCAMAreaInputTransformed,
  keyFields: FullCAMOutputKeyFields,
): Pick<LandUseChangeActivityInput, 'burns'> => {
  const { ch4FromBiomassBurningPerHectare, n2oFromBiomassBurningPerHectare } =
    keyFields;

  if (!ch4FromBiomassBurningPerHectare && !n2oFromBiomassBurningPerHectare) {
    return {};
  }

  const periodStart = reportingPeriodStartDate(input);
  const period = reportingPeriodFrom(new Date(periodStart));
  const inPeriod = (event: { fireDate: Date }) =>
    isInPeriod(event.fireDate, period);
  const wildfires = input.wildfireEvents.filter(inPeriod);
  const prescribedBurns = input.prescribedBurnEvents.filter(inPeriod);
  const events = [...wildfires, ...prescribedBurns];

  return {
    burns: [
      {
        date: events.length === 1 ? isoDate(events[0].fireDate) : periodStart,
        fireType:
          wildfires.length > 0 && prescribedBurns.length === 0
            ? 'wildfire'
            : 'plannedBurn',
        areaBurntHectares: nv(input.areaHectares),
        massCH4TonnesPerHectare: nv(ch4FromBiomassBurningPerHectare),
        massN2OTonnesPerHectare: nv(n2oFromBiomassBurningPerHectare),
      },
    ],
  };
};

/** The clearing's 20 year simulation for allocating to products (A2.6.1). FullCAM areas don't simulate a debris burn. */
const landClearingFields = (
  clearingDate: Date,
  keyFields: FullCAMOutputKeyFields,
) => ({
  clearingDate: isoDate(clearingDate),
  productIntensity: {
    simulation: {
      carbonMassInTreesBeforeClearingTonnesPerHectare: nv(
        keyFields.carbonMassInTreesYearBeforeClearingTonnesPerHectare,
      ),
      carbonMassInTrees20YearsAfterClearingTonnesPerHectare: nv(
        keyFields.carbonMassInTrees20YearsAfterClearingTonnesPerHectare,
      ),
      carbonMassInDebrisBeforeClearingTonnesPerHectare: nv(
        keyFields.carbonMassInDebrisYearBeforeClearingTonnesPerHectare,
      ),
      carbonMassInDebris20YearsAfterClearingTonnesPerHectare: nv(
        keyFields.carbonMassInDebris20YearsAfterClearingTonnesPerHectare,
      ),
    },
  },
});
/**
 * Maps FullCAM simulation output into the emissions package `landUse` shape. The key values that can be extracted from the
 * FullCAM simulation results are inserted into a representative 'token' activity of the right type, for the calculator to consume and inject into the
 * appropriate chapters of the guidelines.
 */
export function generateLulucfInput(
  pairs: InputAreaWithOutputKeyFields[],
): FullCAMResults {
  // Create activities that can receive the interesting values extracted from a simulation output
  const activities: LandUseChangeActivityInput[] = pairs.flatMap(
    ({ area, keyFields }) => {
      const { input } = area;

      const baseActivities: LandUseChangeActivityInput[] = [];
      if (isAreaClearable(input)) {
        const { clearingEvent } = input;

        if (clearingEvent) {
          // This is a special case if harvesting occurred, we need a special activity instance to accept it
          if (clearingEvent.percentMassRecoveredAsProducts) {
            const farmForestryEvent: FarmForestryInput = {
              type: 'farmForestry',
              activityAreaHectares: nv(input.areaHectares),
              carbonMassInDebrisCurrentYearTonnesPerHectare: nv(0),
              carbonMassInDebrisPreviousYearTonnesPerHectare: nv(0),
              carbonMassInTreesCurrentYearTonnesPerHectare: nv(0),
              carbonMassInTreesPreviousYearTonnesPerHectare: nv(0),
              carbonMassOfWoodProducts: {
                carbonMassFromFullCAMTonnesPerHectare: nv(
                  keyFields.carbonMassInForestProductsPerHectare,
                ),
                calculationMethod: '1',
              },
            };

            baseActivities.push(farmForestryEvent);
          }

          if (clearingEvent.useAfterClearing === 'crops') {
            const clearedToCrops: LandClearingForestToCroplandInput = {
              type: 'landClearingForestToCropland',
              ...carbonMassFields(keyFields),
              ...burnFields(input, keyFields),
              activityAreaHectares: nv(input.areaHectares),
              cropProductionSystem: clearingEvent.cropProductionSystem,
              isInLeachingZone: input.isInLeachingZone,
              region: input.region,
              ...landClearingFields(clearingEvent.clearingDate, keyFields),
            };

            baseActivities.push(clearedToCrops);
          } else if (clearingEvent.useAfterClearing === 'pasture') {
            const clearedToPasture: LandClearingForestToGrasslandInput = {
              type: 'landClearingForestToGrassland',
              ...carbonMassFields(keyFields),
              ...burnFields(input, keyFields),
              activityAreaHectares: nv(input.areaHectares),
              pastureProductionSystem: clearingEvent.pastureProductionSystem,
              isInLeachingZone: input.isInLeachingZone,
              region: input.region,
              ...landClearingFields(clearingEvent.clearingDate, keyFields),
            };

            baseActivities.push(clearedToPasture);
          } else {
            const clearedToSettlement: LandClearingForestToSettlementsInput = {
              type: 'landClearingForestToSettlements',
              ...carbonMassFields(keyFields),
              ...burnFields(input, keyFields),
              activityAreaHectares: nv(input.areaHectares),
              pastureProductionSystem: 'Non-irrigated pasture',
              isInLeachingZone: input.isInLeachingZone,
              region: input.region,
              ...landClearingFields(clearingEvent.clearingDate, keyFields),
            };

            baseActivities.push(clearedToSettlement);
          }
        } else {
          // No clearing took place
          const regenEvent: HumanInducedNationalRegenerationInput = {
            type: 'humanInducedNaturalRegeneration',
            activityAreaHectares: nv(input.areaHectares),
            ...carbonMassFields(keyFields),
            ...burnFields(input, keyFields),
          };

          baseActivities.push(regenEvent);
        }
      } else {
        // Area has no initial trees
        const regenEvent: HumanInducedNationalRegenerationInput = {
          type: 'humanInducedNaturalRegeneration',
          activityAreaHectares: nv(input.areaHectares),
          ...carbonMassFields(keyFields),
          ...burnFields(input, keyFields),
        };

        baseActivities.push(regenEvent);
      }

      return baseActivities;
    },
  );

  const firstArea = pairs[0]?.area.input;
  const result: FullCAMResults = {
    ...(firstArea
      ? { reportingPeriodStartDate: reportingPeriodStartDate(firstArea) }
      : {}),
    activities,
  };

  return result;
}
