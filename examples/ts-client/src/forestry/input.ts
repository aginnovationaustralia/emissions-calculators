import {
  AgrichemicalInput,
  BurningInput,
  CarbonMassOfWoodProductsFromFullCAMInput,
  CarbonMassOfWoodProductsFromRecordsInput,
  FertiliserInputInorganicScope1Method1,
  FertiliserInputInorganicScope1Method2,
  ForestryInput,
  ForestryPlantationInput,
  FuelInput,
  InorganicFertiliserComponentInput,
  InorganicFertiliserInputScope3Method1,
  InorganicFertiliserScope1Method2Input,
  InorganicFertilisersScope1Method1Input,
  InorganicFertilisersScope1Method2Input,
  LocationBasedElectricityInputs,
  LULUCFInput,
  MarketBasedElectricityInputs,
  OrganicFertiliserInput,
  OrganicFertilisersInput,
  OrganicFertiliserUntracedInput,
  OtherPurchasedGoodOrServiceInput,
  PerennialCropClearingMethod1Input,
  PerennialCropClearingMethod2Input,
  PerennialCropFullMethod2StemDensityInput,
  PerennialCropMethod1Input,
  PerennialCropPlantingInput,
  PlantationForestryInput,
  QualityTable,
  ServicesFuelInput,
  SolidWasteAnaerobicDigestionMethod2Input,
  SolidWasteAnaerobicDigestionScope3Input,
  SolidWasteCompostingMethod2Input,
  SolidWasteCompostingScope3Input,
  SolidWasteIncinerationMethod2Input,
  SolidWasteIncinerationScope3Input,
  SolidWasteInput,
  SolidWasteLandfillWithGasRecoveryScope3Input,
  SolidWasteLandfillWithoutGasRecoveryScope3Input,
  SolidWasteMethod1Input,
  SolidWasteMethod2Input,
  SolidWasteScope3Input,
  SolidWasteUnmanagedBurialMethod2Input,
  SolidWasteUnmanagedDeepMethod2Input,
  SolidWasteUnmanagedShallowMethod2Input,
  StationaryFuelInput,
  TransportFuelInput,
} from '@aginnovationaustralia/veerg-calculators/forestry';

// These examples build two ForestryInput objects with one entry in every array:
//
// - `forestryInputDataMethod1` uses only method 1 inputs. Every optional method 2 key is
//   left out, and wherever there is a choice of method the method 1 alternative is used.
//   (The land use carbon mass inputs are required, and are always method 2.)
// - `forestryInputDataMethod2` uses method 2 inputs wherever they are available, and
//   populates every optional key.
//
// Rather than one large literal, each nested piece is declared as its own explicitly
// typed variable and then composed into the final inputs at the end. Pieces that don't
// differ by method are shared between the two inputs.

const quality: QualityTable = {
  Temporal: '5',
  Spatial: '4',
  SampleSize: '3',
  Scope3: '2',
};

// -------- Electricity --------

const electricityMethod1: LocationBasedElectricityInputs = {
  method: 'location',
  electricityPurchasedKilowattHours: { value: 20000, quality },
  region: 'TAS',
};

const electricityMethod2: MarketBasedElectricityInputs = {
  method: 'market',
  electricityPurchasedKilowattHours: { value: 20000, quality },
  // RECs are in MWh
  recsSurrenderedMegawattHours: { value: 5 },
  recsOnsiteMegawattHours: { value: 2 },
  region: 'TAS',
};

// -------- Fuel and services --------

const transportFuel: TransportFuelInput = {
  vehicleType: 'Off-road Agriculture and forestry equipment',
  fuelType: 'Diesel',
  amountKilolitres: { value: 40, quality },
};

const stationaryFuel: StationaryFuelInput = {
  fuelClass: 'Liquid fuels',
  fuelType: 'Automotive gasoline/petrol',
  amountKilolitres: { value: 2 },
};

const fuel: FuelInput = {
  transport: [transportFuel],
  stationary: [stationaryFuel],
};

const services: ServicesFuelInput = {
  fuel,
};

// -------- Purchases --------

const otherPurchasedGoodOrService: OtherPurchasedGoodOrServiceInput = {
  quantity: { value: 10 },
  emissionFactor: { value: 1.5 },
};

// -------- Agrichemicals --------

const chemicalMethod1: AgrichemicalInput = {
  type: 'Glyphosate',
  amountKilograms: { value: 200 },
};

const chemicalMethod2: AgrichemicalInput = {
  ...chemicalMethod1,
  method2EmissionFactor: { value: 10 },
};

// -------- Solid waste --------

const solidWasteTreatedOnsiteMethod1: SolidWasteMethod1Input = {
  method: '1',
  unmanagedBurialTonnes: { value: 2 },
  unmanagedDeepTonnes: { value: 1 },
  unmanagedShallowTonnes: { value: 3 },
  compostingTonnes: { value: 4 },
  anaerobicDigestionTonnes: { value: 5 },
  incinerationTonnes: { value: 1 },
};

const solidWasteUnmanagedBurial: SolidWasteUnmanagedBurialMethod2Input = {
  wasteType: 'Food waste',
  massWasteTonnes: { value: 2 },
};

const solidWasteUnmanagedDeep: SolidWasteUnmanagedDeepMethod2Input = {
  wasteType: 'Wood products (at end of life)',
  massWasteTonnes: { value: 1 },
};

const solidWasteUnmanagedShallow: SolidWasteUnmanagedShallowMethod2Input = {
  wasteType: 'Sludge',
  volumeWasteCubicMetres: { value: 3 },
};

const solidWasteOnsiteComposting: SolidWasteCompostingMethod2Input = {
  wasteType: 'Green waste',
  massWasteTonnes: { value: 4 },
};

const solidWasteOnsiteAnaerobicDigestion: SolidWasteAnaerobicDigestionMethod2Input =
  {
    wasteType: 'Food waste',
    massWasteTonnes: { value: 5 },
  };

const solidWasteOnsiteIncineration: SolidWasteIncinerationMethod2Input = {
  wasteType: 'Wood products (at time of harvest)',
  massWasteTonnes: { value: 1 },
};

const solidWasteTreatedOnsiteMethod2: SolidWasteMethod2Input = {
  method: '2',
  unmanagedBurial: [solidWasteUnmanagedBurial],
  unmanagedDeep: [solidWasteUnmanagedDeep],
  unmanagedShallow: [solidWasteUnmanagedShallow],
  composting: [solidWasteOnsiteComposting],
  anaerobicDigestion: [solidWasteOnsiteAnaerobicDigestion],
  incineration: [solidWasteOnsiteIncineration],
};

const solidWasteLandfillWithoutGasRecovery: SolidWasteLandfillWithoutGasRecoveryScope3Input =
  {
    wasteType: 'Municipal solid waste',
    massWasteTonnes: { value: 10 },
  };

const solidWasteLandfillWithGasRecovery: SolidWasteLandfillWithGasRecoveryScope3Input =
  {
    wasteType: 'Commercial and industrial waste',
    volumeWasteCubicMetres: { value: 20 },
  };

const solidWasteOffsiteIncineration: SolidWasteIncinerationScope3Input = {
  wasteType: 'Textiles',
  massWasteTonnes: { value: 1 },
};

const solidWasteOffsiteComposting: SolidWasteCompostingScope3Input = {
  wasteType: 'Green waste',
  massWasteTonnes: { value: 2 },
};

const solidWasteOffsiteAnaerobicDigestion: SolidWasteAnaerobicDigestionScope3Input =
  {
    wasteType: 'Food waste',
    massWasteTonnes: { value: 3 },
  };

const solidWasteTreatedOffsite: SolidWasteScope3Input = {
  landfillWithoutGasRecovery: [solidWasteLandfillWithoutGasRecovery],
  landfillWithGasRecovery: [solidWasteLandfillWithGasRecovery],
  incineration: [solidWasteOffsiteIncineration],
  composting: [solidWasteOffsiteComposting],
  anaerobicDigestion: [solidWasteOffsiteAnaerobicDigestion],
};

const wasteMethod1: SolidWasteInput = {
  treatedOnsite: solidWasteTreatedOnsiteMethod1,
  treatedOffsite: solidWasteTreatedOffsite,
};

const wasteMethod2: SolidWasteInput = {
  treatedOnsite: solidWasteTreatedOnsiteMethod2,
  treatedOffsite: solidWasteTreatedOffsite,
};

// -------- Fertiliser --------

const inorganicFertiliserComponent: InorganicFertiliserComponentInput = {
  componentType: 'Urea',
  componentOrigin: 'China',
  fractionOfFertiliser: { value: 1 },
};

const inorganicFertiliserMethod1: InorganicFertiliserInputScope3Method1 = {
  calculationMethodScope3: '1',
  fertiliserType: 'Urea',
  massAppliedKilograms: { value: 5000 },
  massPurchasedKilograms: { value: 5000 },
  components: [inorganicFertiliserComponent],
};

const inorganicFertilisersMethod1: InorganicFertilisersScope1Method1Input = {
  calculationMethodScope1: '1',
  applications: [inorganicFertiliserMethod1],
};

const inorganicFertiliserMethod2: InorganicFertiliserScope1Method2Input = {
  calculationMethodScope3: '2',
  fertiliserType: 'Urea',

  massAppliedKilograms: { value: 5000 },
  massPurchasedKilograms: { value: 5000 },
  scope3EmissionFactor: { value: 2.5 },
  fractionNitrogen: { value: 0.46 },
};

const inorganicFertilisersMethod2: InorganicFertilisersScope1Method2Input = {
  calculationMethodScope1: '2',
  applications: [inorganicFertiliserMethod2],
  areaAppliedHectares: { value: 100 },
};

// The nitrogen fraction of untraced purchased manure is a method 1 input
const organicFertiliserOrigin: OrganicFertiliserUntracedInput = {
  origin: 'Untraced',
  organicFertiliserType: 'Poultry',
  massAppliedKilograms: { value: 2000 },
  fractionNitrogen: { value: 0.03 },
};

const organicFertiliser: OrganicFertiliserInput = {
  origin: organicFertiliserOrigin,
};

const organicFertilisers: OrganicFertilisersInput = {
  applications: [organicFertiliser],
};

const fertiliserMethod1: FertiliserInputInorganicScope1Method1 = {
  productionSystem: 'Non-irrigated crop (high rainfall)',
  inorganic: inorganicFertilisersMethod1,
  organic: organicFertilisers,
};

const fertiliserMethod2: FertiliserInputInorganicScope1Method2 = {
  productionSystem: 'Non-irrigated crop (high rainfall)',
  inorganic: inorganicFertilisersMethod2,
  organic: organicFertilisers,
};

// -------- Land use --------

const carbonMassOfWoodProductsMethod1: CarbonMassOfWoodProductsFromFullCAMInput =
  {
    calculationMethod: '1',
    carbonMassFromFullCAMTonnesPerHectare: { value: 2 },
  };

const carbonMassOfWoodProductsMethod2: CarbonMassOfWoodProductsFromRecordsInput =
  {
    calculationMethod: '2',
    carbonMassFromRecordsTonnesPerHectare: { value: 2.5 },
  };

// Carbon masses are in tonnes of carbon per hectare
const landUseChangeActivityMethod1: PlantationForestryInput = {
  type: 'plantationForestry',
  activityAreaHectares: { value: 500 },
  carbonMassInTreesCurrentYearTonnesPerHectare: { value: 104 },
  carbonMassInTreesPreviousYearTonnesPerHectare: { value: 100 },
  carbonMassInDebrisCurrentYearTonnesPerHectare: { value: 10.5 },
  carbonMassInDebrisPreviousYearTonnesPerHectare: { value: 10 },
  burns: [
    {
      date: '2025-06-01',
      fireType: 'plannedBurn',
      areaBurntHectares: { value: 2 },
      massCH4TonnesPerHectare: { value: 0.01 },
      massN2OTonnesPerHectare: { value: 0.001 },
    },
  ],
  carbonMassOfWoodProducts: carbonMassOfWoodProductsMethod1,
};

const landUseChangeActivityMethod2: PlantationForestryInput = {
  ...landUseChangeActivityMethod1,
  carbonMassOfWoodProducts: carbonMassOfWoodProductsMethod2,
};

const burning: BurningInput = {
  emissionsFromBurningLowRainfallZoneTonnes: { value: 1 },
  emissionsFromBurningHighRainfallZoneTonnes: { value: 2 },
  carbonStockChangeLowRainfallZoneTonnes: { value: 3 },
  carbonStockChangeHighRainfallZoneTonnes: { value: 4 },
};

const perennialCropPlanting: PerennialCropPlantingInput = {
  areaPlantedHectares: { value: 5 },
  yearsSincePlanting: { value: 3 },
};

const perennialCropClearingMethod1: PerennialCropClearingMethod1Input = {
  areaClearedHectares: { value: 1 },
};

const perennialCropClearingMethod2: PerennialCropClearingMethod2Input = {
  areaClearedHectares: { value: 1 },
  method2AgeAtClearingYears: { value: 5 },
};

const perennialCropMethod1: PerennialCropMethod1Input = {
  calculationMethod: '1',
  cropType: 'Macadamias',
  plantings: [perennialCropPlanting],
  rotationLengthYears: { value: 25 },
  clearings: [perennialCropClearingMethod1],
};

const perennialCropMethod2: PerennialCropFullMethod2StemDensityInput = {
  calculationMethod: '2 (stem density)',
  cropType: 'Macadamias',
  actualStemDensityPerHectare: { value: 300 },
  biomassAtMaturityTonnesPerHectare: { value: 60 },
  plantings: [perennialCropPlanting],
  rotationLengthYears: { value: 25 },
  clearings: [perennialCropClearingMethod2],
};

const landUseMethod1: LULUCFInput = {
  reportingPeriodStartDate: '2025-01-01',
  activities: [landUseChangeActivityMethod1],
  burning: [burning],
  perennialCrops: [perennialCropMethod1],
};

const landUseMethod2: LULUCFInput = {
  reportingPeriodStartDate: '2025-01-01',
  activities: [landUseChangeActivityMethod2],
  burning: [burning],
  perennialCrops: [perennialCropMethod2],
};

// -------- Plantations --------

const plantationMethod1: ForestryPlantationInput = {
  id: 'forestry-plantation-method-1',
  electricityAllocation: { value: 1 },
  state: 'TAS',
  climateZone: 'Cool temperate moist',
  fuel,
  services,
  chemicals: [chemicalMethod1],
  otherPurchasedGoodsAndServices: [otherPurchasedGoodOrService],
  waste: wasteMethod1,
  fertiliser: fertiliserMethod1,
  landUse: landUseMethod1,
};

const plantationMethod2: ForestryPlantationInput = {
  ...plantationMethod1,
  id: 'forestry-plantation-method-2',
  chemicals: [chemicalMethod2],
  waste: wasteMethod2,
  fertiliser: fertiliserMethod2,
  landUse: landUseMethod2,
};

// -------- Combined inputs --------

export const forestryInputDataMethod1: ForestryInput = {
  electricity: electricityMethod1,
  plantations: [plantationMethod1],
};

export const forestryInputDataMethod2: ForestryInput = {
  electricity: electricityMethod2,
  plantations: [plantationMethod2],
};
