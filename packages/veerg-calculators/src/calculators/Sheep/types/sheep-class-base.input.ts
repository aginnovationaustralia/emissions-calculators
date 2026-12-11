import { isProportion, numberInput, numberInputOptional } from '@/tools/inputs';
import { INTENSITIES, MANURE_SHEEP_4_4 } from '@/tools/modules';
import { head, massPerHead, massPerMass } from '@/tools/units';
import { object } from '@/types/schemas';

export const SheepClassBaseInputSchema = object({
  greasyWoolProductionKilograms: numberInput(
    (val) => massPerHead('Greasy Wool', val),
    {
      name: 'GWk',
      method: '1',
      description: 'Greasy wool production for this class',
      modules: [MANURE_SHEEP_4_4, INTENSITIES],
    },
    (s) => s.min(0),
  ),
  fractionOfYieldCleanWool: numberInput(
    (val) => massPerMass('Clean Wool', 'Greasy Wool', val),
    {
      name: 'Yk',
      method: '1',
      description: 'Proportion of greasy wool production that is clean wool',
      modules: [MANURE_SHEEP_4_4, INTENSITIES],
    },
    isProportion,
  ),
  headShorn: numberInputOptional(
    (val) => head(val),
    {
      name: 'Head shorn',
      method: '1',
      description:
        'Number of animals in this class that were shorn. If the value is not provided, the total number of all animals for the class will be used',
      modules: [INTENSITIES],
    },
    (s) => s.min(0),
  ),
});
