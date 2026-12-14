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

const formats = new Map<number, Intl.NumberFormat>();

/**
 * Formats a number the French way: decimal comma, no trailing zero (9 and not 9,0), at most the given decimals
 * (rule DC-14 of docs/regles-recommandations.md).
 */
export function formatFrNumber(value: number, maximumFractionDigits = 0): string {
  let format = formats.get(maximumFractionDigits);
  if (!format) {
    format = new Intl.NumberFormat('fr-FR', {maximumFractionDigits});
    formats.set(maximumFractionDigits, format);
  }
  return format.format(value);
}

@Pipe({name: 'frNumber'})
export class FrNumberPipe implements PipeTransform {

  /**
   * @return an empty text for an unknown value, such as the BMI of a patient without height or weight
   */
  transform(value: number | undefined, maximumFractionDigits = 0): string {
    return value === undefined ? '' : formatFrNumber(value, maximumFractionDigits);
  }
}
