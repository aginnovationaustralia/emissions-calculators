import { EnterpriseNetOutputSchema } from '@/calculators/types/enterprise-net.output';
import { LULUCFOutputSchema } from '@/modules/lulucf/output';
import { emissionsOutput } from '@/types/schemas';
import { z } from 'zod';
import { Scope2OutputSchema } from '../../types/scope2.output';
import { OtherLivestockIntensitiesOutputSchema } from './intensities.output';
import { OtherLivestockIntermediateOutputSchema } from './intermediate.output';
import { OtherLivestockScope1OutputSchema } from './scope1.output';
import { OtherLivestockScope3OutputSchema } from './scope3.output';

export const OtherLivestockOutputSchema = emissionsOutput('Other Livestock', {
  scope1: OtherLivestockScope1OutputSchema,
  scope2: Scope2OutputSchema,
  scope3: OtherLivestockScope3OutputSchema,
  intermediate: z.array(OtherLivestockIntermediateOutputSchema),
  lulucf: LULUCFOutputSchema,
  net: EnterpriseNetOutputSchema,
  intensities: OtherLivestockIntensitiesOutputSchema,
});

export type OtherLivestockOutput = z.infer<typeof OtherLivestockOutputSchema>;
