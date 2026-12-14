/*
 * Copyright (c) 2026. Yann D'Isanto
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * JSON schemas of the clinical assets (D-5 of docs/regles-recommandations.md), checked by clinical-data.spec.ts.
 * Only the specs import this file: neither ajv nor the schemas reach the application bundle, which never validates its
 * data at startup.
 */

import type {SchemaObject} from 'ajv';
import {FlowUnit, NutritionType, Pathology} from '@recos-diet/domain';
import type {RequirementLevel} from './memory-warnings.repository';

/**
 * The units of the micronutriment doses. A daily dose ends with « /jour » (section 6.3); a countable unit is plural
 * from a quantity of 2 (D-7).
 */
export const MICRONUTRIMENT_UNITS = [
  'mg/jour',
  'mg par semaine',
  'comprimé/jour',
  'comprimés/jour',
  'ampoule 5ml/jour',
  'ampoules 5ml/jour',
  'ampoule 10ml/jour',
  'ampoules 10ml/jour',
];

const REQUIREMENT_LEVELS: RequirementLevel[] = ['medium', 'high'];

// non-empty, without leading or trailing space: the application compares names as they are (D-2)
const text: SchemaObject = {type: 'string', pattern: '^\\S(?:[\\s\\S]*\\S)?$'};
const texts: SchemaObject = {type: 'array', items: text, uniqueItems: true};
const positiveNumber: SchemaObject = {type: 'number', exclusiveMinimum: 0};
const pathology: SchemaObject = {enum: Object.values(Pathology)};

const recommendation: SchemaObject = {
  type: 'object',
  additionalProperties: false,
  required: ['micronutriment', 'clauses', 'sources'],
  properties: {
    micronutriment: text,
    administrationTerms: {
      type: 'object',
      additionalProperties: false,
      required: ['quantity', 'unit'],
      properties: {
        quantity: positiveNumber,
        unit: {enum: MICRONUTRIMENT_UNITS}
      }
    },
    clauses: texts,
    excludedClauses: texts,
    sources: texts,
    replacesShared: {type: 'boolean'}
  }
};

/**
 * recos-enterale.json and recos-parenterale.json.
 */
export const recommendationsSchema: SchemaObject = {
  type: 'object',
  additionalProperties: false,
  required: ['sharedRecommendations', 'pathologiesRecommendations'],
  properties: {
    sharedRecommendations: {type: 'array', items: recommendation},
    pathologiesRecommendations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['pathology', 'recommendations'],
        properties: {
          pathology,
          recommendations: {type: 'array', items: recommendation}
        }
      }
    }
  }
};

export const exclusionsSchema: SchemaObject = {
  type: 'array',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['pathology', 'excludedNutriments'],
    properties: {
      pathology,
      excludedNutriments: texts
    }
  }
};

export const warningsSchema: SchemaObject = {
  type: 'array',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['warnings'],
    properties: {
      pathology,
      product: text,
      nutritionistOpinionRequirementLevel: {enum: REQUIREMENT_LEVELS},
      warnings: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          // the level colors the warning (AV-2)
          required: ['text', 'level'],
          properties: {
            text,
            level: {enum: REQUIREMENT_LEVELS},
            // optional: the template only shows the references of a warning that has some
            sources: texts
          }
        }
      }
    },
    // a pathology or a product; the nutritionist opinion is only asked for a pathology (AV-1)
    oneOf: [
      {required: ['pathology']},
      {required: ['product'], not: {required: ['nutritionistOpinionRequirementLevel']}}
    ]
  }
};

export const bibliographySchema: SchemaObject = {
  type: 'array',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['reference', 'index', 'label'],
    properties: {
      reference: {type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$'},
      index: {type: 'integer', minimum: 1},
      // trimmed and not truncated: checked by clinical-data.spec.ts, which knows the labels awaiting the team
      label: {type: 'string', minLength: 1},
      url: {type: 'string', pattern: '^https?://\\S+$'}
    }
  }
};

export const productsSchema: SchemaObject = {
  type: 'object',
  additionalProperties: false,
  required: ['products'],
  properties: {
    products: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'indications', 'nutritionType', 'description', 'compatibleWithAnorexia', 'compatibleWithEer',
          'kcalPerLiter', 'proteinsGramsPerLiter'],
        properties: {
          name: text,
          indications: texts,
          nutritionType: {enum: Object.values(NutritionType)},
          description: text,
          compatibleWithAnorexia: {type: 'boolean'},
          compatibleWithEer: {type: 'boolean'},
          kcalPerLiter: positiveNumber,
          proteinsGramsPerLiter: positiveNumber
        }
      }
    }
  }
};

export const targetFlowPhasesSchema: SchemaObject = {
  type: 'object',
  additionalProperties: false,
  required: ['phases'],
  properties: {
    phases: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'energyStepsPerKg', 'maxEnergyPerKg', 'proteinsPerKg'],
        properties: {
          name: text,
          energyStepsPerKg: {type: 'array', minItems: 1, items: positiveNumber},
          maxEnergyPerKg: positiveNumber,
          proteinsPerKg: {
            type: 'object',
            additionalProperties: false,
            required: ['max'],
            properties: {
              min: positiveNumber,
              max: positiveNumber
            }
          },
          specialCaseEnergyPerKg: positiveNumber,
          offeredWithAnorexia: {type: 'boolean'}
        }
      }
    }
  }
};

const flowUnit: SchemaObject = {enum: Object.values(FlowUnit)};

export const nonNutritionalIntakesSchema: SchemaObject = {
  type: 'object',
  additionalProperties: false,
  required: ['intakes'],
  properties: {
    intakes: {
      type: 'array',
      items: {
        // a fixed intake, an intake with a flow, or an intake with a flow and variants (JsonNonNutritionalIntakes)
        oneOf: [
          {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'kcalPerDay'],
            properties: {name: text, kcalPerDay: positiveNumber}
          },
          {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'flowUnit', 'kcalPerLiter'],
            properties: {name: text, flowUnit, kcalPerLiter: positiveNumber}
          },
          {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'flowUnit', 'variants'],
            properties: {
              name: text,
              flowUnit,
              variants: {
                type: 'array',
                minItems: 1,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['name', 'kcalPerLiter'],
                  properties: {name: text, kcalPerLiter: positiveNumber}
                }
              }
            }
          }
        ]
      }
    }
  }
};
