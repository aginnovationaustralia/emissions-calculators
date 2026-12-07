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
 * Sums a manure N2O emission split into MMS and pasture parts across a flock's classes
 */
const sumClasses = (
  perClass: MMSAndPastureN2O[],
  name: string,
): MMSAndPastureN2O => ({
  mms: sum(
    perClass.map(({ mms }) => mms),
    zeroN2O,
  ).named(name),
  pasture: sum(
    perClass.map(({ pasture }) => pasture),
    zeroN2O,
  ).named(`${name},PRP`),
});

/** The MMS and pasture parts of a manure N2O emission added back together */
const combined = ({ mms, pasture }: MMSAndPastureN2O, name: string) =>
  mms.plus(pasture).named(name);

/**
 * Calculate direct N2O emissions produced by a whole poultry flock from manure, split into
 * manure management systems (4.6.1.3/4.6.1.4) and pasture (4.6.1.10).
 */
export function calculateDirectN2OEmissionsForPoultryFlockMMSAndPasture(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sumClasses(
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
 * Calculate direct N2O emissions produced by a whole poultry flock from manure
 * management (4.6.1.3/4.6.1.4 + 4.6.1.10).
 */
export function calculateDirectN2OEmissionsForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return combined(
    calculateDirectN2OEmissionsForPoultryFlockMMSAndPasture(flock, context),
    'EN2O,dir',
  );
}

/**
 * Calculate atmospheric deposition N2O emissions produced by a whole poultry flock from
 * manure, split into manure management systems (4.6.1.5) and pasture (4.6.1.12).
 */
export function calculateAtmosphericDepositionN2OEmissionsForPoultryFlockMMSAndPasture(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sumClasses(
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
 * Calculate atmospheric deposition N2O emissions produced by a whole poultry flock from
 * manure management (4.6.1.5 + 4.6.1.12).
 */
export function calculateAtmosphericDepositionN2OEmissionsForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return combined(
    calculateAtmosphericDepositionN2OEmissionsForPoultryFlockMMSAndPasture(
      flock,
      context,
    ),
    'EN2O,ad',
  );
}

/**
 * Calculate leaching and runoff N2O emissions produced by a whole poultry flock from
 * manure, split into manure management systems (4.6.1.7) and pasture (4.6.1.14).
 */
export function calculateLeachingAndRunoffN2OEmissionsForPoultryFlockMMSAndPasture(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return sumClasses(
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
 * Calculate leaching and runoff N2O emissions produced by a whole poultry flock from
 * manure management (4.6.1.7 + 4.6.1.14).
 */
export function calculateLeachingAndRunoffN2OEmissionsForPoultryFlock(
  flock: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  return combined(
    calculateLeachingAndRunoffN2OEmissionsForPoultryFlockMMSAndPasture(
      flock,
      context,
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
 * Calculate emissions from poultry manure management (4.6).
 *
 * Each manure N2O emission is reported both split into manure management systems (MMS) and
 * pasture, and as the combined total of the two. The combined keys are kept for backwards
 * compatibility, so summing every key double counts the manure N2O.
 */
export function calculate46PoultryManureManagement(
  manureInput: PoultryFlockLivestockInputTransformed,
  context: ExecutionContext<ConstantsForPoultryManure>,
) {
  const direct = calculateDirectN2OEmissionsForPoultryFlockMMSAndPasture(
    manureInput,
    context,
  );
  const atmosphericDeposition =
    calculateAtmosphericDepositionN2OEmissionsForPoultryFlockMMSAndPasture(
      manureInput,
      context,
    );
  const leachingRunoff =
    calculateLeachingAndRunoffN2OEmissionsForPoultryFlockMMSAndPasture(
      manureInput,
      context,
    );

  return {
    manureManagementCH4: calculateManureManagementCH4ForPoultryFlock(
      manureInput,
      context,
    ),

    manureMMSDirectN2O: direct.mms,
    manurePastureDirectN2O: direct.pasture,
    manureMMSAtmosphericDepositionN2O: atmosphericDeposition.mms,
    manurePastureAtmosphericDepositionN2O: atmosphericDeposition.pasture,
    manureMMSLeachingRunoffN2O: leachingRunoff.mms,
    manurePastureLeachingRunoffN2O: leachingRunoff.pasture,

    manureDirectN2O: combined(direct, 'EN2O,dir'),
    manureAtmosphericDepositionN2O: combined(atmosphericDeposition, 'EN2O,ad'),
    manureLeachingRunoffN2O: combined(leachingRunoff, 'EN2O,leach'),
  };
}
