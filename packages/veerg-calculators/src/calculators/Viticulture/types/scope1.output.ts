import { GrainsScope1OutputSchemaWithoutRefrigerants } from '@/calculators/Grains/types/scope1.output';
import { z } from 'zod';

export const ViticultureScope1OutputSchema =
  GrainsScope1OutputSchemaWithoutRefrigerants;

export type ViticultureScope1Output = z.infer<
  typeof ViticultureScope1OutputSchema
>;
