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

import {NutritionInfo, ProductInfo, ProductNutritionRepository, Products, ProductsRepository} from './products';
import {NutritionType} from './nutrition';
import {SelectedNutritionTypeEvent} from './nutrition.events';
import {AvailableProductsEvent, SelectedProductEvent} from './products.events';
import {Pathologies} from '../pathologies/pathologies';
import {Pathology} from '../pathologies/pathologies.data';
import {SelectedPathologiesEvent} from '../pathologies/pathologies.event';
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {DomainEventBus} from '../domain.events';
import {EventsCaptor} from '../shared.spec';
import {InMemoryDomainEventBus} from '../in-memory-domain-event-bus';

// Extract of products.json: the first product of each type is its default product.
const PRODUCTS: ProductInfo[] = [
  {name: 'Nutrison Protein Plus Energy', indications: [], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Peptamen HN', indications: ['malabsorption'], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Sondalis Junior Standard', indications: ['anorexie mentale'], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: true, compatibleWithEer: false},
  {name: 'Nutrison Protein intense', indications: [], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: false, compatibleWithEer: true},
  {name: 'Réanutriflex Omega N8', indications: ['Réa', 'sans électrolyte'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Periolimel N4E', indications: ['VVP', 'Midline'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: true, compatibleWithEer: false},
  {name: 'SMOFKABIVEN PROTEINE N10', indications: ['Réa', 'CVVH'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: false, compatibleWithEer: true},
];

const PRODUCTS_WITHOUT_EER = PRODUCTS.filter(product => !product.compatibleWithEer);

class TestProductsRepository implements ProductsRepository, ProductNutritionRepository {

  constructor(private products: ProductInfo[] = PRODUCTS) {
  }

  read(): ProductInfo[] {
    return this.products;
  }

  productInfo(name: string): ProductInfo {
    const product = this.products.find(entity => entity.name === name);
    if (!product) {
      throw new Error(`Unknown product: ${name}`);
    }
    return product;
  }

  productDescription(name: string): string {
    return `Description de ${name}`;
  }

  productNutritionInfo(): NutritionInfo {
    return {kcalPerLiter: 1000, proteinsGramsPerLiter: 50};
  }
}

describe('Products', () => {

  let events: DomainEventBus;
  let products: Products;

  beforeEach(() => {
    givenProducts(PRODUCTS);
  });

  function givenProducts(productInfos: ProductInfo[]) {
    events = new InMemoryDomainEventBus();
    const repository = new TestProductsRepository(productInfos);
    products = new Products(repository, repository, events);
    events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));
  }

  function selectedProduct(): string | undefined {
    return products.getSelectedProduct()?.name;
  }

  function availableProducts(): string[] {
    return products.listAvailableProducts().map(product => product.name);
  }

  it('should select the default product of the nutrition type', () => {
    expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');

    events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));

    expect(selectedProduct()).toBe('Réanutriflex Omega N8');
  });

  it('should select the first product of the nutrition type by default', () => {
    const repository = new TestProductsRepository([...PRODUCTS].reverse());
    const reversedProducts = new Products(repository, repository, events);

    events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));
    expect(reversedProducts.getSelectedProduct()?.name).toBe('Nutrison Protein intense');

    events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
    expect(reversedProducts.getSelectedProduct()?.name).toBe('SMOFKABIVEN PROTEINE N10');
  });

  it('should list the products of the nutrition type in the repository order', () => {
    expect(availableProducts()).toEqual([
      'Nutrison Protein Plus Energy', 'Peptamen HN', 'Sondalis Junior Standard', 'Nutrison Protein intense'
    ]);
  });

  it('should list all the products in the repository order', () => {
    expect(products.listAllProducts().map(product => product.name)).toEqual(PRODUCTS.map(product => product.name));
  });

  it('should detail the indications and the description of each product', () => {
    const detail = products.listAllProducts().find(product => product.name === 'Réanutriflex Omega N8');

    expect(detail?.indications).toEqual(['Réa', 'sans électrolyte']);
    expect(detail?.description).toBe('Description de Réanutriflex Omega N8');
  });

  it('should publish the indications of the available products', () => {
    const eventsCaptor = new EventsCaptor(AvailableProductsEvent, events);

    events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));

    eventsCaptor.expectEventsCount(1);
    const availableProducts = eventsCaptor.mapSingleEvent(evt => evt.availableProducts);
    eventsCaptor.close();
    expect(availableProducts.map(product => product.indications)).toEqual([
      ['Réa', 'sans électrolyte'], ['VVP', 'Midline'], ['Réa', 'CVVH']
    ]);
  });

  it('should select the first compatible product when the default product is not compatible', () => {
    events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));
    events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));

    expect(selectedProduct()).toBe('Periolimel N4E');
  });

  it('should restore the last selected product of the nutrition type', () => {
    products.selectProduct('Peptamen HN');

    events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
    events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));

    expect(selectedProduct()).toBe('Peptamen HN');
  });

  it('should not publish when selecting the selected product', () => {
    const eventsCaptor = new EventsCaptor(SelectedProductEvent, events);

    products.selectProduct('Nutrison Protein Plus Energy');

    eventsCaptor.expectEventsCount(0);
    eventsCaptor.close();
  });

  it('should select a product compatible with anorexia', () => {
    events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));

    expect(availableProducts()).toEqual(['Sondalis Junior Standard']);
    expect(selectedProduct()).toBe('Sondalis Junior Standard');
  });

  it('should only offer and select the enteral product compatible with EER', () => {
    events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));

    expect(availableProducts()).toEqual(['Nutrison Protein intense']);
    expect(selectedProduct()).toBe('Nutrison Protein intense');
  });

  it('should only offer and select the parenteral product compatible with EER', () => {
    events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
    events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));

    expect(availableProducts()).toEqual(['SMOFKABIVEN PROTEINE N10']);
    expect(selectedProduct()).toBe('SMOFKABIVEN PROTEINE N10');
  });

  it('should only offer the product compatible with EER with obesity too', () => {
    events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF, Pathology.OBESITE]));

    expect(availableProducts()).toEqual(['Nutrison Protein intense']);
    expect(selectedProduct()).toBe('Nutrison Protein intense');
  });

  it('should not filter products on obesity without EER', () => {
    events.publish(new SelectedPathologiesEvent([Pathology.OBESITE]));

    expect(availableProducts()).toHaveLength(4);
    expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
  });

  it('should keep the selected product when no product is compatible', () => {
    givenProducts(PRODUCTS_WITHOUT_EER);
    products.selectProduct('Peptamen HN');

    expect(() => events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF])))
      .not.toThrow();

    expect(availableProducts()).toEqual([]);
    expect(selectedProduct()).toBe('Peptamen HN');
  });

  it('should not fail on a nutrition type without compatible product', () => {
    givenProducts(PRODUCTS_WITHOUT_EER);
    events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));

    expect(() => events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE))).not.toThrow();

    expect(availableProducts()).toEqual([]);
  });

  describe('when a restriction is lifted', () => {

    it('should select the default enteral product when anorexia is unchecked', () => {
      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));
      expect(selectedProduct()).toBe('Sondalis Junior Standard');

      events.publish(new SelectedPathologiesEvent([]));

      expect(availableProducts()).toHaveLength(4);
      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should select the default parenteral product when anorexia is unchecked', () => {
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));
      expect(selectedProduct()).toBe('Periolimel N4E');

      events.publish(new SelectedPathologiesEvent([]));

      expect(selectedProduct()).toBe('Réanutriflex Omega N8');
    });

    it('should select the default enteral product when EER is unchecked', () => {
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));
      expect(selectedProduct()).toBe('Nutrison Protein intense');

      events.publish(new SelectedPathologiesEvent([]));

      expect(availableProducts()).toHaveLength(4);
      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should select the default parenteral product when EER is unchecked', () => {
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));
      expect(selectedProduct()).toBe('SMOFKABIVEN PROTEINE N10');

      events.publish(new SelectedPathologiesEvent([]));

      expect(selectedProduct()).toBe('Réanutriflex Omega N8');
    });

    it('should select the default product when EER is unchecked with obesity', () => {
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF, Pathology.OBESITE]));

      events.publish(new SelectedPathologiesEvent([Pathology.OBESITE]));

      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should forget the last selected product of the other nutrition type', () => {
      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));

      events.publish(new SelectedPathologiesEvent([]));
      events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));

      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should forget a product selected before the restriction', () => {
      products.selectProduct('Peptamen HN');
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));

      events.publish(new SelectedPathologiesEvent([]));
      events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));

      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should not publish when the default product is already selected', () => {
      givenProducts(PRODUCTS_WITHOUT_EER);
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));
      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
      const eventsCaptor = new EventsCaptor(SelectedProductEvent, events);

      events.publish(new SelectedPathologiesEvent([]));

      eventsCaptor.expectEventsCount(0);
      eventsCaptor.close();
      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });
  });

  describe('when no restriction is lifted', () => {

    it('should keep the product selected under a restriction that remains', () => {
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));
      const eventsCaptor = new EventsCaptor(SelectedProductEvent, events);

      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF, Pathology.OH]));
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF, Pathology.OBESITE]));
      events.publish(new SelectedPathologiesEvent([Pathology.CVVHDF]));

      eventsCaptor.expectEventsCount(0);
      eventsCaptor.close();
      expect(selectedProduct()).toBe('SMOFKABIVEN PROTEINE N10');
    });

    it('should keep the manually selected product when no restriction existed', () => {
      products.selectProduct('Peptamen HN');
      const eventsCaptor = new EventsCaptor(SelectedProductEvent, events);

      events.publish(new SelectedPathologiesEvent([Pathology.OH, Pathology.CIRRHOTIQUE]));
      events.publish(new SelectedPathologiesEvent([Pathology.CIRRHOTIQUE]));
      events.publish(new SelectedPathologiesEvent([]));

      eventsCaptor.expectEventsCount(0);
      eventsCaptor.close();
      expect(selectedProduct()).toBe('Peptamen HN');
    });

    it('should still restore the last selected product of the nutrition type', () => {
      products.selectProduct('Peptamen HN');
      events.publish(new SelectedPathologiesEvent([Pathology.OH]));

      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
      events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));

      expect(selectedProduct()).toBe('Peptamen HN');
    });
  });

  describe('new patient', () => {

    it('should select the default product of the nutrition type', () => {
      products.selectProduct('Peptamen HN');

      events.publish(new NewPatientEvent());

      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should forget the last selected product of the other nutrition type', () => {
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));
      products.selectProduct('Periolimel N4E');
      events.publish(new SelectedNutritionTypeEvent(NutritionType.ENTERALE));

      events.publish(new NewPatientEvent());
      events.publish(new SelectedNutritionTypeEvent(NutritionType.PARENTERALE));

      expect(selectedProduct()).toBe('Réanutriflex Omega N8');
    });

    it('should not publish when the default product is already selected', () => {
      const eventsCaptor = new EventsCaptor(SelectedProductEvent, events);

      events.publish(new NewPatientEvent());

      eventsCaptor.expectEventsCount(0);
      eventsCaptor.close();
    });
  });

  describe('with Pathologies', () => {

    let pathologies: Pathologies;

    beforeEach(() => {
      pathologies = new Pathologies(events);
    });

    const PATIENT_UNDER_30 = new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.2, adjustedWeightKg: 66.2});
    const OBESE_PATIENT = new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 100, bmi: 34.6, adjustedWeightKg: 79.2});

    it('should select the product compatible with EER when EER is checked with a bmi under 30', () => {
      events.publish(PATIENT_UNDER_30);

      pathologies.addPathologyToSelection(Pathology.CVVHDF);

      expect(pathologies.selectedPathologies).toEqual([Pathology.CVVHDF]);
      expect(availableProducts()).toEqual(['Nutrison Protein intense']);
      expect(selectedProduct()).toBe('Nutrison Protein intense');
    });

    it('should select the default product when EER is checked then unchecked', () => {
      events.publish(PATIENT_UNDER_30);
      pathologies.addPathologyToSelection(Pathology.CVVHDF);

      pathologies.removePathologyFromSelection(Pathology.CVVHDF);

      expect(availableProducts()).toHaveLength(4);
      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });

    it('should keep the product compatible with EER when bmi crosses 30 with EER', () => {
      events.publish(PATIENT_UNDER_30);
      pathologies.addPathologyToSelection(Pathology.CVVHDF);
      const eventsCaptor = new EventsCaptor(SelectedProductEvent, events);

      events.publish(OBESE_PATIENT);
      expect(pathologies.selectedPathologies).toEqual([Pathology.CVVHDF, Pathology.OBESITE]);
      events.publish(PATIENT_UNDER_30);
      expect(pathologies.selectedPathologies).toEqual([Pathology.CVVHDF]);

      eventsCaptor.expectEventsCount(0);
      eventsCaptor.close();
      expect(availableProducts()).toEqual(['Nutrison Protein intense']);
      expect(selectedProduct()).toBe('Nutrison Protein intense');
    });

    it('should offer every product to an obese patient without EER', () => {
      events.publish(OBESE_PATIENT);

      expect(pathologies.selectedPathologies).toEqual([Pathology.OBESITE]);
      expect(availableProducts()).toHaveLength(4);
      expect(selectedProduct()).toBe('Nutrison Protein Plus Energy');
    });
  });

});
