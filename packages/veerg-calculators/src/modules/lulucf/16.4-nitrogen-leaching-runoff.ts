import { ExecutionContext } from '@/calculators/executionContext';
import { selectConstant } from '@/tools/constants';
import { zeroN } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import {
  extractActivityValues,
  IntensityFilter,
  LandUseActivityResult,
} from './activity-calculations';
import { ConstantsForLULUCF } from './constants';

export const calculate_16_4_1_1_NitrogenLeachingAndRunoff = (
  results: LandUseActivityResult[],
  context: ExecutionContext<ConstantsForLULUCF>,
  intensityFilter?: IntensityFilter,
) => {
  /*
    ELUC,i,j=1-3,y = Ni,j=1-3,y * FracWET * FracLEACH * EF leach * Cg,N2O
    Ni,j=1-3,y = SUM (∆Si,j=1-3,y)/R
    ∆Si,j=1-3,y = Or * ai,j=1-3,y
  */
  const { constants } = context;

  const FracLEACH = selectConstant(
    constants.CROP,
    'FRACTION_N_LOST_THROUGH_LEACHING_AND_RUNOFF',
  );
  const EFleach = selectConstant(constants.CROP, 'EF_N2O_LEACHING_AND_RUNOFF');
  const CgN2O = selectConstant(constants.COMMON, 'ELEMENTAL_TO_MOLECULAR_N2O');

  // NOTE: FracWET has been applied on a per clearing activity basis
  return sum(
    extractActivityValues(
      results,
      'leachingMineralisedNitrogen',
      intensityFilter,
    ),
    zeroN,
  )
    .multiply(FracLEACH)
    .multiply(EFleach)
    .multiply(CgN2O)
    .named('ELUC,i,j=1-3,y')
    .reference('16.4.1.1 (1)');
};
