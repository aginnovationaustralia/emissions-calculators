import { calculateLULUCF } from '@/modules/lulucf/calculate';
import { LULUCFInput, LULUCFParentInputSchema } from '@/modules/lulucf/input';
import { PerennialCropInput } from '@/modules/lulucf/perennial-crops-input';
import { testContext } from '@/test/Grains/context';
import { nv } from '@/tools/inputs';

const tonnes = (container: {
  unit: {
    store: { value: { div: (n: number) => { toNumber: () => number } } };
  };
}) => container.unit.store.value.div(1000).toNumber();

const calculate = (landUse: LULUCFInput) =>
  calculateLULUCF(
    LULUCFParentInputSchema.parse({ landUse }),
    testContext('Cropping'),
  );

/** The 10 ha orange orchard of Table 16.5: 2 ha planted every 3 years, cleared at 15 years */
const orchard = (
  overrides: Partial<Extract<PerennialCropInput, { calculationMethod: '1' }>>,
): PerennialCropInput => ({
  calculationMethod: '1',
  cropType: 'Oranges',
  plantings: [1, 4, 7, 10, 13].map((t) => ({
    areaPlantedHectares: nv(2),
    yearsSincePlanting: nv(t),
  })),
  clearings: [{ areaClearedHectares: nv(2) }],
  rotationLengthYears: nv(15),
  ...overrides,
});

describe('CRF 10.3 perennial woody crops allocated to intensities', () => {
  it('nets the removals and clearing of a full rotation to zero CO2', () => {
    const result = calculate({ perennialCrops: [orchard({})] });

    expect(
      tonnes(result.intensities.perennialWoodyCropsRotationCO2),
    ).toBeCloseTo(0, 9);
    // The inventory still reports the reporting year's removals and clearing
    expect(
      tonnes(result.emissions.perennialWoodyCropsRemovalsCO2),
    ).not.toBe(0);
    expect(
      tonnes(result.emissions.perennialWoodyCropsEmissionsCO2),
    ).not.toBe(0);
  });

  it('spreads the end-of-rotation burn over the rotation, for the whole crop area', () => {
    const result = calculate({
      perennialCrops: [
        orchard({
          endOfRotationBurn: {
            massCH4TonnesPerHectare: nv(0.3),
            massN2OTonnesPerHectare: nv(0.006),
          },
        }),
      ],
    });

    // 10 ha are each burnt once in a 15 year rotation
    expect(
      tonnes(result.intensities.perennialWoodyCropsRotationBurningCH4),
    ).toBeCloseTo((0.3 * 10) / 15, 9);
    expect(
      tonnes(result.intensities.perennialWoodyCropsRotationBurningN2O),
    ).toBeCloseTo((0.006 * 10) / 15, 9);
  });

  it('allocates nothing without a burn', () => {
    const result = calculate({ perennialCrops: [orchard({})] });

    expect(
      tonnes(result.intensities.perennialWoodyCropsRotationBurningCH4),
    ).toBe(0);
  });

  it('requires a rotation length', () => {
    const { rotationLengthYears: _r, ...crop } = orchard({}) as Record<
      string,
      unknown
    >;
    expect(
      LULUCFParentInputSchema.safeParse({ landUse: { perennialCrops: [crop] } })
        .success,
    ).toBe(false);
  });
});
