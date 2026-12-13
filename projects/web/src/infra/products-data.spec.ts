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

import {InMemoryDomainEventBus, NutritionType, Products, SelectedNutritionTypeEvent} from '@recos-diet/domain';
import {JsonProducts, MemoryProductsRepository} from './memory-products.repository';
import productsAsset from '../assets/products.json';

describe('products data', () => {

  const jsonProducts = productsAsset as JsonProducts;

  it('should have unique product names', () => {
    const names = jsonProducts.products.map(product => product.name);
    expect(new Set(names).size).toBe(names.length);
  });

  // PR-4 of docs/regles-recommandations.md: the default product is the first one of its type in products.json.
  [
    {nutritionType: NutritionType.ENTERALE, expected: 'Nutrison Protein Plus Energy'},
    {nutritionType: NutritionType.PARENTERALE, expected: 'Réanutriflex Omega N8'},
  ].forEach(({nutritionType, expected}) => {
    it(`should select ${expected} by default in ${nutritionType}`, () => {
      const events = new InMemoryDomainEventBus();
      const repository = new MemoryProductsRepository(jsonProducts);
      const products = new Products(repository, repository, events);

      events.publish(new SelectedNutritionTypeEvent(nutritionType));

      // The name may end with an indication in parentheses, such as « (Réa) ».
      expect(products.getSelectedProduct()?.name).toMatch(new RegExp(`^${expected}( \\(.+\\))?$`));
    });
  });

});
