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

import {Injectable, inject} from '@angular/core';
import {JsonAssetLoaderService} from '../../infra/json-asset-loader.service';

const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

@Injectable({
  providedIn: 'root'
})
export class ClinicalDataInfoService {

  private jsonAssets = inject(JsonAssetLoaderService);
  // loaded once, on the first visit of the about page
  private info?: Promise<ClinicalDataInfo>;

  public get(): Promise<ClinicalDataInfo> {
    this.info ??= this.load();
    return this.info;
  }

  private async load(): Promise<ClinicalDataInfo> {
    let json: JsonClinicalDataInfo;
    try {
      json = await this.jsonAssets.load<JsonClinicalDataInfo>('clinical-data-info');
    } catch (error) {
      // the about page then shows no date rather than an error
      console.warn('clinical-data-info.json could not be read:', error);
      return {};
    }
    const lastValidation = toValidationDate(json.lastValidationDate);
    if (!lastValidation) {
      console.warn('lastValidationDate ignored, it is not a yyyy-mm-dd date:', json.lastValidationDate);
    }
    return {lastValidation};
  }
}

/** The date in clinical-data-info.json, `yyyy-mm-dd`, and as French readers write it, `dd/mm/yyyy`. */
export function toValidationDate(isoDate: unknown): ValidationDate | undefined {
  const parts = typeof isoDate === 'string' ? isoDatePattern.exec(isoDate) : null;
  if (!parts) {
    return undefined;
  }
  const [, year, month, day] = parts;
  // rejects a day the calendar does not have, such as 2026-02-30, which Date would move to March
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) {
    return undefined;
  }
  return {iso: `${year}-${month}-${day}`, display: `${day}/${month}/${year}`};
}

export interface ValidationDate {
  readonly iso: string;
  readonly display: string;
}

export interface ClinicalDataInfo {
  // date of the last validation of the recommendations by the dietetics team (section 9 of docs/regles-recommandations.md)
  readonly lastValidation?: ValidationDate;
}

export interface JsonClinicalDataInfo {
  lastValidationDate: string;
}
