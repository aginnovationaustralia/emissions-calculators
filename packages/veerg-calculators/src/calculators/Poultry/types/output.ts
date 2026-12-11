import { EnterpriseNetOutputSchema } from '@/calculators/types/enterprise-net.output';
import { ManureOutputsSchema } from '@/calculators/types/manure.output';
import { Scope2OutputSchema } from '@/calculators/types/scope2.output';
import { LULUCFTotalOutputSchema } from '@/modules/lulucf/output';
import { emissionsOutput } from '@/types/schemas';
import { z } from 'zod';
import { PoultryIntensitiesOutputSchema } from './intensities.output';
import { PoultryIntermediateOutputSchema } from './intermediate.output';
import { PoultryScope1OutputSchemaPlusLULUCF } from './scope1.output';
import { PoultryScope3OutputSchema } from './scope3.output';

export const PoultryOutputSchema = emissionsOutput('Poultry', {
  scope1: PoultryScope1OutputSchemaPlusLULUCF,
  scope2: Scope2OutputSchema,
  scope3: PoultryScope3OutputSchema,
  intermediate: z.array(PoultryIntermediateOutputSchema),
  lulucf: LULUCFTotalOutputSchema,
  net: EnterpriseNetOutputSchema,
  intensities: PoultryIntensitiesOutputSchema,
  outputs: ManureOutputsSchema,
});

export type PoultryOutput = z.infer<typeof PoultryOutputSchema>;
