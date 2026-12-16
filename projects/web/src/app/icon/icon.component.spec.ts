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
import {faBars, faTriangleExclamation, IconDefinition} from '@fortawesome/free-solid-svg-icons';
import {IconComponent} from './icon.component';

describe('IconComponent', () => {

  async function render(icon: IconDefinition): Promise<SVGSVGElement> {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('icon', icon);
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('svg');
  }

  [faBars, faTriangleExclamation].forEach(icon => {
    it(`should draw ${icon.iconName} from its definition`, async () => {
      const [width, height, , , path] = icon.icon;

      const svg = await render(icon);

      expect(svg.getAttribute('viewBox')).toBe(`0 0 ${width} ${height}`);
      expect(svg.querySelector('path')?.getAttribute('d')).toBe(path);
      expect(svg.querySelector('path')?.getAttribute('fill')).toBe('currentColor');
    });
  });

  it('should draw the new icon when the input changes', async () => {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('icon', faBars);
    await fixture.whenStable();

    fixture.componentRef.setInput('icon', faTriangleExclamation);
    await fixture.whenStable();

    const svg: SVGSVGElement = fixture.nativeElement.querySelector('svg');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(faTriangleExclamation.icon[4]);
  });

  it('should keep the svg out of the keyboard navigation', async () => {
    const svg = await render(faBars);

    expect(svg.getAttribute('focusable')).toBe('false');
  });
});
