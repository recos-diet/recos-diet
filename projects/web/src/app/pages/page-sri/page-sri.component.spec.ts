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
import {Bibliography, BibliographyEntry} from '@recos-diet/domain';
import bibliographyAsset from '../../../assets/bibliography.json';
import {MemoryBibliographyRepository} from '../../../infra/memory-bibliography.repository';
import {DomainService} from '../../domain.service';
import {PageSriComponent} from './page-sri.component';

describe('PageSriComponent', () => {
  let fixture: ComponentFixture<PageSriComponent>;
  const entries = bibliographyAsset as BibliographyEntry[];

  beforeEach(async () => {
    const bibliography = new Bibliography(new MemoryBibliographyRepository(entries));
    await TestBed.configureTestingModule({
      imports: [PageSriComponent],
      providers: [
        provideRouter([]),
        {provide: DomainService, useValue: {bibliography}},
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PageSriComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should cite the NICE criteria in the title', () => {
    const niceIndex = entries.find(entry => entry.reference === 'nice')?.index;
    const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('mat-card-title a.biblio-link'));

    expect(niceIndex).toBeDefined();
    expect(links.map(link => link.textContent)).toEqual([`[${niceIndex}]`]);
    expect(links[0].getAttribute('href')).toBe(`/bibliography?index=${niceIndex}`);
  });
});
