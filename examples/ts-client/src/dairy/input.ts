import {
  AgrichemicalInput,
  BurningInput,
  CarbonMassOfWoodProductsFromFullCAMInput,
  CarbonMassOfWoodProductsFromRecordsInput,
  DairyClassesInput,
  DairyClassInput,
  DairyHerdInput,
  DairyInput,
  DairyManureAllocationsInput,
  DairyMatureSaleInput,
  DairyMilkSolidsInput,
  DairyMilkVolumeInput,
  DairyMMSAllocationInner,
  DairyPurchasedLivestockInput,
  DairyTimeSpentInLocationsInput,
  FarmForestryInput,
  FeedlotManureGroupInput,
  FeedlotManureGroupManureAllocationsInput,
  FeedlotManureInput,
  FertiliserInputInorganicScope1Method1,
  FertiliserInputInorganicScope1Method2,
  FuelInput,
  InorganicFertiliserComponentInput,
  InorganicFertiliserInputScope3Method1,
  InorganicFertiliserScope1Method2Input,
  InorganicFertilisersScope1Method1Input,
  InorganicFertilisersScope1Method2Input,
  LimeApplicationInput,
  LimeInput,
  LocationBasedElectricityInputs,
  LULUCFInput,
  MarketBasedElectricityInputs,
  OrganicFertiliserInput,
  OrganicFertilisersInput,
  OrganicFertiliserTracedInput,
  OtherPurchasedGoodOrServiceInput,
  PastureResidueInput,
  PastureResiduesInput,
  PerennialCropClearingMethod1Input,
  PerennialCropClearingMethod2Input,
  PerennialCropFullMethod2StemDensityInput,
  PerennialCropMethod1Input,
  PerennialCropPlantingInput,
  PurchasedFeedAustralianInput,
  PurchasedFeedMethod2Input,
  PurchasedMineralSupplementMethod1Input,
  PurchasedMineralSupplementMethod2Input,
  QualityTable,
  RefrigerantInput,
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
} from '@aginnovationaustralia/veerg-calculators/dairy';

// These examples build two DairyInput objects with one entry in every array:
//
// - `dairyInputDataMethod1` uses only method 1 inputs. Every optional method 2 key is left
//   out, and wherever there is a choice of method the method 1 alternative is used.
// - `dairyInputDataMethod2` uses method 2 inputs wherever they are available, and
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
  electricityPurchasedKilowattHours: { value: 60000, quality },
  region: 'VIC',
};

const electricityMethod2: MarketBasedElectricityInputs = {
  method: 'market',
  electricityPurchasedKilowattHours: { value: 60000, quality },
  recsSurrenderedMegawattHours: { value: 10 },
  recsOnsiteMegawattHours: { value: 5 },
  region: 'VIC',
};

// -------- Classes --------

const classMethod1: DairyClassInput = {
  head: { value: 200, quality },
};

const classMethod2: DairyClassInput = {
  ...classMethod1,
  method2LiveweightKilograms: { value: 550 },
  method2DailyLiveweightGainKilograms: { value: 0.2 },
  method2DurationDays: { value: 365 },
  method2FractionDryMatterDigestibility: { value: 0.7 },
  method2FractionCrudeProteinContent: { value: 0.18 },
};

const classesMethod1: DairyClassesInput = {
  milkingCows: classMethod1,
  heifersGt1: classMethod1,
  heifersLt1PreWeaned: classMethod1,
  heifersLt1Weaned: classMethod1,
  bullsGt1: classMethod1,
  bullsLt1PreWeaned: classMethod1,
  bullsLt1Weaned: classMethod1,
};

const classesMethod2: DairyClassesInput = {
  milkingCows: classMethod2,
  heifersGt1: classMethod2,
  heifersLt1PreWeaned: classMethod2,
  heifersLt1Weaned: classMethod2,
  bullsGt1: classMethod2,
  bullsLt1PreWeaned: classMethod2,
  bullsLt1Weaned: classMethod2,
};

// -------- Milk production --------

const milkProductionMethod1: DairyMilkVolumeInput = {
  litresPerHeadPerDay: { value: 25 },
};

const milkProductionMethod2: DairyMilkSolidsInput = {
  solidsKilogramsPerHeadPerDay: { value: 2 },
  method2PercentFatContent: { value: 4.2 },
  method2PercentProteinContent: { value: 3.4 },
};

// -------- Manure management --------

const mmsAllocation: DairyMMSAllocationInner = {
  anaerobicLagoon: { value: 0.4 },
  sumpDispersal: { value: 0.3 },
  drainToPaddock: { value: 0.2 },
  solidStorage: { value: 0.1 },
};

const manureAllocationsMethod1: DairyManureAllocationsInput = {
  milkingShedMMSAllocation: mmsAllocation,
  feedPadMMSAllocation: mmsAllocation,
  solidsSeparatedPreTreatment: true,
};

const manureAllocationsMethod2: DairyManureAllocationsInput = {
  milkingShedMMSAllocation: mmsAllocation,
  feedPadMMSAllocation: mmsAllocation,
  method2FractionSolidsSeparatedPreTreatment: { value: 0.1 },
};

const timeSpentInLocations: DairyTimeSpentInLocationsInput = {
  fractionTimeSpentOnPasture: { value: 0.8 },
  fractionTimeSpentOnFeedpad: { value: 0.1 },
  fractionTimeSpentOnMilkingShed: { value: 0.1 },
};

// -------- Fuel and services --------

const transportFuel: TransportFuelInput = {
  vehicleType: 'Cars and light commercial vehicles',
  fuelType: 'Diesel oil',
  amountKilolitres: { value: 10 },
};

const stationaryFuel: StationaryFuelInput = {
  fuelClass: 'Gaseous fuels',
  fuelType: 'Natural gas via pipeline',
  amountCubicMetres: { value: 5000 },
};

const fuel: FuelInput = {
  transport: [transportFuel],
  stationary: [stationaryFuel],
};

const services: ServicesFuelInput = {
  fuel,
};

// -------- Refrigerants --------

const refrigerant: RefrigerantInput = {
  refrigerant: 'HFC-134a (R-134a)',
  chargeSizeKilograms: { value: 2 },
  refrigerationType: 'Domestic refrigerators',
};

// -------- Lime --------

const limeApplicationMethod1: LimeApplicationInput = {
  type: 'Limestone',
  massAppliedKilograms: { value: 5000 },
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

// -------- Pasture residues --------

const pastureResiduesMethod1: PastureResiduesInput = {
  calculationMethod: '1',
};

const pastureResiduesMethod2: PastureResiduesInput = {
  calculationMethod: '2',
  averageYieldTonnesPerHectare: { value: 8 },
};

const pastureMethod1: PastureResidueInput = {
  type: 'Grass clover mixture',
  areaManagedHectares: { value: 300 },
  fractionOfAnnualCropBurnt: { value: 0 },
  residues: pastureResiduesMethod1,
};

const pastureMethod2: PastureResidueInput = {
  ...pastureMethod1,
  residues: pastureResiduesMethod2,
};

// -------- Purchases and sales --------

const purchasedLivestockMethod1: DairyPurchasedLivestockInput = {
  type: 'Dairy',
  headPurchased: { value: 20 },
  category: 'dairySpent',
  breed: 'Holstein-Friesian',
  class: 'heifersGt1',
};

const purchasedLivestockMethod2: DairyPurchasedLivestockInput = {
  type: 'Dairy',
  headPurchased: { value: 20 },
  method2EmissionFactor: { value: 5 },
  method2LiveweightKilograms: { value: 450 },
};

const livestockSale: DairyMatureSaleInput = {
  class: 'milkingCows',
  numberSold: { value: 30 },
  averageLiveweightKilograms: { value: 550 },
};

const purchasedFeedMethod1: PurchasedFeedAustralianInput = {
  type: 'Barley grain',
  region: 'Australia',
  amountTonnes: { value: 100 },
};

const purchasedFeedMethod2: PurchasedFeedMethod2Input = {
  amountTonnes: { value: 100 },
  method2EmissionFactor: { value: 0.3 },
};

const purchasedMineralSupplementMethod1: PurchasedMineralSupplementMethod1Input =
  {
    type: 'Lick block, mineral',
    amountTonnes: { value: 2 },
  };

const purchasedMineralSupplementMethod2: PurchasedMineralSupplementMethod2Input =
  {
    amountTonnes: { value: 2 },
    method2EmissionFactor: { value: 0.5 },
  };

const otherPurchasedGoodOrService: OtherPurchasedGoodOrServiceInput = {
  quantity: { value: 10 },
  emissionFactor: { value: 1.5 },
};

// -------- Agrichemicals --------

const chemicalMethod1: AgrichemicalInput = {
  type: 'Glyphosate',
  amountKilograms: { value: 50 },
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
  massAppliedKilograms: { value: 1000 },
  massPurchasedKilograms: { value: 1000 },
  components: [inorganicFertiliserComponent],
};

const inorganicFertilisersMethod1: InorganicFertilisersScope1Method1Input = {
  calculationMethodScope1: '1',
  applications: [inorganicFertiliserMethod1],
};

const inorganicFertiliserMethod2: InorganicFertiliserScope1Method2Input = {
  calculationMethodScope3: '2',
  fertiliserType: 'Urea',
  massAppliedKilograms: { value: 1000 },
  massPurchasedKilograms: { value: 1000 },
  scope3EmissionFactor: { value: 2.5 },
  fractionNitrogen: { value: 0.46 },
};

const inorganicFertilisersMethod2: InorganicFertilisersScope1Method2Input = {
  calculationMethodScope1: '2',
  areaAppliedHectares: { value: 20 },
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

const fertiliserMethod1: FertiliserInputInorganicScope1Method1 = {
  productionSystem: 'Irrigated pasture',
  inorganic: inorganicFertilisersMethod1,
  organic: organicFertilisersMethod1,
};

const fertiliserMethod2: FertiliserInputInorganicScope1Method2 = {
  productionSystem: 'Non-irrigated crop (high rainfall)',
  inorganic: inorganicFertilisersMethod2,
  organic: organicFertilisersMethod2,
};

// -------- Herds --------

const herdMethod1: DairyHerdInput = {
  id: 'dairy-herd-method-1',
  electricityAllocation: { value: 1 },
  classes: classesMethod1,
  milkProduction: milkProductionMethod1,
  breed: 'Holstein-Friesian',
  manureAllocations: manureAllocationsMethod1,
  system: 'Limited feedpad',
  isInLeachingZone: true,
  grazingSystem: 'Irrigated pasture',
  climateZone: 'Warm temperate moist',
  state: 'VIC',
  fertiliser: fertiliserMethod1,
  lime: limeMethod1,
  pasture: pastureMethod1,
  fuel,
  refrigerants: [refrigerant],
  waste: wasteMethod1,
  purchasedLivestock: [purchasedLivestockMethod1],
  purchasedFeed: [purchasedFeedMethod1],
  purchasedMineralSupplements: [purchasedMineralSupplementMethod1],
  chemicals: [chemicalMethod1],
  services,
  otherPurchasedGoodsAndServices: [otherPurchasedGoodOrService],
  livestockSales: [livestockSale],
};

const herdMethod2: DairyHerdInput = {
  id: 'dairy-herd-method-2',
  electricityAllocation: { value: 1 },
  classes: classesMethod2,
  milkProduction: milkProductionMethod2,
  breed: 'Holstein-Friesian',
  manureAllocations: manureAllocationsMethod2,
  method2TimeSpentInLocations: timeSpentInLocations,
  isInLeachingZone: true,
  method2MeanAnnualTemperature: '16',
  grazingSystem: 'Irrigated pasture',
  climateZone: 'Warm temperate moist',
  state: 'VIC',
  fertiliser: fertiliserMethod2,
  lime: limeMethod2,
  pasture: pastureMethod2,
  fuel,
  refrigerants: [refrigerant],
  waste: wasteMethod2,
  purchasedLivestock: [purchasedLivestockMethod2],
  purchasedFeed: [purchasedFeedMethod2],
  purchasedMineralSupplements: [purchasedMineralSupplementMethod2],
  chemicals: [chemicalMethod2],
  services,
  otherPurchasedGoodsAndServices: [otherPurchasedGoodOrService],
  livestockSales: [livestockSale],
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
  cropType: 'Apples',
  plantings: [perennialCropPlanting],
  rotationLengthYears: { value: 25 },
  clearings: [perennialCropClearingMethod1],
};

const perennialCropMethod2: PerennialCropFullMethod2StemDensityInput = {
  calculationMethod: '2 (stem density)',
  cropType: 'Apples',
  actualStemDensityPerHectare: { value: 400 },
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

export const dairyInputDataMethod1: DairyInput = {
  electricity: electricityMethod1,
  herds: [herdMethod1],
  landUse: landUseMethod1,
};

export const dairyInputDataMethod2: DairyInput = {
  electricity: electricityMethod2,
  herds: [herdMethod2],
  landUse: landUseMethod2,
};
