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

import {NonNutritionalIntakeDefinition, NonNutritionalIntakesRead} from '@recos-diet/domain';

export class MemoryNonNutritionalIntakesRepository implements NonNutritionalIntakesRead {

  constructor(private jsonIntakes: JsonNonNutritionalIntakes) {
  }

  read(): NonNutritionalIntakeDefinition[] {
    return this.jsonIntakes.intakes;
  }
}

export interface JsonNonNutritionalIntakes {
  /**
   * In display order. A fixed intake gives kcalPerDay; an intake with a flow gives its flowUnit, and either its
   * kcalPerLiter or its variants, the first one by default.
   */
  intakes: NonNutritionalIntakeDefinition[]
}
