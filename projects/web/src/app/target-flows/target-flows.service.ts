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

import {Injectable, inject} from '@angular/core';
import {DomainService} from '../domain.service';
import {BehaviorSubject} from 'rxjs';
import {
  DailyTargetFlowsUpdatedEvent,
  NonNutritionalIntake,
  NonNutritionalIntakesUpdatedEvent,
  TargetFlowPhase
} from '@recos-diet/domain';

export interface TargetFlowsState {
  /**
   * The phases offered to the patient, in progression order.
   */
  readonly phases: TargetFlowPhase[]
  readonly selectedPhase?: TargetFlowPhase
}

export interface NonNutritionalIntakesState {
  readonly intakes: NonNutritionalIntake[]
  /**
   * In kcal/day.
   */
  readonly energy: number
  /**
   * In kcal/kg/day, undefined while the patient is unknown.
   */
  readonly energyPerKg?: number
}

@Injectable({
  providedIn: 'root'
})
export class TargetFlowsService {

  private readonly targetFlows: BehaviorSubject<TargetFlowsState>;
  readonly targetFlows$;

  private readonly nonNutritionalIntakes: BehaviorSubject<NonNutritionalIntakesState>;
  readonly nonNutritionalIntakes$;

  constructor() {
    const domainService = inject(DomainService);
    const targetFlows = domainService.targetFlows;
    const nonNutritionalIntakes = domainService.nonNutritionalIntakes;

    this.targetFlows = new BehaviorSubject<TargetFlowsState>({
      phases: targetFlows.getPhases(),
      selectedPhase: targetFlows.getSelectedPhase(),
    });
    this.targetFlows$ = this.targetFlows.asObservable();
    this.nonNutritionalIntakes = new BehaviorSubject<NonNutritionalIntakesState>({
      intakes: nonNutritionalIntakes.getIntakes(),
      energy: nonNutritionalIntakes.getEnergy(),
      energyPerKg: nonNutritionalIntakes.getEnergyPerKg(),
    });
    this.nonNutritionalIntakes$ = this.nonNutritionalIntakes.asObservable();

    domainService.EventBus().subscribe(DailyTargetFlowsUpdatedEvent,
      evt => this.targetFlows.next({phases: evt.phases, selectedPhase: evt.selectedPhase}));
    domainService.EventBus().subscribe(NonNutritionalIntakesUpdatedEvent,
      evt => this.nonNutritionalIntakes.next({intakes: evt.intakes, energy: evt.energy, energyPerKg: evt.energyPerKg}));
  }
}
