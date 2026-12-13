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

import {afterNextRender, Component, computed, effect, ElementRef, inject, Injector, signal, untracked} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {AbstractControl, FormsModule} from '@angular/forms';
import {ErrorStateMatcher} from '@angular/material/core';
import {MatCheckbox} from '@angular/material/checkbox';
import {MatError, MatFormField, MatSuffix} from '@angular/material/form-field';
import {MatInput} from '@angular/material/input';
import {MatOption, MatSelect} from '@angular/material/select';
import {NonNutritionalIntake} from '@recos-diet/domain';
import {DomainService} from '../../domain.service';
import {FrNumberPipe} from '../../fr-number.pipe';
import {TargetFlowsService} from '../target-flows.service';

/**
 * An integer, or a number with one decimal, with a decimal comma or point (DC-12).
 */
const FLOW_PATTERN = /^\d+([.,]\d)?$/;

/**
 * The error of a flow shows as soon as something is typed, or once its field is left.
 */
class FlowErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null): boolean {
    return !!control && control.invalid && (control.dirty || control.touched);
  }
}

/**
 * The non-nutritional intakes of the patient: informative, they never change the target flows (DC-8, DC-12).
 */
@Component({
  selector: 'app-non-nutritional-intakes',
  templateUrl: './non-nutritional-intakes.component.html',
  styleUrls: ['./non-nutritional-intakes.component.css'],
  // the spaces between elements keep the copied and the spoken texts apart, as in the mockup
  preserveWhitespaces: true,
  imports: [
    FormsModule,
    FrNumberPipe,
    MatCheckbox,
    MatError,
    MatFormField,
    MatInput,
    MatOption,
    MatSelect,
    MatSuffix,
  ]
})
export class NonNutritionalIntakesComponent {

  private readonly domainService = inject(DomainService);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly nonNutritionalIntakes = toSignal(inject(TargetFlowsService).nonNutritionalIntakes$, {requireSync: true});
  readonly anyIntakeSelected = computed(() => this.nonNutritionalIntakes().intakes.some(intake => intake.selected));

  readonly flowPattern = FLOW_PATTERN;
  readonly flowErrorStateMatcher = new FlowErrorStateMatcher();

  /**
   * The text typed in the flow field of each selected intake, by name: the domain only keeps the valid flows.
   */
  private readonly flowTexts = signal<Partial<Record<string, string>>>({});

  constructor() {
    // an intake unselected, by its checkbox or for a new patient, starts again from an empty field; the field itself
    // leaves the page with the intake, and comes back without error
    effect(() => {
      const unselectedNames = this.nonNutritionalIntakes().intakes
        .filter(intake => !intake.selected)
        .map(intake => intake.name);
      untracked(() => {
        const texts = this.flowTexts();
        if (unselectedNames.some(name => name in texts)) {
          this.flowTexts.set(Object.fromEntries(Object.entries(texts).filter(([name]) => !unselectedNames.includes(name))));
        }
      });
    });
  }

  flowText(intake: NonNutritionalIntake): string {
    return this.flowTexts()[intake.name] ?? '';
  }

  updateFlow(intake: NonNutritionalIntake, text: string) {
    this.flowTexts.update(texts => ({...texts, [intake.name]: text}));
    this.domainService.nonNutritionalIntakes.updateFlow(intake.name, parseFlow(text));
  }

  selectIntake(intake: NonNutritionalIntake, selected: boolean) {
    this.domainService.nonNutritionalIntakes.select(intake.name, selected);
    if (selected) {
      this.focusFlowOf(intake);
    }
  }

  /**
   * Choosing a variant selects the intake: its flow is the next entry expected, unless already typed.
   */
  selectVariant(intake: NonNutritionalIntake, variant: string) {
    this.domainService.nonNutritionalIntakes.selectVariant(intake.name, variant);
    if (this.flowText(intake) === '') {
      this.focusFlowOf(intake);
    }
  }

  private focusFlowOf(intake: NonNutritionalIntake) {
    if (intake.flowUnit !== undefined) {
      afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`input[data-intake="${intake.name}"]`)?.focus(),
        {injector: this.injector});
    }
  }
}

/**
 * @return the flow typed, NaN when it is not an integer or a number with one decimal: the intake is then not counted
 */
function parseFlow(text: string): number {
  const flow = text.trim();
  return FLOW_PATTERN.test(flow) ? Number.parseFloat(flow.replace(',', '.')) : Number.NaN;
}
