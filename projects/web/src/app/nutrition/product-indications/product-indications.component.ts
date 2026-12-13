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

import {Component, input} from '@angular/core';

/**
 * The indications of a product (rule PR-6), shown after its name.
 */
@Component({
  selector: 'app-product-indications',
  templateUrl: './product-indications.component.html',
  styleUrls: ['./product-indications.component.css']
})
export class ProductIndicationsComponent {

  readonly indications = input.required<string[]>();

}
