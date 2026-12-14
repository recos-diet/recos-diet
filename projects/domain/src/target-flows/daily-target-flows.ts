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
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {SelectedPathologiesEvent} from '../pathologies/pathologies.event';
import {NutritionInfo} from '../nutrition/products';
import {SelectedProductNutritionInfoEvent} from '../nutrition/products.events';
import {DailyTargetFlowsUpdatedEvent} from './daily-target-flows.events';
import {NonNutritionalIntakesUpdatedEvent} from './non-nutritional-intakes.events';

/**
 * Bounds of a recommendation. An undefined min means no lower bound.
 */
export interface Bounds {
  readonly min?: number
  readonly max: number
}

/**
 * A phase of the nutritional strategy, as the dietetics team describes it (assets/target-flow-phases.json).
 */
export interface TargetFlowPhaseDefinition {
  readonly name: string
  /**
   * The energy targets of the phase, in kcal/kg/day, in progression order.
   */
  readonly energyStepsPerKg: number[]
  /**
   * Beyond this real energy, in kcal/kg/day, the steps alert (DC-13).
   */
  readonly maxEnergyPerKg: number
  /**
   * The protein target of the whole phase, in g/kg/day.
   */
  readonly proteinsPerKg: Bounds
  /**
   * The step added by the special case, on medical or dietetic advice (DC-11). It becomes the maximum of the phase.
   */
  readonly specialCaseEnergyPerKg?: number
  /**
   * Whether the phase is offered to a patient with anorexia (DC-5).
   */
  readonly offeredWithAnorexia?: boolean
}

export interface TargetFlowPhasesRead {
  /**
   * In progression order: the rank of a phase is its position, from 1.
   */
  read(): TargetFlowPhaseDefinition[]
}

export enum ProteinStatus {
  WITHIN = 'within',
  ABOVE = 'above',
  BELOW = 'below',
}

/**
 * The real energy beyond the maximum of the phase.
 */
export interface EnergyExcess {
  /**
   * In kcal/kg/day, to a tenth: the real energy rounded to a tenth minus the maximum of the phase.
   */
  readonly energyPerKg: number
  /**
   * In kcal/day.
   */
  readonly energy: number
}

export interface TargetFlowStep {
  /**
   * The energy target of the step, in kcal/kg/day.
   */
  readonly targetEnergyPerKg: number
  /**
   * In kcal/day.
   */
  readonly targetEnergy: number
  /**
   * The flow to program on the pump, in mL/h over 24 hours, rounded to the nearest integer (DC-6).
   */
  readonly hourFlowMl: number
  /**
   * The real energy of the rounded flow plus the non-nutritional intakes, in kcal/day.
   */
  readonly energy: number
  readonly energyPerKg: number
  /**
   * The energy of the non-nutritional intakes, in kcal/day, included in the real energy (DC-8).
   */
  readonly nonNutritionalEnergy: number
  readonly nonNutritionalEnergyPerKg: number
  /**
   * The real proteins of the rounded flow, in g/day.
   */
  readonly proteins: number
  readonly proteinsPerKg: number
  readonly proteinStatus: ProteinStatus
  /**
   * The real proteins minus the bound they cross, in g/day: positive above the target, negative below, 0 within.
   */
  readonly proteinGap: number
  /**
   * Defined when the real energy goes beyond the maximum of the phase while non-nutritional intakes are declared
   * (DC-13).
   */
  readonly excess?: EnergyExcess
  /**
   * Whether the step is the one added by the special case.
   */
  readonly specialCase: boolean
}

export interface SpecialCase {
  readonly energyPerKg: number
  readonly selected: boolean
}

export interface TargetFlowPhase {
  /**
   * From 1, in progression order.
   */
  readonly rank: number
  readonly name: string
  /**
   * The lowest and highest steps of the phase, in kcal/kg/day; equal for a phase with a single step.
   */
  readonly energyPerKg: Bounds
  readonly maxEnergyPerKg: number
  readonly proteinsPerKg: Bounds
  /**
   * The protein target in g/day, on the adjusted weight.
   */
  readonly proteins: Bounds
  /**
   * Defined for a phase that offers a special case.
   */
  readonly specialCase?: SpecialCase
  readonly steps: TargetFlowStep[]
}

const HOURS_PER_DAY = 24;
const ML_PER_LITER = 1000;
const FIRST_RANK = 1;

/**
 * The target flows by phase (rules DC-3 to DC-13 of docs/regles-recommandations.md). Computes every phase offered to
 * the patient, and keeps the phase chosen by the physician and the special case of the last phase. A new patient (P-6)
 * is unknown, hence without phases, and returns to phase 1 without the special case.
 */
export class DailyTargetFlows {

  private readonly definitions: TargetFlowPhaseDefinition[];
  private patient?: PatientInfo;
  private nutrition?: NutritionInfo;
  private patientHasAnorexia = false;
  private nonNutritionalEnergy = 0;
  private selectedRank = FIRST_RANK;
  private specialCaseSelected = false;
  private phases: TargetFlowPhase[] = [];

  constructor(phasesRead: TargetFlowPhasesRead, private events: DomainEventBus) {
    this.definitions = phasesRead.read();
    this.events.subscribe(PatientInfoUpdatedEvent, evt => {
      this.patient = evt.patient;
      this.update();
    });
    this.events.subscribe(SelectedProductNutritionInfoEvent, evt => {
      this.nutrition = evt.selectedProductProductNutritionInfo;
      this.update();
    });
    this.events.subscribe(SelectedPathologiesEvent, evt => {
      this.patientHasAnorexia = evt.hasAnorexia();
      this.update();
    });
    // the intakes publish again on each patient update, which this sub-domain already follows
    this.events.subscribe(NonNutritionalIntakesUpdatedEvent, evt => {
      if (evt.energy !== this.nonNutritionalEnergy) {
        this.nonNutritionalEnergy = evt.energy;
        this.update();
      }
    });
    this.events.subscribe(NewPatientEvent, () => {
      this.patient = undefined;
      this.selectedRank = FIRST_RANK;
      this.specialCaseSelected = false;
      this.update();
    });
  }

  /**
   * @return the phases offered to the patient, in progression order; none while the patient or the product is unknown
   */
  getPhases(): TargetFlowPhase[] {
    return this.phases;
  }

  getSelectedPhase(): TargetFlowPhase | undefined {
    return this.phases.find(phase => phase.rank === this.selectedRank);
  }

  selectPhase(rank: number) {
    if (!this.offeredRanks().includes(rank)) {
      throw new Error(`Phase ${rank} is not offered`);
    }
    this.selectedRank = rank;
    this.update();
  }

  selectSpecialCase(selected: boolean) {
    this.specialCaseSelected = selected;
    this.update();
  }

  private offeredRanks(): number[] {
    return this.definitions
      .map((definition, index) => ({definition, rank: index + FIRST_RANK}))
      .filter(({definition}) => !this.patientHasAnorexia || definition.offeredWithAnorexia)
      .map(({rank}) => rank);
  }

  /**
   * A phase that is no longer offered gives way to the first phase, which stays selected afterwards (DC-10).
   * Without a known patient or product, there is no phase (DC-3).
   */
  private update() {
    const offeredRanks = this.offeredRanks();
    if (!offeredRanks.includes(this.selectedRank)) {
      this.selectedRank = offeredRanks[0];
    }
    const patient = this.patient;
    const nutrition = this.nutrition;
    if (!patient || !nutrition) {
      this.clearPhases();
      return;
    }
    this.phases = offeredRanks.map(rank => this.phase(rank, patient, nutrition));
    const selectedPhase = this.getSelectedPhase();
    if (!selectedPhase) {
      throw new Error(`No phase ${this.selectedRank} among the phases offered`);
    }
    this.events.publish(new DailyTargetFlowsUpdatedEvent(this.phases, selectedPhase));
  }

  /**
   * Publishes only if phases were shown: before the first patient, there is nothing to clear.
   */
  private clearPhases() {
    if (this.phases.length > 0) {
      this.phases = [];
      this.events.publish(new DailyTargetFlowsUpdatedEvent([]));
    }
  }

  private phase(rank: number, patient: PatientInfo, nutrition: NutritionInfo): TargetFlowPhase {
    const definition = this.definitions[rank - FIRST_RANK];
    const specialCaseEnergyPerKg = definition.specialCaseEnergyPerKg;
    const specialCaseApplies = specialCaseEnergyPerKg !== undefined && this.specialCaseSelected;
    const energyStepsPerKg = specialCaseApplies ?
      [...definition.energyStepsPerKg, specialCaseEnergyPerKg] :
      definition.energyStepsPerKg;
    const maxEnergyPerKg = specialCaseApplies ? specialCaseEnergyPerKg : definition.maxEnergyPerKg;
    const weight = patient.adjustedWeightKg;
    const proteinsPerKg = definition.proteinsPerKg;
    const proteins: Bounds = {
      min: proteinsPerKg.min === undefined ? undefined : proteinsPerKg.min * weight,
      max: proteinsPerKg.max * weight,
    };
    return {
      rank,
      name: definition.name,
      energyPerKg: {min: Math.min(...energyStepsPerKg), max: Math.max(...energyStepsPerKg)},
      maxEnergyPerKg,
      proteinsPerKg,
      proteins,
      specialCase: specialCaseEnergyPerKg === undefined ?
        undefined :
        {energyPerKg: specialCaseEnergyPerKg, selected: this.specialCaseSelected},
      steps: energyStepsPerKg.map(targetEnergyPerKg => this.step({
        targetEnergyPerKg,
        specialCase: specialCaseApplies && targetEnergyPerKg === specialCaseEnergyPerKg,
        maxEnergyPerKg,
        proteins,
        weight,
        nutrition,
      })),
    };
  }

  private step(context: {
    targetEnergyPerKg: number,
    specialCase: boolean,
    maxEnergyPerKg: number,
    proteins: Bounds,
    weight: number,
    nutrition: NutritionInfo
  }): TargetFlowStep {
    const {targetEnergyPerKg, maxEnergyPerKg, proteins: proteinTarget, weight, nutrition} = context;
    const targetEnergy = targetEnergyPerKg * weight;
    const hourFlowMl = Math.round(targetEnergy / nutrition.kcalPerLiter * ML_PER_LITER / HOURS_PER_DAY);
    const litersPerDay = hourFlowMl * HOURS_PER_DAY / ML_PER_LITER;
    const nonNutritionalEnergy = this.nonNutritionalEnergy;
    const energy = litersPerDay * nutrition.kcalPerLiter + nonNutritionalEnergy;
    const proteins = litersPerDay * nutrition.proteinsGramsPerLiter;
    const proteinGap = DailyTargetFlows.proteinGap(proteins, proteinTarget);
    return {
      targetEnergyPerKg,
      targetEnergy,
      hourFlowMl,
      energy,
      energyPerKg: energy / weight,
      nonNutritionalEnergy,
      nonNutritionalEnergyPerKg: nonNutritionalEnergy / weight,
      proteins,
      proteinsPerKg: proteins / weight,
      proteinStatus: DailyTargetFlows.proteinStatus(proteinGap),
      proteinGap,
      excess: nonNutritionalEnergy > 0 ? DailyTargetFlows.excess(energy, weight, maxEnergyPerKg) : undefined,
      specialCase: context.specialCase,
    };
  }

  /**
   * No tolerance margin (DC-7).
   */
  private static proteinGap(proteins: number, target: Bounds): number {
    if (target.min !== undefined && proteins < target.min) {
      return proteins - target.min;
    }
    if (proteins > target.max) {
      return proteins - target.max;
    }
    return 0;
  }

  private static proteinStatus(proteinGap: number): ProteinStatus {
    if (proteinGap > 0) {
      return ProteinStatus.ABOVE;
    }
    return proteinGap < 0 ? ProteinStatus.BELOW : ProteinStatus.WITHIN;
  }

  /**
   * The real energy is compared to the maximum once rounded to a tenth, as displayed: at exactly the maximum, no alert
   * (DC-13).
   */
  private static excess(energy: number, weight: number, maxEnergyPerKg: number): EnergyExcess | undefined {
    const displayedEnergyPerKg = DailyTargetFlows.roundToTenth(energy / weight);
    if (displayedEnergyPerKg <= maxEnergyPerKg) {
      return undefined;
    }
    return {
      energyPerKg: DailyTargetFlows.roundToTenth(displayedEnergyPerKg - maxEnergyPerKg),
      energy: energy - maxEnergyPerKg * weight,
    };
  }

  private static roundToTenth(value: number): number {
    return Math.round(value * 10) / 10;
  }
}
