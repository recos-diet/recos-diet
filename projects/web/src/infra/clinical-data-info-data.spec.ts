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

import {JsonClinicalDataInfo, toValidationDate} from '../app/clinical-data-info/clinical-data-info.service';
import clinicalDataInfoAsset from '../assets/clinical-data-info.json';

describe('clinical data info', () => {

  const json = clinicalDataInfoAsset as JsonClinicalDataInfo;

  // section 9 of docs/regles-recommandations.md: the date of its last row that changes what the application recommends
  it('should date the last validation of the recommendations with a yyyy-mm-dd day', () => {
    expect(toValidationDate(json.lastValidationDate)).toBeDefined();
  });

  it('should not date the last validation in the future', () => {
    const today = new Date().toISOString().slice(0, 10);

    expect(json.lastValidationDate <= today).toBe(true);
  });
});
