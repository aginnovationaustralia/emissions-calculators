import { outputValue } from '@/tools/zod';
import { z } from 'zod';

export const PigsIntensitiesOutputSchema = z.object({
  liveweightProducedKilograms: outputValue('Liveweight produced in kg'),
  liveweightIntensityExcludingLULUCF: outputValue(
    'Pigs liveweight emissions intensity excluding LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityIncludingLULUCF: outputValue(
    'Pigs liveweight emissions intensity including LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityExcludingRegeneration: outputValue(
    'Pigs liveweight emissions intensity including LULUCF, but excluding emissions and removals from environmental plantings and human-induced regeneration (CRF 10.3), in kg-CO2e/kg liveweight',
  ),
});

export type PigsIntensitiesOutput = z.infer<typeof PigsIntensitiesOutputSchema>;
