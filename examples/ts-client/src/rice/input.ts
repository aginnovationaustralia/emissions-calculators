import {
  AgrichemicalInput,
  BurningInput,
  CarbonMassOfWoodProductsFromFullCAMInput,
  CarbonMassOfWoodProductsFromRecordsInput,
  FarmForestryInput,
  FeedlotManureGroupInput,
  FeedlotManureGroupManureAllocationsInput,
  FeedlotManureInput,
  FuelInput,
  InorganicFertiliserComponentInput,
  InorganicFertiliserInputScope3Method1,
  InorganicFertiliserInputScope3Method2,
  InorganicFertilisersScope1Method1Input,
  LimeApplicationInput,
  LimeInput,
  LocationBasedElectricityInputs,
  LULUCFInput,
  MarketBasedElectricityInputs,
  OrganicFertiliserInput,
  OrganicFertilisersInput,
  OrganicFertiliserTracedInput,
  OtherPurchasedGoodOrServiceInput,
  PerennialCropClearingMethod1Input,
  PerennialCropClearingMethod2Input,
  PerennialCropFullMethod2StemDensityInput,
  PerennialCropMethod1Input,
  PerennialCropPlantingInput,
  QualityTable,
  RefrigerantInput,
  RiceCropActivityInput,
  RiceCropInput,
  RiceCropResiduesInput,
  RiceCultivationOrganicAmendmentInput,
  RiceFertiliserInput,
  RiceInput,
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
} from '@aginnovationaustralia/veerg-calculators/rice';

// These examples build two RiceInput objects with one entry in every array:
//
// - `riceInputDataMethod1` uses only method 1 inputs. Every optional method 2 key is
//   left out, and wherever there is a choice of method the method 1 alternative is used.
// - `riceInputDataMethod2` uses method 2 inputs wherever they are available, and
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
  electricityPurchasedKilowattHours: { value: 40000, quality },
  region: 'NSW',
};

const electricityMethod2: MarketBasedElectricityInputs = {
  method: 'market',
  electricityPurchasedKilowattHours: { value: 40000, quality },
  recsSurrenderedMegawattHours: { value: 10 },
  recsOnsiteMegawattHours: { value: 5 },
  region: 'NSW',
};

// -------- Crop and residues --------

const cropResiduesMethod1: RiceCropResiduesInput = {
  calculationMethod: '1',
};

const cropResiduesMethod2: RiceCropResiduesInput = {
  calculationMethod: '2',
  fractionCropResidueRemoved: { value: 0.3 },
};

const organicAmendment: RiceCultivationOrganicAmendmentInput = {
  type: 'Straw incorporated long (>30 days) before cultivation',
  rateOfApplicationTonnesPerHectare: { value: 5 },
};

// The rice calculator always uses the 'Rice' crop type, so it isn't provided.
const cropMethod1: RiceCropInput = {
  totalYieldKilograms: { value: 3000000, quality },
  fractionOfAnnualCropBurnt: { value: 0 },
  residues: cropResiduesMethod1,
  areaSownHectares: { value: 300 },
  preSeasonWaterRegimeType: 'Non flooded pre-season <180 days',
  waterRegimeType: 'Continuously flooded',
  cultivationPeriodDays: { value: 150 },
  organicAmendments: [organicAmendment],
};

const cropMethod2: RiceCropInput = {
  ...cropMethod1,
  residues: cropResiduesMethod2,
};

// -------- Agrichemicals and refrigerants --------

const chemicalMethod1: AgrichemicalInput = {
  type: 'Glyphosate',
  amountKilograms: { value: 400 },
};

const chemicalMethod2: AgrichemicalInput = {
  ...chemicalMethod1,
  method2EmissionFactor: { value: 10 },
};

const refrigerant: RefrigerantInput = {
  refrigerant: 'HFC-134a (R-134a)',
  chargeSizeKilograms: { value: 1.5 },
  refrigerationType: 'Heavy vehicle A/C',
};

// -------- Fuel and services --------

const transportFuel: TransportFuelInput = {
  vehicleType: 'Off-road Agriculture and forestry equipment',
  fuelType: 'Diesel',
  amountKilolitres: { value: 40 },
};

const stationaryFuel: StationaryFuelInput = {
  fuelClass: 'Liquid fuels',
  fuelType: 'Diesel oil',
  amountKilolitres: { value: 5 },
};

const fuel: FuelInput = {
  transport: [transportFuel],
  stationary: [stationaryFuel],
};

const services: ServicesFuelInput = {
  fuel,
};

// -------- Lime --------

const limeApplicationMethod1: LimeApplicationInput = {
  type: 'Limestone',
  massAppliedKilograms: { value: 100000 },
  limestoneFraction: { value: 0.9 },
};

const limeApplicationMethod2: LimeApplicationInput = {
  ...limeApplicationMethod1,
  method2Scope3EmissionFactor: { value: 0.05 },
};

const limeMethod1: LimeInput = {
  applications: [limeApplicationMethod1],
};

const limeMethod2: LimeInput = {
  applications: [limeApplicationMethod2],
};

// -------- Purchases --------

const otherPurchasedGoodOrService: OtherPurchasedGoodOrServiceInput = {
  quantity: { value: 10 },
  emissionFactor: { value: 1.5 },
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
  massAppliedKilograms: { value: 60000 },
  massPurchasedKilograms: { value: 60000 },
  components: [inorganicFertiliserComponent],
};

const inorganicFertilisersMethod1: InorganicFertilisersScope1Method1Input = {
  calculationMethodScope1: '1',
  applications: [inorganicFertiliserMethod1],
};

const inorganicFertiliserMethod2: InorganicFertiliserInputScope3Method2 = {
  calculationMethodScope3: '2',
  fertiliserType: 'Urea',
  massAppliedKilograms: { value: 60000 },
  massPurchasedKilograms: { value: 60000 },
  scope3EmissionFactor: { value: 2.5 },
  fractionNitrogen: { value: 0.46 },
};

// Only scope 1 method 1 is available for inorganic fertiliser, but scope 3 method 2 can
// still be used for each application.
const inorganicFertilisersMethod2: InorganicFertilisersScope1Method1Input = {
  calculationMethodScope1: '1',
  applications: [inorganicFertiliserMethod2],
};

const feedlotManureGroupManureAllocations: FeedlotManureGroupManureAllocationsInput =
  {
    solidStorage: { value: 0.5 },
    composting: { value: 0.3 },
    directApplication: { value: 0.2 },
  };

const feedlotManureGroupMethod1: FeedlotManureGroupInput = {
  head: { value: 500 },
  averageLengthOfStayDays: { value: 90 },
  manureAllocations: feedlotManureGroupManureAllocations,
};

const feedlotManureGroupMethod2: FeedlotManureGroupInput = {
  ...feedlotManureGroupMethod1,
  method2DailyDryMatterIntakeKilograms: { value: 10 },
  method2FractionCrudeProteinContent: { value: 0.14 },
  method2FractionNitrogenRetentionRate: { value: 0.1 },
};

const feedlotManureMethod1: FeedlotManureInput = {
  type: 'feedlot',
  groups: [feedlotManureGroupMethod1],
  fractionAppliedToSoils: { value: 0.5 },
};

const feedlotManureMethod2: FeedlotManureInput = {
  ...feedlotManureMethod1,
  groups: [feedlotManureGroupMethod2],
};

const organicFertiliserOriginMethod1: OrganicFertiliserTracedInput = {
  origin: 'Traced',
  details: feedlotManureMethod1,
};

const organicFertiliserOriginMethod2: OrganicFertiliserTracedInput = {
  origin: 'Traced',
  details: feedlotManureMethod2,
};

const organicFertiliserMethod1: OrganicFertiliserInput = {
  origin: organicFertiliserOriginMethod1,
};

const organicFertiliserMethod2: OrganicFertiliserInput = {
  origin: organicFertiliserOriginMethod2,
};

const organicFertilisersMethod1: OrganicFertilisersInput = {
  applications: [organicFertiliserMethod1],
};

const organicFertilisersMethod2: OrganicFertilisersInput = {
  applications: [organicFertiliserMethod2],
};

const fertiliserMethod1: RiceFertiliserInput = {
  productionSystem: 'Rice (continuous flooding)',
  inorganic: inorganicFertilisersMethod1,
  organic: organicFertilisersMethod1,
};

const fertiliserMethod2: RiceFertiliserInput = {
  productionSystem: 'Rice (continuous flooding)',
  inorganic: inorganicFertilisersMethod2,
  organic: organicFertilisersMethod2,
};

// -------- Crops --------

const riceCropMethod1: RiceCropActivityInput = {
  id: 'rice-crop-method-1',
  electricityAllocation: { value: 1 },
  state: 'NSW',
  climateZone: 'Warm temperate dry',
  isInLeachingZone: false,
  crop: cropMethod1,
  fertiliser: fertiliserMethod1,
  chemicals: [chemicalMethod1],
  refrigerants: [refrigerant],
  fuel,
  services,
  lime: limeMethod1,
  waste: wasteMethod1,
  otherPurchasedGoodsAndServices: [otherPurchasedGoodOrService],
};

const riceCropMethod2: RiceCropActivityInput = {
  ...riceCropMethod1,
  id: 'rice-crop-method-2',
  crop: cropMethod2,
  fertiliser: fertiliserMethod2,
  chemicals: [chemicalMethod2],
  lime: limeMethod2,
  waste: wasteMethod2,
};

// -------- Land use --------

const carbonMassOfWoodProductsMethod1: CarbonMassOfWoodProductsFromFullCAMInput =
  {
    calculationMethod: '1',
    carbonMassFromFullCAMTonnesPerHectare: { value: 1 },
  };

const carbonMassOfWoodProductsMethod2: CarbonMassOfWoodProductsFromRecordsInput =
  {
    calculationMethod: '2',
    carbonMassFromRecordsTonnesPerHectare: { value: 1.2 },
  };

const landUseChangeActivityMethod1: FarmForestryInput = {
  type: 'farmForestry',
  activityAreaHectares: { value: 10 },
  carbonMassInTreesCurrentYearTonnesPerHectare: { value: 102 },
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

const landUseChangeActivityMethod2: FarmForestryInput = {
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
  cropType: 'Almonds',
  plantings: [perennialCropPlanting],
  rotationLengthYears: { value: 25 },
  clearings: [perennialCropClearingMethod1],
};

const perennialCropMethod2: PerennialCropFullMethod2StemDensityInput = {
  calculationMethod: '2 (stem density)',
  cropType: 'Almonds',
  actualStemDensityPerHectare: { value: 300 },
  biomassAtMaturityTonnesPerHectare: { value: 50 },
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

// -------- Combined inputs --------

export const riceInputDataMethod1: RiceInput = {
  electricity: electricityMethod1,
  crops: [riceCropMethod1],
  landUse: landUseMethod1,
};

export const riceInputDataMethod2: RiceInput = {
  electricity: electricityMethod2,
  crops: [riceCropMethod2],
  landUse: landUseMethod2,
};
