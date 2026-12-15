import { divideBySafeFromZero } from '@/calculators/common/tools/calculate';
import { LULUCFInput } from '@/modules';
import { calculateLULUCF } from '@/modules/lulucf/calculate';
import { LULUCFEmissionsOutputSchema } from '@/modules/lulucf/output';
import { testContext } from '@/test/Grains/context';
import {
  grainsTestData,
  grainWheat,
  wheatCropKey,
} from '@/test/Grains/grains.data';
import { extractMassAsNumber } from '@/tools/extract';
import { sumOfValuesInKgCO2e } from '@/tools/gwp';
import { nv } from '@/tools/inputs';
import { tonnesToKg } from '@/tools/unit-conversion';
import { GrainsCropResidueInput } from '../Grains/types/crop.input';
import { calculateCropping } from './calculator';
import { CroppingOutput } from './types';
import {
  CroppingInput,
  CroppingInputSchema,
  CroppingInputTransformed,
} from './types/input';

const lulucfLandUseInput: LULUCFInput = {
  reportingPeriodStartDate: '2025-01-01',
  activities: [
    {
      type: 'landClearingForestToCropland',
      isInLeachingZone: false,
      cropProductionSystem: 'Irrigated crop',
      carbonMassInTreesCurrentYearTonnesPerHectare: nv(10),
      carbonMassInTreesPreviousYearTonnesPerHectare: nv(50),
      carbonMassInDebrisCurrentYearTonnesPerHectare: nv(5),
      carbonMassInDebrisPreviousYearTonnesPerHectare: nv(20),
      clearingDate: '2025-01-01',
      productIntensity: {
        simulation: {
          carbonMassInTreesBeforeClearingTonnesPerHectare: nv(50),
          carbonMassInTrees20YearsAfterClearingTonnesPerHectare: nv(10),
          carbonMassInDebrisBeforeClearingTonnesPerHectare: nv(20),
          carbonMassInDebris20YearsAfterClearingTonnesPerHectare: nv(5),
        },
      },
      region: 'Arnhem Coast',
      activityAreaHectares: nv(100),
    },
  ],
};

const cropInputKeys: GrainsCropResidueInput[] = [
  {
    ...wheatCropKey,
    totalYieldKilograms: nv(1000 * 1000),
  },
  {
    ...wheatCropKey,
    totalYieldKilograms: nv(800 * 1000),
  },
];

const lulucfCroppingTestInput: CroppingInput = {
  electricity: {
    method: 'location',
    electricityPurchasedKilowattHours: nv(1000),
    region: 'NSW',
  },
  landUse: lulucfLandUseInput,
  crops: [
    {
      ...grainWheat,
      crop: cropInputKeys[0],
    },
    {
      ...grainWheat,
      crop: cropInputKeys[1],
    },
  ],
};

describe('Cropping Calculator', () => {
  describe('summaries', () => {
    let emissions: CroppingOutput;
    beforeEach(() => {
      const testData = {
        ...grainsTestData,
        crops: [
          {
            ...grainsTestData.crops[0],
            isInLeachingZone: true,
          },
        ],
      };
      const input: CroppingInputTransformed =
        CroppingInputSchema.parse(testData);
      const context = testContext('Cropping');
      emissions = calculateCropping(input, context);
    });
    it('generates a summary for scope 1 fuelTransportCO2 emissions', () => {
      const fuelTransportCO2 = emissions.scope1.fuelTransportCO2;

      /* actual diesel (l) * content factor * ef for fuel | 6352 * 38.6 * 69.9 = 17,138,585.28
      // + petrol (l) * content factor * ef for fuel | 0
      // + lpg (l) * content factor * ef for fuel | 100 * 26.2 * 60.2 = 157724
      // = 17,296,309.28
      // energy content factor = GJ / kL
      // ef for fuel = kg CO2 / GJ
      */
      expect(fuelTransportCO2.amountGasKg).toEqual(2698.14);
      expect(fuelTransportCO2.references).toEqual(['8.1.1.1 (1)']);
      expect(fuelTransportCO2.constants).toEqual([
        {
          name: 'COMMON[TRANSPORT_FUEL_FACTORS.Cars and light commercial vehicles.Diesel oil.SCOPE1_EF.CO2]',
          value: 0.0000699,
          units: 'kg CO2e/J',
        },
        {
          name: 'COMMON[TRANSPORT_FUEL_FACTORS.Cars and light commercial vehicles.Diesel oil.ENERGY_CONTENT_FACTOR]',
          value: 38600,
          units: 'J/L fuel',
        },
      ]);
    });
    it('generates a summary for scope 1 residueLeachingAndRunoffN2O emissions', () => {
      const residueLeachingAndRunoffN2O =
        emissions.scope1.inorganicFertiliserN2O;

      expect(residueLeachingAndRunoffN2O.amountTonnesCO2e).toEqual(0.03444894);
      expect(residueLeachingAndRunoffN2O.references).toEqual([
        '5.1.1.1 (1)',
        '5.1.1.1 (2)',
      ]);
      expect(residueLeachingAndRunoffN2O.constants).toEqual([
        {
          name: 'FNinorganic,f (Urea)',
          value: 0.46,
          units: 'kg nitrogen/kg inorganic fertiliser',
        },
        {
          name: 'CROP[EF_N2O_ATMOSPHERIC_DEPOSITION_PRODUCTION_SYSTEM.Non-irrigated pasture]',
          units: 'kg N2O/kg nitrogen',
          value: 0.0018,
        },
        {
          name: 'COMMON[ELEMENTAL_TO_MOLECULAR_N2O]',
          value: 1.57,
          units: 'kg N2O/kg N2O',
        },
      ]);
    });
  });

  describe('lulucf', () => {
    let input: CroppingInputTransformed;
    let emissions: CroppingOutput;
    let fullLulucfWoodyCarbonStocksCO2: number;

    beforeEach(() => {
      input = CroppingInputSchema.parse(lulucfCroppingTestInput);
      const context = testContext('Cropping');
      const lulucf = calculateLULUCF(input, context);
      fullLulucfWoodyCarbonStocksCO2 =
        lulucf.emissions.woodyCarbonStocksCO2.unit.store.toNumber();
      emissions = calculateCropping(input, context);
    });

    it('reports the full, unallocated LULUCF only under lulucf', () => {
      expect(
        emissions.lulucf.emissions.woodyCarbonStocksCO2.amountGasKg,
      ).toBeCloseTo(fullLulucfWoodyCarbonStocksCO2);
    });

    it('does not include LULUCF keys in any scope 1 output', () => {
      const lulucfKeys = Object.keys(LULUCFEmissionsOutputSchema.shape).filter(
        (key) => key !== 'total',
      );
      for (const key of lulucfKeys) {
        expect(emissions.scope1).not.toHaveProperty(key);
      }
      for (const crop of emissions.intermediate) {
        expect(crop.scope1).not.toHaveProperty('woodyCarbonStocksCO2');
      }
    });
  });

  describe('intensities', () => {
    let input: CroppingInputTransformed;
    let emissions: CroppingOutput;
    let lulucfEmissionsTotalCO2e: number;
    let lulucfIntensitiesTotalCO2e: number;

    beforeEach(() => {
      input = CroppingInputSchema.parse(lulucfCroppingTestInput);
      const context = testContext('Cropping');
      const lulucf = calculateLULUCF(input, context);
      lulucfEmissionsTotalCO2e = sumOfValuesInKgCO2e(
        lulucf.emissions,
      ).toNumber();
      lulucfIntensitiesTotalCO2e = sumOfValuesInKgCO2e(
        lulucf.intensities,
      ).toNumber();
      emissions = calculateCropping(input, context);
    });

    it('calculates top-level intensities including and excluding LULUCF', () => {
      const {
        totalCropKilograms: grainProducedKg,
        cropIntensityIncludingLULUCF: grainsIncludingLULUCF,
        cropIntensityExcludingLULUCF: grainsExcludingLULUCF,
      } = emissions.intensities;

      expect(grainProducedKg.value).toBe(1800 * 1000); // Convert tonnes to kg
      const netExcludingLulucfKg =
        tonnesToKg(emissions.net.total.tonnesCO2e).toNumber() -
        lulucfEmissionsTotalCO2e;
      // Intensities including LULUCF use the LULUCF intensities total, not the emissions total
      expect(grainsIncludingLULUCF.value).toBeCloseTo(
        divideBySafeFromZero(
          netExcludingLulucfKg + lulucfIntensitiesTotalCO2e,
          grainProducedKg.value,
        ),
      );
      expect(grainsExcludingLULUCF.value).toBeCloseTo(
        divideBySafeFromZero(netExcludingLulucfKg, grainProducedKg.value),
      );
      // Land clearing is a net LULUCF emission, so excluding it lowers the intensity
      expect(grainsExcludingLULUCF.value).toBeLessThan(
        grainsIncludingLULUCF.value,
      );
    });

    it('calculates a single, unallocated intensity per crop', () => {
      const [cropA, cropB] = emissions.intermediate;

      [cropA, cropB].forEach((crop, index) => {
        const { totalCropKilograms: grainProducedKg, cropIntensity } =
          crop.intensities;

        expect(grainProducedKg.value).toBe(
          // Convert tonnes to kg
          cropInputKeys[index].totalYieldKilograms.value,
        );
        expect(cropIntensity.value).toBeCloseTo(
          divideBySafeFromZero(
            tonnesToKg(crop.net.total.tonnesCO2e).toNumber(),
            grainProducedKg.value,
          ),
        );
      });
    });
  });
  describe('intensities with LULUCF sequestration', () => {
    let emissions: CroppingOutput;
    let lulucfTotalKgCO2e: number;
    const cropHarvestedKg = 1000 * 1000;

    beforeEach(() => {
      const sequestrationInput: CroppingInput = {
        electricity: {
          method: 'location',
          electricityPurchasedKilowattHours: nv(0),
          region: 'NSW',
        },
        landUse: {
          reportingPeriodStartDate: '2025-01-01',
          activities: [
            {
              type: 'revegetationByPlanting',
              // Trees and debris gain carbon, so LULUCF is a net removal (negative)
              carbonMassInTreesCurrentYearTonnesPerHectare: nv(50),
              carbonMassInTreesPreviousYearTonnesPerHectare: nv(10),
              carbonMassInDebrisCurrentYearTonnesPerHectare: nv(20),
              carbonMassInDebrisPreviousYearTonnesPerHectare: nv(5),
              activityAreaHectares: nv(10),
              burns: [
                {
                  date: '2025-06-01',
                  fireType: 'plannedBurn',
                  areaBurntHectares: nv(1),
                  massCH4TonnesPerHectare: nv(1),
                  massN2OTonnesPerHectare: nv(2),
                },
              ],
            },
          ],
        },
        crops: [
          {
            climateZone: 'wet',
            state: 'NSW',
            electricityAllocation: nv(1),
            crop: {
              type: 'Wheat',
              totalYieldKilograms: nv(cropHarvestedKg),
              residues: { calculationMethod: '1' },
              fractionOfAnnualCropBurnt: nv(0),
            },
            lime: { applications: [] },
            chemicals: [],
            refrigerants: [],
            fertiliser: {
              productionSystem: 'Non-irrigated pasture',
              inorganic: { applications: [], calculationMethodScope1: '1' },
              organic: { applications: [] },
            },
            isInLeachingZone: false,
            fuel: {
              transport: [
                {
                  vehicleType: 'Cars and light commercial vehicles',
                  amountKilolitres: nv(1),
                  fuelType: 'Diesel oil',
                },
              ],
              stationary: [],
            },
            services: { fuel: { stationary: [], transport: [] } },
            waste: {},
          },
        ],
      };
      const input = CroppingInputSchema.parse(sequestrationInput);
      const context = testContext('Cropping');
      lulucfTotalKgCO2e = sumOfValuesInKgCO2e(
        calculateLULUCF(input, context).emissions,
      ).toNumber();
      emissions = calculateCropping(input, context);
    });

    it('has negative LULUCF emissions included in the net total', () => {
      expect(lulucfTotalKgCO2e).toBeLessThan(0);
      expect(
        emissions.lulucf.emissions.woodyCarbonStocksCO2.amountGasKg,
      ).toBeLessThan(0);
    });

    it('reports a higher intensity when sequestration is excluded', () => {
      const {
        totalCropKilograms: harvested,
        cropIntensityIncludingLULUCF,
        cropIntensityExcludingLULUCF,
      } = emissions.intensities;
      const netKgCO2e = tonnesToKg(emissions.net.total.tonnesCO2e).toNumber();

      expect(harvested.value).toBe(cropHarvestedKg);
      expect(cropIntensityIncludingLULUCF.value).toBeCloseTo(
        netKgCO2e / cropHarvestedKg,
      );
      // Net already contains LULUCF, so excluding it means removing it from net
      expect(cropIntensityExcludingLULUCF.value).toBeCloseTo(
        (netKgCO2e - lulucfTotalKgCO2e) / cropHarvestedKg,
      );
      expect(cropIntensityExcludingLULUCF.value).toBeGreaterThan(
        cropIntensityIncludingLULUCF.value,
      );
    });
  });

  const revegetation: NonNullable<LULUCFInput['activities']>[number] = {
    type: 'revegetationByPlanting',
    carbonMassInTreesCurrentYearTonnesPerHectare: nv(50),
    carbonMassInTreesPreviousYearTonnesPerHectare: nv(10),
    carbonMassInDebrisCurrentYearTonnesPerHectare: nv(20),
    carbonMassInDebrisPreviousYearTonnesPerHectare: nv(5),
    activityAreaHectares: nv(10),
    burns: [
      {
        date: '2025-06-01',
        fireType: 'plannedBurn',
        areaBurntHectares: nv(1),
        massCH4TonnesPerHectare: nv(1),
        massN2OTonnesPerHectare: nv(2),
      },
    ],
  } as const;
  const [clearing] = lulucfLandUseInput.activities ?? [];

  const croppingInputFor = (activities: LULUCFInput['activities']) =>
    CroppingInputSchema.parse({
      ...lulucfCroppingTestInput,
      landUse: { ...lulucfLandUseInput, activities },
    });
  const lulucfFor = (activities: LULUCFInput['activities']) =>
    calculateLULUCF(croppingInputFor(activities), testContext('Cropping'));
  const totalKg = (values: Parameters<typeof sumOfValuesInKgCO2e>[0]) =>
    sumOfValuesInKgCO2e(values).toNumber();

  describe('LULUCF intensities excluding plantings and regeneration (CRF 10.3)', () => {
    const regeneration: NonNullable<LULUCFInput['activities']>[number] = {
      ...revegetation,
      type: 'humanInducedNaturalRegeneration',
    };

    it('is the intensities total of the other activities', () => {
      const clearingOnly = lulucfFor([clearing]);
      const withPlantings = lulucfFor([clearing, revegetation, regeneration]);

      // The plantings and regeneration change the intensities total...
      expect(totalKg(withPlantings.intensities)).not.toBeCloseTo(
        totalKg(clearingOnly.intensities),
      );
      // ...but not the total excluding them, which matches the clearing alone
      expect(
        extractMassAsNumber(withPlantings.intensitiesTotalExcludingRegeneration),
      ).toBeCloseTo(totalKg(clearingOnly.intensities));
      expect(
        extractMassAsNumber(clearingOnly.intensitiesTotalExcludingRegeneration),
      ).toBeCloseTo(totalKg(clearingOnly.intensities));
    });

    it('is reported under lulucf.intensities, and used for the crop intensity', () => {
      const result = calculateCropping(
        croppingInputFor([clearing, revegetation, regeneration]),
        testContext('Cropping'),
      );
      const { intensities, lulucf } = result;
      const harvestedKg = intensities.totalCropKilograms.value;
      const toKg = (tonnes: number) => tonnesToKg(tonnes).toNumber();
      const netExcludingLulucfKg =
        toKg(result.net.total.tonnesCO2e) -
        toKg(lulucf.emissions.total.tonnesCO2e);

      expect(
        lulucf.intensities.totalExcludingRegeneration.tonnesCO2e,
      ).toBeCloseTo(
        extractMassAsNumber(
          lulucfFor([clearing]).intensitiesTotalExcludingRegeneration,
        ) / 1000,
      );
      expect(intensities.cropIntensityExcludingRegeneration.value).toBeCloseTo(
        (netExcludingLulucfKg +
          toKg(lulucf.intensities.totalExcludingRegeneration.tonnesCO2e)) /
          harvestedKg,
      );
      // The plantings remove carbon, so leaving them out gives a higher intensity
      expect(
        intensities.cropIntensityExcludingRegeneration.value,
      ).toBeGreaterThan(intensities.cropIntensityIncludingLULUCF.value);
    });

    it('leaves out transferred plantings in both totals', () => {
      const result = lulucfFor([
        clearing,
        { ...revegetation, carbonCreditStatus: 'Transferred' },
      ]);

      expect(
        extractMassAsNumber(result.intensitiesTotalExcludingRegeneration),
      ).toBeCloseTo(totalKg(result.intensities));
    });
  });

  describe('LULUCF activities with transferred carbon credits', () => {
    it('includes transferred activities in emissions but not intensities', () => {
      const clearingOnly = lulucfFor([clearing]);
      const withTransferred = lulucfFor([
        clearing,
        { ...revegetation, carbonCreditStatus: 'Transferred' },
      ]);
      const withLocal = lulucfFor([
        clearing,
        { ...revegetation, carbonCreditStatus: 'Local' },
      ]);

      // Emissions are the same whatever the carbon credit status
      expect(totalKg(withTransferred.emissions)).toBeCloseTo(
        totalKg(withLocal.emissions),
      );
      expect(totalKg(withTransferred.emissions)).not.toBeCloseTo(
        totalKg(clearingOnly.emissions),
      );

      // Intensities leave out the transferred revegetation entirely
      expect(totalKg(withTransferred.intensities)).toBeCloseTo(
        totalKg(clearingOnly.intensities),
      );
      expect(totalKg(withLocal.intensities)).toBeLessThan(
        totalKg(withTransferred.intensities),
      );
    });

    it('leaves out a transferred land clearing activity from intensities', () => {
      const transferredClearing = lulucfFor([
        { ...clearing, carbonCreditStatus: 'Transferred' },
      ]);

      expect(totalKg(transferredClearing.emissions)).toBeGreaterThan(0);
      expect(totalKg(transferredClearing.intensities)).toBeCloseTo(0);
    });
  });

  describe('scope outputs correctly sum to reported totals', () => {
    let input: CroppingInputTransformed;
    let emissions: CroppingOutput;
    let totalFromCO2keys = 0;
    let totalFromCH4keys = 0;
    let totalFromN2Okeys = 0;
    let totalFromOtherKeys = 0;

    beforeAll(() => {
      input = CroppingInputSchema.parse(lulucfCroppingTestInput);
      const context = testContext('Cropping');
      emissions = calculateCropping(input, context);
      const {
        totalCO2: _CO2,
        totalCH4: _CH4,
        totalN2O: _N2O,
        totalOtherGases: _other,
        total: _total,
        ...individualOutputs
      } = emissions.scope1;

      Object.values(individualOutputs).forEach((value) => {
        switch (value.gas) {
          case 'CO2':
            totalFromCO2keys += value.amountTonnesCO2e;
            break;
          case 'CH4':
            totalFromCH4keys += value.amountTonnesCO2e;
            break;
          case 'N2O':
            totalFromN2Okeys += value.amountTonnesCO2e;
            break;
          default:
            totalFromOtherKeys += value.amountTonnesCO2e;
        }
      });
    });

    it('calculates the CO2 scope 1 subtotal correctly', () => {
      expect(emissions.scope1.totalCO2.tonnesCO2e).toBeCloseTo(
        totalFromCO2keys,
        7,
      );
    });
    it('calculates the CH4 scope 1 subtotal correctly', () => {
      expect(emissions.scope1.totalCH4.tonnesCO2e).toBeCloseTo(
        totalFromCH4keys,
        7,
      );
    });
    it('calculates the N2O scope 1 subtotal correctly', () => {
      expect(emissions.scope1.totalN2O.tonnesCO2e).toBeCloseTo(
        totalFromN2Okeys,
        7,
      );
    });
    it('calculates the other gas scope 1 subtotal correctly', () => {
      expect(emissions.scope1.totalOtherGases.tonnesCO2e).toBeCloseTo(
        totalFromOtherKeys,
        7,
      );
    });
    it('calculates the scope 1 total correctly', () => {
      expect(emissions.scope1.total.tonnesCO2e).toBeCloseTo(
        totalFromCO2keys +
          totalFromCH4keys +
          totalFromN2Okeys +
          totalFromOtherKeys,
        7,
      );

      // This test is here to make sure refrigerants aren't missed. This check is here to
      // make sure that this scenario is actually being covered.
      expect(emissions.scope1.total.tonnesCO2e).not.toBeCloseTo(
        totalFromCO2keys + totalFromCH4keys + totalFromN2Okeys + 7,
      );
    });

    it('calculates the scope 3 total correctly', () => {
      const { total, ...scope3IndividualResults } = emissions.scope3;
      const sumOfKeys = Object.values(scope3IndividualResults).reduce(
        (acc, curr) => acc + curr.amountTonnesCO2e,
        0,
      );
      expect(total.tonnesCO2e).toBeCloseTo(sumOfKeys, 7);
    });

    it('calculates the LULUCF emissions total correctly, excluding harvested wood products', () => {
      const { total, ...lulucfIncludedInTotal } = emissions.lulucf.emissions;
      const sumOfKeys = Object.values(lulucfIncludedInTotal).reduce(
        (acc, curr) => acc + curr.amountTonnesCO2e,
        0,
      );
      expect(total.tonnesCO2e).toBeCloseTo(sumOfKeys, 7);
      // Make sure this scenario has some LULUCF to total
      expect(total.tonnesCO2e).not.toBeCloseTo(0);
    });

    it('calculates the LULUCF intensities total correctly, excluding harvested wood products', () => {
      const {
        total,
        totalExcludingRegeneration: _excludingRegeneration,
        ...lulucfIncludedInTotal
      } = emissions.lulucf.intensities;
      const sumOfKeys = Object.values(lulucfIncludedInTotal).reduce(
        (acc, curr) => acc + curr.amountTonnesCO2e,
        0,
      );
      expect(total.tonnesCO2e).toBeCloseTo(sumOfKeys, 7);
    });

    it('calculates net total correctly', () => {
      const scopeSum =
        emissions.scope1.total.tonnesCO2e +
        emissions.scope2.total.tonnesCO2e +
        emissions.scope3.total.tonnesCO2e +
        emissions.lulucf.emissions.total.tonnesCO2e;
      expect(emissions.net.total.tonnesCO2e).toBeCloseTo(scopeSum, 7);
    });
  });

  describe('summing across crops when the first crop has none of an emission source', () => {
    let emissions: CroppingOutput;

    beforeAll(() => {
      const input = CroppingInputSchema.parse({
        ...lulucfCroppingTestInput,
        crops: [
          {
            ...grainWheat,
            crop: cropInputKeys[0],
            chemicals: [],
            fertiliser: {
              productionSystem: 'Non-irrigated pasture',
              inorganic: { applications: [], calculationMethodScope1: '1' },
              organic: { applications: [] },
            },
          },
          { ...grainWheat, crop: cropInputKeys[1] },
        ],
      } satisfies CroppingInput);
      emissions = calculateCropping(input, testContext('Cropping'));
    });

    it("carries the second crop's fertiliser N2O into the enterprise total", () => {
      const [first, second] = emissions.intermediate;
      expect(first.scope1.inorganicFertiliserN2O.amountGasKg).toBe(0);
      expect(second.scope1.inorganicFertiliserN2O.amountGasKg).toBeGreaterThan(
        0,
      );
      expect(emissions.scope1.inorganicFertiliserN2O).toMatchObject({
        gas: 'N2O',
        amountGasKg: second.scope1.inorganicFertiliserN2O.amountGasKg,
      });
    });

    it('keeps the N2O gas on an emission summed from no applications', () => {
      const [first] = emissions.intermediate;
      expect(first.scope1.inorganicFertiliserN2O).toMatchObject({
        gas: 'N2O',
        amountGasKg: 0,
      });
    });

    it("carries the second crop's agrichemicals into the enterprise total", () => {
      const [first, second] = emissions.intermediate;
      expect(first.scope3.agrichemicals.amountGasKg).toBe(0);
      expect(second.scope3.agrichemicals.amountGasKg).toBeGreaterThan(0);
      expect(emissions.scope3.agrichemicals.amountGasKg).toBe(
        second.scope3.agrichemicals.amountGasKg,
      );
    });
  });

  describe('with no crops', () => {
    let emissions: CroppingOutput;

    beforeAll(() => {
      const input = CroppingInputSchema.parse({
        ...lulucfCroppingTestInput,
        crops: [],
      } satisfies CroppingInput);
      emissions = calculateCropping(input, testContext('Cropping'));
    });

    it.each([
      ['fuelTransportCO2', 'CO2'],
      ['fuelTransportCH4', 'CH4'],
      ['inorganicFertiliserN2O', 'N2O'],
      ['refrigerantHFCs', 'CO2e'],
    ] as const)('keeps the gas of %s from its key name', (key, gas) => {
      expect(emissions.scope1[key]).toMatchObject({ gas, amountGasKg: 0 });
    });

    it('reports scope 3 emissions in CO2e', () => {
      expect(emissions.scope3.agrichemicals).toMatchObject({
        gas: 'CO2e',
        amountGasKg: 0,
      });
    });
  });
});
