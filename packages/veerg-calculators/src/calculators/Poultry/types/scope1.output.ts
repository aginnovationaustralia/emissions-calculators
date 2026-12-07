import { Scope1TotalsSchema } from '@/calculators/types/scope1.output';
import { LULUCFInScope1OutputSchema } from '@/modules/lulucf/output';
import { outputKey } from '@/tools/zod';
import { OUTPUTDESCRIPTIONS } from '@/types/descriptions.schema';
import { deprecated } from '@/types/schemas';
import { z } from 'zod';

/**
 * A combined manure N2O key, kept for backwards compatibility now that it's split into MMS and
 * pasture keys. Being deprecated keeps it out of the scope 1 totals (see `deprecatedKeys`), so
 * its emissions aren't counted twice.
 */
export const combinedManureN2OKey = (
  description: string,
  mms: string,
  pasture: string,
) =>
  outputKey(description).meta(
    deprecated(
      description,
      `The sum of ${mms} and ${pasture}, which report the two parts separately. Not included in the scope 1 totals`,
    ),
  );

export const PoultryScope1OutputSchema = Scope1TotalsSchema.safeExtend({
  manureManagementCH4: outputKey(OUTPUTDESCRIPTIONS.manureManagementCH4),
  manureMMSDirectN2O: outputKey(OUTPUTDESCRIPTIONS.manureMMSDirectN2O),
  manurePastureDirectN2O: outputKey(OUTPUTDESCRIPTIONS.manurePastureDirectN2O),
  manureMMSAtmosphericDepositionN2O: outputKey(
    OUTPUTDESCRIPTIONS.manureMMSAtmosphericDepositionN2O,
  ),
  manurePastureAtmosphericDepositionN2O: outputKey(
    OUTPUTDESCRIPTIONS.manurePastureAtmosphericDepositionN2O,
  ),
  manureMMSLeachingRunoffN2O: outputKey(
    OUTPUTDESCRIPTIONS.manureMMSLeachingRunoffN2O,
  ),
  manurePastureLeachingRunoffN2O: outputKey(
    OUTPUTDESCRIPTIONS.manurePastureLeachingRunoffN2O,
  ),
  manureDirectN2O: combinedManureN2OKey(
    OUTPUTDESCRIPTIONS.manureDirectN2O,
    'manureMMSDirectN2O',
    'manurePastureDirectN2O',
  ),
  manureAtmosphericDepositionN2O: combinedManureN2OKey(
    OUTPUTDESCRIPTIONS.manureAtmosphericDepositionN2O,
    'manureMMSAtmosphericDepositionN2O',
    'manurePastureAtmosphericDepositionN2O',
  ),
  manureLeachingRunoffN2O: combinedManureN2OKey(
    OUTPUTDESCRIPTIONS.manureLeachingRunoffN2O,
    'manureMMSLeachingRunoffN2O',
    'manurePastureLeachingRunoffN2O',
  ),
  fuelTransportCO2: outputKey(OUTPUTDESCRIPTIONS.transportFuelCO2),
  fuelTransportCH4: outputKey(OUTPUTDESCRIPTIONS.transportFuelCH4),
  fuelTransportN2O: outputKey(OUTPUTDESCRIPTIONS.transportFuelN2O),
  fuelStationaryCO2: outputKey(OUTPUTDESCRIPTIONS.stationaryFuelCO2),
  fuelStationaryCH4: outputKey(OUTPUTDESCRIPTIONS.stationaryFuelCH4),
  fuelStationaryN2O: outputKey(OUTPUTDESCRIPTIONS.stationaryFuelN2O),
  solidWasteCO2: outputKey(OUTPUTDESCRIPTIONS.solidWasteCO2),
  solidWasteCH4: outputKey(OUTPUTDESCRIPTIONS.solidWasteCH4),
  solidWasteN2O: outputKey(OUTPUTDESCRIPTIONS.solidWasteN2O),
}).meta({ id: 'PoultryScope1Output', description: OUTPUTDESCRIPTIONS.scope1 });

export type PoultryScope1Output = z.infer<typeof PoultryScope1OutputSchema>;

export const PoultryScope1OutputSchemaPlusLULUCF =
  PoultryScope1OutputSchema.extend(LULUCFInScope1OutputSchema.shape).meta({
    id: 'PoultryScope1OutputPlusLULUCF',
    description: OUTPUTDESCRIPTIONS.scope1,
  });

export type PoultryScope1OutputPlusLULUCF = z.infer<
  typeof PoultryScope1OutputSchemaPlusLULUCF
>;
