import { GrazingProductionSystemsWithRainfall } from '@/constants/enums';
import { enumInput } from '@/tools/inputs';
import { ManureModules } from '@/tools/modules';
import { object } from '@/types/schemas';
import { z } from 'zod';

const grazingSystemText: Record<ManureModules, string> = {
  '4.1':
    'The production system which most accurately describes the area immediately surrounding the feedlot',
  '4.2':
    'The production system which best represents how the cattle are grazed for the majority of the year',
  '4.3':
    'The production system which most accurately describes the land the dairy cattle are grazing for the majority of the year. If animals are housed most of the time, select the system best describes the land which surrounds the housed area.',
  '4.4':
    'The production system best representing how the sheep are grazed for the majority of the year',
  '4.5':
    'The production system which most accurately describes the land surrounding the piggery',
  '4.6':
    'The production system which most accurately describes the land surrounding the housing area',
  '4.7':
    'The production system that best represents how the animals are grazed for the majority of the year',
};

export const hasGrazingProductionSystemInputSchema = (module: ManureModules) =>
  object({
    grazingSystem: enumInput(GrazingProductionSystemsWithRainfall, {
      name: 'Grazing production system',
      description: grazingSystemText[module],
      modules: [module],
    }),
  });
export type HasGrazingProductionSystemInput = z.input<
  ReturnType<typeof hasGrazingProductionSystemInputSchema>
>;
export type HasGrazingProductionSystemInputTransformed = z.output<
  ReturnType<typeof hasGrazingProductionSystemInputSchema>
>;
