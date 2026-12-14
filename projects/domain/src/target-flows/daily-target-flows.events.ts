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

import {TargetFlowPhase} from './daily-target-flows';

export class DailyTargetFlowsUpdatedEvent {

  /**
   * @param phases the phases offered to the patient, in progression order; none once a new patient makes the patient
   * unknown
   * @param selectedPhase the phase chosen by the physician, among them; undefined without phases
   */
  constructor(public readonly phases: TargetFlowPhase[], public readonly selectedPhase?: TargetFlowPhase) {
  }
}
