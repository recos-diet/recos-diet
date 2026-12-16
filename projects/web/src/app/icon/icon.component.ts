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

import {Component, computed, input} from '@angular/core';
import {IconDefinition} from '@fortawesome/free-solid-svg-icons';

/**
 * A Font Awesome icon drawn from its definition (`faBars`... of `@fortawesome/free-solid-svg-icons`), as the
 * `<fa-icon>` of `@fortawesome/angular-fontawesome` drew it, without `@fortawesome/fontawesome-svg-core`: that
 * runtime weighed about 95 kB of the initial bundle for one path per icon. Decorative only: the caller sets
 * `aria-hidden="true"`.
 */
@Component({
  selector: 'app-icon',
  template: '<svg [attr.viewBox]="viewBox()" focusable="false"><path fill="currentColor" [attr.d]="path()"/></svg>',
  // the base style of .svg-inline--fa in Font Awesome 7: one line high, 1.25em wide whatever the icon
  styles: 'svg {box-sizing: content-box; display: inline-block; height: 1em; overflow: visible; '
    + 'vertical-align: -0.125em; width: 1.25em}'
})
export class IconComponent {

  readonly icon = input.required<IconDefinition>();

  readonly viewBox = computed(() => {
    const [width, height] = this.icon().icon;
    return `0 0 ${width} ${height}`;
  });

  // a solid icon has a single path; a duotone one (an array) is not used here
  readonly path = computed(() => {
    const path = this.icon().icon[4];
    return Array.isArray(path) ? path.join(' ') : path;
  });
}
