import {
  calculateLULUCF,
  LULUCFResult,
  serialiseLULUCF,
  sumLULUCF,
  totalLULUCF,
} from '@/modules/lulucf/calculate';
import { calculate10SolidWasteEmissions } from '@/modules/scope1/10-solid-waste';
import {
  calculate51InorganicFertiliser,
  calculate52OrganicFertiliser,
} from '@/modules/scope1/5-fertiliser';
import {
  calculate81TransportFuel,
  calculate82StationaryFuel,
} from '@/modules/scope1/8-fuel-use';
import { calculateElectricityScope2 } from '@/modules/scope2/14-electricity';
import { calculateScope3EmissionsFromFuel } from '@/modules/scope3/15.10-fuel';
import { calculateElectricityScope3 } from '@/modules/scope3/15.11-electricity';
import { calculateScope3SolidWasteEmissions } from '@/modules/scope3/15.12-waste';
import { calculateScope3Fertiliser } from '@/modules/scope3/15.4-fertiliser';
import { calculateScope3Agrichemicals } from '@/modules/scope3/15.5-agrichemicals';
import { calculateScope3ServicesForActivity } from '@/modules/scope3/15.7-services';
import { calculateOtherPurchasedGoodsAndServicesEmissions } from '@/modules/scope3/15.9-other-purchases';
import { IntermediateScope1, mergeScopeOutputs } from '@/tools/calculators';
import { Container } from '@/tools/containers';
import {
  buildCalculatorLedger,
  CalculatorLedger,
  exposeTonnesCO2e,
  GasContainer,
  serialiseCalculatorLedger,
} from '@/tools/ledger';
import { Mass } from '@/tools/units';
import { calculateScope2 } from '../common/calculator';
import { ExecutionContext } from '../executionContext';
import { ConstantsForForestryCalculator } from './constants';
import {
  ForestryInputTransformed,
  ForestryOutputSchema,
  ForestryScope1Output,
} from './types';
import { ForestryPlantationInputTransformed } from './types/plantation.input';

/*
  Module mapping
  Direct GHG emissions (Scope 1)

  Fertiliser Use 5.1 - 5.2
  Transport Fuel 8.1
  Stationary Fuel 8.2
  Solid Waste Treatment 10.1
*/
const calculateScope1Forestry = (
  plantation: ForestryPlantationInputTransformed,
  context: ExecutionContext<ConstantsForForestryCalculator>,
): IntermediateScope1<ForestryScope1Output> => {
  // 5.1 Inorganic and urea fertiliser application
  const { inorganicFertiliserN2O, inorganicFertiliserCO2 } =
    calculate51InorganicFertiliser(plantation, context);
  // 5.2 Organic fertiliser application
  const organicFertiliserN2O = calculate52OrganicFertiliser(
    plantation,
    context,
  );

  // Transport Fuel 8.1
  const { fuelTransportCO2, fuelTransportCH4, fuelTransportN2O } =
    calculate81TransportFuel(plantation, context);
  // Stationary Fuel 8.2
  const { fuelStationaryCO2, fuelStationaryCH4, fuelStationaryN2O } =
    calculate82StationaryFuel(plantation, context);
  // Solid Waste Treatment 10.1
  const { solidWasteCO2, solidWasteCH4, solidWasteN2O } =
    calculate10SolidWasteEmissions(plantation, context);

  return {
    fuelTransportCO2,
    fuelTransportCH4,
    fuelTransportN2O,
    fuelStationaryCO2,
    fuelStationaryCH4,
    fuelStationaryN2O,
    inorganicFertiliserN2O,
    inorganicFertiliserCO2,
    organicFertiliserN2O,
    solidWasteCO2,
    solidWasteCH4,
    solidWasteN2O,
  };
};

/*
  Module Map
  Indirect GHG emissions (Scope 3)

  Purchased Fertiliser 15.4
  Purchased Agrichemicals 15.5
  Purchased Services/Contractors 15.7
  Other Purchased Goods and Services 15.9
  Upstream Emissions from Fuel 15.10
  Upstream Emissions of Purchased Electricity 15.11
  Management of Waste 15.12
*/
const calculateScope3Forestry = (
  plantation: ForestryPlantationInputTransformed,
  enterpriseScope3Electricity: Container<Mass<'CO2e'>>,
  context: ExecutionContext<ConstantsForForestryCalculator>,
) => {
  // Purchased Fertiliser 15.4
  const fertiliser = calculateScope3Fertiliser(plantation, context);

  // Purchased Agrichemicals 15.5
  const agrichemicals = calculateScope3Agrichemicals(plantation, context);

  // Purchased Services/Contractors 15.7
  const services = calculateScope3ServicesForActivity(plantation, context);

  // Other Purchased Goods and Services 15.9
  const otherPurchasedGoodsAndServices =
    calculateOtherPurchasedGoodsAndServicesEmissions(plantation, context);

  // Upstream Emissions from Fuel 15.10
  const fuel = calculateScope3EmissionsFromFuel(plantation, context);

  // Upstream emissions of Purchased Electricity 15.11
  const electricity = enterpriseScope3Electricity.multiply(
    plantation.electricityAllocation,
  );

  // Management of Waste 15.12
  const solidWaste = calculateScope3SolidWasteEmissions(plantation, context);

  return {
    fertiliser,
    agrichemicals,
    electricity,
    fuel,
    services,
    solidWaste,
    otherPurchasedGoodsAndServices,
  };
};

const calculatorName = 'forestry';

/** Serialises a ledger with its LULUCF reported alongside, and included in the net total */
const serialiseWithLULUCF = <
  E1 extends Record<string, GasContainer>,
  E2 extends Record<string, GasContainer>,
  E3 extends Record<string, GasContainer>,
>(
  ledger: CalculatorLedger<E1, E2, E3>,
  lulucf: LULUCFResult,
) => {
  const lulucfTotals = totalLULUCF(lulucf);
  return {
    ...serialiseCalculatorLedger(ledger),
    lulucf: serialiseLULUCF(lulucf, lulucfTotals),
    net: {
      total: exposeTonnesCO2e(ledger.net.plus(lulucfTotals.emissions)),
    },
  };
};

export const calculateForestry = (
  input: ForestryInputTransformed,
  context: ExecutionContext<ConstantsForForestryCalculator>,
) => {
  const enterpriseScope2Electricity = calculateElectricityScope2(
    input.electricity,
    context,
  );
  const enterpriseScope3Electricity = calculateElectricityScope3(
    input.electricity,
    context,
  );
  const activities = input.plantations;
  const activityResults = activities.map((activity, ix) => {
    return {
      scope1: calculateScope1Forestry(activity, context),
      /*
       * Specific LULUCF chapters: 16.2.1.2, 16.2.1.7, 16.2.1.8
       * Additional lulucf chapters can also be triggered if the right activity types are supplied on the plantation
       */
      lulucf: calculateLULUCF(activity, context),
      scope2: calculateScope2(activity, enterpriseScope2Electricity),
      scope3: calculateScope3Forestry(
        activity,
        enterpriseScope3Electricity,
        context,
      ),
      meta: {
        id: activity.id || calculatorName + ix.toString(),
      },
    };
  });

  const merged = mergeScopeOutputs(activityResults, ForestryOutputSchema.shape);
  const enterprise = buildCalculatorLedger(merged);
  const lulucf = sumLULUCF(
    activityResults.map((activity) => activity.lulucf),
    calculateLULUCF({}, context),
  );

  return {
    ...serialiseWithLULUCF(enterprise, lulucf),
    intermediate: activityResults.map((activity) => ({
      id: activity.meta.id,
      ...serialiseWithLULUCF(buildCalculatorLedger(activity), activity.lulucf),
    })),
  };
};
