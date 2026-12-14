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

import {Component, inject} from '@angular/core';
import {faEraser, faUserInjured} from '@fortawesome/free-solid-svg-icons';
import {Patient} from '@recos-diet/domain';
import {DomainService} from '../../domain.service';
import {
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
  MatExpansionPanelDescription,
  MatExpansionPanelActionRow
} from '@angular/material/expansion';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {FormsModule, NgForm} from '@angular/forms';
import {MatButton} from '@angular/material/button';
import {MatTooltip} from '@angular/material/tooltip';
import {MatFormField, MatLabel, MatError, MatHint} from '@angular/material/form-field';
import {MatInput} from '@angular/material/input';
import {BiblioLinksComponent} from '../../bibliography/biblio-links/biblio-links.component';
import {FrNumberPipe} from '../../fr-number.pipe';

@Component({
  selector: 'app-patient-form',
  templateUrl: './patient-form.component.html',
  styleUrls: ['./patient-form.component.css'],
  imports: [
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    FaIconComponent,
    MatExpansionPanelDescription,
    FormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatError,
    MatHint,
    BiblioLinksComponent,
    MatExpansionPanelActionRow,
    MatButton,
    MatTooltip,
    FrNumberPipe
  ]
})
export class PatientFormComponent {

  private domainService = inject(DomainService);

  patient;

  faUserInjured = faUserInjured;

  faEraser = faEraser;

  readonly heightBounds = Patient.HEIGHT_CM;
  readonly weightBounds = Patient.WEIGHT_KG;

  constructor() {
    this.patient = this.domainService.patient;
  }

  updateHeight(event: Event) {
    this.patient.updateSize({
      heightCm: PatientFormComponent.intValueFromInput(event)
    })
  }

  updateWeight(event: Event): void {
    this.patient.updateSize({
      weightKg: PatientFormComponent.numberValueFromInput(event)
    })
  }

  /**
   * The whole site returns to its opening state, the patient without height nor weight (P-2). The form is reset too:
   * an invalid entry, which the patient ignored, would otherwise stay in its field, and the emptied fields show no
   * error until they are touched again.
   */
  newPatient(patientForm: NgForm): void {
    this.patient.newPatient();
    patientForm.resetForm({height: this.patient.heightCm, weight: this.patient.weightKg});
  }

  shouldDisplayAdjustedWeight(): boolean {
    const patientInfo = this.patient.getInfo();
    return patientInfo !== undefined && this.patient.isOverweight() &&
      this.round(patientInfo.adjustedWeightKg, 1) <
      this.round(patientInfo.weightKg, 1)
  }

  private static intValueFromInput(event: Event): number {
    const target = event.target as HTMLInputElement;
    return parseInt(target.value)
  }

  private static numberValueFromInput(event: Event): number {
    const target = event.target as HTMLInputElement;
    return parseFloat(target.value);
  }

  private round(value: number, precision: number): number {
    const multiplier = Math.pow(10, precision || 0);
    return Math.round(value * multiplier) / multiplier;
  }
}
