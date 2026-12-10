import { ExecutionContext } from '@/calculators/executionContext';
import { selectConstant } from '@/tools/constants';
import { Container } from '@/tools/containers';
import { zeroN2O } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { Mass } from '@/tools/units';
import {
  extractActivityValues,
  IntensityFilter,
  LandUseActivityResult,
} from './activity-calculations';
import { ConstantsForLULUCF } from './constants';

export const calculate_16_3_1_1_NitrogenMineralisationSoilLosses = (
  results: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
): Container<Mass<'N2O'>> => {
  /*
    ELUC,i,j=1-3,y = (Ni,j=1,y * EF crop + Ni,j=2-3,y * EF pasture) * Cg,N2O
    Ni,j=1-3,y = SUM (∆Si,j=1-3,y)/R
  */
  const CgN2O = selectConstant(
    context.constants.COMMON,
    'ELEMENTAL_TO_MOLECULAR_N2O',
  );

  return sum(
    extractActivityValues(
      results,
      'nitrogenMineralisationN2O',
      intensityFilter,
    ),
    zeroN2O,
  )
    .multiply(CgN2O)
    .named('ELUC,i,j=1-3,y')
    .reference('16.3.1.1 (1)');
};
