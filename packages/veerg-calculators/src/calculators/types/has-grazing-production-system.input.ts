import { GrazingProductionSystemsWithRainfall } from '@/constants/enums';
import { enumInput } from '@/tools/inputs';
import { ManureModules } from '@/tools/modules';
import { object } from '@/types/schemas';
import { z } from 'zod';

export const hasGrazingProductionSystemInputSchema = (module: ManureModules) =>
  object({
    grazingSystem: enumInput(GrazingProductionSystemsWithRainfall, {
      name: 'Grazing production system',
      description:
        'The production system which most accurately describes the land where most volatilised nitrogen from manure lands on, and/or is applied to. If animals are housed most of the time select the system best describes the land which surrounds the housed area.',
      modules: [module],
    }),
  });
export type HasGrazingProductionSystemInput = z.input<
  ReturnType<typeof hasGrazingProductionSystemInputSchema>
>;
export type HasGrazingProductionSystemInputTransformed = z.output<
  ReturnType<typeof hasGrazingProductionSystemInputSchema>
>;
