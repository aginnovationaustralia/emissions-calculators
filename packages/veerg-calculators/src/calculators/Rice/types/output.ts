import { EnterpriseNetOutputSchema } from '@/calculators/types/enterprise-net.output';
import { Scope2OutputSchema } from '@/calculators/types/scope2.output';
import { LULUCFOutputSchema } from '@/modules/lulucf/output';
import { emissionsOutput } from '@/types/schemas';
import { z } from 'zod';
import { RiceIntensitiesOutputSchema } from './intensities.output';
import { RiceIntermediateOutputSchema } from './intermediate.output';
import { RiceScope1OutputSchema } from './scope1.output';
import { RiceScope3OutputSchema } from './scope3.output';

export const RiceOutputSchema = emissionsOutput('Rice', {
  scope1: RiceScope1OutputSchema,
  scope2: Scope2OutputSchema,
  scope3: RiceScope3OutputSchema,
  intermediate: z.array(RiceIntermediateOutputSchema),
  lulucf: LULUCFOutputSchema,
  net: EnterpriseNetOutputSchema,
  intensities: RiceIntensitiesOutputSchema,
});

export type RiceOutput = z.infer<typeof RiceOutputSchema>;
