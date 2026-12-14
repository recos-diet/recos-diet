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

import {TestBed} from '@angular/core/testing';
import {MATERIAL_ANIMATIONS} from '@angular/material/core';
import {NutritionType, ProductDetail} from '@recos-diet/domain';
import {ProductDetailComponent} from './product-detail.component';

describe('ProductDetailComponent', () => {

  // DC-14 of docs/regles-recommandations.md: a decimal comma, no trailing zero, the French thousands separator
  it('should display the energy and protein contents the French way', async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDetailComponent],
      providers: [{provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}}]
    }).compileComponents();
    const fixture = TestBed.createComponent(ProductDetailComponent);
    const product: ProductDetail = {
      name: 'Produit',
      indications: [],
      nutritionType: NutritionType.ENTERALE,
      description: '',
      nutritionInfo: {kcalPerLiter: 1140, proteinsGramsPerLiter: 44.3}
    };
    fixture.componentRef.setInput('product', product);
    fixture.detectChanges();
    await fixture.whenStable();

    const contents = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('li'))
      .map(li => (li.textContent ?? '').trim());
    expect(contents).toEqual([
      'Apport énergétique: 1 140 kcal/L',
      'Apport en protéines: 44,3 g/L',
    ]);
  });
});
