import { ExecutionContext } from '@/calculators/executionContext';
import { isPerennialWoodyCropContainerFull } from '@/constants/enums';
import { selectConstant } from '@/tools/constants';
import { Container, num } from '@/tools/containers';
import { captureMethod1Or2Value } from '@/tools/multi';
import {
  oneYear,
  zeroArea,
  zeroCH4,
  zeroCO2,
  zeroMassCarbon,
  zeroMassPerYearCO2,
  zeroN2O,
} from '@/tools/sentinels';
import { sum } from '@/tools/sum';
import { Mass, MassPerAreaPerYear, Years } from '@/tools/units';
import { ConstantsForLULUCF } from './constants';
import { LULUCFParentInputTransformed } from './input';
import { PerennialCropPlantingInputTransformed } from './perennial-crop-planting-input';
import {
  isPerennialCropCalculationMethod1,
  isPerennialCropCalculationMethod2StemDensity,
  PerennialCropInputTransformed,
} from './perennial-crops-input';

const getPlantingsLessThanYears = (
  plantings: PerennialCropPlantingInputTransformed[],
  yearsLimit: Container<Years>,
) => {
  return plantings.filter((planting) =>
    planting.yearsSincePlanting.unit.store.value.lte(
      yearsLimit.unit.store.value,
    ),
  );
};

const getBiomassAccumulationRateBARcMethod2 = (
  crop: PerennialCropInputTransformed,
  BARcDefault: Container<MassPerAreaPerYear<'Carbon'>>,
  constants: ConstantsForLULUCF,
) => {
  if (isPerennialCropCalculationMethod1(crop)) {
    return undefined;
  }

  if (isPerennialCropCalculationMethod2StemDensity(crop)) {
    const defaultStemDensity = selectConstant(
      constants.LULUCF,
      'WOODY_PERENNIAL_CROPS_FULL',
      crop.cropType,
      'STEM_DENSITY',
    );
    return BARcDefault.multiply(
      crop.actualStemDensityPerHectare.divide(defaultStemDensity),
    )
      .named('BARc')
      .reference('16.6.1.2 (1)');
  }

  const {
    cropType,
    biomassAtMaturityTonnesPerHectare: method2BiomassAtMaturity,
  } = crop;

  const Mc = selectConstant(
    constants.LULUCF,
    'WOODY_PERENNIAL_CROPS_FULL',
    cropType,
    'Mc',
  );

  return method2BiomassAtMaturity
    .divide(Mc)
    .named('BARc')
    .reference('16.6.1.2 (2)');
};

/* Calculates the biomass accumulation rate (BARc) for a perennial crop. This is only necessary for the crop types with a known stem density,
simpler crop types can only use their default BARc value
*/
const getBiomassAccumulationRateBARcForRemovals = (
  crop: PerennialCropInputTransformed,
  constants: ConstantsForLULUCF,
) => {
  const BARcDefault = isPerennialWoodyCropContainerFull(crop.cropType)
    ? selectConstant(
        constants.LULUCF,
        'WOODY_PERENNIAL_CROPS_FULL',
        crop.cropType,
        'BARc',
      )
    : selectConstant(
        constants.LULUCF,
        'WOODY_PERENNIAL_CROPS_PARTIAL',
        crop.cropType,
        'BARc',
      );

  return captureMethod1Or2Value(
    BARcDefault,
    getBiomassAccumulationRateBARcMethod2(crop, BARcDefault, constants),
  );
};

export const calculate_16_6_1_1_RemovalsFromPerennialCrops = (
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const { constants } = context;
  /*
    RLU,c = Cg,CO2 * BARc * SUM(Ac,t)
    */

  const CgCO2 = selectConstant(constants.COMMON, 'ELEMENTAL_TO_MOLECULAR_CO2');

  const perennialCrops = input.landUse?.perennialCrops;

  if (perennialCrops === undefined) {
    return zeroCO2.named('RLU,c');
  }

  const annualCropRemovals = perennialCrops.map((crop) => {
    const BARc = getBiomassAccumulationRateBARcForRemovals(crop, constants);

    const Mc = isPerennialWoodyCropContainerFull(crop.cropType)
      ? selectConstant(
          constants.LULUCF,
          'WOODY_PERENNIAL_CROPS_FULL',
          crop.cropType,
          'Mc',
        )
      : selectConstant(
          constants.LULUCF,
          'WOODY_PERENNIAL_CROPS_PARTIAL',
          crop.cropType,
          'Mc',
        );

    const plantingsToInclude = getPlantingsLessThanYears(
      crop.plantings,
      Mc,
    ).map((planting) => planting.areaPlantedHectares);

    return BARc.multiply(sum(plantingsToInclude, zeroArea))
      .multiply(CgCO2)
      .named(`RLU,c (${crop.cropType.unit})`)
      .reference('16.6.1.1 (1)');
  });

  /* NOTE: The equation calculates the sum of areas removing carbon per year. For a final result,
  we want to take a year of all removals */
  return sum(annualCropRemovals, zeroMassPerYearCO2)
    .multiply(oneYear)
    .multiply(num(-1))
    .named('RLU,c (all)');
};

const calculateCarbonFromClearingsMethod2 = (
  crop: PerennialCropInputTransformed,
  constants: ConstantsForLULUCF,
) => {
  if (isPerennialCropCalculationMethod1(crop)) {
    return undefined;
  }

  if (isPerennialCropCalculationMethod2StemDensity(crop)) {
    return crop.clearings.map((clearing) => {
      const BARc = getBiomassAccumulationRateBARcForRemovals(crop, constants);
      return BARc.multiply(clearing.areaClearedHectares)
        .multiply(clearing.method2AgeAtClearingYears)
        .reference('16.6.1.4 (1)');
    });
  }
  return crop.clearings.map((clearing) =>
    crop.biomassAtMaturityTonnesPerHectare.multiply(
      clearing.areaClearedHectares,
    ),
  );
};

export const calculate_16_6_1_3_EmissionsFromPerennialCrops = (
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  /*
  ELU,c = Cg,CO2 * BAMc * ACc
  */
  const { constants } = context;

  const perennialCrops = input.landUse?.perennialCrops;

  if (perennialCrops === undefined) {
    return zeroCO2.named('ELU,c (all)');
  }

  const CgCO2 = selectConstant(constants.COMMON, 'ELEMENTAL_TO_MOLECULAR_CO2');

  const clearingsForCropRecords = perennialCrops.flatMap((crop) => {
    const { cropType } = crop;
    const BAMcDefault = isPerennialWoodyCropContainerFull(cropType)
      ? selectConstant(
          constants.LULUCF,
          'WOODY_PERENNIAL_CROPS_FULL',
          cropType,
          'BAMc',
        )
      : selectConstant(
          constants.LULUCF,
          'WOODY_PERENNIAL_CROPS_PARTIAL',
          cropType,
          'BAMc',
        );

    const carbonFromClearingsMethod1 = sum(
      crop.clearings.map((clearing) =>
        BAMcDefault.multiply(clearing.areaClearedHectares).named('BAMc'),
      ),
      zeroMassCarbon,
    );

    const carbonRecordsMethod2 = calculateCarbonFromClearingsMethod2(
      crop,
      constants,
    );

    return captureMethod1Or2Value(
      carbonFromClearingsMethod1,
      carbonRecordsMethod2
        ? sum(carbonRecordsMethod2, zeroMassCarbon)
        : undefined,
    ).named('ELU,c (crop)');
  });

  return sum(clearingsForCropRecords, zeroMassCarbon)
    .multiply(CgCO2)
    .named('ELU,c (all)')
    .reference('16.6.1.3 (1)');
};

const yearsToMaturity = (
  crop: PerennialCropInputTransformed,
  constants: ConstantsForLULUCF,
) =>
  isPerennialWoodyCropContainerFull(crop.cropType)
    ? selectConstant(
        constants.LULUCF,
        'WOODY_PERENNIAL_CROPS_FULL',
        crop.cropType,
        'Mc',
      )
    : selectConstant(
        constants.LULUCF,
        'WOODY_PERENNIAL_CROPS_PARTIAL',
        crop.cropType,
        'Mc',
      );

/**
 * Perennial woody crops allocated to products for intensities (CRF 10.3, perennial woody crops)
 *
 * The woody carbon stock of a hectare of crop c in each year t of its rotation is
 * S(t) = BARc * min(t, mc), the same growth as 16.6.1.1. Over one full rotation of R years the
 * crop removes Cg,CO2 * S(R) per hectare as it grows, and clearing at the end of the rotation emits
 * the same stock, plus any emissions from burning the cleared material. The net over the rotation
 * is averaged over its R years and allocated to the crop each year, for the crop's whole area.
 *
 * The removals and the clearing emissions of a full rotation balance, so the CO2 allocated each
 * year is zero; the burning emissions are spread evenly over the rotation.
 */
export const calculatePerennialCropsForIntensities = (
  input: LULUCFParentInputTransformed,
  context: ExecutionContext<ConstantsForLULUCF>,
) => {
  const { constants } = context;
  const perennialCrops = input.landUse?.perennialCrops ?? [];
  const CgCO2 = selectConstant(constants.COMMON, 'ELEMENTAL_TO_MOLECULAR_CO2');

  const records = perennialCrops.map((crop) => {
    const label = crop.cropType.unit;
    const R = crop.rotationLengthYears;
    const mc = yearsToMaturity(crop, constants);
    const yearsGrowing = R.unit.store.value.lt(mc.unit.store.value) ? R : mc;

    const BARc = getBiomassAccumulationRateBARcForRemovals(crop, constants);
    const area = sum(
      crop.plantings.map((planting) => planting.areaPlantedHectares),
      zeroArea,
    ).named(`Ac (${label})`);

    const stockAtClearing = BARc.multiply(yearsGrowing)
      .named(`S(R) (${label})`)
      .reference('CRF 10.3');

    const removalsOverRotation = stockAtClearing
      .multiply(area)
      .multiply(CgCO2)
      .multiply(num(-1))
      .attach({ intermediate: true, name: `Rotation removals (${label})` });
    const clearingOverRotation = stockAtClearing
      .multiply(area)
      .multiply(CgCO2)
      .attach({ intermediate: true, name: `Rotation clearing (${label})` });

    // One year's share of the rotation, 1 / R
    const shareOfRotation = oneYear
      .divide(R)
      .attach({ intermediate: true, name: `1 / R (${label})` });
    const perYearOfRotation = <G extends 'CO2' | 'CH4' | 'N2O'>(
      total: Container<Mass<G>>,
    ): Container<Mass<G>> => total.multiply(shareOfRotation);

    const burn = crop.endOfRotationBurn;

    return {
      CO2: perYearOfRotation(removalsOverRotation.plus(clearingOverRotation)),
      CH4: burn
        ? perYearOfRotation(
            burn.massCH4TonnesPerHectare
              .multiply(area)
              .attach({ intermediate: true, name: `Rotation burn CH4 (${label})` }),
          )
        : zeroCH4,
      N2O: burn
        ? perYearOfRotation(
            burn.massN2OTonnesPerHectare
              .multiply(area)
              .attach({ intermediate: true, name: `Rotation burn N2O (${label})` }),
          )
        : zeroN2O,
    };
  });

  return {
    perennialWoodyCropsRotationCO2: sum(
      records.map((r) => r.CO2),
      zeroCO2,
    ).reference('CRF 10.3'),
    perennialWoodyCropsRotationBurningCH4: sum(
      records.map((r) => r.CH4),
      zeroCH4,
    ).reference('CRF 10.3'),
    perennialWoodyCropsRotationBurningN2O: sum(
      records.map((r) => r.N2O),
      zeroN2O,
    ).reference('CRF 10.3'),
  };
};
