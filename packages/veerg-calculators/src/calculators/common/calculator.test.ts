import { calculateLULUCF, LULUCFResult } from '@/modules/lulucf/calculate';
import {
  LULUCFEmissionsOutputSchema,
  LULUCFIntensitiesOutputSchema,
} from '@/modules/lulucf/output';
import { calculateElectricityScope2 } from '@/modules/scope2/14-electricity';
import { calculateElectricityScope3 } from '@/modules/scope3/15.11-electricity';
import { Container, root } from '@/tools/containers';
import { nv } from '@/tools/inputs';
import {
  generateIntensity,
  netEmissionsForIntensities,
} from '@/tools/intensity';
import { zeroMassDryMatter } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { mass, Mass } from '@/tools/units';
import { outputKey } from '@/tools/zod';
import Decimal from 'decimal.js-light';
import { z } from 'zod';
import { contextFor, loadConstants } from '../executionContext';
import { ActivityInputSchema } from '../types/activity.input';
import { EnterpriseInputSchema } from '../types/enterprise.input';
import { Scope1TotalsSchema } from '../types/scope1.output';
import { Scope2OutputSchema } from '../types/scope2.output';
import { Scope3TotalsSchema } from '../types/scope3.output';
import { createCalculator } from './calculator';

// The enterprise level calculations are replaced with fixed values, so every number in the
// result below can be worked out by hand.
jest.mock('@/modules/lulucf/calculate', () => ({
  ...jest.requireActual('@/modules/lulucf/calculate'),
  calculateLULUCF: jest.fn(),
}));
jest.mock('@/modules/scope2/14-electricity', () => ({
  calculateElectricityScope2: jest.fn(),
}));
jest.mock('@/modules/scope3/15.11-electricity', () => ({
  calculateElectricityScope3: jest.fn(),
}));

type Gas = 'CO2' | 'CH4' | 'N2O' | 'CO2e';

const kg = <G extends Gas>(gas: G, amount: number, name: string) =>
  root(mass(gas, new Decimal(amount)), { name });

/*
  NOTE: Specific numbers with a worked example, to help exersize the quirks and edge cases of intensities
  LULUCF emissions, in tonnes CO2e:
    woodyCarbonStocksCO2           -4.0
    biomassBurningCH4               2.8  (100 kg CH4 x GWP 28)
    soilOrganicStockLossesCO2       1.0
    savannaFireBiomassBurningCO2e   0.5
    everything else                 0
  LULUCF emissions total: 0.3

  LULUCF intensities, in tonnes CO2e:
    woodyCarbonStocksNonLandClearingCO2  -1.0
    woodyCarbonStocksLandClearingCO2     -0.5
    biomassBurningLandClearingCH4         1.4  (50 kg CH4 x GWP 28)
    soilOrganicStockLossesCO2             1.0
    savannaFireBiomassBurningCO2e         0.5
    everything else                       0
  LULUCF intensities total: 1.4
  LULUCF intensities total excluding plantings and regeneration: 2.0 (as if they removed 0.6)

  harvestedWoodProductsCO2  -2.0  (reported, but left out of every total)
*/
const lulucfShared = {
  soilOrganicStockLossesCO2: kg('CO2', 1000, 'soilOrganicStockLossesCO2'),
  nitrogenMineralisationSoilLossesN2O: kg(
    'N2O',
    0,
    'nitrogenMineralisationSoilLossesN2O',
  ),
  leachingAndRunoffSoilLossesN2O: kg(
    'N2O',
    0,
    'leachingAndRunoffSoilLossesN2O',
  ),
  savannaFireWoodyCarbonStocksCO2e: kg(
    'CO2e',
    0,
    'savannaFireWoodyCarbonStocksCO2e',
  ),
  savannaFireBiomassBurningCO2e: kg(
    'CO2e',
    500,
    'savannaFireBiomassBurningCO2e',
  ),
};

const lulucf: LULUCFResult = {
  emissions: {
    ...lulucfShared,
    perennialWoodyCropsRemovalsCO2: kg(
      'CO2',
      0,
      'perennialWoodyCropsRemovalsCO2',
    ),
    perennialWoodyCropsEmissionsCO2: kg(
      'CO2',
      0,
      'perennialWoodyCropsEmissionsCO2',
    ),
    woodyCarbonStocksCO2: kg('CO2', -4000, 'woodyCarbonStocksCO2'),
    biomassBurningCH4: kg('CH4', 100, 'biomassBurningCH4'),
    biomassBurningN2O: kg('N2O', 0, 'biomassBurningN2O'),
  },
  intensities: {
    ...lulucfShared,
    woodyCarbonStocksNonLandClearingCO2: kg(
      'CO2',
      -1000,
      'woodyCarbonStocksNonLandClearingCO2',
    ),
    woodyCarbonStocksLandClearingCO2: kg(
      'CO2',
      -500,
      'woodyCarbonStocksLandClearingCO2',
    ),
    biomassBurningNonLandClearingCH4: kg(
      'CH4',
      0,
      'biomassBurningNonLandClearingCH4',
    ),
    biomassBurningLandClearingCH4: kg(
      'CH4',
      50,
      'biomassBurningLandClearingCH4',
    ),
    biomassBurningNonLandClearingN2O: kg(
      'N2O',
      0,
      'biomassBurningNonLandClearingN2O',
    ),
    biomassBurningLandClearingN2O: kg(
      'N2O',
      0,
      'biomassBurningLandClearingN2O',
    ),
    landClearingAdjustmentCO2e: kg('CO2e', 0, 'landClearingAdjustmentCO2e'),
    perennialWoodyCropsRotationCO2: kg(
      'CO2',
      0,
      'perennialWoodyCropsRotationCO2',
    ),
    perennialWoodyCropsRotationBurningCH4: kg(
      'CH4',
      0,
      'perennialWoodyCropsRotationBurningCH4',
    ),
    perennialWoodyCropsRotationBurningN2O: kg(
      'N2O',
      0,
      'perennialWoodyCropsRotationBurningN2O',
    ),
  },
  intensitiesTotalExcludingRegeneration: kg(
    'CO2e',
    2000,
    'intensitiesTotalExcludingRegeneration',
  ),
  harvestedWoodProductsCO2: kg('CO2', -2000, 'harvestedWoodProductsCO2'),
};

const lulucfKeys = [
  ...Object.keys(LULUCFEmissionsOutputSchema.shape),
  ...Object.keys(LULUCFIntensitiesOutputSchema.shape),
  'harvestedWoodProductsCO2',
].filter((key) => key !== 'total');
const lulucfEmissionsKeys = Object.keys(LULUCFEmissionsOutputSchema.shape);
const lulucfIntensitiesKeys = Object.keys(LULUCFIntensitiesOutputSchema.shape);
const LULUCF_TOTAL_TONNES = 0.3;
const LULUCF_INTENSITIES_TOTAL_TONNES = 1.4;
const LULUCF_INTENSITIES_EXCLUDING_REGENERATION_TONNES = 2.0;

// Two activities, each with 3 t of scope 1 CO2 and half of the enterprise's electricity:
// scope 1 = 6 t, scope 2 = 2 t, scope 3 = 1 t
const SCOPE1_PER_ACTIVITY_KG = 3000;
const SCOPE2_ENTERPRISE_KG = 2000;
const SCOPE3_ENTERPRISE_KG = 1000;

// Each activity produces 1000 kg of product, so the enterprise produces 2000 kg
const PRODUCED_PER_ACTIVITY_KG = 1000;
const ACTIVITY_COUNT = 2;
const produced = () =>
  root(mass('DryMatter', new Decimal(PRODUCED_PER_ACTIVITY_KG)), {
    name: 'produced',
  });

const IntensitySchema = z.object({ value: z.number() });
const TestOutputSchema = z.object({
  scope1: Scope1TotalsSchema.safeExtend({ fuelCO2: outputKey() }),
  scope2: Scope2OutputSchema,
  scope3: Scope3TotalsSchema.safeExtend({ electricity: outputKey() }),
  intensities: z.object({
    intensityIncludingLULUCF: IntensitySchema,
    intensityExcludingLULUCF: IntensitySchema,
    intensityExcludingRegeneration: IntensitySchema,
  }),
  intermediate: z.array(
    z.object({ intensities: z.object({ intensity: IntensitySchema }) }),
  ),
});

// Built the same way as the real calculators' intensities: the net total includes LULUCF, so
// the intensity excluding LULUCF takes the LULUCF total back off it
const getSingleIntensities = (netEmissions: Container<Mass<'CO2e'>>) => ({
  intensity: generateIntensity(netEmissions, produced()),
});
const getTotalIntensities = (
  netTotalEmissions: Container<Mass<'CO2e'>>,
  netLulucf: Container<Mass<'CO2e'>>,
  netLulucfExcludingRegeneration: Container<Mass<'CO2e'>>,
  activities: unknown[],
) => {
  const totalProduced = sum(
    activities.map(() => produced()),
    zeroMassDryMatter,
  );
  const net = netEmissionsForIntensities(
    netTotalEmissions,
    netLulucf,
    netLulucfExcludingRegeneration,
  );
  return {
    intensityIncludingLULUCF: generateIntensity(
      net.includingLULUCF,
      totalProduced,
    ),
    intensityExcludingLULUCF: generateIntensity(
      net.excludingLULUCF,
      totalProduced,
    ),
    intensityExcludingRegeneration: generateIntensity(
      net.excludingRegeneration,
      totalProduced,
    ),
  };
};

const calculateTest = createCalculator(
  'Test',
  'activities',
  TestOutputSchema.shape,
  () => ({
    fuelCO2: kg('CO2', SCOPE1_PER_ACTIVITY_KG, 'fuelCO2'),
  }),
  (activity, enterpriseScope3Electricity) => ({
    electricity: enterpriseScope3Electricity.multiply(
      activity.electricityAllocation,
    ),
  }),
  getSingleIntensities,
  getTotalIntensities,
);

const activity = (id: string) =>
  ActivityInputSchema.parse({ id, electricityAllocation: nv(0.5) });

const input = {
  ...EnterpriseInputSchema.parse({
    electricity: {
      method: 'location',
      electricityPurchasedKilowattHours: nv(0),
      region: 'NSW',
    },
  }),
  activities: [activity('first'), activity('second')],
};

const calculate = () =>
  calculateTest(input, contextFor('Test', loadConstants()));

describe('createCalculator LULUCF reporting', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(calculateLULUCF).mockReturnValue(lulucf);
    jest
      .mocked(calculateElectricityScope2)
      .mockReturnValue(kg('CO2e', SCOPE2_ENTERPRISE_KG, 'scope2Electricity'));
    jest
      .mocked(calculateElectricityScope3)
      .mockReturnValue(kg('CO2e', SCOPE3_ENTERPRISE_KG, 'scope3Electricity'));
  });

  describe('scope 1', () => {
    it('has no LULUCF keys', () => {
      const { scope1 } = calculate();

      for (const key of lulucfKeys) {
        expect(scope1).not.toHaveProperty(key);
      }
    });

    it('leaves LULUCF out of its totals', () => {
      const { scope1 } = calculate();

      expect(scope1.total.tonnesCO2e).toBeCloseTo(6);
      expect(scope1.totalCO2.tonnesCO2e).toBeCloseTo(6);
      expect(scope1.totalCH4.tonnesCO2e).toBeCloseTo(0);
      expect(scope1.totalN2O.tonnesCO2e).toBeCloseTo(0);
      expect(scope1.totalOtherGases.tonnesCO2e).toBeCloseTo(0);
    });
  });

  describe('lulucf', () => {
    it('reports every LULUCF emissions key under lulucf.emissions', () => {
      const { lulucf } = calculate();

      for (const key of lulucfEmissionsKeys) {
        expect(lulucf.emissions).toHaveProperty(key);
      }
      expect(
        lulucf.emissions.woodyCarbonStocksCO2.amountTonnesCO2e,
      ).toBeCloseTo(-4);
      expect(lulucf.emissions.biomassBurningCH4.amountTonnesCO2e).toBeCloseTo(
        2.8,
      );
    });

    it('reports every LULUCF intensities key under lulucf.intensities', () => {
      const { lulucf } = calculate();

      for (const key of lulucfIntensitiesKeys) {
        expect(lulucf.intensities).toHaveProperty(key);
      }
      expect(
        lulucf.intensities.woodyCarbonStocksLandClearingCO2.amountTonnesCO2e,
      ).toBeCloseTo(-0.5);
      expect(
        lulucf.intensities.biomassBurningLandClearingCH4.amountTonnesCO2e,
      ).toBeCloseTo(1.4);
    });

    it('reports harvested wood products separately', () => {
      const { lulucf } = calculate();

      expect(lulucf.harvestedWoodProductsCO2.amountTonnesCO2e).toBeCloseTo(-2);
      expect(lulucf.emissions).not.toHaveProperty('harvestedWoodProductsCO2');
      expect(lulucf.intensities).not.toHaveProperty('harvestedWoodProductsCO2');
    });

    it('has totals that exclude harvested wood products', () => {
      const { lulucf } = calculate();

      expect(lulucf.emissions.total.tonnesCO2e).toBeCloseTo(
        LULUCF_TOTAL_TONNES,
      );
      expect(lulucf.intensities.total.tonnesCO2e).toBeCloseTo(
        LULUCF_INTENSITIES_TOTAL_TONNES,
      );
    });

    it('reports the intensities total excluding plantings and regeneration', () => {
      const { lulucf } = calculate();

      expect(
        lulucf.intensities.totalExcludingRegeneration.tonnesCO2e,
      ).toBeCloseTo(LULUCF_INTENSITIES_EXCLUDING_REGENERATION_TONNES);
    });
  });

  describe('net', () => {
    it('is scope 1, 2 and 3 plus LULUCF, excluding harvested wood products', () => {
      const result = calculate();

      expect(result.scope2.total.tonnesCO2e).toBeCloseTo(2);
      expect(result.scope3.total.tonnesCO2e).toBeCloseTo(1);
      expect(result.net.total.tonnesCO2e).toBeCloseTo(
        6 + 2 + 1 + LULUCF_TOTAL_TONNES,
      );
    });
  });

  describe('intensities', () => {
    const totalProducedKg = PRODUCED_PER_ACTIVITY_KG * ACTIVITY_COUNT;

    it('including LULUCF uses the LULUCF intensities total, which excludes harvested wood products', () => {
      const { intensities } = calculate();

      // 10.4 t / 2000 kg produced
      expect(intensities.intensityIncludingLULUCF.value).toBeCloseTo(
        ((6 + 2 + 1 + LULUCF_INTENSITIES_TOTAL_TONNES) * 1000) /
          totalProducedKg,
      );
    });

    it('excluding LULUCF uses only scopes 1, 2 and 3', () => {
      const { intensities } = calculate();

      // 9 t of scope 1, 2 and 3 / 2000 kg produced
      expect(intensities.intensityExcludingLULUCF.value).toBeCloseTo(
        ((6 + 2 + 1) * 1000) / totalProducedKg,
      );
    });

    it('excluding plantings and regeneration uses scopes 1, 2 and 3 and the LULUCF intensities total without them', () => {
      const { intensities } = calculate();

      // 11 t / 2000 kg produced
      expect(intensities.intensityExcludingRegeneration.value).toBeCloseTo(
        ((6 + 2 + 1 + LULUCF_INTENSITIES_EXCLUDING_REGENERATION_TONNES) * 1000) /
          totalProducedKg,
      );
    });

    it('for each activity uses only that activity, with no LULUCF', () => {
      const { intermediate } = calculate();

      for (const result of intermediate) {
        // 4.5 t net / 1000 kg produced
        expect(result.intensities.intensity.value).toBeCloseTo(
          ((3 + 1 + 0.5) * 1000) / PRODUCED_PER_ACTIVITY_KG,
        );
      }
    });
  });

  describe('intermediate', () => {
    it('has no LULUCF on any activity', () => {
      const { intermediate } = calculate();

      expect(intermediate).toHaveLength(2);
      for (const result of intermediate) {
        for (const key of lulucfKeys) {
          expect(result.scope1).not.toHaveProperty(key);
        }
        expect(result).not.toHaveProperty('lulucf');
        expect(result.scope1.total.tonnesCO2e).toBeCloseTo(3);
        expect(result.net.total.tonnesCO2e).toBeCloseTo(3 + 1 + 0.5);
      }
    });
  });
});
