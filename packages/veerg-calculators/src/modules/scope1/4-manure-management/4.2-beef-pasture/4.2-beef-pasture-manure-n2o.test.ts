/**
 * Calf milk intake MC_jkl in 4.2.1.3 (3), compared with GEETA VEERG_1.2.1.1+.
 *
 * Equation 4.2.1.3 (3) adds the calves' milk N, 0.032 × MC_jk=1,3,6 ÷ 6.38, to
 * NE_jkl. The methodology text defines MC only as "milk intake (kg/head/day)".
 * GEETA (VEERG_1.2.1.1 and later, `MMS_PastureBeef_Soil_N2ODirect_Equations.xlf`,
 * `VEERG_4_2_1_3__3a_MilkConsumption`) defines it as:
 *
 *   MC_jkl = CR_calv / (CR_calv + CR_prev) × MC_calv
 *          + CR_prev / (CR_calv + CR_prev) × MC_after
 *
 * Here CR_calv and CR_prev are the calves born (head) in this season and in the
 * season before. The two weights sum to 1, so every calf in the class gets a full
 * ration, split between the calving-season and after-calving milk.
 *
 * aia's `calculateMilkIntake` uses MC_calv × fractionCalvesBornThisSeason +
 * MC_after × fractionCalvesBornPreviousSeason. Those inputs are shares of the
 * class's head ("proportion of calves in this class that were born in this
 * season"), so they are CR_calv / N and CR_prev / N (the VEERG_0.0.0.6 equation).
 * When fewer calves were born in the two seasons than the class holds (calves born
 * earlier are still in a < 1 year class), the weights sum to less than 1. Each
 * calf then gets only part of a ration, and NE, AE and the 4.2.1.3, 4.2.1.5 and
 * 4.2.1.7 N2O results are all too low.
 *
 * The tests marked "GEETA:" state GEETA's behaviour. They fail against the
 * current aia code and pass once MC is weighted as GEETA weights it. The control
 * tests pass now: they are the cases where the two definitions agree.
 *
 * Source: geeta-comparison findings/aia.md, section 72.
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
  /** CR_calv: calves born this season (spring), head */
  bornThisSeason: number;
  /** CR_prev: calves born the season before (winter), head */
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

/** MC_calv and MC_after for the breed: 6 and 4 kg/head/day for Hereford or Shorthorn. */
const MC_CALV = dailyMilk('calving');
const MC_AFTER = dailyMilk('postCalving');

/**
 * GEETA's VEERG_4_2_1_3__3a_MilkConsumption. A class with no calves born in
 * either season gets no milk (GEETA and aia both give 0 there).
 */
const geetaMilkConsumption = ({
  bornThisSeason,
  bornPreviousSeason,
}: SpringCalves) => {
  const born = bornThisSeason + bornPreviousSeason;
  if (born === 0) {
    return 0;
  }
  return (
    (bornThisSeason / born) * MC_CALV + (bornPreviousSeason / born) * MC_AFTER
  );
};

/**
 * A herd whose only class is steers < 1 year, in a leaching zone so 4.2.1.7 is
 * not 0. Only spring has calves born in it or the season before; the other
 * seasons hold the same head with no calf shares, and are the same in every run.
 *
 * The calf shares are given as aia defines them: the calves born in each season
 * divided by the class's head.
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

/** aia's MC_jkl for the spring calf period, read from its calculation tree. */
const aiaSpringMilkIntake = (spring: SpringCalves) => {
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

/**
 * In spring, a class of 100 steers < 1 year holds 30 calves born in spring, 50
 * born in winter and 20 born in autumn, which are past the after-calving season.
 * GEETA: MC = 30/80 × 6 + 50/80 × 4 = 4.75 kg/head/day.
 * aia: MC = 0.3 × 6 + 0.5 × 4 = 3.8 kg/head/day.
 */
const MIXED_AGES: SpringCalves = {
  head: 100,
  bornThisSeason: 30,
  bornPreviousSeason: 50,
};

describe('4.2.1.3 (3) calf milk intake MC_jkl (findings section 72)', () => {
  it('uses 6 and 4 kg/head/day of milk for Hereford or Shorthorn calves', () => {
    expect(MC_CALV).toBe(6);
    expect(MC_AFTER).toBe(4);
  });

  describe('control: the calves born in the two seasons are the whole class, so aia and GEETA agree', () => {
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
        '60 born this season, 40 the season before: MC = 5.2',
        { head: 100, bornThisSeason: 60, bornPreviousSeason: 40 },
        0.6 * 6 + 0.4 * 4,
      ],
      [
        'none born in either season: MC = 0 on both sides',
        { head: 100, bornThisSeason: 0, bornPreviousSeason: 0 },
        0,
      ],
    ])('%s', (_, spring, expected) => {
      expect(geetaMilkConsumption(spring)).toBeCloseTo(expected, 10);
      expect(aiaSpringMilkIntake(spring)).toBeCloseTo(expected, 10);
    });
  });

  describe('GEETA: every calf born in the two seasons gets a full ration, however many other calves the class holds', () => {
    it.each<[string, SpringCalves, number]>([
      [
        '30 born this season, 50 the season before, 20 older: GEETA MC = 4.75 (aia 3.8)',
        MIXED_AGES,
        4.75,
      ],
      [
        '50 born this season, 50 older: GEETA MC = 6 (aia 3)',
        { head: 100, bornThisSeason: 50, bornPreviousSeason: 0 },
        6,
      ],
      [
        '10 born the season before, 90 older: GEETA MC = 4 (aia 0.4)',
        { head: 100, bornThisSeason: 0, bornPreviousSeason: 10 },
        4,
      ],
    ])('%s', (_, spring, expected) => {
      expect(geetaMilkConsumption(spring)).toBeCloseTo(expected, 10);
      expect(aiaSpringMilkIntake(spring)).toBeCloseTo(expected, 10);
    });

    it("a calf's milk depends on the split of the calves born between the two seasons, not on the class's head", () => {
      const small = { head: 20, bornThisSeason: 15, bornPreviousSeason: 5 };
      const large = { head: 200, bornThisSeason: 15, bornPreviousSeason: 5 };
      expect(geetaMilkConsumption(small)).toBeCloseTo(5.5, 10);
      expect(geetaMilkConsumption(large)).toBeCloseTo(5.5, 10);

      // aia gives the large class a tenth of the small class's milk per head.
      expect(aiaSpringMilkIntake(large)).toBeCloseTo(
        aiaSpringMilkIntake(small),
        10,
      );
    });
  });

  describe('GEETA: the missing milk N lowers AE and all three N2O results by the same ratio', () => {
    /**
     * The calf shares enter aia only through MC (calculateMilkIntake), and MC
     * enters only NE. So GEETA's results are aia's results for the same herd
     * with MC raised to GEETA's value, i.e. AE raised by
     * 0.032 × ΔMC ÷ 6.38 × N × D_spring (4.2.1.3 (3) and (2)).
     */
    const milkN = (milkPerHead: number, head: number, days: number) =>
      ((0.032 * milkPerHead) / 6.38) * head * days;

    it('control: AE moves by exactly 0.032 × ΔMC ÷ 6.38 × N × D between two cases aia gets right', () => {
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

    it('AE (4.2.1.3 (2)) lacks 0.032 × (MC_GEETA − MC_aia) ÷ 6.38 × N × D of milk N', () => {
      const aia = herdResults(MIXED_AGES);
      const missingMilkN = milkN(
        geetaMilkConsumption(MIXED_AGES) - 3.8,
        MIXED_AGES.head,
        aia.Dspring,
      );
      expect(missingMilkN).toBeGreaterThan(0);
      expect(aia.AE).toBeCloseTo(aia.AE + missingMilkN, 6);
    });

    it('4.2.1.3, 4.2.1.5 and 4.2.1.7 are all low by the AE ratio', () => {
      const aia = herdResults(MIXED_AGES);
      const missingMilkN = milkN(
        geetaMilkConsumption(MIXED_AGES) - 3.8,
        MIXED_AGES.head,
        aia.Dspring,
      );
      const ratio = aia.AE / (aia.AE + missingMilkN);
      expect(ratio).toBeLessThan(1);

      const geeta = {
        direct: aia.direct / ratio,
        atmosphericDeposition: aia.atmosphericDeposition / ratio,
        leaching: aia.leaching / ratio,
      };
      expect(aia.leaching).toBeGreaterThan(0);
      expect(aia.direct).toBeCloseTo(geeta.direct, 9);
      expect(aia.atmosphericDeposition).toBeCloseTo(
        geeta.atmosphericDeposition,
        9,
      );
      expect(aia.leaching).toBeCloseTo(geeta.leaching, 9);
    });
  });
});
