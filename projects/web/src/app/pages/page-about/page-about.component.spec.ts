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

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {ClinicalDataInfo, ClinicalDataInfoService} from '../../clinical-data-info/clinical-data-info.service';
import {PageAboutComponent} from './page-about.component';

describe('PageAboutComponent', () => {
  let fixture: ComponentFixture<PageAboutComponent>;

  async function givenClinicalDataInfo(info: ClinicalDataInfo) {
    const loadedInfo = Promise.resolve(info);
    await TestBed.configureTestingModule({
      imports: [PageAboutComponent],
      providers: [
        provideRouter([]),
        {provide: ClinicalDataInfoService, useValue: {get: () => loadedInfo}},
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PageAboutComponent);
    fixture.detectChanges();
    // the async pipe marks the view for check once the info is loaded, whenStable then waits for that refresh
    await loadedInfo;
    await fixture.whenStable();
  }

  function text(selector: string): string | undefined {
    return fixture.nativeElement.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim();
  }

  it('should show the date of the last validation of the recommendations', async () => {
    await givenClinicalDataInfo({lastValidation: {iso: '2026-12-13', display: '13/12/2026'}});

    expect(text('.last-validation'))
      .toBe('Dernière validation des recommandations par l\'équipe diététique : 13/12/2026');
    expect(fixture.nativeElement.querySelector('.last-validation time').getAttribute('datetime')).toBe('2026-12-13');
  });

  it('should show no date when there is none', async () => {
    await givenClinicalDataInfo({});

    expect(fixture.nativeElement.querySelector('.last-validation')).toBeNull();
  });

  it('should lead to the bibliography page for the sources', async () => {
    await givenClinicalDataInfo({});

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.sources a');
    expect(link.textContent).toBe('Bibliographie');
    expect(link.getAttribute('href')).toBe('/bibliography');
  });
});
