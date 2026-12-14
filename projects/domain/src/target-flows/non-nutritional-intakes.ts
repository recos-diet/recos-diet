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

import {DomainEventBus} from '../domain.events';
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {NonNutritionalIntakesUpdatedEvent} from './non-nutritional-intakes.events';

/**
 * The unit of the flow entered for an intake. Serialized display strings, used as is in the JSON.
 */
export enum FlowUnit {
  ML_PER_HOUR = 'mL/h',
  ML_PER_DAY = 'mL/j',
}

export interface NonNutritionalIntakeVariant {
  readonly name: string
  readonly kcalPerLiter: number
}

/**
 * An intake that brings the same energy every day, without any flow to enter (CVVH citrate).
 */
export interface FixedIntakeDefinition {
  readonly name: string
  readonly kcalPerDay: number
}

/**
 * An intake whose energy follows the flow entered (propofol).
 */
export interface FlowIntakeDefinition {
  readonly name: string
  readonly flowUnit: FlowUnit
  readonly kcalPerLiter: number
}

/**
 * An intake whose energy follows the flow entered and the variant chosen, the first one by default (glucosé).
 */
export interface FlowIntakeWithVariantsDefinition {
  readonly name: string
  readonly flowUnit: FlowUnit
  readonly variants: NonNutritionalIntakeVariant[]
}

export type NonNutritionalIntakeDefinition = FixedIntakeDefinition | FlowIntakeDefinition | FlowIntakeWithVariantsDefinition;

export interface NonNutritionalIntakesRead {
  /**
   * In display order.
   */
  read(): NonNutritionalIntakeDefinition[]
}

export interface NonNutritionalIntake {
  readonly name: string
  readonly selected: boolean
  /**
   * Undefined for a fixed intake, which has no flow.
   */
  readonly flowUnit?: FlowUnit
  /**
   * The names of the variants to choose from, empty when the intake has none.
   */
  readonly variants: string[]
  readonly variant?: string
  /**
   * The flow entered, in flowUnit. Undefined while missing or invalid.
   */
  readonly flow?: number
  /**
   * The energy counted, in kcal/day. Undefined while the intake is not selected or its flow is missing.
   */
  readonly energy?: number
}

const HOURS_PER_DAY = 24;
const ML_PER_LITER = 1000;

/**
 * The intake as the user enters it.
 */
interface IntakeEntry {
  readonly definition: NonNutritionalIntakeDefinition
  selected: boolean
  variant?: NonNutritionalIntakeVariant
  flow?: number
}

/**
 * Energy brought by products that are not nutrition, such as propofol (rule DC-12 of docs/regles-recommandations.md).
 * It never changes the target flows: DailyTargetFlows adds it to the real energy of each step (DC-8).
 * Unselecting an intake clears its flow, and keeps its variant. A new patient (P-6) has no intake, and no weight yet.
 */
export class NonNutritionalIntakes {

  private readonly entries: IntakeEntry[];

  private adjustedWeightKg?: number;

  constructor(private intakesRead: NonNutritionalIntakesRead, private events: DomainEventBus) {
    this.entries = this.openingEntries();
    this.events.subscribe(NewPatientEvent, () => this.newPatient());
    this.events.subscribe(PatientInfoUpdatedEvent, evt => {
      this.adjustedWeightKg = evt.patient.adjustedWeightKg;
      this.publish();
    });
  }

  getIntakes(): NonNutritionalIntake[] {
    return this.entries.map(entry => NonNutritionalIntakes.intake(entry));
  }

  /**
   * @return the energy of the selected intakes whose flow is known, in kcal/day
   */
  getEnergy(): number {
    return this.getIntakes()
      .map(intake => intake.energy ?? 0)
      .reduce((total, energy) => total + energy, 0);
  }

  /**
   * @return the energy per kg of adjusted weight, in kcal/kg/day; undefined while the patient is unknown
   */
  getEnergyPerKg(): number | undefined {
    const adjustedWeightKg = this.adjustedWeightKg;
    return adjustedWeightKg === undefined ? undefined : this.getEnergy() / adjustedWeightKg;
  }

  select(name: string, selected: boolean) {
    const entry = this.entry(name);
    entry.selected = selected;
    if (!selected) {
      entry.flow = undefined;
    }
    this.publish();
  }

  /**
   * Choosing a variant selects the intake.
   */
  selectVariant(name: string, variantName: string) {
    const entry = this.entry(name);
    const definition = entry.definition;
    const variant = 'variants' in definition ?
      definition.variants.find(candidate => candidate.name === variantName) :
      undefined;
    if (!variant) {
      throw new Error(`Unknown variant of ${name}: ${variantName}`);
    }
    entry.variant = variant;
    entry.selected = true;
    this.publish();
  }

  /**
   * Ignored while the intake is not selected. A flow that is not a finite positive number or zero is not counted.
   * @param flow in the flow unit of the intake
   */
  updateFlow(name: string, flow: number) {
    const entry = this.entry(name);
    if ('kcalPerDay' in entry.definition) {
      throw new Error(`${name} has no flow`);
    }
    if (entry.selected) {
      entry.flow = Number.isFinite(flow) && flow >= 0 ? flow : undefined;
      this.publish();
    }
  }

  private newPatient() {
    this.adjustedWeightKg = undefined;
    this.entries.splice(0, this.entries.length, ...this.openingEntries());
    this.publish();
  }

  private openingEntries(): IntakeEntry[] {
    return this.intakesRead.read().map(definition => ({
      definition,
      selected: false,
      variant: 'variants' in definition ? definition.variants[0] : undefined,
    }));
  }

  private entry(name: string): IntakeEntry {
    const entry = this.entries.find(candidate => candidate.definition.name === name);
    if (!entry) {
      throw new Error(`Unknown non-nutritional intake: ${name}`);
    }
    return entry;
  }

  private publish() {
    this.events.publish(new NonNutritionalIntakesUpdatedEvent(this.getIntakes(), this.getEnergy(), this.getEnergyPerKg()));
  }

  private static intake(entry: IntakeEntry): NonNutritionalIntake {
    const definition = entry.definition;
    const flowUnit = 'flowUnit' in definition ? definition.flowUnit : undefined;
    return {
      name: definition.name,
      selected: entry.selected,
      flowUnit,
      variants: 'variants' in definition ? definition.variants.map(variant => variant.name) : [],
      variant: entry.variant?.name,
      flow: entry.flow,
      energy: entry.selected ? NonNutritionalIntakes.energy(entry) : undefined,
    };
  }

  /**
   * @return the energy of a selected intake in kcal/day, undefined while its flow is missing
   */
  private static energy(entry: IntakeEntry): number | undefined {
    const definition = entry.definition;
    if ('kcalPerDay' in definition) {
      return definition.kcalPerDay;
    }
    const flow = entry.flow;
    if (flow === undefined) {
      return undefined;
    }
    const kcalPerLiter = 'variants' in definition ? entry.variant?.kcalPerLiter : definition.kcalPerLiter;
    if (kcalPerLiter === undefined) {
      throw new Error(`No variant chosen for ${definition.name}`);
    }
    const mlPerDay = definition.flowUnit === FlowUnit.ML_PER_HOUR ? flow * HOURS_PER_DAY : flow;
    return mlPerDay / ML_PER_LITER * kcalPerLiter;
  }
}
