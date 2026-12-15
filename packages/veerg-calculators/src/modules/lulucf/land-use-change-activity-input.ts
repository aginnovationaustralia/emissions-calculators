import {
  CarbonCreditStatuses,
  CropOnlyProductionSystems,
  DebrisBurnStatuses,
  FireTypes,
  IBRA7Regions,
  PastureOnlyProductionSystems,
} from '@/constants/enums';
import {
  enumInput,
  enumInputOptional,
  isProportion,
  literalInput,
  numberInput,
  numberInputOptional,
} from '@/tools/inputs';
import {
  hectaresToSquareMetres,
  tonnesPerHectareToKgPerSquareMetres,
  tonnesToKg,
} from '@/tools/unit-conversion';
import { area, mass, massPerArea, realNumber } from '@/tools/units';
import { object } from '@/types/schemas';

import { hasIsInLeachingZoneInputSchema } from '@/calculators/types/has-is-in-leaching.input';
import {
  INTENSITIES,
  LAND_USE_16_2,
  N_LEACHING_16_4,
  N_SOIL_LOSS_16_3,
} from '@/tools/modules';
import { z } from 'zod';
import { isoDateInput } from './dates';

/** A biomass burning event in an activity area, for the inventory (chapter 16.2.1.4) */
export const BurnInputSchema = object({
  date: isoDateInput(
    'Date of the burn (YYYY-MM-DD). Only burns dated in the reporting period are included, so a running list of burns can be kept from year to year.',
  ),
  fireType: enumInput(FireTypes, {
    name: 'Fire',
    description:
      'The kind of fire. Wildfires can be excluded from the estimates. A debris burn after land clearing is allocated to products through the clearing simulation (chapter 16 A2.6.1), so it is left out of the burning allocated to products here.',
    modules: [LAND_USE_16_2, INTENSITIES],
  }),
  areaBurntHectares: numberInput(
    (val) => area(hectaresToSquareMetres(val)),
    {
      name: 'ag,i,j,y',
      description: 'Area burnt. Derived from FullCAM output.',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
  massCH4TonnesPerHectare: numberInput(
    (val) => massPerArea('CH4', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Eg=ch4,i,j,y',
      description:
        'Mass of CH4 from biomass burning, per hectare burnt. Derived from FullCAM output.',
      method: '2',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
  massN2OTonnesPerHectare: numberInput(
    (val) => massPerArea('N2O', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Eg=n2o,i,j,y',
      description:
        'Mass of N2O from biomass burning, per hectare burnt. Derived from FullCAM output.',
      method: '2',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
}).meta({ id: 'LandUseBurnInput' });

export type BurnInput = z.input<typeof BurnInputSchema>;
export type BurnInputTransformed = z.output<typeof BurnInputSchema>;

export const LandUseChangeActivityBaseInputSchema = object({
  activityAreaHectares: numberInput(
    (val) => area(hectaresToSquareMetres(val)),
    {
      name: 'ActivityArea',
      description: 'Area of the activity',
      modules: [LAND_USE_16_2, N_SOIL_LOSS_16_3, N_LEACHING_16_4],
    },
    (s) => s.min(0.2), // chapter 16.1.2.5 "An activity area must be a minimum of 0.2 hectares"
  ),
  carbonMassInTreesCurrentYearTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Ctijy',
      description:
        'Carbon mass in trees in current year. Derived from FullCAM output.',
      method: '2',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
  carbonMassInTreesPreviousYearTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Ctijy-1',
      description:
        'Carbon mass in trees in previous year. Derived from FullCAM output.',
      method: '2',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
  carbonMassInDebrisCurrentYearTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Cdijy',
      description:
        'Carbon mass in debris in current year. Derived from FullCAM output.',
      method: '2',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
  carbonMassInDebrisPreviousYearTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Cdijy-1',
      description:
        'Carbon mass in debris in previous year. Derived from FullCAM output.',
      method: '2',
      modules: [LAND_USE_16_2],
    },
    (s) => s.min(0),
  ),
  burns: z.array(BurnInputSchema).optional().meta({
    description:
      'Biomass burning events in this activity area (chapter 16.2.1.4). Only burns dated in the reporting period are included.',
  }),
  carbonCreditStatus: enumInputOptional(CarbonCreditStatuses, {
    name: 'Carbon credit status',
    description:
      'The carbon credit status of the reductions or removals from this LULUCF activity area. All emissions are included in the net total. Reductions that are transferred as a carbon credit to another party are not included in product emission intensities',
    modules: [INTENSITIES],
  }),
  fractionToAllocateToIntensities: numberInputOptional(
    realNumber,
    {
      name: 'fraction of lulucf to allocate',
      description:
        'What fraction of the total LULUCF emissions from this activity area should be allocated to the products of this enterprise?',
      modules: [INTENSITIES],
    },
    isProportion,
  ),
});

/** The debris left by a land clearing, burnt within 3 years of the clearing, as included in a FullCAM simulation */
const DebrisBurnInputSchema = object({
  date: isoDateInput(
    'Date of the burn, actual or planned (YYYY-MM-DD). Must be no more than 3 years (36 months) after the clearing.',
  ),
  status: enumInput(DebrisBurnStatuses, {
    name: 'Debris burn status',
    description:
      'Whether the burn has happened, or is planned. A planned burn dated before the reporting period must be updated: mark it occurred, or rerun FullCAM without it and supply the earlier simulation as the previous assessment.',
    modules: [INTENSITIES],
  }),
  areaBurntHectares: numberInput(
    (val) => area(hectaresToSquareMetres(val)),
    {
      name: 'ag,i,j=1-3,y',
      description: 'Area burnt in the debris burn',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
  massCH4TonnesPerHectare: numberInput(
    (val) => massPerArea('CH4', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Eg=ch4,i,j=1-3,y',
      description:
        'Mass of CH4 emitted by the debris burn, per hectare burnt. Derived from the FullCAM simulation of the clearing.',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
  massN2OTonnesPerHectare: numberInput(
    (val) => massPerArea('N2O', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Eg=n2o,i,j=1-3,y',
      description:
        'Mass of N2O emitted by the debris burn, per hectare burnt. Derived from the FullCAM simulation of the clearing.',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
}).meta({ id: 'DebrisBurnInput' });

/** A FullCAM simulation of a land clearing over 20 years, for allocating its emissions to products (chapter 16 A2.6.1) */
const ClearingSimulationInputSchema = object({
  carbonMassInTreesBeforeClearingTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Ct,i,j=1-3,before',
      description:
        'Carbon mass in trees at the end of the year before clearing. Derived from FullCAM output.',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
  carbonMassInTrees20YearsAfterClearingTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Ct,i,j=1-3,after',
      description:
        'Carbon mass in trees at the end of the 20th year after clearing. Derived from FullCAM output.',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
  carbonMassInDebrisBeforeClearingTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Cd,i,j=1-3,before',
      description:
        'Carbon mass in debris at the end of the year before clearing. Derived from FullCAM output.',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
  carbonMassInDebris20YearsAfterClearingTonnesPerHectare: numberInput(
    (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
    {
      name: 'Cd,i,j=1-3,after',
      description:
        'Carbon mass in debris at the end of the 20th year after clearing. Derived from FullCAM output.',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
  debrisBurns: z.array(DebrisBurnInputSchema).optional().meta({
    description:
      'Burns of the cleared debris included in the simulation: every burn that happened, or is planned, within 3 years of the clearing',
  }),
}).meta({ id: 'ClearingSimulationInput' });

/** The total of an earlier assessment of a clearing, when its simulation is no longer available */
const previousTotalCO2eTonnes = numberInput(
  (val) => mass('CO2e', tonnesToKg(val)),
  {
    name: 'Total - previous assessment',
    description:
      "The clearing's total emissions over the 20 years as previously assessed, in tonnes CO2e: the CO2 from the change in woody carbon stocks plus the CH4 and N2O from debris burning, Ci,j=1-3 + Eg,i,j=1-3",
    modules: [INTENSITIES],
  },
);

const lastReportedPeriodStartDate = isoDateInput(
  'Start date of the last reporting period that used the previous assessment (YYYY-MM-DD). Every year of the clearing up to the end of that period is recalculated, and the difference is added to this reporting period.',
);

const PreviousClearingAssessmentInputSchema = z
  .xor([
    object({
      lastReportedPeriodStartDate,
      simulation: ClearingSimulationInputSchema,
    }).meta({ title: 'Previous simulation' }),
    object({
      lastReportedPeriodStartDate,
      totalCO2eTonnes: previousTotalCO2eTonnes,
    }).meta({ title: 'Previous total' }),
  ])
  .meta({
    description:
      'Supply when the burn plans for the clearing changed since it was last reported: a burn that was not planned happened, or a planned burn did not. See chapter 16 A2.6.1 and Box 16.4.',
  });

const ClearingProductIntensityInputSchema = object({
  simulation: ClearingSimulationInputSchema,
  previousAssessment: PreviousClearingAssessmentInputSchema.optional(),
}).meta({
  id: 'ClearingProductIntensityInput',
  description:
    'Inputs for allocating the emissions from this clearing to products over the 20 years after it (chapter 16 A2.6.1)',
});

export type DebrisBurnInput = z.input<typeof DebrisBurnInputSchema>;
export type ClearingSimulationInput = z.input<
  typeof ClearingSimulationInputSchema
>;
export type ClearingSimulationInputTransformed = z.output<
  typeof ClearingSimulationInputSchema
>;
export type PreviousClearingAssessmentInputTransformed = z.output<
  typeof PreviousClearingAssessmentInputSchema
>;
export type ClearingProductIntensityInput = z.input<
  typeof ClearingProductIntensityInputSchema
>;

const LandUseLandClearingBaseInputSchema =
  LandUseChangeActivityBaseInputSchema.extend({
    ...hasIsInLeachingZoneInputSchema(N_LEACHING_16_4).shape,
    region: enumInput(IBRA7Regions, {
      name: 'IBRA7 activity region',
      description: 'IBRA7 region of the activity area',
      modules: [LAND_USE_16_2, N_SOIL_LOSS_16_3, N_LEACHING_16_4],
    }),
    clearingDate: isoDateInput(
      'Date of the clearing (YYYY-MM-DD). With the reporting period, it gives the years since clearing, which set the share of the clearing emissions allocated to products this year.',
    ),
    productIntensity: ClearingProductIntensityInputSchema,
  });

const carbonMassOfWoodProductsFromFullCAMSchema = z
  .object({
    carbonMassFromFullCAMTonnesPerHectare: numberInput(
      (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
      {
        name: 'Cp,i,j,y',
        description:
          'Carbon mass of wood products harvested. Derived from a FullCAM simulation, using default simulation parameters.',
        modules: [LAND_USE_16_2],
      },
      (s) => s.min(0),
    ),
    calculationMethod: z.literal('1'),
  })
  .meta({ title: 'From FullCAM simulation' });

const carbonMassOfWoodProductsFromRecordsSchema = z
  .object({
    carbonMassFromRecordsTonnesPerHectare: numberInput(
      (val) => massPerArea('Carbon', tonnesPerHectareToKgPerSquareMetres(val)),
      {
        name: 'Cp,i,j,y',
        description:
          'Carbon mass of wood products harvested. Derived from FullCAM output, where FullCAM simulation parameters are populated from detailed records or site specific research.',
        method: '2',
        modules: [LAND_USE_16_2],
      },
      (s) => s.min(0),
    ),
    calculationMethod: z.literal('2'),
  })
  .meta({ title: 'From farm records' });

export type CarbonMassOfWoodProductsFromFullCAMInput = z.input<
  typeof carbonMassOfWoodProductsFromFullCAMSchema
>;
export type CarbonMassOfWoodProductsFromRecordsInput = z.input<
  typeof carbonMassOfWoodProductsFromRecordsSchema
>;

type CarbonMassOfWoodProductsFromFullCAMInputTransformed = z.output<
  typeof carbonMassOfWoodProductsFromFullCAMSchema
>;
type CarbonMassOfWoodProductsFromRecordsInputTransformed = z.output<
  typeof carbonMassOfWoodProductsFromRecordsSchema
>;

const ForestryActivityBaseInputSchema =
  LandUseChangeActivityBaseInputSchema.safeExtend({
    carbonMassOfWoodProducts: z.discriminatedUnion('calculationMethod', [
      carbonMassOfWoodProductsFromFullCAMSchema,
      carbonMassOfWoodProductsFromRecordsSchema,
    ]),
  });

export const isCarbonMassOfWoodProductsFromFullCAM = (
  input:
    | CarbonMassOfWoodProductsFromFullCAMInputTransformed
    | CarbonMassOfWoodProductsFromRecordsInputTransformed,
): input is CarbonMassOfWoodProductsFromFullCAMInputTransformed => {
  return input.calculationMethod === '1';
};

/*
1 = Land clearing (forest to cropland)
2 = Land clearing (forest to grassland)
3 = Land clearing (forest to settlements)
4 = Revegetation by planting
5 = Human-induced national regeneration
6 = Farm forestry
7 = Plantation forestry
*/

const LandClearingForestToCroplandInputSchema =
  LandUseLandClearingBaseInputSchema.extend({
    type: z.literal('landClearingForestToCropland'),
    cropProductionSystem: enumInput(CropOnlyProductionSystems, {
      name: 'Crop production',
      description: 'Crop production',
      modules: [N_SOIL_LOSS_16_3],
    }),
  })
    .transform((val) => ({
      ...val,
      number: 1 as const,
    }))
    .meta({ title: 'Land clearing (forest to cropland)' });

const LandClearingForestToGrasslandInputSchema =
  LandUseLandClearingBaseInputSchema.extend({
    type: z.literal('landClearingForestToGrassland'),
    pastureProductionSystem: enumInput(PastureOnlyProductionSystems, {
      name: 'Pasture production',
      description: 'Pasture production',
      modules: [N_SOIL_LOSS_16_3],
    }),
  })
    .transform((val) => ({
      ...val,
      number: 2 as const,
    }))
    .meta({ title: 'Land clearing (forest to grassland)' });

const LandClearingForestToSettlementsInputSchema =
  LandUseLandClearingBaseInputSchema.extend({
    type: z.literal('landClearingForestToSettlements'),
    pastureProductionSystem: literalInput('Non-irrigated pasture', {
      name: 'Pasture production',
      description: 'Pasture production',
      modules: [N_SOIL_LOSS_16_3],
    }),
  })
    .transform((val) => ({
      ...val,
      number: 3 as const,
    }))
    .meta({ title: 'Land clearing (forest to settlements)' });

const RevegetationByPlantingInputSchema =
  LandUseChangeActivityBaseInputSchema.extend({
    type: z.literal('revegetationByPlanting'),
  })
    .transform((val) => ({
      ...val,
      number: 4 as const,
    }))
    .meta({ title: 'Revegetation by planting' });

const HumanInducedNaturalRegenerationInputSchema =
  LandUseChangeActivityBaseInputSchema.extend({
    type: z.literal('humanInducedNaturalRegeneration'),
  })
    .transform((val) => ({
      ...val,
      number: 5 as const,
    }))
    .meta({ title: 'Human-induced natural regeneration' });

const FarmForestryInputSchema = ForestryActivityBaseInputSchema.extend({
  type: z.literal('farmForestry'),
})
  .transform((val) => ({
    ...val,
    number: 6 as const,
  }))
  .meta({ title: 'Farm forestry' });

const PlantationForestryInputSchema = ForestryActivityBaseInputSchema.extend({
  type: z.literal('plantationForestry'),
})
  .transform((val) => ({
    ...val,
    number: 7 as const,
  }))
  .meta({ title: 'Plantation forestry' });

export const LandUseChangeActivityInputSchema = z.discriminatedUnion('type', [
  LandClearingForestToCroplandInputSchema,
  LandClearingForestToGrasslandInputSchema,
  LandClearingForestToSettlementsInputSchema,
  RevegetationByPlantingInputSchema,
  HumanInducedNaturalRegenerationInputSchema,
  FarmForestryInputSchema,
  PlantationForestryInputSchema,
]);

export type LandClearingForestToCroplandInput = z.input<
  typeof LandClearingForestToCroplandInputSchema
>;
export type LandClearingForestToCroplandInputTransformed = z.output<
  typeof LandClearingForestToCroplandInputSchema
>;
export type LandClearingForestToGrasslandInput = z.input<
  typeof LandClearingForestToGrasslandInputSchema
>;
export type LandClearingForestToGrasslandInputTransformed = z.output<
  typeof LandClearingForestToGrasslandInputSchema
>;
export type LandClearingForestToSettlementsInput = z.input<
  typeof LandClearingForestToSettlementsInputSchema
>;
export type LandClearingForestToSettlementsInputTransformed = z.output<
  typeof LandClearingForestToSettlementsInputSchema
>;
export type RevegetationByPlantingInput = z.input<
  typeof RevegetationByPlantingInputSchema
>;
export type RevegetationByPlantingInputTransformed = z.output<
  typeof RevegetationByPlantingInputSchema
>;
export type HumanInducedNationalRegenerationInput = z.input<
  typeof HumanInducedNaturalRegenerationInputSchema
>;
export type HumanInducedNationalRegenerationInputTransformed = z.output<
  typeof HumanInducedNaturalRegenerationInputSchema
>;
export type FarmForestryInput = z.input<typeof FarmForestryInputSchema>;
export type FarmForestryInputTransformed = z.output<
  typeof FarmForestryInputSchema
>;
export type PlantationForestryInput = z.input<
  typeof PlantationForestryInputSchema
>;
export type PlantationForestryInputTransformed = z.output<
  typeof PlantationForestryInputSchema
>;

export const isLandClearingForestToCropland = (
  activity: LandUseChangeActivityInputTransformed,
): activity is LandClearingForestToCroplandInputTransformed => {
  return activity.type === 'landClearingForestToCropland';
};

export const isLandClearingToGrasslandOrSettlements = (
  activity: LandUseChangeActivityInputTransformed,
): activity is
  | LandClearingForestToGrasslandInputTransformed
  | LandClearingForestToSettlementsInputTransformed => {
  return (
    activity.type === 'landClearingForestToGrassland' ||
    activity.type === 'landClearingForestToSettlements'
  );
};

export const isLandClearingActivity = (
  activity: LandUseChangeActivityInputTransformed,
): activity is
  | LandClearingForestToCroplandInputTransformed
  | LandClearingForestToGrasslandInputTransformed
  | LandClearingForestToSettlementsInputTransformed => {
  return (
    isLandClearingForestToCropland(activity) ||
    isLandClearingToGrasslandOrSettlements(activity)
  );
};

/**
 * Environmental plantings and human-induced regeneration, which CRF 10.3 requires product
 * intensities to be reported both with and without
 */
export const isRevegetationOrRegenerationActivity = (
  activity: LandUseChangeActivityInputTransformed,
): activity is
  | RevegetationByPlantingInputTransformed
  | HumanInducedNationalRegenerationInputTransformed => {
  return (
    activity.type === 'revegetationByPlanting' ||
    activity.type === 'humanInducedNaturalRegeneration'
  );
};

export const isForestryActivity = (
  activity: LandUseChangeActivityInputTransformed,
): activity is
  FarmForestryInputTransformed | PlantationForestryInputTransformed => {
  return (
    activity.type === 'farmForestry' || activity.type === 'plantationForestry'
  );
};

export type LandUseChangeActivityInput = z.input<
  typeof LandUseChangeActivityInputSchema
>;
export type LandUseChangeActivityInputTransformed = z.output<
  typeof LandUseChangeActivityInputSchema
>;
