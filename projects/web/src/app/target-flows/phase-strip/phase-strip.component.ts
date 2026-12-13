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

import {afterNextRender, Component, computed, ElementRef, inject, Injector} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {DomainService} from '../../domain.service';
import {FrBoundsPipe} from '../fr-bounds.pipe';
import {TargetFlowsService} from '../target-flows.service';

/**
 * The move along the strip for each arrow key.
 */
const ARROW_MOVES: Partial<Record<string, number>> = {ArrowRight: 1, ArrowLeft: -1};

/**
 * The strip of chevrons that selects the phase of the patient, with the bounds of the recommendations (DC-10).
 */
@Component({
  selector: 'app-phase-strip',
  templateUrl: './phase-strip.component.html',
  styleUrls: ['./phase-strip.component.css'],
  // the spaces between elements keep the copied and the spoken texts apart, as in the mockup
  preserveWhitespaces: true,
  imports: [FrBoundsPipe]
})
export class PhaseStripComponent {

  private readonly domainService = inject(DomainService);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  private readonly targetFlows = toSignal(inject(TargetFlowsService).targetFlows$, {requireSync: true});
  readonly phases = computed(() => this.targetFlows().phases);
  readonly selectedRank = computed(() => this.targetFlows().selectedPhase?.rank);

  selectPhase(rank: number) {
    this.domainService.targetFlows.selectPhase(rank);
  }

  /**
   * The left and right arrows move the selection along the strip, as in a tab list.
   */
  moveSelection(event: KeyboardEvent) {
    const move = ARROW_MOVES[event.key];
    if (move === undefined) {
      return;
    }
    const ranks = this.phases().map(phase => phase.rank);
    const rank: number | undefined = ranks[ranks.findIndex(candidate => candidate === this.selectedRank()) + move];
    if (rank === undefined) {
      return;
    }
    event.preventDefault();
    this.selectPhase(rank);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`[role=tab][data-rank="${rank}"]`)?.focus(),
      {injector: this.injector});
  }
}
