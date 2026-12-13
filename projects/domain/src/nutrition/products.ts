/*
 * Copyright (c) 2022. Yann D'Isanto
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

import {DEFAULT_NUTRITION_TYPE, NutritionType} from './nutrition';
import {DomainEventBus} from '../domain.events';
import {AvailableProductsEvent, SelectedProductNutritionInfoEvent, SelectedProductEvent} from './products.events';
import {SelectedNutritionTypeEvent} from './nutrition.events';
import {SelectedPathologiesEvent} from '../pathologies/pathologies.event';
import {NewPatientEvent} from '../patient/patient.events';


export interface NutritionInfo {
  kcalPerLiter: number
  proteinsGramsPerLiter: number
}

export interface ProductNutritionRead {

  productNutritionInfo(productName: string): NutritionInfo

}

export type ProductNutritionRepository =
  | ProductNutritionRead

export interface ProductInfo {
  /**
   * The trade name alone: it identifies the product.
   */
  name: string
  /**
   * Short mentions shown after the name to help choose the product, such as « Réa » or « sans électrolyte ».
   */
  indications: string[]
  nutritionType: NutritionType
  compatibleWithAnorexia: boolean
  compatibleWithEerObesity: boolean
}

export interface ProductDetail {
  name: string
  indications: string[]
  description: string
  nutritionType: NutritionType
  nutritionInfo: NutritionInfo
}

export interface ProductsRead {

  /**
   * In display order: the first product of a nutrition type is its default product.
   */
  read(): ProductInfo[]

  productInfo(name: string): ProductInfo

  productDescription(name: string): string
}

export type ProductsRepository =
  | ProductsRead

/**
 * Pathologies that restrict the available products to the products they allow.
 */
interface ProductRestriction {
  appliesTo(pathologies: SelectedPathologiesEvent): boolean
  allows(product: ProductInfo): boolean
}

/**
 * Rules PR-2 (anorexia) and PR-3 (EER with obesity). They never apply together: anorexia excludes the other
 * pathologies (PA-3).
 */
const PRODUCT_RESTRICTIONS: ProductRestriction[] = [
  {
    appliesTo: pathologies => pathologies.hasAnorexia(),
    allows: product => product.compatibleWithAnorexia
  },
  {
    appliesTo: pathologies => pathologies.hasEerObesity(),
    allows: product => product.compatibleWithEerObesity
  },
];

export class Products {

  private selectedNutritionType: NutritionType = DEFAULT_NUTRITION_TYPE;

  private selectedProduct?: ProductInfo;

  private lastSelectedProducts = new Map<NutritionType, string | undefined>();

  private activeRestriction?: ProductRestriction;

  private availableProducts: ProductInfo[] = [];

  constructor(private repository: ProductsRepository, private productNutritionRepository: ProductNutritionRepository, private events: DomainEventBus) {
    this.events.subscribe(SelectedNutritionTypeEvent,
      evt => this.nutritionTypeChanged(evt.selectedNutritionType));
    this.events.subscribe(SelectedPathologiesEvent,
      evt => this.updatePatientPathologiesStatus(evt));
    this.events.subscribe(NewPatientEvent, () => this.selectDefaultProduct());
  }

  private nutritionTypeChanged(nutritionType: NutritionType) {
    this.selectedNutritionType = nutritionType;
    this.updateAvailableProducts();
    this.updateSelectedProductIfNecessary();
  }

  private updatePatientPathologiesStatus(event: SelectedPathologiesEvent) {
    const previousRestriction = this.activeRestriction;
    const restriction = PRODUCT_RESTRICTIONS.find(candidate => candidate.appliesTo(event));
    const restrictionIsLifted = previousRestriction !== undefined && previousRestriction !== restriction;
    this.activeRestriction = restriction;
    this.updateAvailableProducts();
    if (restrictionIsLifted) {
      this.selectDefaultProduct();
    } else {
      this.updateSelectedProductIfNecessary();
    }
  }

  private updateAvailableProducts() {
    const nutritionType = this.selectedNutritionType;
    const products = this.repository.read()
      .filter(product => product.nutritionType === nutritionType)
      .filter(product => this.isAllowed(product));
    this.availableProducts = products;
    this.events.publish(new AvailableProductsEvent(products));
  }

  private isAllowed(product: ProductInfo): boolean {
    return this.activeRestriction?.allows(product) ?? true;
  }

  /**
   * The available products keep the repository order, so the first one is the default product of the nutrition type
   * when it is compatible, and the first compatible product otherwise.
   * Keeps the selected product when no available product is compatible.
   */
  private updateSelectedProductIfNecessary() {
    const nutritionType = this.selectedNutritionType;
    const selectedProduct = this.selectedProduct;
    let compatibleProduct: ProductInfo | undefined;
    if (!selectedProduct || selectedProduct.nutritionType !== nutritionType) {
      const lastSelectedProduct = this.lastSelectedProducts.get(nutritionType);
      compatibleProduct = this.availableProducts.find(p => p.name === lastSelectedProduct) ?? this.availableProducts[0];
    } else if (!this.isAllowed(selectedProduct)) {
      compatibleProduct = this.availableProducts[0];
    }
    if (compatibleProduct) {
      this.updateSelectedProduct(compatibleProduct);
    }
  }

  /**
   * Rule PR-5: once a restriction is lifted, no other remains (PA-3) and every nutrition type starts again from its
   * default product, the first available one, so the last selected products are forgotten.
   * A new patient (P-6) starts from the same state. The nutrition type and the pathologies return to theirs through
   * their own events, which select the default product of the default nutrition type.
   */
  private selectDefaultProduct() {
    this.lastSelectedProducts.clear();
    const defaultProduct = this.availableProducts[0];
    if (defaultProduct && defaultProduct.name !== this.selectedProduct?.name) {
      this.updateSelectedProduct(defaultProduct);
    }
  }

  public selectProduct(product: string) {
    if (product !== this.selectedProduct?.name) {
      const productInfo = this.repository.productInfo(product);
      this.updateSelectedProduct(productInfo);
    }
  }

  private updateSelectedProduct(product: ProductInfo) {
    this.selectedProduct = product;
    const productName = product.name;
    this.lastSelectedProducts.set(product.nutritionType, productName);
    this.events.publish(new SelectedProductEvent(productName));
    const nutritionInfo = this.productNutritionRepository.productNutritionInfo(productName);
    this.events.publish(new SelectedProductNutritionInfoEvent(nutritionInfo));
  }

  public getSelectedProduct(): ProductInfo | undefined {
    return this.selectedProduct;
  }

  public listAvailableProducts(): ProductInfo[] {
    return this.availableProducts;
  }

  public listAllProducts(): ProductDetail[] {
    return this.repository.read().map(product => this.productDetail(product));
  }

  private productDetail(product: ProductInfo): ProductDetail {
    return {
      name: product.name,
      nutritionType: product.nutritionType,
      indications: product.indications,
      description: this.repository.productDescription(product.name),
      nutritionInfo: this.productNutritionRepository.productNutritionInfo(product.name)
    };
  }
}
