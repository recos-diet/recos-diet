/*
 * Copyright (c) 2022. Yann D'Isanto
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

import {Pathology} from './pathologies.data';

export class SelectedPathologiesEvent {
  constructor(public readonly pathologies: Pathology[]) {
  }

  hasAnorexia(): boolean {
    return !!this.pathologies
      .find(pathology => pathology === Pathology.ANOREXIE_MENTALE);
  }
  hasEer(): boolean {
    return !!this.pathologies
      .find(pathology => pathology === Pathology.CVVHDF);
  }
  hasObesity(): boolean {
    return !!this.pathologies
      .find(pathology => pathology === Pathology.OBESITE);
  }
  hasEerObesity(): boolean {
    return this.hasEer() && this.hasObesity();
  }
}

/**
 * The pathologies that can be checked or unchecked by hand changed.
 */
export class SelectablePathologiesUpdatedEvent {
  constructor(public readonly pathologies: Pathology[]) {
  }
}
