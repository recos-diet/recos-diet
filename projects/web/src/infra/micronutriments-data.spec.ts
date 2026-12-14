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

import {InMemoryDomainEventBus, Micronutriments, NutritionType, Pathology} from '@recos-diet/domain';
import {MemoryMicronutrimentRecommendationsRepository, NutritionRecommendations} from './memory-micronutriment-recommendations.repository';
import {MemoryMicronutrimentExclusionsRepository, PathologyExclusions} from './memory-micronutriment-exclusions.repository';
import recosEnteraleAsset from '../assets/recos-enterale.json';
import recosParenteraleAsset from '../assets/recos-parenterale.json';
import recosExclusionsAsset from '../assets/recos-exclusions.json';
import bibliographyAsset from '../assets/bibliography.json';

interface Line {
  dose?: string;
  clauses: string[];
  // the numbers of the Bibliography page, sorted as the application shows them
  references: number[];
}

interface Case {
  id: string;
  micronutriment: string;
  nutritionTypes: NutritionType[];
  selections: Pathology[][];
  // undefined: no line for this micronutriment
  expected?: Line;
}

const {ENTERALE, PARENTERALE} = NutritionType;
const BOTH = [ENTERALE, PARENTERALE];
const {ANOREXIE_MENTALE, CIRRHOTIQUE, CVVHDF, DENUTRITION_SRI, OBESITE, OH} = Pathology;

// quantities are strings in the JSON, as the application loads them
const ENTERALE_RECOMMENDATIONS = recosEnteraleAsset as unknown as NutritionRecommendations;
const PARENTERALE_RECOMMENDATIONS = recosParenteraleAsset as unknown as NutritionRecommendations;
const REFERENCE_NUMBERS =new Map(bibliographyAsset.map(entry => [entry.reference, entry.index]));

const SHARED_B1_CLAUSE = '100 à 300 mg/jour les 3 à 4 premiers jours';
const OH_B1_CLAUSE = 'majorer à 1g/jour pendant 10 jours en cas de dénutrition-SRI';
const ALVITYL_CLAUSE = 'si apports < 1500 kcal/j';
const EER_ALVITYL_CLAUSE = 'puis 1 comprimé/jour lorsque le besoin énergétique est atteint';

/**
 * The expected results of section 6.2 of docs/regles-recommandations.md, computed from the JSON assets. « en IV »
 * only shows in enteral nutrition: the expected clauses list it, and the parenteral cases drop it.
 */
const CASES: Case[] = [
  // Vitamine B1
  {id: 'B1-1', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[], [CIRRHOTIQUE]],
    expected: {dose: '250 mg/jour', clauses: [SHARED_B1_CLAUSE], references: [24]}},
  {id: 'B1-2', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '500 mg/jour', clauses: ['en IV'], references: [13, 21, 24]}},
  {id: 'B1-3', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[DENUTRITION_SRI]],
    expected: {dose: '500 mg/jour', clauses: ['pendant 10 jours minimum'], references: [14, 24]}},
  {id: 'B1-4', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[OH]],
    expected: {dose: '500 mg/jour', clauses: ['en IV', OH_B1_CLAUSE], references: [15, 24]}},
  {id: 'B1-7', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[DENUTRITION_SRI, OH]],
    expected: {dose: '500 mg/jour', clauses: ['pendant 10 jours minimum', 'en IV', OH_B1_CLAUSE], references: [14, 15, 24]}},
  {id: 'B1-8', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[CVVHDF]],
    expected: {dose: '250 mg/jour', clauses: [SHARED_B1_CLAUSE, '100 mg/jour à partir du 5ème jour'], references: [24]}},
  {id: 'B1-9', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[CVVHDF, DENUTRITION_SRI], [DENUTRITION_SRI, CVVHDF]],
    expected: {dose: '500 mg/jour', clauses: [], references: [14, 24]}},
  {id: 'B1-10', micronutriment: 'Vit. B1', nutritionTypes: BOTH, selections: [[CVVHDF, OH], [OH, CVVHDF]],
    expected: {dose: '500 mg/jour', clauses: [], references: [15, 24]}},

  // Alvityl et vitamine C (nutrition entérale)
  {id: 'AL-1', micronutriment: 'Alvityl (po/sng)', nutritionTypes: [ENTERALE], selections: [[], [CIRRHOTIQUE], [OH]],
    expected: {dose: '1 comprimé/jour', clauses: [ALVITYL_CLAUSE], references: [11]}},
  {id: 'AL-2', micronutriment: 'Alvityl (po/sng)', nutritionTypes: [ENTERALE], selections: [[CVVHDF]],
    expected: {dose: '2 comprimés/jour', clauses: [ALVITYL_CLAUSE, EER_ALVITYL_CLAUSE], references: [5, 11]}},
  {id: 'AL-3', micronutriment: 'Alvityl (po/sng)', nutritionTypes: [ENTERALE], selections: [[DENUTRITION_SRI]],
    expected: {dose: '1 comprimé/jour', clauses: [ALVITYL_CLAUSE, 'pendant 10 jours minimum'], references: [11, 14]}},
  {id: 'AL-4', micronutriment: 'Alvityl (po/sng)', nutritionTypes: [ENTERALE], selections: [[CVVHDF, DENUTRITION_SRI]],
    expected: {dose: '2 comprimés/jour', clauses: [ALVITYL_CLAUSE, EER_ALVITYL_CLAUSE, 'pendant 10 jours minimum'], references: [5, 11, 14]}},
  {id: 'AL-5', micronutriment: 'Alvityl (po/sng)', nutritionTypes: [ENTERALE], selections: [[ANOREXIE_MENTALE]],
    expected: undefined},
  {id: 'AL-5', micronutriment: 'Nutryelt', nutritionTypes: [ENTERALE], selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '1 ampoule 10ml/jour', clauses: ['en IV'], references: [13]}},
  {id: 'AL-5', micronutriment: 'Cernevit', nutritionTypes: [ENTERALE], selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '1 ampoule 5ml/jour', clauses: ['en IV'], references: [13]}},
  {id: 'C-1', micronutriment: 'Vit. C', nutritionTypes: [ENTERALE], selections: [[CVVHDF]],
    expected: {clauses: ['250 mg/jour maximum', 'incluse dans l\'Alvityl'], references: []}},

  // Vitamine K, vitamine C, Nutryelt et Cernevit (nutrition parentérale)
  {id: 'K-1', micronutriment: 'Vit. K', nutritionTypes: [PARENTERALE], selections: [[], [CIRRHOTIQUE, CVVHDF, DENUTRITION_SRI, OH]],
    expected: {dose: '10 mg par semaine', clauses: ['si pas de contre-indication médicale'], references: [6, 7, 17]}},
  {id: 'K-2', micronutriment: 'Vit. K', nutritionTypes: [PARENTERALE], selections: [[ANOREXIE_MENTALE]],
    expected: {clauses: ['sur avis médical'], references: [6, 7, 17]}},
  {id: 'NC-1', micronutriment: 'Nutryelt', nutritionTypes: [PARENTERALE], selections: [[], [CIRRHOTIQUE], [DENUTRITION_SRI], [OH]],
    expected: {dose: '1 ampoule 10ml/jour', clauses: [], references: [10]}},
  {id: 'NC-1', micronutriment: 'Cernevit', nutritionTypes: [PARENTERALE], selections: [[], [CIRRHOTIQUE], [DENUTRITION_SRI], [OH]],
    expected: {dose: '1 ampoule 5ml/jour', clauses: [], references: [10]}},
  {id: 'NC-2', micronutriment: 'Nutryelt', nutritionTypes: [PARENTERALE], selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '1 ampoule 10ml/jour', clauses: [], references: [10, 13]}},
  {id: 'NC-2', micronutriment: 'Cernevit', nutritionTypes: [PARENTERALE], selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '1 ampoule 5ml/jour', clauses: [], references: [10, 13]}},
  {id: 'NC-3', micronutriment: 'Nutryelt', nutritionTypes: [PARENTERALE], selections: [[CVVHDF]],
    expected: {dose: '2 ampoules 10ml/jour', clauses: [], references: [5, 10]}},
  {id: 'NC-3', micronutriment: 'Cernevit', nutritionTypes: [PARENTERALE], selections: [[CVVHDF]],
    expected: {dose: '2 ampoules 5ml/jour', clauses: [], references: [5, 10]}},
  {id: 'C-3', micronutriment: 'Vit. C', nutritionTypes: [PARENTERALE], selections: [[CVVHDF]],
    expected: {clauses: ['250 mg/jour maximum', 'incluse dans le Cernevit'], references: []}},

  // Vitamine B6, vitamine B9 et zinc
  {id: 'B6-1', micronutriment: 'Vit. B6', nutritionTypes: BOTH, selections: [[CVVHDF]],
    expected: {dose: '100 mg/jour', clauses: [], references: []}},
  {id: 'B6-2', micronutriment: 'Vit. B6', nutritionTypes: BOTH, selections: [[OH], [OH, CVVHDF], [CVVHDF, OH]],
    expected: {dose: '250 mg/jour', clauses: ['en IV', 'sur une courte durée'], references: [16, 22]}},
  {id: 'B9-1', micronutriment: 'Vit. B9', nutritionTypes: BOTH, selections: [[DENUTRITION_SRI]],
    expected: {dose: '25 mg/jour', clauses: ['si dénutrition sévère uniquement', 'pendant les 3 premiers jours'], references: [9]}},
  {id: 'B9-2', micronutriment: 'Vit. B9', nutritionTypes: BOTH, selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '25 mg/jour', clauses: ['en IV', 'pendant les 3 premiers jours'], references: [9]}},
  {id: 'ZN-1', micronutriment: 'Zinc', nutritionTypes: BOTH, selections: [[CIRRHOTIQUE]],
    expected: {dose: '15 mg/jour', clauses: ['en IV', 'seulement si encéphalopathie hépatique, carence ou infection du liquide d\'ascite'], references: [18, 19, 20]}},
  {id: 'ZN-2', micronutriment: 'Zinc', nutritionTypes: BOTH, selections: [[ANOREXIE_MENTALE]],
    expected: {dose: '10 mg/jour', clauses: ['en IV'], references: [12, 21]}},
];

// Obésité has no micronutriment recommendation: a case without anorexia holds with or without it
const withAndWithoutObesity = (selection: Pathology[]): Pathology[][] => selection.includes(ANOREXIE_MENTALE)
  ? [selection]
  : [selection, [...selection, OBESITE]];

const expectedFor = (nutritionType: NutritionType, expected?: Line): Line | undefined => expected && {
  ...expected,
  clauses: expected.clauses.filter(clause => nutritionType === ENTERALE || clause !== 'en IV')
};

describe('micronutriments data', () => {

  let micronutriments: Micronutriments | undefined;

  afterEach(() => micronutriments?.close());

  const lineOf = (micronutriment: string, nutritionType: NutritionType, pathologies: Pathology[]): Line | undefined => {
    micronutriments = new Micronutriments({
      enteraleRecommendationsRead: new MemoryMicronutrimentRecommendationsRepository(ENTERALE_RECOMMENDATIONS),
      parenteraleRecommendationsRead: new MemoryMicronutrimentRecommendationsRepository(PARENTERALE_RECOMMENDATIONS),
      exclusionsRead: new MemoryMicronutrimentExclusionsRepository(recosExclusionsAsset as PathologyExclusions[]),
      nutritionType: nutritionType,
      pathologies: pathologies
    }, new InMemoryDomainEventBus());
    const recommendation = micronutriments.getSummarizedRecommendations()
      .find(reco => reco.micronutriment === micronutriment);
    if (!recommendation) {
      return undefined;
    }
    const terms = recommendation.administrationTerms;
    return {
      ...(terms ? {dose: `${terms.quantity} ${terms.unit}`} : {}),
      clauses: recommendation.clauses,
      // an unknown reference shows as -1, which no case expects
      references: recommendation.sources.map(source => REFERENCE_NUMBERS.get(source) ?? -1).sort((a, b) => a - b)
    };
  };

  CASES.forEach(({id, micronutriment, nutritionTypes, selections, expected}) => {
    nutritionTypes.forEach(nutritionType => {
      selections.flatMap(withAndWithoutObesity).forEach(pathologies => {
        it(`${id}: ${micronutriment}, ${nutritionType}, [${pathologies.join(', ')}]`, () => {
          expect(lineOf(micronutriment, nutritionType, pathologies)).toEqual(expectedFor(nutritionType, expected));
        });
      });
    });
  });

  it('should name only known references', () => {
    const sources = [ENTERALE_RECOMMENDATIONS, PARENTERALE_RECOMMENDATIONS].flatMap(file => [
      ...file.sharedRecommendations,
      ...file.pathologiesRecommendations.flatMap(pathology => pathology.recommendations)
    ]).flatMap(reco => reco.sources);
    expect(sources.filter(source => !REFERENCE_NUMBERS.has(source))).toEqual([]);
  });
});
