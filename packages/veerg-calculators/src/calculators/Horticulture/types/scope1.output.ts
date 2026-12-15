import { GrainsScope1OutputSchemaWithoutRefrigerants } from '@/calculators/Grains/types/scope1.output';
import { z } from 'zod';

export const HorticultureScope1OutputSchema =
  GrainsScope1OutputSchemaWithoutRefrigerants;

export type HorticultureScope1Output = z.infer<
  typeof HorticultureScope1OutputSchema
>;
