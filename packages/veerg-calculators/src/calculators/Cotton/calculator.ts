import { calculate10SolidWasteEmissions } from '@/modules/scope1/10-solid-waste';
import {
  calculate51InorganicFertiliser,
  calculate52OrganicFertiliser,
  calculate53Lime,
  calculate54AtmosphericDeposition,
  calculate55LeachingAndRunoff,
} from '@/modules/scope1/5-fertiliser';
import {
  calculate61CropResidueN2O,
  calculate63ResidueLeachingAndRunoffN2O,
  calculate64FieldBurning,
} from '@/modules/scope1/6-residue-mgmt';
import { ConstantsForResidueManagement } from '@/modules/scope1/6-residue-mgmt/constants';
import {
  calculate81TransportFuel,
  calculate82StationaryFuel,
} from '@/modules/scope1/8-fuel-use';
import { calculateScope1RefrigerantUse } from '@/modules/scope1/9-refrigerant-use';
import { calculateScope3EmissionsFromFuel } from '@/modules/scope3/15.10-fuel';
import { calculateScope3SolidWasteEmissions } from '@/modules/scope3/15.12-waste';
import { calculateScope3Fertiliser } from '@/modules/scope3/15.4-fertiliser';
import { calculateScope3Agrichemicals } from '@/modules/scope3/15.5-agrichemicals';
import { calculateScope3SoilAmeliorants } from '@/modules/scope3/15.6-lime';
import { calculateScope3ServicesForActivity } from '@/modules/scope3/15.7-services';
import { calculateOtherPurchasedGoodsAndServicesEmissions } from '@/modules/scope3/15.9-other-purchases';
import { IntermediateScope1 } from '@/tools/calculators';
import { selectConstant } from '@/tools/constants';
import { Container, num } from '@/tools/containers';
import { exposeMassValue, extractMassAsNumber } from '@/tools/extract';
import {
  generateIntensity,
  netEmissionsForIntensities,
} from '@/tools/intensity';
import { zeroMassDryMatter } from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { Mass, RealNumber } from '@/tools/units';
import { createCalculator } from '../common/calculator';
import { divideBySafeFromZero } from '../common/tools';
import { ExecutionContext } from '../executionContext';
import { ConstantsForCottonCalculator } from './constants';
import {
  CottonIntensitiesOutput,
  CottonIntermediateIntensitiesOutput,
  CottonOutputSchema,
  CottonScope1Output,
  CottonSeedAndLintIntensitiesOutput,
} from './types';
import { CottonCropInputTransformed } from './types/crop.input';

function getCottonHarvestedForCrop(crop: CottonCropInputTransformed) {
  return crop.crop.totalLintYieldKilograms.plus(
    crop.crop.totalSeedYieldKilograms,
  );
}

function getCottonLintHarvestedForCrop(crop: CottonCropInputTransformed) {
  return crop.crop.totalLintYieldKilograms;
}

function getCottonSeedHarvestedForCrop(crop: CottonCropInputTransformed) {
  return crop.crop.totalSeedYieldKilograms;
}

function getSingleIntensities(
  netEmissions: Container<Mass<'CO2e'>>,
  crop: CottonCropInputTransformed,
  context: ExecutionContext<ConstantsForResidueManagement>,
): CottonIntermediateIntensitiesOutput {
  const { constants } = context;
  const cottonHarvested = getCottonHarvestedForCrop(crop);
  const cottonLintHarvested = getCottonLintHarvestedForCrop(crop);
  const cottonSeedHarvested = getCottonSeedHarvestedForCrop(crop);

  const economicLintAllocation = selectConstant(
    constants.CROP,
    'COTTON_ECONOMIC_LINT_ALLOCATION',
  );
  const economicSeedAllocation = num(1).minus(economicLintAllocation);

  const massLintAllocation = num(
    divideBySafeFromZero(
      extractMassAsNumber(cottonLintHarvested),
      extractMassAsNumber(cottonHarvested),
    ),
  );
  const massSeedAllocation = num(
    divideBySafeFromZero(
      extractMassAsNumber(cottonSeedHarvested),
      extractMassAsNumber(cottonHarvested),
    ),
  );

  return {
    cottonHarvestedKilograms: exposeMassValue(cottonHarvested),
    cottonLintHarvestedKilograms: exposeMassValue(cottonLintHarvested),
    cottonSeedHarvestedKilograms: exposeMassValue(cottonSeedHarvested),
    cottonIntensity: generateIntensity(netEmissions, cottonHarvested),
    // Lint and cottonseed intensities based on economic allocation of 83%
    economicIntensities: {
      cottonLint: generateIntensity(
        netEmissions.multiply(economicLintAllocation),
        cottonLintHarvested,
      ),
      cottonSeed: generateIntensity(
        netEmissions.multiply(economicSeedAllocation),
        cottonSeedHarvested,
      ),
    },
    // Lint and cottonseed intensities based on mass
    massIntensities: {
      cottonLint: generateIntensity(
        netEmissions.multiply(massLintAllocation),
        cottonLintHarvested,
      ),
      cottonSeed: generateIntensity(
        netEmissions.multiply(massSeedAllocation),
        cottonSeedHarvested,
      ),
    },
  };
}

function getTotalIntensities(
  netTotalEmissions: Container<Mass<'CO2e'>>,
  netLulucf: Container<Mass<'CO2e'>>,
  netLulucfExcludingRegeneration: Container<Mass<'CO2e'>>,
  crops: CottonCropInputTransformed[],
  context: ExecutionContext<ConstantsForResidueManagement>,
): CottonIntensitiesOutput {
  const { constants } = context;
  const cottonHarvested = sum(
    crops.map((crop) => getCottonHarvestedForCrop(crop)),
    zeroMassDryMatter,
  );
  const cottonLintHarvested = sum(
    crops.map((crop) => getCottonLintHarvestedForCrop(crop)),
    zeroMassDryMatter,
  );
  const cottonSeedHarvested = sum(
    crops.map((crop) => getCottonSeedHarvestedForCrop(crop)),
    zeroMassDryMatter,
  );

  const net = netEmissionsForIntensities(
    netTotalEmissions,
    netLulucf,
    netLulucfExcludingRegeneration,
  );

  const economicLintAllocation = selectConstant(
    constants.CROP,
    'COTTON_ECONOMIC_LINT_ALLOCATION',
  );
  const economicSeedAllocation = num(1).minus(economicLintAllocation);

  const massLintAllocation = num(
    divideBySafeFromZero(
      extractMassAsNumber(cottonLintHarvested),
      extractMassAsNumber(cottonHarvested),
    ),
  );
  const massSeedAllocation = num(
    divideBySafeFromZero(
      extractMassAsNumber(cottonSeedHarvested),
      extractMassAsNumber(cottonHarvested),
    ),
  );

  const allocatedIntensities = (
    lintAllocation: Container<RealNumber>,
    seedAllocation: Container<RealNumber>,
  ): CottonSeedAndLintIntensitiesOutput => ({
    cottonLintExcludingLULUCF: generateIntensity(
      net.excludingLULUCF.multiply(lintAllocation),
      cottonLintHarvested,
    ),
    cottonLintIncludingLULUCF: generateIntensity(
      net.includingLULUCF.multiply(lintAllocation),
      cottonLintHarvested,
    ),
    cottonLintExcludingRegeneration: generateIntensity(
      net.excludingRegeneration.multiply(lintAllocation),
      cottonLintHarvested,
    ),
    cottonSeedExcludingLULUCF: generateIntensity(
      net.excludingLULUCF.multiply(seedAllocation),
      cottonSeedHarvested,
    ),
    cottonSeedIncludingLULUCF: generateIntensity(
      net.includingLULUCF.multiply(seedAllocation),
      cottonSeedHarvested,
    ),
    cottonSeedExcludingRegeneration: generateIntensity(
      net.excludingRegeneration.multiply(seedAllocation),
      cottonSeedHarvested,
    ),
  });

  return {
    cottonHarvestedKilograms: exposeMassValue(cottonHarvested),
    cottonLintHarvestedKilograms: exposeMassValue(cottonLintHarvested),
    cottonSeedHarvestedKilograms: exposeMassValue(cottonSeedHarvested),
    cottonExcludingLULUCF: generateIntensity(
      net.excludingLULUCF,
      cottonHarvested,
    ),
    cottonIncludingLULUCF: generateIntensity(
      net.includingLULUCF,
      cottonHarvested,
    ),
    cottonExcludingRegeneration: generateIntensity(
      net.excludingRegeneration,
      cottonHarvested,
    ),
    // Lint and cottonseed intensities based on economic allocation of 83%
    economicIntensities: allocatedIntensities(
      economicLintAllocation,
      economicSeedAllocation,
    ),
    // Lint and cottonseed intensities based on mass
    massIntensities: allocatedIntensities(
      massLintAllocation,
      massSeedAllocation,
    ),
  };
}

const calculateScope1Cotton = (
  crop: CottonCropInputTransformed,
  context: ExecutionContext<ConstantsForCottonCalculator>,
): IntermediateScope1<CottonScope1Output> => {
  // 5.1 Inorganic and urea fertiliser application
  const { inorganicFertiliserN2O, inorganicFertiliserCO2 } =
    calculate51InorganicFertiliser(crop, context);
  // 5.2 Organic fertiliser application
  const organicFertiliserN2O = calculate52OrganicFertiliser(crop, context);
  // 5.3 Lime application
  const limeCO2 = calculate53Lime(crop, context);
  // 5.4 Atmospheric deposition
  const {
    inorganicFertiliserAtmosphericDepositionN2O,
    organicFertiliserAtmosphericDepositionN2O,
  } = calculate54AtmosphericDeposition(crop, context);
  // 5.5 Fertiliser leaching and run-off resulting from fertiliser application
  const { fertiliserLeachingAndRunoffN2O } = calculate55LeachingAndRunoff(
    crop,
    context,
  );

  // 6 residue management
  // 6.1 Return of crop residues to soils
  const cropResidueN2O = calculate61CropResidueN2O(crop, context);
  // 6.3 Residue leaching and run-off from crop and pasture residues
  const residueLeachingAndRunoffN2O = calculate63ResidueLeachingAndRunoffN2O(
    crop,
    context,
  );
  // 6.4 Field burning of crop residues
  const { fieldBurningN2O, fieldBurningCH4 } = calculate64FieldBurning(
    crop,
    context,
  );

  // Transport Fuel 8.1
  const { fuelTransportCO2, fuelTransportCH4, fuelTransportN2O } =
    calculate81TransportFuel(crop, context);
  // Stationary Fuel 8.2
  const { fuelStationaryCO2, fuelStationaryCH4, fuelStationaryN2O } =
    calculate82StationaryFuel(crop, context);
  // Refrigerant Use 9.1
  const refrigerantHFCs = calculateScope1RefrigerantUse(crop, context);
  // Solid Waste Treatment 10.1
  const { solidWasteCO2, solidWasteCH4, solidWasteN2O } =
    calculate10SolidWasteEmissions(crop, context);

  return {
    fuelTransportCO2,
    fuelTransportCH4,
    fuelTransportN2O,
    fuelStationaryCO2,
    fuelStationaryCH4,
    fuelStationaryN2O,
    limeCO2,
    inorganicFertiliserN2O,
    inorganicFertiliserCO2,
    organicFertiliserN2O,
    inorganicFertiliserAtmosphericDepositionN2O,
    organicFertiliserAtmosphericDepositionN2O,
    fertiliserLeachingAndRunoffN2O,
    cropResidueN2O,
    residueLeachingAndRunoffN2O,
    fieldBurningN2O,
    fieldBurningCH4,
    refrigerantHFCs,
    solidWasteCO2,
    solidWasteCH4,
    solidWasteN2O,
  };
};

const calculateScope3Cotton = (
  crop: CottonCropInputTransformed,
  enterpriseScope3Electricity: Container<Mass<'CO2e'>>,
  context: ExecutionContext<ConstantsForCottonCalculator>,
) => {
  // Purchased Fertiliser 15.4
  const fertiliser = calculateScope3Fertiliser(crop, context);

  // Purchased Agrichemicals 15.5
  const agrichemicals = calculateScope3Agrichemicals(crop, context);

  // Purchased Soil Ameliorants 15.6
  const soilAmeliorants = calculateScope3SoilAmeliorants(crop, context);

  // Purchased Services/Contractors 15.7
  const services = calculateScope3ServicesForActivity(crop, context);

  // Other Purchased Goods and Services 15.9
  const otherPurchasedGoodsAndServices =
    calculateOtherPurchasedGoodsAndServicesEmissions(crop, context);

  // Upstream Emissions from Fuel 15.10
  const fuel = calculateScope3EmissionsFromFuel(crop, context);

  // Upstream emissions of Purchased Electricity 15.11
  const electricity = enterpriseScope3Electricity.multiply(
    crop.electricityAllocation,
  );

  // Management of Waste 15.12
  const solidWaste = calculateScope3SolidWasteEmissions(crop, context);

  return {
    electricity,
    fertiliser,
    agrichemicals,
    fuel,
    soilAmeliorants,
    services,
    solidWaste,
    otherPurchasedGoodsAndServices,
  };
};
export const calculateCotton = createCalculator(
  'Cotton',
  'crops',
  CottonOutputSchema.shape,
  calculateScope1Cotton,
  calculateScope3Cotton,
  getSingleIntensities,
  getTotalIntensities,
);
