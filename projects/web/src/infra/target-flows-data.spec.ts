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

import {
  DailyTargetFlows,
  InMemoryDomainEventBus,
  NonNutritionalIntakes,
  Pathology,
  PatientInfoUpdatedEvent,
  ProteinStatus,
  SelectedPathologiesEvent,
  SelectedProductNutritionInfoEvent
} from '@recos-diet/domain';
import {JsonTargetFlowPhases, MemoryTargetFlowPhasesRepository} from './memory-target-flow-phases.repository';
import {JsonNonNutritionalIntakes, MemoryNonNutritionalIntakesRepository} from './memory-non-nutritional-intakes.repository';
import phasesAsset from '../assets/target-flow-phases.json';
import intakesAsset from '../assets/non-nutritional-intakes.json';

/**
 * The expected results of section 4 of docs/regles-recommandations.md, computed from the JSON assets.
 */
describe('target flows data', () => {

  let events: InMemoryDomainEventBus;
  let targetFlows: DailyTargetFlows;
  let intakes: NonNutritionalIntakes;

  beforeEach(() => {
    events = new InMemoryDomainEventBus();
    targetFlows = new DailyTargetFlows(new MemoryTargetFlowPhasesRepository(phasesAsset as JsonTargetFlowPhases), events);
    intakes = new NonNutritionalIntakes(new MemoryNonNutritionalIntakesRepository(intakesAsset as JsonNonNutritionalIntakes), events);
    // 70 kg, Nutrison Protein Plus Energy
    events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));
    events.publish(new SelectedProductNutritionInfoEvent({kcalPerLiter: 1500, proteinsGramsPerLiter: 75}));
    events.publish(new SelectedPathologiesEvent([]));
  });

  const steps = () => targetFlows.getPhases().map(phase => phase.steps);

  it('should name the three phases (DC-4)', () => {
    expect(targetFlows.getPhases().map(phase => phase.name))
      .toEqual(['Défaillance(s) stabilisée(s)', 'Phase aiguë tardive', 'Réhabilitation']);
  });

  it('should compute the flows of the reference example (DC-6), the special case included (DC-11)', () => {
    targetFlows.selectSpecialCase(true);

    expect(steps().map(phaseSteps => phaseSteps.map(step => `${step.targetEnergyPerKg}: ${step.hourFlowMl} mL/h`))).toEqual([
      ['6: 12 mL/h'],
      ['10: 19 mL/h', '15: 29 mL/h', '20: 39 mL/h'],
      ['20: 39 mL/h', '25: 49 mL/h', '30: 58 mL/h'],
    ]);
  });

  it('should give the protein status of the reference example (DC-7)', () => {
    expect(steps().map(phaseSteps => phaseSteps.map(step => step.proteinStatus))).toEqual([
      [ProteinStatus.WITHIN],
      [ProteinStatus.WITHIN, ProteinStatus.WITHIN, ProteinStatus.ABOVE],
      [ProteinStatus.BELOW, ProteinStatus.WITHIN],
    ]);
  });

  it('should give the bounds of the phases', () => {
    expect(targetFlows.getPhases().map(phase => ({energyPerKg: phase.energyPerKg, max: phase.maxEnergyPerKg, proteinsPerKg: phase.proteinsPerKg})))
      .toEqual([
        {energyPerKg: {min: 6, max: 6}, max: 10, proteinsPerKg: {max: 0.4}},
        {energyPerKg: {min: 10, max: 20}, max: 20, proteinsPerKg: {max: 0.9}},
        {energyPerKg: {min: 20, max: 25}, max: 25, proteinsPerKg: {min: 1.2, max: 1.5}},
      ]);
  });

  it('should only offer phase 1 with anorexia (DC-5)', () => {
    events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));

    expect(targetFlows.getPhases().map(phase => phase.rank)).toEqual([1]);
  });

  it('should alert on the steps 20 of phase 2 and 25 of phase 3 with propofol at 10 mL/h (DC-13)', () => {
    intakes.select('Propofol', true);
    intakes.updateFlow('Propofol', 10);

    expect(steps().map(phaseSteps => phaseSteps.map(step => step.excess?.energyPerKg))).toEqual([
      [undefined],
      [undefined, undefined, 3.8],
      [undefined, 4],
    ]);
  });

  [
    {variant: '2,5 %', energy: 50},
    {variant: '5 % / Polyionique', energy: 100},
    {variant: '10 %', energy: 200},
    {variant: '30 %', energy: 600},
  ].forEach(({variant, energy}) => {
    it(`should count 500 mL/j of glucosé ${variant} as ${energy} kcal/j (DC-12)`, () => {
      intakes.selectVariant('Glucosé', variant);
      intakes.updateFlow('Glucosé', 500);

      expect(intakes.getEnergy()).toBeCloseTo(energy, 6);
    });
  });

  it('should offer propofol, glucosé with 2,5 % by default and CVVH citrate, nothing selected (DC-12)', () => {
    expect(intakes.getIntakes().map(intake => ({name: intake.name, selected: intake.selected, variant: intake.variant})))
      .toEqual([
        {name: 'Propofol', selected: false, variant: undefined},
        {name: 'Glucosé', selected: false, variant: '2,5 %'},
        {name: 'CVVH citrate', selected: false, variant: undefined},
      ]);
  });

  it('should count 200 kcal/j for CVVH citrate (DC-12)', () => {
    intakes.select('CVVH citrate', true);

    expect(intakes.getEnergy()).toBe(200);
  });
});
