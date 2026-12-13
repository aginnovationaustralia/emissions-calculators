import { outputValue } from '@/tools/zod';
import { z } from 'zod';

export const PoultryIntensitiesOutputSchema = z.object({
  liveweightProducedKilograms: outputValue('Liveweight produced in kg'),
  liveweightIntensityExcludingLULUCF: outputValue(
    'Poultry liveweight emissions intensity excluding LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityIncludingLULUCF: outputValue(
    'Poultry liveweight emissions intensity including LULUCF, in kg-CO2e/kg liveweight',
  ),
  liveweightIntensityExcludingRegeneration: outputValue(
    'Poultry liveweight emissions intensity including LULUCF, but excluding emissions and removals from environmental plantings and human-induced regeneration (CRF 10.3), in kg-CO2e/kg liveweight',
  ),
  eggsProducedKilograms: outputValue('Eggs produced in kg'),
  eggsIntensityExcludingLULUCF: outputValue(
    'Poultry egg emissions intensity excluding LULUCF, in kg-CO2e/kg eggs',
  ),
  eggsIntensityIncludingLULUCF: outputValue(
    'Poultry egg emissions intensity including LULUCF, in kg-CO2e/kg eggs',
  ),
  eggsIntensityExcludingRegeneration: outputValue(
    'Poultry egg emissions intensity including LULUCF, but excluding emissions and removals from environmental plantings and human-induced regeneration (CRF 10.3), in kg-CO2e/kg eggs',
  ),
});

export type PoultryIntensitiesOutput = z.infer<
  typeof PoultryIntensitiesOutputSchema
>;
