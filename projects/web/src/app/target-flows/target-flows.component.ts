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

import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {NonNutritionalIntakesComponent} from './non-nutritional-intakes/non-nutritional-intakes.component';
import {PhaseStripComponent} from './phase-strip/phase-strip.component';
import {PhaseDetailComponent} from './phase-detail/phase-detail.component';
import {TargetFlowsService} from './target-flows.service';

/**
 * The « Débits cibles » card: the non-nutritional intakes, the strip that selects the phase of the patient, then the
 * steps of the selected phase (rules DC-4 to DC-14 of docs/regles-recommandations.md), as in the validated mockup
 * docs/debits-cibles/maquettes.html. Until the height and the weight of the patient are known, a message replaces the
 * strip and the steps (DC-3).
 */
@Component({
  selector: 'app-target-flows',
  templateUrl: './target-flows.component.html',
  styleUrls: ['./target-flows.component.css'],
  imports: [NonNutritionalIntakesComponent, PhaseStripComponent, PhaseDetailComponent]
})
export class TargetFlowsComponent {

  private readonly targetFlows = toSignal(inject(TargetFlowsService).targetFlows$, {requireSync: true});
  readonly patientKnown = computed(() => this.targetFlows().phases.length > 0);
}
