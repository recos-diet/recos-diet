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
import {NewPatientEvent, PatientInfoUpdatedEvent} from './patient.events';

export interface PatientSize {

  readonly heightCm: number;
  readonly weightKg: number

}

/**
 * A patient whose height and weight are both known.
 */
export interface PatientInfo {
  readonly heightCm: number;
  readonly weightKg: number
  readonly bmi: number;
  readonly adjustedWeightKg: number
}

/**
 * The patient entered by the user. At opening, and after a new patient (P-6), neither its height nor its weight is
 * known (P-2): the BMI and the adjusted weight stay undefined, and no PatientInfoUpdatedEvent is published, until both
 * are entered.
 */
export class Patient {

  static readonly IDEAL_BMI = 25
  static readonly HEIGHT_CM = {min: 100, max: 300}
  static readonly WEIGHT_KG = {min: 10, max: 700}

  heightCm?: number;
  weightKg?: number;
  /**
   * Undefined until both the height and the weight are known.
   */
  bmi?: number;
  /**
   * Undefined until both the height and the weight are known.
   */
  adjustedWeightKg?: number;

  constructor(private events: DomainEventBus) {
    this.events.subscribe(NewPatientEvent, () => this.forgetSize());
  }

  /**
   * Replaces the current patient with a new one: the whole site returns to its opening state, the patient without
   * height nor weight (rule P-6).
   */
  newPatient() {
    this.events.publish(new NewPatientEvent());
  }

  /**
   * @return the patient once both its height and its weight are known, undefined before
   */
  getInfo(): PatientInfo | undefined {
    const {heightCm, weightKg, bmi, adjustedWeightKg} = this;
    if (heightCm === undefined || weightKg === undefined || bmi === undefined || adjustedWeightKg === undefined) {
      return undefined;
    }
    return {heightCm, weightKg, bmi, adjustedWeightKg};
  }

  /**
   * Updates the patient size. Undefined fields are left unchanged.
   * If a given value is not a finite number within bounds, nothing is updated and no event is published.
   * Once both the height and the weight are known, computes the BMI and the adjusted weight and publishes them.
   * @return true if the update has been applied
   */
  updateSize(patientSize: Partial<PatientSize>): boolean {
    if (!Patient.isValid(patientSize.heightCm, Patient.HEIGHT_CM) ||
      !Patient.isValid(patientSize.weightKg, Patient.WEIGHT_KG)) {
      return false;
    }
    const heightCm = patientSize.heightCm ?? this.heightCm;
    const weightKg = patientSize.weightKg ?? this.weightKg;
    this.heightCm = heightCm;
    this.weightKg = weightKg;
    if (heightCm === undefined || weightKg === undefined) {
      return true;
    }
    const bmi = Patient.bmi(weightKg, heightCm / 100);
    const adjustedWeightKg = Patient.isOverweightBmi(bmi) ? Patient.adjustWeight(heightCm, weightKg) : weightKg;
    this.bmi = bmi;
    this.adjustedWeightKg = adjustedWeightKg;
    this.events.publish(new PatientInfoUpdatedEvent({heightCm, weightKg, bmi, adjustedWeightKg}));
    return true;
  }

  private forgetSize() {
    this.heightCm = undefined;
    this.weightKg = undefined;
    this.bmi = undefined;
    this.adjustedWeightKg = undefined;
  }

  private static isValid(value: number | undefined, bounds: {min: number, max: number}): boolean {
    return value === undefined || (Number.isFinite(value) && value >= bounds.min && value <= bounds.max);
  }

  /**
   * @return false while the BMI is unknown
   */
  isOverweight(): boolean {
    return this.bmi !== undefined && Patient.isOverweightBmi(this.bmi);
  }

  private static isOverweightBmi(bmi: number): boolean {
    return bmi > Patient.IDEAL_BMI;
  }

  private static bmi(weightKg: number, heightM: number): number {
    return weightKg / (heightM * heightM);
  }

  private static adjustWeight(heightCm: number, weightKg: number): number {
    const idealWeight = Patient.idealWeightForHeight(heightCm);
    return idealWeight + (weightKg - idealWeight) * 0.25;
  }

  private static idealWeightForHeight(heightCm: number): number {
    return Patient.IDEAL_BMI*(heightCm / 100)*(heightCm / 100)
  }
}
