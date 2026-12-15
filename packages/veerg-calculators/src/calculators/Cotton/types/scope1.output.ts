import { GrainsScope1OutputSchema } from '@/calculators/Grains/types';
import { z } from 'zod';

export const CottonScope1OutputSchema = GrainsScope1OutputSchema;

export type CottonScope1Output = z.infer<typeof CottonScope1OutputSchema>;
