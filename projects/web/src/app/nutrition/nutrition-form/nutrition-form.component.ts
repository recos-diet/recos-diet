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

import {Component, inject} from '@angular/core';
import {faUtensils} from '@fortawesome/free-solid-svg-icons';
import {NutritionType} from '@recos-diet/domain';
import {NutritionService} from '../nutrition.service';
import {
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
  MatExpansionPanelDescription
} from '@angular/material/expansion';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {MatFormField, MatLabel} from '@angular/material/form-field';
import {MatSelect, MatOption, MatSelectTrigger} from '@angular/material/select';
import {ProductWarningsComponent} from './warnings/product-warnings.component';
import {AsyncPipe} from '@angular/common';
import {toSignal} from '@angular/core/rxjs-interop';
import {combineLatest} from 'rxjs';
import {map} from 'rxjs/operators';
import {ProductIndicationsComponent} from '../product-indications/product-indications.component';


@Component({
  selector: 'app-nutrition-form',
  templateUrl: './nutrition-form.component.html',
  styleUrls: ['./nutrition-form.component.css'],
  imports: [
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    FaIconComponent,
    MatExpansionPanelDescription,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    MatSelectTrigger,
    ProductIndicationsComponent,
    ProductWarningsComponent,
    AsyncPipe
  ]
})
export class NutritionFormComponent {

  private nutritionService = inject(NutritionService);

  faUtensils = faUtensils;
  enterale = NutritionType.ENTERALE
  parenterale = NutritionType.PARENTERALE

  selectedNutritionType$;
  availableProduct$;
  selectedProduct$;

  /**
   * The selected product among the available ones, so that the closed list shows its indications too.
   */
  readonly selectedProductInfo;

  constructor() {
    this.availableProduct$ = this.nutritionService.availableProducts$;
    this.selectedNutritionType$ = this.nutritionService.nutritionType$;
    this.selectedProduct$ = this.nutritionService.selectedProduct$;
    this.selectedProductInfo = toSignal(combineLatest([this.availableProduct$, this.selectedProduct$]).pipe(
      map(([products, selectedProduct]) => products.find(product => product.name === selectedProduct))
    ));
  }

  selectNutritionType(value: NutritionType) {
    this.nutritionService.selectNutritionType(value)
  }

  async selectProduct(value: string) {
    await this.nutritionService.selectProduct(value);
  }
}
