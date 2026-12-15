import { outputValue } from '@/tools/zod';
import { z } from 'zod';

export const OtherLivestockIntensitiesOutputSchema = z.object({
  liveweightProducedKilograms: outputValue('Liveweight produced in kg'),
  liveweightIntensityExcludingLULUCF: outputValue(
    'Other livestock liveweight emissions intensity excluding LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityIncludingLULUCF: outputValue(
    'Other livestock liveweight emissions intensity including LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityExcludingRegeneration: outputValue(
    'Other livestock liveweight emissions intensity including LULUCF, but excluding emissions and removals from environmental plantings and human-induced regeneration (CRF 10.3), in kg-CO2e/kg liveweight',
  ),
});

export type OtherLivestockIntensitiesOutput = z.infer<
  typeof OtherLivestockIntensitiesOutputSchema
>;
