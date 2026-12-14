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

import Ajv, {SchemaObject} from 'ajv';
import {
  bibliographySchema,
  exclusionsSchema,
  MICRONUTRIMENT_UNITS,
  nonNutritionalIntakesSchema,
  productsSchema,
  recommendationsSchema,
  targetFlowPhasesSchema,
  warningsSchema
} from './clinical-data.schemas';
import {NutritionRecommendations} from './memory-micronutriment-recommendations.repository';
import {PathologyExclusions} from './memory-micronutriment-exclusions.repository';
import {ProductOrPathologiesWarnings} from './memory-warnings.repository';
import {JsonProducts} from './memory-products.repository';
import {AdministrationTerms, BibliographyEntry, MicronutrimentRecommendation, Pathology} from '@recos-diet/domain';
import recosEnteraleAsset from '../assets/recos-enterale.json';
import recosParenteraleAsset from '../assets/recos-parenterale.json';
import recosExclusionsAsset from '../assets/recos-exclusions.json';
import warningsAsset from '../assets/warnings.json';
import bibliographyAsset from '../assets/bibliography.json';
import productsAsset from '../assets/products.json';
import targetFlowPhasesAsset from '../assets/target-flow-phases.json';
import nonNutritionalIntakesAsset from '../assets/non-nutritional-intakes.json';

/*
 * Section 7 of docs/regles-recommandations.md (D-1, D-5 to D-8): every clinical JSON asset follows its schema, and the
 * assets agree with each other. An error made while editing them by hand fails the « Build and test » check instead
 * of reaching production silently. survey.json and theme.json hold no clinical data.
 */

const recommendationFiles: Record<string, NutritionRecommendations> = {
  'recos-enterale.json': recosEnteraleAsset as NutritionRecommendations,
  'recos-parenterale.json': recosParenteraleAsset as NutritionRecommendations
};
const exclusions = recosExclusionsAsset as PathologyExclusions[];
const warnings = warningsAsset as ProductOrPathologiesWarnings[];
const bibliography: BibliographyEntry[] = bibliographyAsset;
const products = productsAsset as JsonProducts;

/**
 * Labels the dietetics team has yet to correct: they escape the check of truncated labels (D-6) until then.
 * tnctav-p2137: its chapter number is missing (« p.2137 chapitre »).
 */
const LABELS_AWAITING_THE_TEAM = ['tnctav-p2137'];

const recommendationsOf = (file: NutritionRecommendations): MicronutrimentRecommendation[] => [
  ...file.sharedRecommendations,
  ...file.pathologiesRecommendations.flatMap(pathology => pathology.recommendations)
];

const duplicatesOf = (values: string[]): string[] => [...new Set(values.filter((value, i) => values.indexOf(value) !== i))];

describe('clinical data', () => {

  describe('schemas (D-5)', () => {
    const ajv = new Ajv({allErrors: true});

    const errorsOf = (schema: SchemaObject, data: unknown): string[] => {
      const validate = ajv.compile(schema);
      return validate(data)
        ? []
        : (validate.errors ?? []).map(error => `${error.instancePath || '/'} ${error.message} ${JSON.stringify(error.params)}`);
    };

    [
      {file: 'recos-enterale.json', schema: recommendationsSchema, data: recosEnteraleAsset},
      {file: 'recos-parenterale.json', schema: recommendationsSchema, data: recosParenteraleAsset},
      {file: 'recos-exclusions.json', schema: exclusionsSchema, data: recosExclusionsAsset},
      {file: 'warnings.json', schema: warningsSchema, data: warningsAsset},
      {file: 'bibliography.json', schema: bibliographySchema, data: bibliographyAsset},
      {file: 'products.json', schema: productsSchema, data: productsAsset},
      {file: 'target-flow-phases.json', schema: targetFlowPhasesSchema, data: targetFlowPhasesAsset},
      {file: 'non-nutritional-intakes.json', schema: nonNutritionalIntakesSchema, data: nonNutritionalIntakesAsset},
    ].forEach(({file, schema, data}) => {
      it(`should validate ${file}`, () => {
        expect(errorsOf(schema, data)).toEqual([]);
      });
    });

    // the schemas must reject what they are written for, not only accept the current data
    it('should reject an unknown key, a misspelled pathology, a quantity written as text and an unknown unit', () => {
      const errors = errorsOf(recommendationsSchema, {
        sharedRecommendations: [{micronutriment: 'Zinc', clauses: [], sources: [], excludeClauses: []}],
        pathologiesRecommendations: [{
          pathology: 'Denutrition-SRI',
          recommendations: [{micronutriment: 'Zinc', administrationTerms: {quantity: '10', unit: 'mg/j'}, clauses: [], sources: []}]
        }]
      });

      expect(errors).toEqual([
        '/sharedRecommendations/0 must NOT have additional properties {"additionalProperty":"excludeClauses"}',
        `/pathologiesRecommendations/0/pathology must be equal to one of the allowed values {"allowedValues":${JSON.stringify(Object.values(Pathology))}}`,
        '/pathologiesRecommendations/0/recommendations/0/administrationTerms/quantity must be number {"type":"number"}',
        '/pathologiesRecommendations/0/recommendations/0/administrationTerms/unit must be equal to one of the allowed values ' +
        `{"allowedValues":${JSON.stringify(MICRONUTRIMENT_UNITS)}}`,
      ]);
    });

    it('should reject an unknown warning level and a warning without pathology nor product', () => {
      expect(errorsOf(warningsSchema, [{pathology: 'OH', warnings: [{text: 'Alerte', level: 'hight'}]}]))
        .toContain('/0/warnings/0/level must be equal to one of the allowed values {"allowedValues":["medium","high"]}');
      expect(errorsOf(warningsSchema, [{warnings: []}]))
        .toContain('/0 must match exactly one schema in oneOf {"passingSchemas":null}');
    });

    it('should reject a name with a trailing space (D-2)', () => {
      expect(errorsOf(exclusionsSchema, [{pathology: 'OH', excludedNutriments: ['Vit. B1 ']}]))
        .toEqual([expect.stringMatching(/^\/0\/excludedNutriments\/0 must match pattern /)]);
    });
  });

  describe('one entry per pathology or product (D-8)', () => {
    Object.entries(recommendationFiles).forEach(([file, recommendations]) => {
      it(`should give each pathology a single entry in ${file}`, () => {
        expect(duplicatesOf(recommendations.pathologiesRecommendations.map(entry => entry.pathology))).toEqual([]);
      });
    });

    it('should give each pathology a single entry in recos-exclusions.json', () => {
      expect(duplicatesOf(exclusions.map(entry => entry.pathology))).toEqual([]);
    });

    it('should give each pathology and each product a single entry in warnings.json', () => {
      expect(duplicatesOf(warnings.flatMap(entry => entry.pathology ?? []))).toEqual([]);
      expect(duplicatesOf(warnings.flatMap(entry => entry.product ?? []))).toEqual([]);
    });

    it('should only attach warnings to products of products.json', () => {
      const productNames = products.products.map(product => product.name);
      expect(warnings.flatMap(entry => entry.product ?? []).filter(product => !productNames.includes(product))).toEqual([]);
    });

    it('should only exclude micronutriments that have a recommendation (MN-4)', () => {
      const micronutriments = new Set(Object.values(recommendationFiles)
        .flatMap(recommendationsOf)
        .map(reco => reco.micronutriment));
      expect(exclusions.flatMap(entry => entry.excludedNutriments).filter(name => !micronutriments.has(name))).toEqual([]);
    });
  });

  describe('bibliography (D-6)', () => {
    const references = bibliography.map(entry => entry.reference);

    it('should only cite known references, in the recommendations and in the warnings', () => {
      const sources = [
        ...Object.values(recommendationFiles).flatMap(recommendationsOf).flatMap(reco => reco.sources),
        ...warnings.flatMap(entry => entry.warnings).flatMap(warning => warning.sources ?? [])
      ];
      expect([...new Set(sources)].filter(source => !references.includes(source))).toEqual([]);
    });

    it('should have unique references', () => {
      expect(duplicatesOf(references)).toEqual([]);
    });

    // the numbers of the Bibliography page
    it('should number the entries from 1, without gap nor duplicate', () => {
      const indexes = bibliography.map(entry => entry.index).sort((a, b) => a - b);
      expect(indexes).toEqual(indexes.map((_, i) => i + 1));
    });

    it('should not truncate a label', () => {
      const truncated = bibliography
        .filter(entry => !LABELS_AWAITING_THE_TEAM.includes(entry.reference))
        .filter(entry => entry.label !== entry.label.trim() || /\bchapitre$/.test(entry.label.trim()))
        .map(entry => entry.reference);
      expect(truncated).toEqual([]);
    });

    it('should only list as awaiting the team labels that still need it', () => {
      const corrected = bibliography
        .filter(entry => LABELS_AWAITING_THE_TEAM.includes(entry.reference))
        .filter(entry => entry.label === entry.label.trim() && !/\bchapitre$/.test(entry.label))
        .map(entry => entry.reference);
      expect(corrected).toEqual([]);
    });
  });

  describe('units (D-7)', () => {
    // the countable unit without its plural mark: « ampoules 10ml/jour » → « ampoule 10ml/jour »
    const singular = (unit: string) => unit.replace(/^(ampoule|comprimé)s\b/, '$1');
    const isPlural = (unit: string) => singular(unit) !== unit;
    const isCountable = (unit: string) => /^(ampoule|comprimé)/.test(unit);

    Object.entries(recommendationFiles).forEach(([file, recommendations]) => {
      const doses: {micronutriment: string, terms: AdministrationTerms}[] = recommendationsOf(recommendations)
        .flatMap(reco => reco.administrationTerms ? [{micronutriment: reco.micronutriment, terms: reco.administrationTerms}] : []);

      it(`should write a countable unit in the plural from a quantity of 2 in ${file}`, () => {
        const disagreeing = doses
          .filter(({terms}) => isCountable(terms.unit) && isPlural(terms.unit) !== terms.quantity >= 2)
          .map(({micronutriment, terms}) => `${micronutriment}: ${terms.quantity} ${terms.unit}`);
        expect(disagreeing).toEqual([]);
      });

      // the merge compares the quantities alone and keeps the unit of the highest one (MN-1)
      it(`should give each micronutriment a single unit, but for the plural, in ${file}`, () => {
        const unitsByMicronutriment = new Map<string, Set<string>>();
        doses.forEach(({micronutriment, terms}) => {
          const units = unitsByMicronutriment.get(micronutriment) ?? new Set<string>();
          units.add(singular(terms.unit));
          unitsByMicronutriment.set(micronutriment, units);
        });
        const mixed = [...unitsByMicronutriment]
          .filter(([, units]) => units.size > 1)
          .map(([micronutriment, units]) => `${micronutriment}: ${[...units].join(', ')}`);
        expect(mixed).toEqual([]);
      });
    });
  });
});
