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
    // LULUCF is -2000kg, of which plantings and regeneration are -1500kg, so the net total
    // excluding plantings and regeneration is 10000 + 2000 - 500 = 11500kg
    const result = getTotalIntensities(co2e(10_000), co2e(-2_000), co2e(-500), [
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
    expect(result.liveweightIntensityExcludingRegeneration.value).toBeCloseTo(
      (11_500 * 0.75) / 300,
    );
    expect(result.eggsIntensityExcludingRegeneration.value).toBeCloseTo(
      (11_500 * 0.25) / 100,
    );
  });

  it('gives zero intensities when nothing was produced', () => {
    const result = getTotalIntensities(co2e(10_000), co2e(0), co2e(0), [
      flock(0, 0),
    ]);

    expect(result.liveweightIntensityIncludingLULUCF.value).toBe(0);
    expect(result.eggsIntensityIncludingLULUCF.value).toBe(0);
    expect(result.liveweightIntensityExcludingRegeneration.value).toBe(0);
    expect(result.eggsIntensityExcludingRegeneration.value).toBe(0);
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
  // Each manure N2O key, and the name of its intermediates
  const n2oKeys = [
    ['manureDirectN2O', 'EN2O,dir'],
    ['manureAtmosphericDepositionN2O', 'EN2O,ad'],
    ['manureLeachingRunoffN2O', 'EN2O,leach'],
  ] as const;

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

  const intermediate = (
    output: { intermediates: { name: string; value: unknown }[] },
    name: string,
  ) => output.intermediates.find((i) => i.name === name)?.value as number;

  it('reports MMS and pasture emissions as intermediates of each manure N2O key', () => {
    const { scope1 } = calculate();

    for (const [key, name] of n2oKeys) {
      const mms = intermediate(scope1[key], `${name} m=1-13`);
      const pasture = intermediate(scope1[key], `${name} m=14`);
      expect(mms).toBeGreaterThan(0);
      expect(pasture).toBeGreaterThan(0);
      expect(mms + pasture).toBeCloseTo(scope1[key].amountGasKg, 6);
    }
  });
});
