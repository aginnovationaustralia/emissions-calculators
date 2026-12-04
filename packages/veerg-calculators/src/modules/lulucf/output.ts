import { outputKey, OutputKeySchema, outputTonnesCO2e } from '@/tools/zod';
import { deprecated, object } from '@/types/schemas';
import { z } from 'zod';

/** Builds the LULUCF output keys, with `key` deciding how each key's schema is made */
const lulucfShape = (key: (description: string) => OutputKeySchema) => ({
  woodyCarbonStocksCO2: key('Woody Carbon Stocks CO2 (16.2.1.12)'),
  biomassBurningCH4: key('Biomass Burning CH4 (16.2.1.4)'),
  biomassBurningN2O: key('Biomass Burning N2O (16.2.1.4)'),
  soilOrganicStockLossesCO2: key('Soil Organic Stock Losses CO2 (16.2.1.5)'),
  harvestedWoodProductsCO2: key('Harvested Wood Products CO2 (16.2.1.7)'),
  nitrogenMineralisationSoilLossesN2O: key(
    'Nitrogen Mineralisation Soil Losses N2O (16.3.1.1)',
  ),
  leachingAndRunoffSoilLossesN2O: key(
    'Leaching and Runoff Soil Losses N2O (16.4.1.1)',
  ),
  savannaFireWoodyCarbonStocksCO2e: key(
    'Savanna Fire Woody Carbon Stocks CO2e (16.5.1.2)',
  ),
  savannaFireBiomassBurningCO2e: key(
    'Savanna Fire Biomass Burning CO2e (16.5.1.4)',
  ),
  perennialWoodyCropsRemovalsCO2: key(
    'Perennial Woody Crops Removals CO2 (16.6.1.1)',
  ),
  perennialWoodyCropsEmissionsCO2: key(
    'Perennial Woody Crops Emissions CO2 (16.6.1.3)',
  ),
});

export const LULUCFOutputSchema = object(lulucfShape(outputKey));

export type LULUCFOutput = z.infer<typeof LULUCFOutputSchema>;

/**
 * LULUCF keys that are reported but left out of the LULUCF total, and so out of the net total.
 * VEERG reports harvested wood products (16.2.1.7) separately from the regular totals.
 */
export const lulucfKeysExcludedFromTotal = new Set<string>([
  'harvestedWoodProductsCO2',
] satisfies (keyof LULUCFOutput)[]);

/**
 * The LULUCF keys as they still appear on a calculator's scope 1 output. LULUCF is not part of
 * scope 1 and is not included in any scope 1 total; the keys are only kept there for backwards
 * compatibility with the shape released as part of 1.2.0; `lulucf` on the calculator output is where they belong.
 */
export const LULUCFInScope1OutputSchema = object(
  lulucfShape((description) =>
    outputKey(description).meta(
      deprecated(
        description,
        'LULUCF is not part of scope 1, and is not included in the scope 1 totals. Use the same key under lulucf instead',
      ),
    ),
  ),
);

export const LULUCFTotalOutputSchema = LULUCFOutputSchema.safeExtend({
  total: outputTonnesCO2e(
    'Total LULUCF emissions, in tonnes-CO2e. Excludes harvested wood products',
  ),
}).meta({
  id: 'LULUCFOutput',
  description:
    'Land use, land use change and forestry (LULUCF) emissions for the enterprise. Reported separately from scopes 1, 2 and 3, and included in the net total',
});

export type LULUCFTotalOutput = z.infer<typeof LULUCFTotalOutputSchema>;
