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

import {TargetFlowPhaseDefinition, TargetFlowPhasesRead} from '@recos-diet/domain';

export class MemoryTargetFlowPhasesRepository implements TargetFlowPhasesRead {

  constructor(private jsonPhases: JsonTargetFlowPhases) {
  }

  read(): TargetFlowPhaseDefinition[] {
    return this.jsonPhases.phases;
  }
}

export interface JsonTargetFlowPhases {
  /**
   * In progression order: the rank of a phase is its position, from 1.
   */
  phases: TargetFlowPhaseDefinition[]
}
