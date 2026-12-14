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

import type {Mock} from 'vitest';
import {TestBed} from '@angular/core/testing';
import {JsonAssetLoaderService} from '../../infra/json-asset-loader.service';
import {ClinicalDataInfoService, toValidationDate} from './clinical-data-info.service';

describe('ClinicalDataInfoService', () => {
  let service: ClinicalDataInfoService;

  function givenLoad(load: Mock) {
    TestBed.configureTestingModule({
      providers: [{provide: JsonAssetLoaderService, useValue: {load}}]
    });
    service = TestBed.inject(ClinicalDataInfoService);
  }

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('should load clinical-data-info.json once for all its readers', async () => {
    const load = vi.fn().mockResolvedValue({lastValidationDate: '2026-12-13'});
    givenLoad(load);

    await Promise.all([service.get(), service.get()]);

    expect(load).toHaveBeenCalledExactlyOnceWith('clinical-data-info');
  });

  it('should give the date of the last validation in both forms', async () => {
    givenLoad(vi.fn().mockResolvedValue({lastValidationDate: '2026-12-13'}));

    const info = await service.get();

    expect(info.lastValidation).toEqual({iso: '2026-12-13', display: '13/12/2026'});
  });

  it('should give no date when the date is not a yyyy-mm-dd one', async () => {
    givenLoad(vi.fn().mockResolvedValue({lastValidationDate: '13/12/2026'}));

    const info = await service.get();

    expect(info.lastValidation).toBeUndefined();
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('should give no date when clinical-data-info.json cannot be read', async () => {
    givenLoad(vi.fn().mockRejectedValue(new Error('offline')));

    const info = await service.get();

    expect(info.lastValidation).toBeUndefined();
    expect(console.warn).toHaveBeenCalledOnce();
  });
});

describe('toValidationDate', () => {

  it('should write the date day first, as French readers do', () => {
    expect(toValidationDate('2027-01-05')).toEqual({iso: '2027-01-05', display: '05/01/2027'});
  });

  ['2026-02-30', '2026-13-01', '2026-12-1', ' 2026-12-13', '2026-12-13T00:00:00Z', '', 20261213, undefined, null]
    .forEach(isoDate => {
      it(`should reject ${JSON.stringify(isoDate)}`, () => {
        expect(toValidationDate(isoDate)).toBeUndefined();
      });
    });
});
