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

import {Component, computed, inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {MatCheckbox} from '@angular/material/checkbox';
import {map} from 'rxjs/operators';
import {Pathology} from '@recos-diet/domain';
import {DomainService} from '../../domain.service';
import {PathologiesService} from '../../pathologies/pathologies.service';
import {FrBoundsPipe} from '../fr-bounds.pipe';
import {TargetFlowsService} from '../target-flows.service';
import {TargetFlowStepComponent} from '../target-flow-step/target-flow-step.component';

/**
 * The selected phase: its protein target, the special case of the last phase (DC-11), and its steps in progression
 * order.
 */
@Component({
  selector: 'app-phase-detail',
  templateUrl: './phase-detail.component.html',
  styleUrls: ['./phase-detail.component.css'],
  // the spaces between elements keep the copied and the spoken texts apart, as in the mockup
  preserveWhitespaces: true,
  imports: [FrBoundsPipe, MatCheckbox, TargetFlowStepComponent]
})
export class PhaseDetailComponent {

  private readonly domainService = inject(DomainService);

  private readonly targetFlows = toSignal(inject(TargetFlowsService).targetFlows$, {requireSync: true});
  readonly selectedPhase = computed(() => this.targetFlows().selectedPhase);

  readonly patientHasAnorexia = toSignal(
    inject(PathologiesService).selectedPathologies$.pipe(map(pathologies => pathologies.includes(Pathology.ANOREXIE_MENTALE))),
    {initialValue: false});

  selectSpecialCase(selected: boolean) {
    this.domainService.targetFlows.selectSpecialCase(selected);
  }
}
