import {
  BeefInputSchema,
  CottonInputSchema,
  CroppingInputSchema,
  DairyInputSchema,
  FeedlotInputSchema,
  HorticultureInputSchema,
  OtherLivestockInputSchema,
  PigsInputSchema,
  PoultryInputSchema,
  RiceInputSchema,
  SheepInputSchema,
  SugarInputSchema,
  ViticultureInputSchema,
} from '@/browser';
import {
  AllModulesInputSchema,
  AllModulesOutputSchema,
} from '@/calculators/AllModules/types';
import { AquacultureInputSchema } from '@/calculators/Aquaculture/types/input';
import { AquacultureOutputSchema } from '@/calculators/Aquaculture/types/output';
import { BeefOutputSchema } from '@/calculators/Beef/types/output';
import {
  entriesFromObject,
  ObjectEntry,
  objectFromEntries,
} from '@/calculators/common/tools/object';
import { CottonOutputSchema } from '@/calculators/Cotton/types/output';
import { CroppingOutputSchema } from '@/calculators/Cropping/types/output';
import { DairyOutputSchema } from '@/calculators/Dairy/types/output';
import { packageVersion } from '@/calculators/execution/version';
import { FeedlotOutputSchema } from '@/calculators/Feedlot/types/output';
import { ForestryInputSchema } from '@/calculators/Forestry/types/input';
import { ForestryOutputSchema } from '@/calculators/Forestry/types/output';
import {
  GrainsInputSchema,
  GrainsOutputSchema,
} from '@/calculators/Grains/types';
import { HorticultureOutputSchema } from '@/calculators/Horticulture/types/output';
import { OtherLivestockOutputSchema } from '@/calculators/OtherLivestock/types/output';
import { PigsOutputSchema } from '@/calculators/Pigs/types/output';
import { PostProductionInputSchema } from '@/calculators/PostProduction/types/input';
import { PostProductionOutputSchema } from '@/calculators/PostProduction/types/output';
import { PoultryOutputSchema } from '@/calculators/Poultry/types/output';
import { RiceOutputSchema } from '@/calculators/Rice/types/output';
import { SheepOutputSchema } from '@/calculators/Sheep/types/output';
import { CalculatorNames } from '@/calculators/strings';
import { SugarOutputSchema } from '@/calculators/Sugar/types/output';
import { ViticultureOutputSchema } from '@/calculators/Viticulture/types/output';
import { WildCatchFisheriesInputSchema } from '@/calculators/WildCatchFisheries/types/input';
import { WildCatchFisheriesOutputSchema } from '@/calculators/WildCatchFisheries/types/output';
import { FullCAMInputsSchema, FullCAMResultsSchema } from '@/fullcam/input';

import * as z from 'zod';
import {
  createDocument,
  createSchema,
  type oas32,
  ZodOpenApiPathsObject,
} from 'zod-openapi';

// zod-openapi v6 bundles its own OpenAPI types. We generate OpenAPI 3.1 documents.
type OpenAPIObject = oas32.OpenAPIObject;

type Endpoint = {
  inputSchema: z.ZodType;
  outputSchema: z.ZodType;
  description: string;
  /** Render the response in 'input' mode, for endpoints that return data shaped as calculator input */
  outputIO?: 'input' | 'output';
};

const endpoints: Record<CalculatorNames | 'fullcam', Endpoint> = {
  'all-modules': {
    inputSchema: AllModulesInputSchema,
    outputSchema: AllModulesOutputSchema,
    description:
      'This calculator offers access to the full scope of the VEERG methodology in a single request. It is a useful building block and can support a wide range of use cases. The module maps in chapter 2 of VEERG provide a set of expected modules for specific industries, but require you to consider all other modules if they are material for your operation. This calculator allows that to happen',
  },
  aquaculture: {
    inputSchema: AquacultureInputSchema,
    outputSchema: AquacultureOutputSchema,
    description:
      'A dedicated calculator for aquaculture, based on the module map in VEERG 2.11, but then optimised so that inputs and options are relevant to aquaculture activities',
  },
  beef: {
    inputSchema: BeefInputSchema,
    outputSchema: BeefOutputSchema,
    description:
      'A dedicated calculator for beef pasture range and paddock, based on the module map in VEERG 2.2',
  },
  cotton: {
    inputSchema: CottonInputSchema,
    outputSchema: CottonOutputSchema,
    description:
      'A dedicated calculator for cotton, based on the module map for cropping in VEERG 2.3, but then optimised so that inputs and options are relevant to cotton activities',
  },
  cropping: {
    inputSchema: CroppingInputSchema,
    outputSchema: CroppingOutputSchema,
    description:
      'A dedicated calculator for cropping, based on the module map for cropping in VEERG 2.3. If there is a dedicated calculator for a specific crop type like rice and sugar, it is recommended you use that calculator instead',
  },
  dairy: {
    inputSchema: DairyInputSchema,
    outputSchema: DairyOutputSchema,
    description:
      'A dedicated calculator for dairy, based on the module map in VEERG 2.4',
  },
  feedlot: {
    inputSchema: FeedlotInputSchema,
    outputSchema: FeedlotOutputSchema,
    description:
      'A dedicated calculator for beef feedlot, based on the module map in VEERG 2.1',
  },
  forestry: {
    inputSchema: ForestryInputSchema,
    outputSchema: ForestryOutputSchema,
    description:
      'A dedicated calculator for forestry, based on the module map in VEERG 2.12',
  },
  fullcam: {
    inputSchema: FullCAMInputsSchema,
    outputSchema: FullCAMResultsSchema,
    outputIO: 'input',
    description:
      'This calculator makes it easier for a user to run a FullCAM simulation and access the results in a format ready to be submitted to the VEERG LULUCF modules in chapter 16. Many of these chapters require input values that can only be sourced from FullCAM results. This calculator allows you to submit a simplified description of your land use activities. These are submitted to the FullCAM API for you, and the key output values needed for VEERG are extracted for you. This approach is only suitable when land use activities are fairly simple. For more complex scenarios, users must use FullCAM themselves directly',
  },
  grains: {
    inputSchema: GrainsInputSchema,
    outputSchema: GrainsOutputSchema,
    description:
      'A dedicated calculator for grains, based on the module map for cropping in VEERG 2.3, but then optimised so that inputs and options are relevant to grains activities',
  },

  horticulture: {
    inputSchema: HorticultureInputSchema,
    outputSchema: HorticultureOutputSchema,
    description:
      'A dedicated calculator for horticulture, based on the module map in VEERG 2.9',
  },
  'other-livestock': {
    inputSchema: OtherLivestockInputSchema,
    outputSchema: OtherLivestockOutputSchema,
    description:
      'A dedicated calculator for other livestock, based on the module map in VEERG 2.8',
  },
  pigs: {
    inputSchema: PigsInputSchema,
    outputSchema: PigsOutputSchema,
    description:
      'A dedicated calculator for pigs, based on the module map in VEERG 2.7',
  },
  'post-production': {
    inputSchema: PostProductionInputSchema,
    outputSchema: PostProductionOutputSchema,
    description:
      'A dedicated calculator for post-production, based on the module map in VEERG 2.13',
  },
  poultry: {
    inputSchema: PoultryInputSchema,
    outputSchema: PoultryOutputSchema,
    description:
      'A dedicated calculator for poultry, based on the module map in VEERG 2.16',
  },
  rice: {
    inputSchema: RiceInputSchema,
    outputSchema: RiceOutputSchema,
    description:
      'A dedicated calculator for rice, based on the module map for cropping in VEERG 2.3, but then optimised so that inputs and options are relevant to rice activities. Some output keys specific to rice are only available in this calculator, and not in the cropping calculator',
  },
  sheep: {
    inputSchema: SheepInputSchema,
    outputSchema: SheepOutputSchema,
    description:
      'A dedicated calculator for sheep, based on the module map in VEERG 2.5',
  },
  sugar: {
    inputSchema: SugarInputSchema,
    outputSchema: SugarOutputSchema,
    description:
      'A dedicated calculator for sugar, based on the module map for cropping in VEERG 2.3, but then optimised so that inputs and options are relevant to sugar activities',
  },
  viticulture: {
    inputSchema: ViticultureInputSchema,
    outputSchema: ViticultureOutputSchema,
    description:
      'A dedicated calculator for viticulture, based on the module map in VEERG 2.10',
  },
  'wild-catch-fisheries': {
    inputSchema: WildCatchFisheriesInputSchema,
    outputSchema: WildCatchFisheriesOutputSchema,
    description:
      'A dedicated calculator for wild catch fisheries, based on the module map in VEERG 2.11, but then optimised so that inputs and options are relevant to wild catch fisheries activities',
  },
};

const deprecatedPaths: string[] = [];

type EndpointEntry = ObjectEntry<typeof endpoints>;

type SchemaComponents = ReturnType<typeof createSchema>['components'];

const createPaths = (
  selected: EndpointEntry[],
  outputComponents: SchemaComponents,
): ZodOpenApiPathsObject =>
  objectFromEntries(
    selected.map(([name, endpoint]): ObjectEntry<ZodOpenApiPathsObject> => [
      // NOTE: This API uses the CalculatorNames enum as the API paths for each calculator
      `/${name}`,
      {
        post: {
          summary: `Perform ${name} calculation`,
          description: endpoint.description,
          operationId: `post-${name}`,
          deprecated: deprecatedPaths.includes(name),
          requestBody: {
            required: true,
            content: {
              'application/json': {
                // Pass Zod schemas directly so zod-openapi can emit $ref components
                schema: endpoint.inputSchema,
              },
            },
          },
          responses: {
            200: {
              description: 'Executes a calculation',
              content: {
                'application/json': {
                  schema: createOutputSchema(endpoint, outputComponents),
                },
              },
            },
            401: {
              description: 'Unauthorized',
            },
          },
          tags: ['emissions-calculators'],
        },
      },
    ]),
  );

// zod-openapi always renders response schemas in 'output' mode, which fails on transforms,
// so 'input' mode responses are rendered separately and their components merged in afterwards
const createOutputSchema = (
  endpoint: Endpoint,
  outputComponents: SchemaComponents,
) => {
  if (endpoint.outputIO !== 'input') {
    return endpoint.outputSchema;
  }

  const { schema, components } = createSchema(endpoint.outputSchema, {
    io: 'input',
  });
  Object.assign(outputComponents, components);
  return schema;
};

const createOpenApiDocument = (
  selected: EndpointEntry[],
  version: string,
  titleSuffix?: string,
): OpenAPIObject => {
  const title = titleSuffix
    ? `AIA VEERG Emissions Calculator API - ${titleSuffix}`
    : 'AIA VEERG Emissions Calculator API';

  const outputComponents: SchemaComponents = {};
  const document = createDocument(
    {
      openapi: '3.2.0',
      info: {
        title,
        version,
        description:
          'Emissions Calculators for various farming activities, implementing the VEERG guidance and methodology',
        contact: {
          name: 'AIA',
          url: 'https://aginnovationaustralia.com.au/contact-us/',
          email: 'contact@aginnovationaustralia.com.au',
        },
        license: {
          name: 'CC-BY-4.0',
          identifier: 'CC-BY-4.0',
        },
      },
      servers: [
        {
          url: `https://emissionscalculator-mtls.production.aiaapi.com/veerg/${version}`,
          description: 'Production Server',
        },
      ],
      tags: [
        {
          name: 'AIA VEERG Emissions Calculators',
          description: title,
        },
      ],
      paths: createPaths(selected, outputComponents),
    },
    {
      // reused: 'ref', // Enable to trigger all schema references to be pulled out as components with generic names
    },
  );

  if (Object.keys(outputComponents).length > 0) {
    document.components = {
      ...document.components,
      schemas: { ...outputComponents, ...document.components?.schemas },
    };
  }

  return document;
};

export type OpenApiSchemaBundle = {
  /** Combined OpenAPI document covering every calculator endpoint. */
  combined: OpenAPIObject;
  /** Per-calculator documents, each with only that calculator's paths and components. */
  calculators: Record<string, OpenAPIObject>;
};

/** Build the combined OpenAPI document and a single optimised document per calculator.
 * NOTE: We don't want external users to be able to specify the version of the API to create the schema for. This is just for the local script.
 * @param version - The version of the API to create the schema for.
 * @returns A bundle of the combined OpenAPI document and a single optimised document per calculator.
 */
export const createOpenApiSchemaBundleInternal = (
  version: string,
): OpenApiSchemaBundle => {
  const allEntries = entriesFromObject(endpoints);

  const calculators = objectFromEntries(
    allEntries.map((entry) => {
      const [name] = entry;
      return [
        name,
        createOpenApiDocument([entry], version, name),
      ] as ObjectEntry<Record<string, OpenAPIObject>>;
    }),
  );

  return {
    combined: createOpenApiDocument(allEntries, version),
    calculators,
  };
};

export const createOpenApiSchemaBundle = (): OpenApiSchemaBundle => {
  const version = packageVersion();
  return createOpenApiSchemaBundleInternal(version);
};

/** Combined OpenAPI document covering every calculator endpoint. */
export const createOpenApiSchemaFile = (): OpenAPIObject =>
  createOpenApiSchemaBundle().combined;
