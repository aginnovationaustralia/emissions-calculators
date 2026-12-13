import { HasIsFebruaryInLeapYearInputSchemaForSheep } from '@/calculators/types/has-is-february-in-leap-year.input';
import { createSheepFlockInput } from '@/modules/test/factory';
import { root } from '@/tools/containers';
import { nv } from '@/tools/inputs';
import { mass } from '@/tools/units';
import { contextFor, loadConstants } from '../executionContext';
import { getSingleIntensities, getTotalIntensities } from './calculator';
import { SheepClassMonthlyInput } from './types/sheep-class-monthly.input';
import { SheepClassSeasonalInput } from './types/sheep-class-seasonal.input';
import { SheepFlockInputSchema } from './types/sheep-flock.input';

const context = contextFor('sheep', loadConstants());
const input = HasIsFebruaryInLeapYearInputSchemaForSheep.parse({
  isFebruaryInLeapYear: false,
});

const seasonalClass = (
  greasyWoolKgPerHead: number,
  cleanWoolYieldProportion: number,
  head: { spring: number; summer: number; autumn: number; winter: number },
): SheepClassSeasonalInput => ({
  greasyWoolProductionKilograms: nv(greasyWoolKgPerHead),
  fractionOfYieldCleanWool: nv(cleanWoolYieldProportion),
  spring: { head: nv(head.spring) },
  summer: { head: nv(head.summer) },
  autumn: { head: nv(head.autumn) },
  winter: { head: nv(head.winter) },
});

const allSeasons = (head: number) => ({
  spring: head,
  summer: head,
  autumn: head,
  winter: head,
});

// Greasy wool: rams 10 head * 5kg = 50kg, wethers avg 30 head * 6kg = 180kg
// Clean wool: rams 50kg * 0.6 = 30kg, wethers 180kg * 0.7 = 126kg
const flockA = SheepFlockInputSchema.parse(
  createSheepFlockInput({
    liveweightSoldKilograms: nv(1000),
    classes: {
      period: 'seasonal',
      rams: seasonalClass(5, 0.6, allSeasons(10)),
      wethers: seasonalClass(6, 0.7, {
        spring: 20,
        summer: 20,
        autumn: 40,
        winter: 40,
      }),
    },
  }),
);

// Greasy wool: other ewes 100 head * 4kg = 400kg, wethers 50 head * 3kg = 150kg
// Clean wool: other ewes 400kg * 0.5 = 200kg, wethers 150kg * 0.5 = 75kg
const flockB = SheepFlockInputSchema.parse(
  createSheepFlockInput({
    liveweightSoldKilograms: nv(500),
    classes: {
      period: 'seasonal',
      otherEwes: seasonalClass(4, 0.5, allSeasons(100)),
      wethers: seasonalClass(3, 0.5, allSeasons(50)),
    },
  }),
);

describe('getTotalIntensities', () => {
  const netTotalEmissionsKgCO2e = 100_000;
  const netLulucfKgCO2e = -20_000;
  // Plantings and regeneration remove 15 t of the 20 t LULUCF removals
  const netLulucfExcludingRegenerationKgCO2e = -5_000;
  const netExcludingRegenerationKgCO2e =
    netTotalEmissionsKgCO2e -
    netLulucfKgCO2e +
    netLulucfExcludingRegenerationKgCO2e;

  const result = getTotalIntensities(
    root(mass('CO2e', netTotalEmissionsKgCO2e)),
    root(mass('CO2e', netLulucfKgCO2e)),
    root(mass('CO2e', netLulucfExcludingRegenerationKgCO2e)),
    [flockA, flockB],
    context,
    input,
  );

  const expectedGreasyWoolKg = 50 + 180 + 400 + 150;
  const expectedCleanWoolKg = 30 + 126 + 200 + 75;
  const expectedLiveweightKg = 1500;

  // Protein mass allocation: 18% of liveweight, 84% of clean wool within the greasy wool
  const liveweightProteinKg = expectedLiveweightKg * 0.18;
  const woolProteinKg = expectedCleanWoolKg * 0.84;
  const woolAllocation = woolProteinKg / (woolProteinKg + liveweightProteinKg);
  const meatAllocation = 1 - woolAllocation;

  it('totals greasy wool produced across all classes, periods and flocks', () => {
    expect(result.woolProducedKilograms.value).toBeCloseTo(
      expectedGreasyWoolKg,
    );
  });

  it('totals liveweight produced across all flocks', () => {
    expect(result.liveweightProducedKilograms.value).toBeCloseTo(
      expectedLiveweightKg,
    );
  });

  it('allocates emissions to wool by protein mass', () => {
    expect(result.woolIntensityIncludingLULUCF.value).toBeCloseTo(
      (netTotalEmissionsKgCO2e * woolAllocation) / expectedGreasyWoolKg,
    );
    expect(result.woolIntensityExcludingLULUCF.value).toBeCloseTo(
      ((netTotalEmissionsKgCO2e - netLulucfKgCO2e) * woolAllocation) /
        expectedGreasyWoolKg,
    );
    expect(result.woolIntensityExcludingRegeneration.value).toBeCloseTo(
      (netExcludingRegenerationKgCO2e * woolAllocation) / expectedGreasyWoolKg,
    );
  });

  it('allocates emissions to liveweight by protein mass', () => {
    expect(result.liveweightIntensityIncludingLULUCF.value).toBeCloseTo(
      (netTotalEmissionsKgCO2e * meatAllocation) / expectedLiveweightKg,
    );
    expect(result.liveweightIntensityExcludingLULUCF.value).toBeCloseTo(
      ((netTotalEmissionsKgCO2e - netLulucfKgCO2e) * meatAllocation) /
        expectedLiveweightKg,
    );
    expect(result.liveweightIntensityExcludingRegeneration.value).toBeCloseTo(
      (netExcludingRegenerationKgCO2e * meatAllocation) / expectedLiveweightKg,
    );
  });
});

describe('getSingleIntensities', () => {
  it('calculates greasy wool produced for a single flock', () => {
    const result = getSingleIntensities(
      root(mass('CO2e', 100_000)),
      flockB,
      context,
      input,
    );

    expect(result.woolProducedKilograms.value).toBeCloseTo(400 + 150);
    expect(result.liveweightProducedKilograms.value).toBeCloseTo(500);
  });

  it('calculates greasy wool produced for a monthly flock', () => {
    const monthlyHead = { head: nv(12) };
    const rams: SheepClassMonthlyInput = {
      greasyWoolProductionKilograms: nv(5),
      fractionOfYieldCleanWool: nv(0.6),
      january: monthlyHead,
      february: monthlyHead,
      march: monthlyHead,
      april: monthlyHead,
      may: monthlyHead,
      june: monthlyHead,
      july: monthlyHead,
      august: monthlyHead,
      september: monthlyHead,
      october: monthlyHead,
      november: monthlyHead,
      december: monthlyHead,
    };
    const flock = SheepFlockInputSchema.parse(
      createSheepFlockInput({ classes: { period: 'monthly', rams } }),
    );

    const result = getSingleIntensities(
      root(mass('CO2e', 100_000)),
      flock,
      context,
      input,
    );

    expect(result.woolProducedKilograms.value).toBeCloseTo(12 * 5);
  });
});

describe('headShorn', () => {
  const netEmissionsKgCO2e = 100_000;
  const liveweightKg = 1000;

  const flockWithHeadShorn = (ramsHeadShorn: number) =>
    SheepFlockInputSchema.parse(
      createSheepFlockInput({
        liveweightSoldKilograms: nv(liveweightKg),
        classes: {
          period: 'seasonal',
          // 10 head in every season, but only some of them were shorn
          rams: {
            ...seasonalClass(5, 0.6, allSeasons(10)),
            headShorn: nv(ramsHeadShorn),
          },
          // No head shorn, so every animal is assumed to be shorn
          wethers: seasonalClass(6, 0.7, {
            spring: 20,
            summer: 20,
            autumn: 40,
            winter: 40,
          }),
        },
      }),
    );

  const woolAllocationFor = (cleanWoolKg: number) => {
    const woolProteinKg = cleanWoolKg * 0.84;
    return woolProteinKg / (woolProteinKg + liveweightKg * 0.18);
  };

  it('uses head shorn for the wool produced and allocation of a class', () => {
    const result = getSingleIntensities(
      root(mass('CO2e', netEmissionsKgCO2e)),
      flockWithHeadShorn(4),
      context,
      input,
    );

    // Greasy wool: rams 4 shorn * 5kg = 20kg, wethers avg 30 head * 6kg = 180kg
    // Clean wool: rams 20kg * 0.6 = 12kg, wethers 180kg * 0.7 = 126kg
    const expectedGreasyWoolKg = 20 + 180;
    const woolAllocation = woolAllocationFor(12 + 126);

    expect(result.woolProducedKilograms.value).toBeCloseTo(
      expectedGreasyWoolKg,
    );
    expect(result.woolIntensity.value).toBeCloseTo(
      (netEmissionsKgCO2e * woolAllocation) / expectedGreasyWoolKg,
    );
    expect(result.liveweightIntensity.value).toBeCloseTo(
      (netEmissionsKgCO2e * (1 - woolAllocation)) / liveweightKg,
    );
  });

  it('counts no wool for a class with zero head shorn', () => {
    const result = getSingleIntensities(
      root(mass('CO2e', netEmissionsKgCO2e)),
      flockWithHeadShorn(0),
      context,
      input,
    );

    const woolAllocation = woolAllocationFor(126);

    expect(result.woolProducedKilograms.value).toBeCloseTo(180);
    expect(result.woolIntensity.value).toBeCloseTo(
      (netEmissionsKgCO2e * woolAllocation) / 180,
    );
  });

  it('uses head shorn in the total intensities', () => {
    const result = getTotalIntensities(
      root(mass('CO2e', netEmissionsKgCO2e)),
      root(mass('CO2e', 0)),
      root(mass('CO2e', 0)),
      [flockWithHeadShorn(4), flockB],
      context,
      input,
    );

    // flockB has no head shorn: 400kg + 150kg greasy, 200kg + 75kg clean
    const expectedGreasyWoolKg = 20 + 180 + 400 + 150;
    const woolProteinKg = (12 + 126 + 200 + 75) * 0.84;
    const woolAllocation =
      woolProteinKg / (woolProteinKg + (liveweightKg + 500) * 0.18);

    expect(result.woolProducedKilograms.value).toBeCloseTo(
      expectedGreasyWoolKg,
    );
    expect(result.woolIntensityIncludingLULUCF.value).toBeCloseTo(
      (netEmissionsKgCO2e * woolAllocation) / expectedGreasyWoolKg,
    );
  });
});
