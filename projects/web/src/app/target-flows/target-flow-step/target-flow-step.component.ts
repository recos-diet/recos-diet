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
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {faCheck, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';
import {ProteinStatus, TargetFlowStep} from '@recos-diet/domain';
import {formatFrNumber, FrNumberPipe} from '../../fr-number.pipe';

/**
 * A step of the selected phase: its target flow, its real energy and proteins, and the alert beyond the maximum of the
 * phase (DC-6 to DC-8, DC-13).
 */
@Component({
  selector: 'app-target-flow-step',
  templateUrl: './target-flow-step.component.html',
  styleUrls: ['./target-flow-step.component.css'],
  // the spaces between elements keep the copied and the spoken texts apart, as in the mockup
  preserveWhitespaces: true,
  imports: [FaIconComponent, FrNumberPipe]
})
export class TargetFlowStepComponent {

  readonly step = input.required<TargetFlowStep>();

  /**
   * The maximum of the phase, in kcal/kg/day, quoted by the alert.
   */
  readonly maxEnergyPerKg = input.required<number>();

  readonly withNonNutritionalIntakes = computed(() => this.step().nonNutritionalEnergy > 0);
  readonly proteinsWithinTarget = computed(() => this.step().proteinStatus === ProteinStatus.WITHIN);

  readonly proteinStatus = computed(() => {
    const step = this.step();
    const gap = formatFrNumber(Math.abs(step.proteinGap), 1);
    switch (step.proteinStatus) {
      case ProteinStatus.ABOVE:
        return `Protéines au-dessus de la cible (+${gap} g/j)`;
      case ProteinStatus.BELOW:
        return `Protéines sous la cible (−${gap} g/j)`;
      default:
        return 'Protéines dans la cible';
    }
  });

  readonly faCheck = faCheck;
  readonly faTriangleExclamation = faTriangleExclamation;
}
