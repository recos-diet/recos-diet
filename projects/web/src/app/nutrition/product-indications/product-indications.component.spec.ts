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

import {TestBed} from '@angular/core/testing';
import {ProductIndicationsComponent} from './product-indications.component';

describe('ProductIndicationsComponent', () => {

  async function render(indications: string[]): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(ProductIndicationsComponent);
    fixture.componentRef.setInput('indications', indications);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('should list the indications', async () => {
    const element = await render(['Réa', 'sans électrolyte']);

    expect(element.querySelector('.product-indications')?.textContent).toBe('Réa, sans électrolyte');
  });

  it('should render nothing without indications', async () => {
    const element = await render([]);

    expect(element.querySelector('.product-indications')).toBeNull();
  });

});
