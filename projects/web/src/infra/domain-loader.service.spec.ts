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

import type {Mock} from 'vitest';
import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {Domain, NutritionType, Pathology, WarningLevel} from '@recos-diet/domain';
import {DomainLoaderService} from './domain-loader.service';
import {DomainErrorService} from '../app/domain-error.service';
import productsAsset from '../assets/products.json';
import bibliographyAsset from '../assets/bibliography.json';
import recosEnteraleAsset from '../assets/recos-enterale.json';
import recosParenteraleAsset from '../assets/recos-parenterale.json';
import recosExclusionsAsset from '../assets/recos-exclusions.json';
import warningsAsset from '../assets/warnings.json';
import targetFlowPhasesAsset from '../assets/target-flow-phases.json';
import nonNutritionalIntakesAsset from '../assets/non-nutritional-intakes.json';

/**
 * The real assets, served to DomainLoaderService as the application loads them at startup (nothing serves the assets
 * to the specs: they import them).
 */
const ASSETS: Record<string, object> = {
  'products': productsAsset,
  'bibliography': bibliographyAsset,
  'recos-enterale': recosEnteraleAsset,
  'recos-parenterale': recosParenteraleAsset,
  'recos-exclusions': recosExclusionsAsset,
  'warnings': warningsAsset,
  'target-flow-phases': targetFlowPhasesAsset,
  'non-nutritional-intakes': nonNutritionalIntakesAsset,
};

const {ANOREXIE_MENTALE, DENUTRITION_SRI} = Pathology;

// anorexia excludes the other pathologies (PA-3), obesity is not selected by hand (PA-1)
const SELECTIONS: Pathology[][] = [
  [],
  ...Object.values(Pathology).filter(pathology => pathology !== Pathology.OBESITE).map(pathology => [pathology]),
  Object.values(Pathology).filter(pathology => pathology !== ANOREXIE_MENTALE && pathology !== Pathology.OBESITE),
];

describe('DomainLoaderService', () => {

  let httpTesting: HttpTestingController;
  let consumerFailed: Mock<() => void>;
  let domain: Domain;

  beforeEach(async () => {
    consumerFailed = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {provide: DomainErrorService, useValue: {consumerFailed}}
      ]
    });
    httpTesting = TestBed.inject(HttpTestingController);

    const loading = TestBed.inject(DomainLoaderService).load();
    Object.entries(ASSETS).forEach(([name, asset]) => httpTesting
      .expectOne(request => request.url.startsWith(`${location.origin}/assets/${name}.json?`))
      .flush(asset));
    domain = await loading;

    // a BMI under 18 lets anorexia be selected (PA-2)
    domain.patient.updateSize({heightCm: 170, weightKg: 45});
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should build the domain from the assets', () => {
    expect(TestBed.inject(DomainLoaderService).getDomain()).toBe(domain);
    expect(domain.products.getSelectedProduct()?.name).toBe('Nutrison Protein Plus Energy');
    expect(consumerFailed).not.toHaveBeenCalled();
  });

  Object.values(NutritionType).forEach(nutritionType => {
    SELECTIONS.forEach(pathologies => {
      describe(`in ${nutritionType} with [${pathologies.join(', ')}]`, () => {

        beforeEach(() => {
          domain.nutrition.selectNutritionType(nutritionType);
          domain.pathologies.selectPathologies(pathologies);
        });

        // the bus carries on after a consumer that throws, such as on an unknown warning level, and the page only shows
        // an error snackbar (#49)
        it('should not make any consumer of the domain events fail', () => {
          expect(consumerFailed).not.toHaveBeenCalled();
        });

        it('should show micronutriment doses as numbers, with references of the bibliography', () => {
          const recommendations = domain.micronutriments.getSummarizedRecommendations();

          expect(recommendations.length).toBeGreaterThan(0);
          recommendations.forEach(recommendation => {
            const terms = recommendation.administrationTerms;
            if (terms) {
              expect(typeof terms.quantity, recommendation.micronutriment).toBe('number');
              expect(Number.isFinite(terms.quantity), recommendation.micronutriment).toBe(true);
            }
            const entries = domain.bibliography.entriesForReferences(...recommendation.sources).sortedByIndex();
            expect(entries.map(entry => entry.reference).sort(), recommendation.micronutriment)
              .toEqual([...new Set(recommendation.sources)].sort());
          });
        });

        it('should show each warning with its level, and references of the bibliography', () => {
          domain.warnings.getPathologiesWarnings().forEach(warning => {
            expect(warning.level, warning.text).not.toBe(WarningLevel.NONE);
            const entries = domain.bibliography.entriesForReferences(...warning.sources ?? []).sortedByIndex();
            expect(entries.length, warning.text).toBe(new Set(warning.sources ?? []).size);
          });
        });
      });
    });
  });

  // AV-1: a misread level would silently hide the banner
  [
    {pathologies: [ANOREXIE_MENTALE], expected: WarningLevel.HIGH},
    {pathologies: [DENUTRITION_SRI], expected: WarningLevel.MEDIUM},
    {pathologies: [Pathology.CIRRHOTIQUE], expected: WarningLevel.NONE},
  ].forEach(({pathologies, expected}) => {
    it(`should ask for the nutritionist opinion at level ${WarningLevel[expected]} with [${pathologies.join(', ')}]`, () => {
      domain.pathologies.selectPathologies(pathologies);

      expect(domain.warnings.getNutritionistOpinionRequirementLevel()).toBe(expected);
      expect(consumerFailed).not.toHaveBeenCalled();
    });
  });
});
