import { ExecutionContext } from '@/calculators/executionContext';
import {
  PoultryFlockFertiliserInputTransformed,
  PoultryFlockLivestockInputTransformed,
} from '@/modules/scope1/shared/poultry/input';
import { zeroCH4, zeroN, zeroN2O } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import {
  calculateAtmosphericDepositionN2OEmissionsForClass,
  calculateDirectN2OEmissionsForClass,
  calculateLeachingAndRunoffN2OEmissionsForClass,
  calculateManureManagementCH4ForClass,
  calculateMassOfNitrogenApplicableToSoilsForClass,
  MMSAndPastureN2O,
} from './4.6-poultry-manure';
import { ConstantsForPoultryManure } from './constants';
import { PoultryManureInputTransformed } from './poultry-manure.input';

/**
 * Calculate methane emissions produced by a whole poultry flock from manure management
 * (4.6.1.1/4.6.1.2).
 */
export function calculateManureManagementCH4ForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sum(
    Object.values(flock.classes).map((classInput) =>
      calculateManureManagementCH4ForClass(
        classInput,
        flock.state,
        flock.method2MeanAnnualTemperature,
        context.constants,
      ).named(`ECH4 (j = ${classInput.classNumber})`),
    ),
    zeroCH4,
  ).named('ECH4');
}

/**
 * Sums a manure N2O emission across a flock's classes, keeping the manure management systems
 * (m=1-13) and pasture (m=14) parts as intermediates on the result, so they can be inspected
 * separately while the output reports their total.
 */
const sumClassesWithMMSAndPastureIntermediates = (
  perClass: MMSAndPastureN2O[],
  name: string,
) => {
  const fromMMS = sum(
    perClass.map(({ mms }) => mms),
    zeroN2O,
  ).attach({ intermediate: true, name: `${name} m=1-13` });
  const fromPasture = sum(
    perClass.map(({ pasture }) => pasture),
    zeroN2O,
  ).attach({ intermediate: true, name: `${name} m=14` });

  return fromMMS.plus(fromPasture).named(name);
};

/**
 * Calculate direct N2O emissions produced by a whole poultry flock from manure
 * management (4.6.1.3/4.6.1.4 + 4.6.1.10). The manure management systems and pasture parts
 * are kept as the intermediates 'EN2O,dir m=1-13' and 'EN2O,dir m=14'.
 */
export function calculateDirectN2OEmissionsForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sumClassesWithMMSAndPastureIntermediates(
    Object.values(flock.classes).map((classInput) =>
      calculateDirectN2OEmissionsForClass(
        classInput,
        flock.climateZone,
        context.constants,
      ),
    ),
    'EN2O,dir',
  );
}

/**
 * Calculate atmospheric deposition N2O emissions produced by a whole poultry flock from
 * manure management (4.6.1.5 + 4.6.1.12). The manure management systems and pasture parts
 * are kept as the intermediates 'EN2O,ad m=1-13' and 'EN2O,ad m=14'.
 */
export function calculateAtmosphericDepositionN2OEmissionsForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sumClassesWithMMSAndPastureIntermediates(
    Object.values(flock.classes).map((classInput) =>
      calculateAtmosphericDepositionN2OEmissionsForClass(
        classInput,
        flock.grazingSystem,
        context.constants,
      ),
    ),
    'EN2O,ad',
  );
}

/**
 * Calculate leaching and runoff N2O emissions produced by a whole poultry flock from
 * manure management (4.6.1.7 + 4.6.1.14). The manure management systems and pasture parts
 * are kept as the intermediates 'EN2O,leach m=1-13' and 'EN2O,leach m=14'.
 */
export function calculateLeachingAndRunoffN2OEmissionsForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sumClassesWithMMSAndPastureIntermediates(
    Object.values(flock.classes).map((classInput) =>
      calculateLeachingAndRunoffN2OEmissionsForClass(
        classInput,
        flock.isInLeachingZone,
        context.constants,
      ),
    ),
    'EN2O,leach',
  );
}

/**
 * Calculate the mass of nitrogen in a poultry flock's manure that is *applicable* to soils
 * (4.6.1.9 (1) before the fraction applied within the activity boundary, PF): the manure
 * nitrogen that can be applied to soils locally, sold to another enterprise, or disposed of
 * as waste.
 */
export function calculateMassOfNitrogenApplicableToSoilsForPoultryFlock(
  flock: Omit<PoultryFlockFertiliserInputTransformed, 'fractionAppliedToSoils'>,
  constants: ConstantsForPoultryManure,
) {
  return sum(
    Object.values(flock.classes).map((poultryClass) =>
      calculateMassOfNitrogenApplicableToSoilsForClass(
        poultryClass,
        flock.isInLeachingZone,
        constants,
      ),
    ),
    zeroN,
  ).named('MNSoil applicable');
}

/**
 * Calculate the mass of nitrogen applied to soils *MNSoilscope1* produced by poultry
 * flocks (4.6.1.9).
 */
export function calculateMassOfNitrogenAppliedToSoilsForPoultry(
  manureInput: PoultryManureInputTransformed,
  constants: ConstantsForPoultryManure,
) {
  return sum(
    manureInput.flocks.map((flock) =>
      calculateMassOfNitrogenApplicableToSoilsForPoultryFlock(
        flock,
        constants,
      ).multiply(flock.fractionAppliedToSoils),
    ),
    zeroN,
  )
    .named('MNSoilscope1')
    .reference('4.6.1.9 (1)');
}

/**
 * Calculate emissions from poultry manure management (4.6)
 */
export function calculate46PoultryManureManagement(
  manureInput: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return {
    manureManagementCH4: calculateManureManagementCH4ForPoultryFlock(
      manureInput,
      context,
    ),

    manureDirectN2O: calculateDirectN2OEmissionsForPoultryFlock(
      manureInput,
      context,
    ),
    manureAtmosphericDepositionN2O:
      calculateAtmosphericDepositionN2OEmissionsForPoultryFlock(
        manureInput,
        context,
      ),
    manureLeachingRunoffN2O:
      calculateLeachingAndRunoffN2OEmissionsForPoultryFlock(
        manureInput,
        context,
      ),
  };
}
