import { calculateLULUCF } from '@/modules/lulucf/calculate';
import { toYearSinceClearing, YearsSinceClearing } from '@/constants/enums';
import { lulucfConstants } from '@/constants/values';
import {
  addMonths,
  reportingPeriodFrom,
  toIsoDate,
  yearsSinceClearingFor,
} from '@/modules/lulucf/dates';
import { LULUCFInput, LULUCFParentInputSchema } from '@/modules/lulucf/input';
import {
  BurnInput,
  ClearingSimulationInput,
  DebrisBurnInput,
  LandClearingForestToGrasslandInput,
} from '@/modules/lulucf/land-use-change-activity-input';
import { testContext } from '@/test/Grains/context';
import { nv } from '@/tools/inputs';

/** Converts tonnes of CO2 into tonnes of C/ha in trees for 1 ha, with aia's Cg,CO2 of 3.67 */
const CO2_TO_C = 1 / 3.67;

const tonnes = (container: {
  unit: {
    store: { value: { div: (n: number) => { toNumber: () => number } } };
  };
}) => container.unit.store.value.div(1000).toNumber();

/** A simulation whose only change is trees lost, giving `totalCO2` t CO2 for a 1 ha clearing */
const simulationFor = (
  totalCO2: number,
  debrisBurns?: DebrisBurnInput[],
): ClearingSimulationInput => ({
  carbonMassInTreesBeforeClearingTonnesPerHectare: nv(totalCO2 * CO2_TO_C),
  carbonMassInTrees20YearsAfterClearingTonnesPerHectare: nv(0),
  carbonMassInDebrisBeforeClearingTonnesPerHectare: nv(0),
  carbonMassInDebris20YearsAfterClearingTonnesPerHectare: nv(0),
  ...(debrisBurns ? { debrisBurns } : {}),
});

const clearing = (
  overrides: Partial<LandClearingForestToGrasslandInput>,
): LandClearingForestToGrasslandInput => ({
  type: 'landClearingForestToGrassland',
  pastureProductionSystem: 'Non-irrigated pasture',
  region: 'Arnhem Coast',
  isInLeachingZone: false,
  activityAreaHectares: nv(1),
  carbonMassInTreesCurrentYearTonnesPerHectare: nv(0),
  carbonMassInTreesPreviousYearTonnesPerHectare: nv(0),
  carbonMassInDebrisCurrentYearTonnesPerHectare: nv(0),
  carbonMassInDebrisPreviousYearTonnesPerHectare: nv(0),
  clearingDate: '2026-01-15',
  productIntensity: { simulation: simulationFor(350.08) },
  ...overrides,
});

const parse = (landUse: LULUCFInput) =>
  LULUCFParentInputSchema.safeParse({ landUse });

const calculate = (landUse: LULUCFInput) =>
  calculateLULUCF(
    LULUCFParentInputSchema.parse({ landUse }),
    testContext('Cropping'),
  );

const debrisBurn = (overrides: Partial<DebrisBurnInput>): DebrisBurnInput => ({
  date: '2026-04-01',
  status: 'occurred',
  areaBurntHectares: nv(50),
  massCH4TonnesPerHectare: nv(0.24),
  massN2OTonnesPerHectare: nv(0.0044),
  ...overrides,
});

const burn = (overrides: Partial<BurnInput>): BurnInput => ({
  date: '2026-06-01',
  fireType: 'plannedBurn',
  areaBurntHectares: nv(10),
  massCH4TonnesPerHectare: nv(1),
  massN2OTonnesPerHectare: nv(0.1),
  ...overrides,
});

describe('LULUCF dates', () => {
  it('formats a date back to the ISO date it was parsed from', () => {
    expect(toIsoDate(new Date('2024-02-29'))).toBe('2024-02-29');
    expect(toIsoDate(new Date('2023-12-31'))).toBe('2023-12-31');
    expect(toIsoDate(addMonths(new Date('2023-01-31'), 1))).toBe('2023-02-28');
  });

  it('counts the years since clearing to the anniversary in the reporting period', () => {
    const period = reportingPeriodFrom(new Date('2025-01-01'));

    expect(yearsSinceClearingFor(new Date('2023-06-16'), period)).toBe(2);
    expect(yearsSinceClearingFor(new Date('2024-01-01'), period)).toBe(1);
    expect(yearsSinceClearingFor(new Date('2025-01-01'), period)).toBe(0);
    expect(yearsSinceClearingFor(new Date('2025-12-31'), period)).toBe(0);
    expect(yearsSinceClearingFor(new Date('2026-01-01'), period)).toBe(
      undefined,
    );
  });

  it('moves a day missing from the target month to its last day, as EDATE does', () => {
    expect(addMonths(new Date('2024-02-29'), 12).toISOString()).toBe(
      '2025-02-28T00:00:00.000Z',
    );
    expect(addMonths(new Date('2023-01-31'), 1).toISOString()).toBe(
      '2023-02-28T00:00:00.000Z',
    );
  });
});

describe('A2.6.1 Land clearing allocated to intensities', () => {
  it('allocates the discounted total for the years since clearing', () => {
    const result = calculate({
      reportingPeriodStartDate: '2027-01-01',
      activities: [clearing({})],
    });

    // Cleared 15 Jan 2026, so 15 Jan 2027 is year 1 (D = 0.0925)
    expect(
      tonnes(result.intensities.woodyCarbonStocksLandClearingCO2),
    ).toBeCloseTo(350.08 * 0.0925, 6);
  });

  describe('Box 16.4: a burn that was not planned happens in 2029', () => {
    const allocated2029 = 350.08 * 0.0825;
    const adjustment2026to28 = (350.08 - 343.37) * 0.2775;

    const expectBox164 = (result: ReturnType<typeof calculate>) => {
      expect(
        tonnes(result.intensities.woodyCarbonStocksLandClearingCO2),
      ).toBeCloseTo(allocated2029, 6);
      expect(tonnes(result.intensities.landClearingAdjustmentCO2e)).toBeCloseTo(
        adjustment2026to28,
        6,
      );
    };

    it('adds the difference for 2026-28 from the previous total', () => {
      const result = calculate({
        reportingPeriodStartDate: '2029-01-01',
        activities: [
          clearing({
            productIntensity: {
              simulation: simulationFor(350.08),
              previousAssessment: {
                lastReportedPeriodStartDate: '2028-01-01',
                totalCO2eTonnes: nv(343.37),
              },
            },
          }),
        ],
      });

      // VEERG: 28.88 t for 2029, plus about 1.86 t for 2026-28
      expect(allocated2029).toBeCloseTo(28.88, 2);
      expect(adjustment2026to28).toBeCloseTo(1.86, 2);
      expectBox164(result);
    });

    it('gives the same result from the previous simulation', () => {
      const result = calculate({
        reportingPeriodStartDate: '2029-01-01',
        activities: [
          clearing({
            productIntensity: {
              simulation: simulationFor(350.08),
              previousAssessment: {
                lastReportedPeriodStartDate: '2028-01-01',
                simulation: simulationFor(343.37),
              },
            },
          }),
        ],
      });

      expectBox164(result);
    });

    it('makes up only the years reported with the previous assessment', () => {
      const result = calculate({
        reportingPeriodStartDate: '2029-01-01',
        activities: [
          clearing({
            productIntensity: {
              simulation: simulationFor(350.08),
              previousAssessment: {
                // 2028 wasn't reported, so only 2026 and 2027 are made up
                lastReportedPeriodStartDate: '2027-01-01',
                simulation: simulationFor(343.37),
              },
            },
          }),
        ],
      });

      expect(tonnes(result.intensities.landClearingAdjustmentCO2e)).toBeCloseTo(
        (350.08 - 343.37) * 0.19,
        6,
      );
    });

    it('adjusts for the burn emissions in CO2e, and applies the fraction to the adjustment', () => {
      const burnt = debrisBurn({ date: '2029-04-01' });
      const result = calculate({
        reportingPeriodStartDate: '2029-01-01',
        activities: [
          clearing({
            clearingDate: '2026-04-01',
            fractionToAllocateToIntensities: nv(0.5),
            productIntensity: {
              simulation: simulationFor(350.08, [burnt]),
              previousAssessment: {
                lastReportedPeriodStartDate: '2028-01-01',
                simulation: simulationFor(343.37),
              },
            },
          }),
        ],
      });

      // Cleared 1 Apr 2026: years 0-2 were reported, 2029 is year 3
      const totalCH4 = 0.24 * 50;
      const totalN2O = 0.0044 * 50;
      expect(
        tonnes(result.intensities.biomassBurningLandClearingCH4),
      ).toBeCloseTo(totalCH4 * 0.0825 * 0.5, 6);

      // The difference in CO2e, with aia's GWPs of 28 for CH4 and 265 for N2O
      const difference = 350.08 - 343.37 + totalCH4 * 28 + totalN2O * 265;
      expect(tonnes(result.intensities.landClearingAdjustmentCO2e)).toBeCloseTo(
        difference * 0.2775 * 0.5,
        6,
      );
    });
  });

  it('allocates a planned debris burn from the year of clearing, before it happens', () => {
    const result = calculate({
      reportingPeriodStartDate: '2026-01-01',
      activities: [
        clearing({
          productIntensity: {
            simulation: simulationFor(350.08, [
              debrisBurn({ date: '2028-03-01', status: 'planned' }),
            ]),
          },
        }),
      ],
    });

    expect(
      tonnes(result.intensities.biomassBurningLandClearingCH4),
    ).toBeCloseTo(0.24 * 50 * 0.0975, 6);
    // Nothing has burnt yet, so the inventory has no burning
    expect(tonnes(result.emissions.biomassBurningCH4)).toBe(0);
  });

  it('allocates nothing 20 or more years after the clearing', () => {
    const result = calculate({
      reportingPeriodStartDate: '2046-01-01',
      activities: [clearing({})],
    });

    expect(tonnes(result.intensities.woodyCarbonStocksLandClearingCO2)).toBe(0);
  });
});

describe('16.2.1.4 burns on land use activities', () => {
  it('only counts burns dated in the reporting period', () => {
    const result = calculate({
      reportingPeriodStartDate: '2026-01-01',
      activities: [
        clearing({
          burns: [
            burn({ date: '2025-06-01' }),
            burn({ date: '2026-06-01' }),
            burn({ date: '2026-12-31' }),
            burn({ date: '2027-01-01' }),
          ],
        }),
      ],
    });

    expect(tonnes(result.emissions.biomassBurningCH4)).toBeCloseTo(20, 6);
  });

  it('leaves out wildfires from emissions and intensities when they are excluded', () => {
    const landUse: LULUCFInput = {
      reportingPeriodStartDate: '2026-01-01',
      activities: [
        clearing({
          burns: [burn({ fireType: 'wildfire' }), burn({})],
        }),
      ],
    };

    expect(tonnes(calculate(landUse).emissions.biomassBurningCH4)).toBeCloseTo(
      20,
      6,
    );

    const excluded = calculate({ ...landUse, excludeWildfires: true });
    expect(tonnes(excluded.emissions.biomassBurningCH4)).toBeCloseTo(10, 6);
    expect(
      tonnes(excluded.intensities.biomassBurningNonLandClearingCH4),
    ).toBeCloseTo(10, 6);
  });

  it('leaves a debris burn on cleared land out of the inventory burning allocated to intensities', () => {
    const result = calculate({
      reportingPeriodStartDate: '2026-01-01',
      activities: [
        clearing({
          burns: [
            burn({ fireType: 'debrisBurn', date: '2026-04-01' }),
            burn({ fireType: 'wildfire' }),
          ],
          productIntensity: {
            simulation: simulationFor(350.08, [debrisBurn({})]),
          },
        }),
      ],
    });

    expect(tonnes(result.emissions.biomassBurningCH4)).toBeCloseTo(20, 6);
    expect(
      tonnes(result.intensities.biomassBurningNonLandClearingCH4),
    ).toBeCloseTo(10, 6);
  });

  it("allocates burns by the activity's carbon credit status and fraction", () => {
    const burns = [burn({}), burn({})];
    const allocated = calculate({
      reportingPeriodStartDate: '2026-01-01',
      activities: [
        clearing({ fractionToAllocateToIntensities: nv(0.5), burns }),
      ],
    });
    const transferred = calculate({
      reportingPeriodStartDate: '2026-01-01',
      activities: [clearing({ carbonCreditStatus: 'Transferred', burns })],
    });

    expect(tonnes(allocated.emissions.biomassBurningCH4)).toBeCloseTo(20, 6);
    expect(
      tonnes(allocated.intensities.biomassBurningNonLandClearingCH4),
    ).toBeCloseTo(10, 6);
    expect(tonnes(transferred.emissions.biomassBurningCH4)).toBeCloseTo(20, 6);
    expect(
      tonnes(transferred.intensities.biomassBurningNonLandClearingCH4),
    ).toBe(0);
  });
});

describe('LULUCF input checks', () => {
  const issuesFor = (landUse: LULUCFInput) => {
    const result = parse(landUse);
    return result.success ? [] : result.error.issues.map((i) => i.message);
  };

  it('requires a reporting period start date with land clearing', () => {
    expect(issuesFor({ activities: [clearing({})] })).toEqual([
      expect.stringContaining('reporting period start date is required'),
    ]);
  });

  it('requires a reporting period start date with burns', () => {
    expect(
      issuesFor({
        activities: [
          {
            type: 'revegetationByPlanting',
            activityAreaHectares: nv(1),
            carbonMassInTreesCurrentYearTonnesPerHectare: nv(0),
            carbonMassInTreesPreviousYearTonnesPerHectare: nv(0),
            carbonMassInDebrisCurrentYearTonnesPerHectare: nv(0),
            carbonMassInDebrisPreviousYearTonnesPerHectare: nv(0),
            burns: [burn({})],
          },
        ],
      }),
    ).toEqual([
      expect.stringContaining('reporting period start date is required'),
    ]);
  });

  it('requires a date on every burn', () => {
    const { date: _date, ...undated } = burn({});
    expect(
      parse({
        reportingPeriodStartDate: '2026-01-01',
        activities: [clearing({ burns: [undated as BurnInput] })],
      }).success,
    ).toBe(false);
  });

  it('rejects a clearing after the reporting period', () => {
    expect(
      issuesFor({
        reportingPeriodStartDate: '2025-01-01',
        activities: [clearing({})],
      }),
    ).toEqual([expect.stringContaining('after the end of the reporting')]);
  });

  it('rejects a debris burn more than 3 years after the clearing', () => {
    expect(
      issuesFor({
        reportingPeriodStartDate: '2026-01-01',
        activities: [
          clearing({
            productIntensity: {
              simulation: simulationFor(1, [
                debrisBurn({ date: '2029-01-16', status: 'planned' }),
              ]),
            },
          }),
        ],
      }),
    ).toEqual([expect.stringContaining('within 3 years')]);
  });

  it('rejects a planned debris burn whose date has passed', () => {
    expect(
      issuesFor({
        reportingPeriodStartDate: '2027-01-01',
        activities: [
          clearing({
            productIntensity: {
              simulation: simulationFor(1, [
                debrisBurn({ date: '2026-06-01', status: 'planned' }),
              ]),
            },
          }),
        ],
      }),
    ).toEqual([expect.stringContaining('planned debris burn is dated before')]);
  });

  it('rejects a debris burn in the period that the simulation does not have', () => {
    expect(
      issuesFor({
        reportingPeriodStartDate: '2026-01-01',
        activities: [
          clearing({
            burns: [burn({ fireType: 'debrisBurn', date: '2026-04-01' })],
          }),
        ],
      }),
    ).toEqual([expect.stringContaining('Rerun FullCAM with the burn')]);
  });

  it('rejects a previous assessment last reported in this period or later', () => {
    expect(
      issuesFor({
        reportingPeriodStartDate: '2027-01-01',
        activities: [
          clearing({
            productIntensity: {
              simulation: simulationFor(1),
              previousAssessment: {
                lastReportedPeriodStartDate: '2027-01-01',
                simulation: simulationFor(2),
              },
            },
          }),
        ],
      }),
    ).toEqual([expect.stringContaining('last reported in a period before')]);
  });
});

describe('Discount factors (Table 16.27)', () => {
  const factor = (year: (typeof YearsSinceClearing)[number]) =>
    lulucfConstants.DISCOUNT_FACTORS[year].store.value.toNumber();

  it('allocates the whole clearing over the 20 years', () => {
    const total = YearsSinceClearing.reduce(
      (acc, year) => acc + factor(year),
      0,
    );

    expect(total).toBeCloseTo(1, 10);
  });

  it('declines linearly, Ds = (39 - 2s) / 400', () => {
    YearsSinceClearing.forEach((year) => {
      expect(factor(year)).toBeCloseTo((39 - 2 * Number(year)) / 400, 10);
    });
  });

  it('only gives a year since clearing for whole years from 0 to 19', () => {
    expect(toYearSinceClearing(0)).toBe('0');
    expect(toYearSinceClearing(19)).toBe('19');
    expect(toYearSinceClearing(20)).toBeUndefined();
    expect(toYearSinceClearing(-1)).toBeUndefined();
    expect(toYearSinceClearing(1.5)).toBeUndefined();
  });
});
