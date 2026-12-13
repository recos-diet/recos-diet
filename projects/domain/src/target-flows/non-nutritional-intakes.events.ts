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

import {NonNutritionalIntake} from './non-nutritional-intakes';

export class NonNutritionalIntakesUpdatedEvent {

  /**
   * @param intakes every intake, selected or not, in display order
   * @param energy the energy of the selected intakes whose flow is known, in kcal/day
   * @param energyPerKg the same energy per kg of adjusted weight, undefined while the patient is unknown
   */
  constructor(
    public readonly intakes: NonNutritionalIntake[],
    public readonly energy: number,
    public readonly energyPerKg?: number) {
  }
}
