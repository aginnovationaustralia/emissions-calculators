import { divideBySafeFromZero } from '@/calculators/common/tools/calculate';
import { Container } from './containers';
import { extractMassAsNumber, extractRealNumberAsNumber } from './extract';
import { valueObject } from './outputs';
import { Mass, RealNumber, Substance } from './units';

/**
 * Emissions intensity in kg CO2e per kg of product, ready for output. Taking containers keeps
 * the unit checks in place right up to the division, so only a CO2e mass can be the numerator
 * and only a total mass (not, say, a mass per head) can be the denominator. Zero production
 * gives an intensity of zero rather than dividing by zero.
 */
export function generateIntensity<S extends Substance>(
  emissions: Container<Mass<'CO2e'>>,
  produced: Container<Mass<S>>,
) {
  return valueObject(
    divideBySafeFromZero(
      extractMassAsNumber(emissions),
      extractMassAsNumber(produced),
    ),
  );
}

/**
 * The net emissions that the enterprise intensities divide, from the net total (which already
 * includes the LULUCF intensities total) and the two LULUCF intensities totals:
 * - including LULUCF: the net total as it is
 * - excluding LULUCF: the net total without the LULUCF total
 * - excluding environmental plantings and human-induced regeneration (CRF 10.3): the net total,
 *   with the LULUCF total replaced by the LULUCF total without those activities
 */
export function netEmissionsForIntensities(
  netTotalEmissions: Container<Mass<'CO2e'>>,
  netLulucf: Container<Mass<'CO2e'>>,
  netLulucfExcludingRegeneration: Container<Mass<'CO2e'>>,
) {
  const excludingLULUCF = netTotalEmissions.minus(netLulucf);

  return {
    includingLULUCF: netTotalEmissions,
    excludingLULUCF,
    excludingRegeneration: excludingLULUCF.plus(netLulucfExcludingRegeneration),
  };
}

/**
 * Emissions intensity in kg CO2e per unit produced, for products counted rather than weighed.
 * See `generateIntensity`.
 */
export function generateIntensityPerUnit(
  emissions: Container<Mass<'CO2e'>>,
  unitsProduced: Container<RealNumber>,
) {
  return valueObject(
    divideBySafeFromZero(
      extractMassAsNumber(emissions),
      extractRealNumberAsNumber(unitsProduced),
    ),
  );
}
