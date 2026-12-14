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

import {Pathology, WarningLevel} from '@recos-diet/domain';
import {MemoryWarningsRepository, ProductOrPathologiesWarnings} from './memory-warnings.repository';

describe('MemoryWarningsRepository', () => {

  const repository = new MemoryWarningsRepository([
    {
      pathology: Pathology.ANOREXIE_MENTALE,
      nutritionistOpinionRequirementLevel: 'high',
      warnings: [{text: 'Corriger les bilans', level: 'high'}]
    },
    {
      pathology: Pathology.DENUTRITION_SRI,
      nutritionistOpinionRequirementLevel: 'medium',
      warnings: [{text: 'Débit limité', level: 'medium', sources: ['tnctav-p1852']}]
    },
    {
      pathology: Pathology.OH,
      warnings: [{text: 'Sans niveau'}]
    }
  ]);

  it('should read the nutritionist opinion requirement level of a pathology', () => {
    expect(repository.nutritionistOpinionRequirement(Pathology.ANOREXIE_MENTALE)).toBe(WarningLevel.HIGH);
    expect(repository.nutritionistOpinionRequirement(Pathology.DENUTRITION_SRI)).toBe(WarningLevel.MEDIUM);
  });

  it('should give no nutritionist opinion requirement to a pathology without one', () => {
    expect(repository.nutritionistOpinionRequirement(Pathology.OH)).toBe(WarningLevel.NONE);
    expect(repository.nutritionistOpinionRequirement(Pathology.CIRRHOTIQUE)).toBe(WarningLevel.NONE);
  });

  it('should read the warnings of a pathology with their level and sources', () => {
    expect(repository.pathologyWarnings(Pathology.DENUTRITION_SRI))
      .toEqual([{text: 'Débit limité', level: WarningLevel.MEDIUM, sources: ['tnctav-p1852']}]);
    expect(repository.pathologyWarnings(Pathology.OH))
      .toEqual([{text: 'Sans niveau', level: WarningLevel.NONE, sources: undefined}]);
  });

  // a typo must fail loudly rather than hide the « Avis diététique fortement recommandé » banner
  it('should reject an unknown nutritionist opinion requirement level', () => {
    const misspelled = new MemoryWarningsRepository([
      {pathology: Pathology.ANOREXIE_MENTALE, nutritionistOpinionRequirementLevel: 'hight', warnings: []}
    ] as unknown as ProductOrPathologiesWarnings[]);

    expect(() => misspelled.nutritionistOpinionRequirement(Pathology.ANOREXIE_MENTALE))
      .toThrowError('Unknown warning level: "hight", expected one of medium, high');
  });

  it('should reject an unknown warning level', () => {
    const misspelled = new MemoryWarningsRepository([
      {pathology: Pathology.ANOREXIE_MENTALE, warnings: [{text: 'Corriger les bilans', level: 'High'}]}
    ] as unknown as ProductOrPathologiesWarnings[]);

    expect(() => misspelled.pathologyWarnings(Pathology.ANOREXIE_MENTALE)).toThrowError('Unknown warning level: "High"');
  });
});
