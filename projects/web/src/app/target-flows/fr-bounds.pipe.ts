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

import {Pipe, PipeTransform} from '@angular/core';
import {Bounds} from '@recos-diet/domain';
import {formatFrNumber} from '../fr-number.pipe';

/**
 * Bounds of a recommendation: « ≤ 0,4 » without lower bound, « 6 » for a single value, « 10 à 20 » otherwise.
 */
@Pipe({name: 'frBounds'})
export class FrBoundsPipe implements PipeTransform {

  transform(bounds: Bounds, maximumFractionDigits = 0): string {
    const max = formatFrNumber(bounds.max, maximumFractionDigits);
    if (bounds.min === undefined) {
      return `≤ ${max}`;
    }
    const min = formatFrNumber(bounds.min, maximumFractionDigits);
    return min === max ? max : `${min} à ${max}`;
  }
}
