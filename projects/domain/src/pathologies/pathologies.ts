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

import {DomainEventBus} from '../domain.events';
import {PatientInfo} from '../patient/patient';
import {SelectablePathologiesUpdatedEvent, SelectedPathologiesEvent} from './pathologies.event';
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {Pathology} from './pathologies.data';

/**
 * Selection rules (docs/regles-recommandations.md, section 2):
 * - obesity is selected automatically from a BMI of 30, never by hand (PA-1);
 * - anorexia can only be selected below a BMI of 18, and is unselected when the BMI reaches it (PA-2);
 * - anorexia excludes every other pathology: selecting it unselects them, and they cannot be selected while it is
 *   (PA-3). Unselecting it restores nothing.
 * A new patient (P-6) has no pathology but obesity, which still follows the BMI.
 */
export class Pathologies {

  static readonly ANOREXIA_EXCLUDED_BMI = 18
  static readonly OBESITY_BMI = 30

  selectedPathologies: Pathology[] = [];

  /**
   * The pathologies that can be checked or unchecked by hand.
   */
  selectablePathologies: Pathology[];

  private anorexiaAllowed = true;

  private patientIsObese = false;

  constructor(private events: DomainEventBus) {
    this.selectablePathologies = this.computeSelectablePathologies();
    this.events.subscribe(PatientInfoUpdatedEvent,
      evt => this.updatePatientInfo(evt.patient));
    this.events.subscribe(NewPatientEvent,
      () => this.selectNewPatientPathologies());
  }

  /**
   * Selects the given pathologies, minus anorexia if the BMI excludes it, or anorexia alone if it is among them.
   */
  selectPathologies(pathologies: Pathology[]) {
    this.publishSelection(this.allowedSelection(pathologies));
    this.updateSelectablePathologies();
  }

  addPathologyToSelection(pathology: Pathology) {
    if (this.isPathologySelectable(pathology) && !this.isPathologySelected(pathology)) {
      this.selectPathologies([...this.selectedPathologies, pathology]);
    }
  }

  removePathologyFromSelection(pathology: Pathology) {
    if(this.isPathologySelected(pathology)) {
      const pathologies = this.selectedPathologies.filter(p => p !== pathology);
      this.selectPathologies(pathologies);
    }

  }

  isPathologySelectable(pathology: Pathology): boolean {
    switch (pathology) {
      case Pathology.OBESITE:
        return false;
      case Pathology.ANOREXIE_MENTALE:
        return this.anorexiaAllowed;
      default:
        return !this.isPathologySelected(Pathology.ANOREXIE_MENTALE);
    }
  }

  /**
   * Publishes a single event for obesity and anorexia together: an intermediate selection holding both would select a
   * product for nothing.
   */
  private updatePatientInfo(patient: PatientInfo) {
    this.anorexiaAllowed = patient.bmi < Pathologies.ANOREXIA_EXCLUDED_BMI;
    this.patientIsObese = Pathologies.hasObesity(patient);
    const pathologies = this.allowedSelection(this.patientIsObese ?
      this.selectionWithObesity() :
      this.selectedPathologies.filter(pathology => pathology !== Pathology.OBESITE));
    this.updateSelection(pathologies);
  }

  /**
   * Keeps obesity if the BMI known so far calls for it: the new patient may come before or after the patient
   * update that goes with it.
   */
  private selectNewPatientPathologies() {
    this.updateSelection(this.patientIsObese ? [Pathology.OBESITE] : []);
  }

  private updateSelection(pathologies: Pathology[]) {
    if (Pathologies.differ(pathologies, this.selectedPathologies)) {
      this.publishSelection(pathologies);
    }
    this.updateSelectablePathologies();
  }

  private allowedSelection(pathologies: Pathology[]): Pathology[] {
    if (!pathologies.includes(Pathology.ANOREXIE_MENTALE)) {
      return pathologies;
    }
    return this.anorexiaAllowed ?
      [Pathology.ANOREXIE_MENTALE] :
      pathologies.filter(pathology => pathology !== Pathology.ANOREXIE_MENTALE);
  }

  private selectionWithObesity(): Pathology[] {
    return this.isPathologySelected(Pathology.OBESITE) ?
      this.selectedPathologies :
      [...this.selectedPathologies, Pathology.OBESITE];
  }

  private publishSelection(pathologies: Pathology[]) {
    this.selectedPathologies = pathologies;
    this.events.publish(new SelectedPathologiesEvent(pathologies));
  }

  private updateSelectablePathologies() {
    const selectablePathologies = this.computeSelectablePathologies();
    if (Pathologies.differ(selectablePathologies, this.selectablePathologies)) {
      this.selectablePathologies = selectablePathologies;
      this.events.publish(new SelectablePathologiesUpdatedEvent(selectablePathologies));
    }
  }

  private computeSelectablePathologies(): Pathology[] {
    return Object.values(Pathology).filter(pathology => this.isPathologySelectable(pathology));
  }

  private static hasObesity(patient: PatientInfo):boolean {
    return patient.bmi >= Pathologies.OBESITY_BMI;
  }

  private static differ(pathologies: Pathology[], otherPathologies: Pathology[]): boolean {
    return pathologies.length !== otherPathologies.length ||
      pathologies.some((pathology, index) => pathology !== otherPathologies[index]);
  }

  private isPathologySelected(pathology: Pathology) {
    return this.selectedPathologies.includes(pathology);
  }

}
