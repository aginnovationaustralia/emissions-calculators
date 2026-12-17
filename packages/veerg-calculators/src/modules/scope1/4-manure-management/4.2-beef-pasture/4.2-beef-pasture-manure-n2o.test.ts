/**
 * Calf milk intake MC_jk=1,3,6 in 4.2.1.3 (3).
 *
 * Equation 4.2.1.3 (3) adds the calves' milk N, 0.032 × MC_jk=1,3,6 ÷ 6.38, to
 * NE_jkl, and AE (4.2.1.3 (2)) multiplies NE_jkl by the class's head N_jkl and
 * the period's days D_j. MC is therefore milk per head of the whole class.
 *
 * Chapter 4 v1.1, section 4.2, parameter MC_jk=1,3,6: "If multiple calving
 * seasons are consecutive the milk intake can be calculated based on a weighted
 * average of milk intake based on the number of calves born in the previous and
 * current season. Alternatively, calves born in different seasons can be treated
 * as separate input classes."
 *
 * `calculateMilkIntake` gives MC = MC_calv × fractionCalvesBornThisSeason +
 * MC_after × fractionCalvesBornPreviousSeason, where the fractions are shares of
 * the class's head. Calves in the class born in neither season (older calves in a
 * < 1 year class) get no milk. A class with a weighted MC then gives the same
 * milk, AE and N2O as the same calves split into separate input classes, one per
 * season of birth, as the two alternatives in Chapter 4 require.
 *
 * Context: geeta-comparison findings/aia.md, section 72.
 */
import { isNumberUnit } from '@aginnovationaustralia/calculator-units';
import { BeefCalfClassSeasonalInput } from '@/calculators/Beef/types/beef-class.input';
import { createBeefHerdInputTransformed } from '@/modules/test/factory';
import { testContext } from '@/test/Grains/context';
import { collectIntermediates } from '@/tools/collect';
import { selectConstant } from '@/tools/constants';
import { AnyContainer } from '@/tools/containers';
import { nv } from '@/tools/inputs';
import { calculateManureManagementSoilAtmosphericDepositionN2OForHerd } from './4.2-beef-pasture-manure-atmospheric-deposition-n2o';
import { calculateManureManagementSoilLeachingRunoffN2OForHerd } from './4.2-beef-pasture-manure-leaching-runoff-n2o';
import { calculateManureManagementSoilDirectN2OForHerd } from './4.2-beef-pasture-manure-n2o';

const BREED = 'Hereford or Shorthorn';

/** The calf class in spring: its head, and the calves born in spring and in winter. */
type SpringCalves = {
  head: number;
  /** Calves born this season (spring), head */
  bornThisSeason: number;
  /** Calves born the season before (winter), head */
  bornPreviousSeason: number;
};

const context = testContext();

const dailyMilk = (stage: 'calving' | 'postCalving') =>
  selectConstant(
    context.constants.BEEF_PASTURE,
    'MILK_FACTORS',
    'DAILY_MILK_PRODUCTION_BY_BREED',
    BREED,
    stage,
  ).unit.store.value.toNumber();

/** Milk for the calving season and the season after: 6 and 4 kg/head/day for Hereford or Shorthorn. */
const MC_CALV = dailyMilk('calving');
const MC_AFTER = dailyMilk('postCalving');

/**
 * A herd whose only class is steers < 1 year, in a leaching zone so 4.2.1.7 is
 * not 0. Only spring has calves born in it or the season before; the other
 * seasons hold the same head with no calf shares.
 *
 * The calf shares are given as the inputs define them: the calves born in each
 * season divided by the class's head.
 */
const herdWith = (spring: SpringCalves) => {
  const period = (
    head: number,
    fractionCalvesBornThisSeason: number,
    fractionCalvesBornPreviousSeason: number,
  ) => ({
    head: nv(head),
    fractionCalvesBornThisSeason: nv(fractionCalvesBornThisSeason),
    fractionCalvesBornPreviousSeason: nv(fractionCalvesBornPreviousSeason),
  });
  const steersLt1: BeefCalfClassSeasonalInput = {
    spring: period(
      spring.head,
      spring.bornThisSeason / spring.head,
      spring.bornPreviousSeason / spring.head,
    ),
    summer: period(spring.head, 0, 0),
    autumn: period(spring.head, 0, 0),
    winter: period(spring.head, 0, 0),
  };
  return createBeefHerdInputTransformed({
    breed: BREED,
    isInLeachingZone: true,
    classes: { period: 'seasonal', steersLt1 },
  });
};

/** Every container in a result's calculation tree whose name matches. */
const findNamed = (root: AnyContainer, pattern: RegExp): AnyContainer[] => {
  const found: AnyContainer[] = [];
  const seen = new Set<unknown>();
  const visit = (value: unknown) => {
    if (value === null || typeof value !== 'object' || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    const container = value as Partial<AnyContainer>;
    if (container.meta !== undefined && container.origin !== undefined) {
      const { name } = container.meta;
      if (name !== undefined && pattern.test(name)) {
        found.push(container as AnyContainer);
      }
      Object.values(container.origin).forEach(visit);
    }
  };
  visit(root);
  return found;
};

const valueOf = (container: AnyContainer) => {
  const { unit } = container;
  if (!isNumberUnit(unit)) {
    throw new Error(`${container.meta.name} is not a number`);
  }
  return unit.store.toNumber();
};

/** MC_jk for the spring calf period, read from the calculation tree. */
const springMilkIntake = (spring: SpringCalves) => {
  const result = calculateManureManagementSoilDirectN2OForHerd(
    herdWith(spring),
    context,
  );
  const milkIntakes = findNamed(result, /^MCjk=.*\(j = spring\b/);
  expect(milkIntakes.length).toBeGreaterThan(0);
  const values = new Set(milkIntakes.map(valueOf));
  expect(values.size).toBe(1);
  return [...values][0];
};

const herdResults = (spring: SpringCalves) => {
  const herd = herdWith(spring);
  const direct = calculateManureManagementSoilDirectN2OForHerd(herd, context);
  const [AE] = collectIntermediates(direct).filter(
    (i) => i.name === 'AE (herd)',
  );
  const [Dspring] = findNamed(direct, /^Dj=spring$/);
  return {
    AE: AE.value as number,
    Dspring: valueOf(Dspring),
    direct: valueOf(direct),
    atmosphericDeposition: valueOf(
      calculateManureManagementSoilAtmosphericDepositionN2OForHerd(
        herd,
        context,
      ),
    ),
    leaching: valueOf(
      calculateManureManagementSoilLeachingRunoffN2OForHerd(herd, context),
    ),
  };
};

/** Milk N (kg N) in 4.2.1.3 (3): 0.032 × MC ÷ 6.38, for N head over D days. */
const milkN = (milkPerHead: number, head: number, days: number) =>
  ((0.032 * milkPerHead) / 6.38) * head * days;

/**
 * In spring, a class of 100 steers < 1 year holds 30 calves born in spring, 50
 * born in winter and 20 born in autumn, which are past the after-calving season.
 * MC = 0.3 × 6 + 0.5 × 4 = 3.8 kg/head/day: 380 kg/day for the class, of which
 * the 20 older calves drink none.
 */
const MIXED_AGES: SpringCalves = {
  head: 100,
  bornThisSeason: 30,
  bornPreviousSeason: 50,
};

/**
 * The same calves as separate input classes, one per season of birth: those
 * born this season, those born the season before, and the older calves born in
 * neither. aia takes one steers < 1 year class per herd, so each class is a herd
 * of its own with otherwise identical inputs; AE and the N2O results are sums
 * over herds.
 */
const separateClasses = (spring: SpringCalves): SpringCalves[] =>
  [
    {
      head: spring.bornThisSeason,
      bornThisSeason: spring.bornThisSeason,
      bornPreviousSeason: 0,
    },
    {
      head: spring.bornPreviousSeason,
      bornThisSeason: 0,
      bornPreviousSeason: spring.bornPreviousSeason,
    },
    {
      head: spring.head - spring.bornThisSeason - spring.bornPreviousSeason,
      bornThisSeason: 0,
      bornPreviousSeason: 0,
    },
  ].filter((c) => c.head > 0);

const summedResults = (classes: SpringCalves[]) =>
  classes.map(herdResults).reduce((sum, r) => ({
    AE: sum.AE + r.AE,
    Dspring: r.Dspring,
    direct: sum.direct + r.direct,
    atmosphericDeposition: sum.atmosphericDeposition + r.atmosphericDeposition,
    leaching: sum.leaching + r.leaching,
  }));

/** Total milk drunk in spring by a list of classes, kg/day: Σ N × MC. */
const totalMilk = (classes: SpringCalves[]) =>
  classes.reduce((sum, c) => sum + c.head * springMilkIntake(c), 0);

/** [name, the class in spring, the milk the whole class drinks in kg/day] */
const SPLIT_SCENARIOS: [string, SpringCalves, number][] = [
  ['30 born this season, 50 the season before, 20 older', MIXED_AGES, 380],
  [
    '50 born this season, 50 older',
    { head: 100, bornThisSeason: 50, bornPreviousSeason: 0 },
    300,
  ],
  [
    '10 born the season before, 90 older',
    { head: 100, bornThisSeason: 0, bornPreviousSeason: 10 },
    40,
  ],
  [
    '30 born this season, 70 the season before, none older',
    { head: 100, bornThisSeason: 30, bornPreviousSeason: 70 },
    460,
  ],
];

describe('4.2.1.3 (3) calf milk intake MC_jk=1,3,6', () => {
  it('uses 6 and 4 kg/head/day of milk for Hereford or Shorthorn calves', () => {
    expect(MC_CALV).toBe(6);
    expect(MC_AFTER).toBe(4);
  });

  describe('MC weights each ration by the calves born in its season as a share of the class head', () => {
    it.each<[string, SpringCalves, number]>([
      [
        'all 100 born this season: MC = 6',
        { head: 100, bornThisSeason: 100, bornPreviousSeason: 0 },
        6,
      ],
      [
        'all 100 born the season before: MC = 4',
        { head: 100, bornThisSeason: 0, bornPreviousSeason: 100 },
        4,
      ],
      [
        '60 born this season, 40 the season before: MC = 0.6 × 6 + 0.4 × 4 = 5.2',
        { head: 100, bornThisSeason: 60, bornPreviousSeason: 40 },
        5.2,
      ],
      [
        'none born in either season: MC = 0',
        { head: 100, bornThisSeason: 0, bornPreviousSeason: 0 },
        0,
      ],
      [
        '30 born this season, 50 the season before, 20 older: MC = 0.3 × 6 + 0.5 × 4 = 3.8',
        MIXED_AGES,
        3.8,
      ],
      [
        '50 born this season, 50 older: MC = 0.5 × 6 = 3',
        { head: 100, bornThisSeason: 50, bornPreviousSeason: 0 },
        3,
      ],
      [
        '10 born the season before, 90 older: MC = 0.1 × 4 = 0.4',
        { head: 100, bornThisSeason: 0, bornPreviousSeason: 10 },
        0.4,
      ],
    ])('%s', (_, spring, expected) => {
      expect(springMilkIntake(spring)).toBeCloseTo(expected, 10);
    });

    it('MC is per head of the whole class: the same calves born drink the same milk in a class of 20 or of 200', () => {
      const small = { head: 20, bornThisSeason: 15, bornPreviousSeason: 5 };
      const large = { head: 200, bornThisSeason: 15, bornPreviousSeason: 5 };
      // 0.75 × 6 + 0.25 × 4 and 0.075 × 6 + 0.025 × 4.
      expect(springMilkIntake(small)).toBeCloseTo(5.5, 10);
      expect(springMilkIntake(large)).toBeCloseTo(0.55, 10);
      // 15 × 6 + 5 × 4 = 110 kg/day either way.
      expect(totalMilk([small])).toBeCloseTo(110, 10);
      expect(totalMilk([large])).toBeCloseTo(110, 10);
    });
  });

  describe('the milk N enters AE and all three N2O results', () => {
    it('AE moves by 0.032 × ΔMC ÷ 6.38 × N × D between all born this season and all born the season before', () => {
      const allThisSeason = herdResults({
        head: 100,
        bornThisSeason: 100,
        bornPreviousSeason: 0,
      });
      const allPreviousSeason = herdResults({
        head: 100,
        bornThisSeason: 0,
        bornPreviousSeason: 100,
      });
      expect(allThisSeason.AE - allPreviousSeason.AE).toBeCloseTo(
        milkN(MC_CALV - MC_AFTER, 100, allThisSeason.Dspring),
        6,
      );
    });

    it('AE (4.2.1.3 (2)) for 30 / 50 / 20 older holds 0.032 × 3.8 ÷ 6.38 × 100 × D more milk N than a class with no calves born', () => {
      const mixed = herdResults(MIXED_AGES);
      const noneBorn = herdResults({
        head: 100,
        bornThisSeason: 0,
        bornPreviousSeason: 0,
      });
      const expectedMilkN = milkN(3.8, 100, mixed.Dspring);
      expect(expectedMilkN).toBeGreaterThan(0);
      expect(mixed.AE - noneBorn.AE).toBeCloseTo(expectedMilkN, 6);
      expect(mixed.AE).toBeCloseTo(1958.376242462495, 6);
    });

    it('4.2.1.3, 4.2.1.5 and 4.2.1.7 move in proportion to AE', () => {
      const mixed = herdResults(MIXED_AGES);
      const allThisSeason = herdResults({
        head: 100,
        bornThisSeason: 100,
        bornPreviousSeason: 0,
      });
      const ratio = mixed.AE / allThisSeason.AE;
      expect(ratio).toBeLessThan(1);
      expect(mixed.leaching).toBeGreaterThan(0);
      expect(mixed.direct).toBeCloseTo(allThisSeason.direct * ratio, 9);
      expect(mixed.atmosphericDeposition).toBeCloseTo(
        allThisSeason.atmosphericDeposition * ratio,
        9,
      );
      expect(mixed.leaching).toBeCloseTo(allThisSeason.leaching * ratio, 9);
    });
  });

  /**
   * Chapter 4 gives a weighted MC and separate input classes as alternatives, so
   * one class with a weighted MC must give the same milk, AE and N2O as the same
   * calves split into separate classes, one per season of birth.
   */
  describe('Chapter 4: one class with a weighted MC equals the same calves as separate input classes', () => {
    it.each(SPLIT_SCENARIOS)(
      '%s: each separate class gets a full ration of its season, or none',
      (_, spring) => {
        for (const c of separateClasses(spring)) {
          const expected =
            c.bornThisSeason > 0
              ? MC_CALV
              : c.bornPreviousSeason > 0
                ? MC_AFTER
                : 0;
          expect(springMilkIntake(c)).toBeCloseTo(expected, 10);
        }
      },
    );

    it.each(SPLIT_SCENARIOS)(
      '%s: the milk drunk by one class equals the milk drunk by the separate classes (%d kg/day)',
      (_, spring, expectedMilk) => {
        expect(totalMilk([spring])).toBeCloseTo(expectedMilk, 10);
        expect(totalMilk(separateClasses(spring))).toBeCloseTo(
          expectedMilk,
          10,
        );
      },
    );

    it.each(SPLIT_SCENARIOS)(
      '%s: AE and the 4.2.1.3, 4.2.1.5 and 4.2.1.7 N2O for one class equal the sums over the separate classes',
      (_, spring) => {
        const single = herdResults(spring);
        const separate = summedResults(separateClasses(spring));
        expect(single.AE).toBeCloseTo(separate.AE, 6);
        expect(single.direct).toBeCloseTo(separate.direct, 9);
        expect(single.atmosphericDeposition).toBeCloseTo(
          separate.atmosphericDeposition,
          9,
        );
        expect(single.leaching).toBeCloseTo(separate.leaching, 9);
      },
    );
  });
});
