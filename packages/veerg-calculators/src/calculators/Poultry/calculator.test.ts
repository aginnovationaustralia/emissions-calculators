import { createPoultryInput } from '@/modules/test/factory';
import { zeroPoultryMMS2Allocation } from '@/test/inputs/zero-input';
import { root } from '@/tools/containers';
import { nv } from '@/tools/inputs';
import { mass } from '@/tools/units';
import { calculatePoultry, PoultryOutput } from '.';
import { getSingleIntensities, getTotalIntensities } from './calculator';
import { PoultryFlockInputSchema } from './types/poultry-flock.input';

const flock = (liveweightSoldKg: number, eggsSoldKg: number) =>
  PoultryFlockInputSchema.parse(
    createPoultryInput({
      liveweightSoldKilograms: nv(liveweightSoldKg),
      eggsSoldKilograms: nv(eggsSoldKg),
    }),
  );

const co2e = (kg: number) => root(mass('CO2e', kg));

describe('getTotalIntensities', () => {
  it('allocates emissions between meat and eggs by mass', () => {
    // 300kg liveweight and 100kg eggs: 75% of emissions to meat, 25% to eggs
    const result = getTotalIntensities(co2e(10_000), co2e(-2_000), [
      flock(200, 40),
      flock(100, 60),
    ]);

    expect(result.liveweightProducedKilograms.value).toBe(300);
    expect(result.eggsProducedKilograms.value).toBe(100);
    expect(result.liveweightIntensityIncludingLULUCF.value).toBeCloseTo(
      (10_000 * 0.75) / 300,
    );
    expect(result.liveweightIntensityExcludingLULUCF.value).toBeCloseTo(
      (12_000 * 0.75) / 300,
    );
    expect(result.eggsIntensityIncludingLULUCF.value).toBeCloseTo(
      (10_000 * 0.25) / 100,
    );
    expect(result.eggsIntensityExcludingLULUCF.value).toBeCloseTo(
      (12_000 * 0.25) / 100,
    );
  });

  it('gives zero intensities when nothing was produced', () => {
    const result = getTotalIntensities(co2e(10_000), co2e(0), [flock(0, 0)]);

    expect(result.liveweightIntensityIncludingLULUCF.value).toBe(0);
    expect(result.eggsIntensityIncludingLULUCF.value).toBe(0);
  });
});

describe('getSingleIntensities', () => {
  it('allocates all emissions to eggs when no liveweight was sold', () => {
    const result = getSingleIntensities(co2e(1_000), flock(0, 50));

    expect(result.liveweightIntensity.value).toBe(0);
    expect(result.eggsIntensity.value).toBeCloseTo(1_000 / 50);
  });
});

describe('manure N2O split into manure management systems and pasture', () => {
  // Each combined (deprecated) key, and the MMS and pasture keys that replace it
  const splitKeys = [
    ['manureDirectN2O', 'manureMMSDirectN2O', 'manurePastureDirectN2O'],
    [
      'manureAtmosphericDepositionN2O',
      'manureMMSAtmosphericDepositionN2O',
      'manurePastureAtmosphericDepositionN2O',
    ],
    [
      'manureLeachingRunoffN2O',
      'manureMMSLeachingRunoffN2O',
      'manurePastureLeachingRunoffN2O',
    ],
  ] as const;
  const deprecatedKeys = new Set<string>(
    splitKeys.map(([combined]) => combined),
  );
  const totalKeys = new Set([
    'total',
    'totalCO2',
    'totalCH4',
    'totalN2O',
    'totalOtherGases',
  ]);

  // Manure goes both to a housed system (then on to solid storage, which leaches) and to
  // pasture, in a leaching zone, so every MMS and pasture key has emissions
  const calculate = (): PoultryOutput => {
    const result = calculatePoultry({
      electricity: {
        method: 'location',
        electricityPurchasedKilowattHours: nv(0),
        region: 'NSW',
      },
      flocks: [
        createPoultryInput({
          isInLeachingZone: true,
          classes: {
            layers: {
              head: nv(1000),
              durationDays: nv(365),
              manureAllocations: {
                manureWithLitter: {
                  manureAllocated: nv(0.6),
                  treatmentStage2Allocations: {
                    ...zeroPoultryMMS2Allocation,
                    solidStorage: nv(1),
                  },
                },
                beltManureRemoval: {
                  manureAllocated: nv(0),
                  treatmentStage2Allocations: zeroPoultryMMS2Allocation,
                },
                manureStoredInHouse: {
                  manureAllocated: nv(0),
                  treatmentStage2Allocations: zeroPoultryMMS2Allocation,
                },
                pastureRangeAndPaddock: nv(0.4),
              },
            },
          },
        }),
      ],
    });
    if (result.status !== 'OK') {
      throw new Error(`Poultry calculation failed: ${JSON.stringify(result)}`);
    }
    return result.emissions;
  };

  /** The sum of every emission key on scope 1 that counts towards the totals */
  const sumOfCountedKeys = (scope1: object, gas?: string) =>
    Object.entries(scope1)
      .filter(([key]) => !totalKeys.has(key) && !deprecatedKeys.has(key))
      .map(([, value]) => value as { gas: string; amountTonnesCO2e: number })
      .filter((value) => gas === undefined || value.gas === gas)
      .reduce((total, value) => total + value.amountTonnesCO2e, 0);

  it('reports MMS and pasture emissions separately', () => {
    const { scope1 } = calculate();

    for (const [, mmsKey, pastureKey] of splitKeys) {
      expect(scope1[mmsKey].amountGasKg).toBeGreaterThan(0);
      expect(scope1[pastureKey].amountGasKg).toBeGreaterThan(0);
    }
  });

  it('keeps each combined key, as the sum of its MMS and pasture keys', () => {
    const { scope1 } = calculate();

    for (const [combinedKey, mmsKey, pastureKey] of splitKeys) {
      expect(scope1[combinedKey].amountGasKg).toBeCloseTo(
        scope1[mmsKey].amountGasKg + scope1[pastureKey].amountGasKg,
        10,
      );
    }
  });

  it('leaves the combined keys out of the scope 1 totals', () => {
    const { scope1, intermediate } = calculate();

    for (const result of [scope1, ...intermediate.map((i) => i.scope1)]) {
      expect(result.total.tonnesCO2e).toBeCloseTo(sumOfCountedKeys(result), 10);
      expect(result.totalN2O.tonnesCO2e).toBeCloseTo(
        sumOfCountedKeys(result, 'N2O'),
        10,
      );
    }
  });
});
