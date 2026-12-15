import { outputValue } from '@/tools/zod';
import { z } from 'zod';

export const FeedlotIntensitiesOutputSchema = z.object({
  liveweightProducedKilograms: outputValue('Liveweight produced in kg'),
  liveweightIntensityExcludingLULUCF: outputValue(
    'Feedlot liveweight emissions intensity excluding LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityIncludingLULUCF: outputValue(
    'Feedlot liveweight emissions intensity including LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityExcludingRegeneration: outputValue(
    'Feedlot liveweight emissions intensity including LULUCF, but excluding emissions and removals from environmental plantings and human-induced regeneration (CRF 10.3), in kg-CO2e/kg liveweight',
  ),
});

export type FeedlotIntensitiesOutput = z.infer<
  typeof FeedlotIntensitiesOutputSchema
>;
