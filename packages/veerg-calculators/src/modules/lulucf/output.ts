import { outputKey, outputTonnesCO2e } from '@/tools/zod';
import { object } from '@/types/schemas';
import { z } from 'zod';

export const LULUCFEmissionsOutputSchema = object({
  woodyCarbonStocksCO2: outputKey('Woody Carbon Stocks CO2 (16.2.1.12)'),
  biomassBurningCH4: outputKey('Biomass Burning CH4 (16.2.1.4)'),
  biomassBurningN2O: outputKey('Biomass Burning N2O (16.2.1.4)'),
  soilOrganicStockLossesCO2: outputKey(
    'Soil Organic Stock Losses CO2 (16.2.1.5)',
  ),
  nitrogenMineralisationSoilLossesN2O: outputKey(
    'Nitrogen Mineralisation Soil Losses N2O (16.3.1.1)',
  ),
  leachingAndRunoffSoilLossesN2O: outputKey(
    'Leaching and Runoff Soil Losses N2O (16.4.1.1)',
  ),
  savannaFireWoodyCarbonStocksCO2e: outputKey(
    'Savanna Fire Woody Carbon Stocks CO2e (16.5.1.2)',
  ),
  savannaFireBiomassBurningCO2e: outputKey(
    'Savanna Fire Biomass Burning CO2e (16.5.1.4)',
  ),
  perennialWoodyCropsRemovalsCO2: outputKey(
    'Perennial Woody Crops Removals CO2 (16.6.1.1)',
  ),
  perennialWoodyCropsEmissionsCO2: outputKey(
    'Perennial Woody Crops Emissions CO2 (16.6.1.3)',
  ),
  total: outputTonnesCO2e(
    'Total net LULUCF emissions for the reporting year, in tonnes-CO2e. Excludes harvested wood products',
  ),
}).meta({
  description:
    'LULUCF net emissions calculated using the methodology described in VEERG chapter 16. These are the emissions that are included in the net total.',
});

export type LULUCFEmissionsOutput = z.infer<typeof LULUCFEmissionsOutputSchema>;

export const LULUCFIntensitiesOutputSchema = object({
  woodyCarbonStocksNonLandClearingCO2: outputKey(
    'Woody Carbon Stocks CO2 from activities not related to land clearing (16.2.1.12)',
  ),
  woodyCarbonStocksLandClearingCO2: outputKey(
    'Woody Carbon Stocks CO2 from activities related to land clearing (A 2.6)',
  ),
  biomassBurningNonLandClearingCH4: outputKey(
    'Biomass Burning CH4 from activities not related to land clearing (16.2.1.4)',
  ),
  biomassBurningLandClearingCH4: outputKey(
    'Biomass Burning CH4 from activities related to land clearing (A 2.6)',
  ),
  biomassBurningNonLandClearingN2O: outputKey(
    'Biomass Burning N2O from activities not related to land clearing (16.2.1.4)',
  ),
  biomassBurningLandClearingN2O: outputKey(
    'Biomass Burning N2O from activities related to land clearing (A 2.6)',
  ),
  landClearingAdjustmentCO2e: outputKey(
    'Adjustment for the years of land clearing already reported, when the burn plans changed since the clearing was last reported: the difference between the current and previous assessments, discounted for each of those years, in CO2e (A 2.6.1, Box 16.4)',
  ),

  soilOrganicStockLossesCO2: outputKey(
    'Soil Organic Stock Losses CO2 (16.2.1.5)',
  ),
  nitrogenMineralisationSoilLossesN2O: outputKey(
    'Nitrogen Mineralisation Soil Losses N2O (16.3.1.1)',
  ),
  leachingAndRunoffSoilLossesN2O: outputKey(
    'Leaching and Runoff Soil Losses N2O (16.4.1.1)',
  ),
  savannaFireWoodyCarbonStocksCO2e: outputKey(
    'Savanna Fire Woody Carbon Stocks CO2e (16.5.1.2)',
  ),
  savannaFireBiomassBurningCO2e: outputKey(
    'Savanna Fire Biomass Burning CO2e (16.5.1.4)',
  ),
  perennialWoodyCropsRotationCO2: outputKey(
    'Perennial Woody Crops CO2 from the change in woody carbon stocks over a full rotation, averaged over the rotation (CRF 10.3). The removals while the crop grows balance the emissions when it is cleared, so a full rotation nets to zero',
  ),
  perennialWoodyCropsRotationBurningCH4: outputKey(
    'Perennial Woody Crops CH4 from burning the cleared material at the end of the rotation, averaged over the rotation (CRF 10.3)',
  ),
  perennialWoodyCropsRotationBurningN2O: outputKey(
    'Perennial Woody Crops N2O from burning the cleared material at the end of the rotation, averaged over the rotation (CRF 10.3)',
  ),
  total: outputTonnesCO2e(
    'Total LULUCF emissions that can be allocated to products for intensities, in tonnes-CO2e',
  ),
  totalExcludingRegeneration: outputTonnesCO2e(
    'Total LULUCF emissions that can be allocated to products for intensities, excluding emissions and removals from environmental plantings (revegetation by planting) and human-induced regeneration (CRF 10.3), in tonnes-CO2e',
  ),
}).meta({
  description:
    'LULUCF emissions that can be allocated to intensities, following the specific guidance in CRF 10.3 and chapter 16 A2.6. Land clearing emissions in particular must be calculated correctly for allocation to product intensities',
});

export type LULUCFIntensitiesOutput = z.infer<
  typeof LULUCFIntensitiesOutputSchema
>;

export const LULUCFOutputSchema = object({
  emissions: LULUCFEmissionsOutputSchema,
  intensities: LULUCFIntensitiesOutputSchema,
  harvestedWoodProductsCO2: outputKey(
    'Harvested Wood Products CO2 (16.2.1.7). Note this is not included in the LULUCF emissions total, and is reported here separately',
  ),
}).meta({
  id: 'LULUCFOutput',
  description:
    'Land use, land use change and forestry (LULUCF) emissions for the enterprise. Reported separately from scopes 1, 2 and 3, and included in the net total',
});

export type LULUCFOutput = z.infer<typeof LULUCFOutputSchema>;
