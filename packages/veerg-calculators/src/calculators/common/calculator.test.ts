import { calculateLULUCF } from '@/modules/lulucf/calculate';
import {
  LULUCFInScope1OutputSchema,
  LULUCFOutput,
  LULUCFOutputSchema,
} from '@/modules/lulucf/output';
import { calculateElectricityScope2 } from '@/modules/scope2/14-electricity';
import { calculateElectricityScope3 } from '@/modules/scope3/15.11-electricity';
import { IntermediateScope1 } from '@/tools/calculators';
import { Container, root } from '@/tools/containers';
import { nv } from '@/tools/inputs';
import { generateIntensity } from '@/tools/intensity';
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
jest.mock('@/modules/lulucf/calculate', () => ({ calculateLULUCF: jest.fn() }));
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
  LULUCF, in tonnes CO2e:
    woodyCarbonStocksCO2           -4.0
    biomassBurningCH4               2.8  (100 kg CH4 x GWP 28)
    soilOrganicStockLossesCO2       1.0
    savannaFireBiomassBurningCO2e   0.5
    harvestedWoodProductsCO2       -2.0  (reported, but left out of every total)
    everything else                 0
  LULUCF total, excluding harvested wood products: 0.3
*/
const lulucf: IntermediateScope1<LULUCFOutput> = {
  woodyCarbonStocksCO2: kg('CO2', -4000, 'woodyCarbonStocksCO2'),
  biomassBurningCH4: kg('CH4', 100, 'biomassBurningCH4'),
  biomassBurningN2O: kg('N2O', 0, 'biomassBurningN2O'),
  soilOrganicStockLossesCO2: kg('CO2', 1000, 'soilOrganicStockLossesCO2'),
  harvestedWoodProductsCO2: kg('CO2', -2000, 'harvestedWoodProductsCO2'),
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
};

const lulucfKeys = Object.keys(LULUCFOutputSchema.shape);
const LULUCF_TOTAL_TONNES = 0.3;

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
  scope1: Scope1TotalsSchema.safeExtend({ fuelCO2: outputKey() }).extend(
    LULUCFInScope1OutputSchema.shape,
  ),
  scope2: Scope2OutputSchema,
  scope3: Scope3TotalsSchema.safeExtend({ electricity: outputKey() }),
  intensities: z.object({
    intensityIncludingLULUCF: IntensitySchema,
    intensityExcludingLULUCF: IntensitySchema,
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
  activities: unknown[],
) => {
  const totalProduced = sum(
    activities.map(() => produced()),
    zeroMassDryMatter,
  );
  return {
    intensityIncludingLULUCF: generateIntensity(
      netTotalEmissions,
      totalProduced,
    ),
    intensityExcludingLULUCF: generateIntensity(
      netTotalEmissions.minus(netLulucf),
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
    it('still carries every LULUCF key, for backwards compatibility', () => {
      const { scope1 } = calculate();

      for (const key of lulucfKeys) {
        expect(scope1).toHaveProperty(key);
      }
      expect(scope1.woodyCarbonStocksCO2.amountTonnesCO2e).toBeCloseTo(-4);
      expect(scope1.harvestedWoodProductsCO2.amountTonnesCO2e).toBeCloseTo(-2);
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
    it('reports every LULUCF key at the top level', () => {
      const result = calculate();

      for (const key of lulucfKeys) {
        expect(result.lulucf).toHaveProperty(key);
      }
      expect(result.lulucf.woodyCarbonStocksCO2.amountTonnesCO2e).toBeCloseTo(
        -4,
      );
      expect(result.lulucf.biomassBurningCH4.amountTonnesCO2e).toBeCloseTo(2.8);
      expect(
        result.lulucf.harvestedWoodProductsCO2.amountTonnesCO2e,
      ).toBeCloseTo(-2);
    });

    it('has a total that excludes harvested wood products', () => {
      const result = calculate();

      expect(result.lulucf.total.tonnesCO2e).toBeCloseTo(LULUCF_TOTAL_TONNES);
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

    it('including LULUCF uses the net total, which excludes harvested wood products', () => {
      const { intensities } = calculate();

      // 9.3 t net / 2000 kg produced
      expect(intensities.intensityIncludingLULUCF.value).toBeCloseTo(
        ((6 + 2 + 1 + LULUCF_TOTAL_TONNES) * 1000) / totalProducedKg,
      );
    });

    it('excluding LULUCF uses only scopes 1, 2 and 3', () => {
      const { intensities } = calculate();

      // 9 t of scope 1, 2 and 3 / 2000 kg produced
      expect(intensities.intensityExcludingLULUCF.value).toBeCloseTo(
        ((6 + 2 + 1) * 1000) / totalProducedKg,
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
