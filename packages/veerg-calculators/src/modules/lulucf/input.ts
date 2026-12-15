import { booleanInputOptional } from '@/tools/inputs';
import { INTENSITIES, LAND_USE_16_2 } from '@/tools/modules';
import { object } from '@/types/schemas';
import { z } from 'zod';
import { BurningInputSchema } from './burning-input';
import {
  addMonths,
  isInPeriod,
  isoDateInput,
  reportingPeriodFrom,
} from './dates';
import {
  isLandClearingActivity,
  LandUseChangeActivityInputSchema,
} from './land-use-change-activity-input';
import { PerennialCropsInputSchema } from './perennial-crops-input';

/** A debris burn must be within 3 years of the clearing (chapter 16 A2.6.1 1c) */
const DEBRIS_BURN_WINDOW_MONTHS = 36;

const LULUCFInputObjectSchema = object({
  reportingPeriodStartDate: isoDateInput(
    'Start date of the 12 month reporting period (YYYY-MM-DD). Required when there are land clearing activities or burns. Burns dated outside the period are left out, and the years since each clearing are counted to it.',
  ).optional(),
  activities: z.array(LandUseChangeActivityInputSchema).optional(),
  burning: z.array(BurningInputSchema).optional(),
  perennialCrops: PerennialCropsInputSchema.optional(),
  includeSavannaBurningInIntensities: booleanInputOptional(
    'includeSavannaBurningInIntensities',
    'Should emissions from savanna burning be included in intensities?',
    [INTENSITIES],
  ),
  excludeWildfires: booleanInputOptional(
    'Exclude wildfires from estimation',
    'Emissions from natural disturbance events like wildfires may be excluded. When set, burns with a fire type of wildfire are left out of both emissions and intensities.',
    [LAND_USE_16_2, INTENSITIES],
  ),
});

type LULUCFInputShape = z.output<typeof LULUCFInputObjectSchema>;

/**
 * Checks that need more than one field: the reporting period against each clearing's dates, and
 * the debris burns against the clearing and the inventory burns
 */
const checkClearingDates = (input: LULUCFInputShape, ctx: z.RefinementCtx) => {
  const activities = input.activities ?? [];
  const needsPeriod = activities.some(
    (activity) =>
      isLandClearingActivity(activity) || (activity.burns ?? []).length > 0,
  );

  if (!needsPeriod) {
    return;
  }

  if (!input.reportingPeriodStartDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['reportingPeriodStartDate'],
      message:
        'A reporting period start date is required when there are land clearing activities or burns',
    });
    return;
  }

  const period = reportingPeriodFrom(input.reportingPeriodStartDate);

  activities.forEach((activity, index) => {
    if (!isLandClearingActivity(activity)) {
      return;
    }

    const path = ['activities', index];
    const intensityPath = [...path, 'productIntensity'];
    const { clearingDate, productIntensity } = activity;
    const { simulation, previousAssessment } = productIntensity;

    if (clearingDate >= period.end) {
      ctx.addIssue({
        code: 'custom',
        path: [...path, 'clearingDate'],
        message: 'The clearing date is after the end of the reporting period',
      });
    }

    const latestBurn = addMonths(clearingDate, DEBRIS_BURN_WINDOW_MONTHS);
    const simulations = [
      { sim: simulation, simPath: [...intensityPath, 'simulation'] },
      ...(previousAssessment && 'simulation' in previousAssessment
        ? [
            {
              sim: previousAssessment.simulation,
              simPath: [...intensityPath, 'previousAssessment', 'simulation'],
            },
          ]
        : []),
    ];

    simulations.forEach(({ sim, simPath }) => {
      sim.debrisBurns?.forEach((burn, burnIndex) => {
        if (burn.date < clearingDate || burn.date > latestBurn) {
          ctx.addIssue({
            code: 'custom',
            path: [...simPath, 'debrisBurns', burnIndex, 'date'],
            message:
              'A debris burn must be dated within 3 years (36 months) after the clearing. A later burn is not part of the clearing: supply it in burns only.',
          });
        }
      });
    });

    simulation.debrisBurns?.forEach((burn, burnIndex) => {
      if (burn.status.unit === 'planned' && burn.date < period.start) {
        ctx.addIssue({
          code: 'custom',
          path: [...intensityPath, 'simulation', 'debrisBurns', burnIndex],
          message:
            'The planned debris burn is dated before the reporting period. Mark it occurred, or rerun FullCAM without it and supply the earlier simulation as the previous assessment.',
        });
      }
    });

    if (
      previousAssessment &&
      previousAssessment.lastReportedPeriodStartDate >= period.start
    ) {
      ctx.addIssue({
        code: 'custom',
        path: [
          ...intensityPath,
          'previousAssessment',
          'lastReportedPeriodStartDate',
        ],
        message:
          'The previous assessment must have been last reported in a period before this one',
      });
    }

    // A debris burn that happened in this period, but isn't in the simulation, wasn't planned. The
    // clearing needs a new simulation with the burn, and the earlier one as the previous assessment.
    const burntThisPeriod = (activity.burns ?? []).some(
      (burn) =>
        burn.fireType.unit === 'debrisBurn' && isInPeriod(burn.date, period),
    );
    const simulatedThisPeriod = (simulation.debrisBurns ?? []).some(
      (burn) =>
        burn.status.unit === 'occurred' && isInPeriod(burn.date, period),
    );

    if (burntThisPeriod && !simulatedThisPeriod) {
      ctx.addIssue({
        code: 'custom',
        path: [...intensityPath, 'simulation', 'debrisBurns'],
        message:
          'A debris burn happened in this reporting period, but the clearing simulation has no debris burn that occurred in the period. Rerun FullCAM with the burn, and supply the earlier simulation as the previous assessment.',
      });
    }
  });
};

export const LULUCFInputSchema = LULUCFInputObjectSchema.superRefine(
  checkClearingDates,
).meta({
  id: 'LandUseInput',
});

export type LULUCFInput = z.input<typeof LULUCFInputSchema>;
export type LULUCFInputTransformed = z.output<typeof LULUCFInputSchema>;

export const LULUCFParentInputSchema = object({
  landUse: LULUCFInputSchema.optional(),
});

export type LULUCFParentInput = z.input<typeof LULUCFParentInputSchema>;
export type LULUCFParentInputTransformed = z.output<
  typeof LULUCFParentInputSchema
>;
