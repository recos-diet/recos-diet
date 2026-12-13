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
import {of} from 'rxjs';
import {NutritionType, ProductDetail} from '@recos-diet/domain';
import {PageProductsComponent} from './page-products.component';
import {DomainService} from '../../domain.service';
import {AppService} from '../../app.service';

function product(name: string, nutritionType: NutritionType): ProductDetail {
  return {name, indications: [], nutritionType, description: '', nutritionInfo: {kcalPerLiter: 1000, proteinsGramsPerLiter: 50}};
}

describe('PageProductsComponent', () => {

  const PRODUCTS = [
    product('Sondalis Energy', NutritionType.ENTERALE),
    product('Réanutriflex Omega N8', NutritionType.PARENTERALE),
    product('Nutrison Protein intense', NutritionType.ENTERALE),
    product('Olimel N9', NutritionType.PARENTERALE),
    product('Mednutriflex Omega N5E', NutritionType.PARENTERALE),
  ];

  function names(products: ProductDetail[]): string[] {
    return products.map(p => p.name);
  }

  it('should list the products of each nutrition type in the domain order', () => {
    TestBed.configureTestingModule({
      providers: [
        {provide: DomainService, useValue: {products: {listAllProducts: () => [...PRODUCTS]}}},
        {provide: AppService, useValue: {isHandset$: of(false)}},
      ]
    });

    const page = TestBed.createComponent(PageProductsComponent).componentInstance;

    expect(names(page.productsEnterale)).toEqual(['Sondalis Energy', 'Nutrison Protein intense']);
    expect(names(page.productsParenterale)).toEqual(['Réanutriflex Omega N8', 'Olimel N9', 'Mednutriflex Omega N5E']);
  });

});
