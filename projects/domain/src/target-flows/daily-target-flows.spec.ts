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

import {InMemoryDomainEventBus} from '../in-memory-domain-event-bus';
import {PatientInfo} from '../patient/patient';
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {SelectedProductNutritionInfoEvent} from '../nutrition/products.events';
import {SelectedPathologiesEvent} from '../pathologies/pathologies.event';
import {Pathology} from '../pathologies/pathologies.data';
import {EventsCaptor} from '../shared.spec';
import {DailyTargetFlows, ProteinStatus, TargetFlowPhase, TargetFlowPhaseDefinition, TargetFlowStep} from './daily-target-flows';
import {DailyTargetFlowsUpdatedEvent} from './daily-target-flows.events';
import {NonNutritionalIntakesUpdatedEvent} from './non-nutritional-intakes.events';

// Same phases as assets/target-flow-phases.json (rules DC-4 to DC-13 of docs/regles-recommandations.md).
const PHASES: TargetFlowPhaseDefinition[] = [
  {name: 'Défaillance(s) stabilisée(s)', energyStepsPerKg: [6], maxEnergyPerKg: 10, proteinsPerKg: {max: 0.4}, offeredWithAnorexia: true},
  {name: 'Phase aiguë tardive', energyStepsPerKg: [10, 15, 20], maxEnergyPerKg: 20, proteinsPerKg: {max: 0.9}},
  {name: 'Réhabilitation', energyStepsPerKg: [20, 25], maxEnergyPerKg: 25, proteinsPerKg: {min: 1.2, max: 1.5}, specialCaseEnergyPerKg: 30},
];

const PATIENT_70_KG: PatientInfo = {heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70};

// Nutrison Protein Plus Energy
const PRODUCT = {kcalPerLiter: 1500, proteinsGramsPerLiter: 75};

describe('DailyTargetFlows', () => {

  let events: InMemoryDomainEventBus;
  let targetFlows: DailyTargetFlows;
  let captor: EventsCaptor<DailyTargetFlowsUpdatedEvent>;

  beforeEach(() => {
    events = new InMemoryDomainEventBus();
    targetFlows = new DailyTargetFlows({read: () => PHASES}, events);
    captor = new EventsCaptor(DailyTargetFlowsUpdatedEvent, events);
  });

  afterEach(() => {
    captor.close();
  });

  function openReferencePatient() {
    events.publish(new PatientInfoUpdatedEvent(PATIENT_70_KG));
    events.publish(new SelectedProductNutritionInfoEvent(PRODUCT));
    events.publish(new SelectedPathologiesEvent([]));
  }

  function declareNonNutritionalEnergy(energy: number) {
    events.publish(new NonNutritionalIntakesUpdatedEvent([], energy));
  }

  const phase = (rank: number): TargetFlowPhase => {
    const found = targetFlows.getPhases().find(candidate => candidate.rank === rank);
    if (!found) {
      throw new Error(`Phase ${rank} not offered, phases: ${JSON.stringify(targetFlows.getPhases().map(p => p.rank))}`);
    }
    return found;
  };

  const step = (rank: number, energyPerKg: number): TargetFlowStep => {
    const found = phase(rank).steps.find(candidate => candidate.targetEnergyPerKg === energyPerKg);
    if (!found) {
      throw new Error(`No step ${energyPerKg} in phase ${rank}`);
    }
    return found;
  };

  describe('before the patient and the product are known (DC-3)', () => {

    it('should offer no phase and publish nothing', () => {
      events.publish(new PatientInfoUpdatedEvent(PATIENT_70_KG));

      expect(targetFlows.getPhases()).toEqual([]);
      expect(targetFlows.getSelectedPhase()).toBeUndefined();
      captor.expectEventsCount(0);
    });
  });

  describe('reference example: 70 kg, Nutrison Protein Plus Energy, no non-nutritional intake', () => {

    beforeEach(() => openReferencePatient());

    [
      {rank: 1, step: 6, targetEnergy: 420, hourFlowMl: 12, energy: 432, energyPerKg: 6.17, proteins: 21.6, proteinsPerKg: 0.31, status: ProteinStatus.WITHIN, gap: 0},
      {rank: 2, step: 10, targetEnergy: 700, hourFlowMl: 19, energy: 684, energyPerKg: 9.77, proteins: 34.2, proteinsPerKg: 0.49, status: ProteinStatus.WITHIN, gap: 0},
      {rank: 2, step: 15, targetEnergy: 1050, hourFlowMl: 29, energy: 1044, energyPerKg: 14.91, proteins: 52.2, proteinsPerKg: 0.75, status: ProteinStatus.WITHIN, gap: 0},
      {rank: 2, step: 20, targetEnergy: 1400, hourFlowMl: 39, energy: 1404, energyPerKg: 20.06, proteins: 70.2, proteinsPerKg: 1, status: ProteinStatus.ABOVE, gap: 7.2},
      {rank: 3, step: 20, targetEnergy: 1400, hourFlowMl: 39, energy: 1404, energyPerKg: 20.06, proteins: 70.2, proteinsPerKg: 1, status: ProteinStatus.BELOW, gap: -13.8},
      {rank: 3, step: 25, targetEnergy: 1750, hourFlowMl: 49, energy: 1764, energyPerKg: 25.2, proteins: 88.2, proteinsPerKg: 1.26, status: ProteinStatus.WITHIN, gap: 0},
    ].forEach(expected => {
      it(`should compute the step ${expected.step} of phase ${expected.rank} from the rounded flow`, () => {
        const computed = step(expected.rank, expected.step);

        expect(computed.targetEnergy).toBeCloseTo(expected.targetEnergy, 6);
        expect(computed.hourFlowMl).toBe(expected.hourFlowMl);
        expect(computed.energy).toBeCloseTo(expected.energy, 6);
        expect(computed.energyPerKg).toBeCloseTo(expected.energyPerKg, 2);
        expect(computed.proteins).toBeCloseTo(expected.proteins, 6);
        expect(computed.proteinsPerKg).toBeCloseTo(expected.proteinsPerKg, 2);
        expect(computed.proteinStatus).toBe(expected.status);
        expect(computed.proteinGap).toBeCloseTo(expected.gap, 6);
        expect(computed.nonNutritionalEnergy).toBe(0);
        expect(computed.excess).toBeUndefined();
        expect(computed.specialCase).toBe(false);
      });
    });

    it('should compute the special case step 30 of phase 3', () => {
      targetFlows.selectSpecialCase(true);

      const computed = step(3, 30);
      expect(computed.hourFlowMl).toBe(58);
      expect(computed.energy).toBeCloseTo(2088, 6);
      expect(computed.energyPerKg).toBeCloseTo(29.83, 2);
      expect(computed.proteins).toBeCloseTo(104.4, 6);
      expect(computed.proteinsPerKg).toBeCloseTo(1.49, 2);
      expect(computed.proteinStatus).toBe(ProteinStatus.WITHIN);
      expect(computed.specialCase).toBe(true);
    });

    it('should list the steps of each phase in progression order', () => {
      expect(targetFlows.getPhases().map(p => p.steps.map(s => s.targetEnergyPerKg))).toEqual([[6], [10, 15, 20], [20, 25]]);
    });

    [
      {rank: 1, name: 'Défaillance(s) stabilisée(s)', energyPerKg: {min: 6, max: 6}, maxEnergyPerKg: 10, proteinsPerKg: {max: 0.4}, proteins: {max: 28}},
      {rank: 2, name: 'Phase aiguë tardive', energyPerKg: {min: 10, max: 20}, maxEnergyPerKg: 20, proteinsPerKg: {max: 0.9}, proteins: {max: 63}},
      {rank: 3, name: 'Réhabilitation', energyPerKg: {min: 20, max: 25}, maxEnergyPerKg: 25, proteinsPerKg: {min: 1.2, max: 1.5}, proteins: {min: 84, max: 105}},
    ].forEach(expected => {
      it(`should give the bounds of phase ${expected.rank}`, () => {
        const computed = phase(expected.rank);

        expect(computed.name).toBe(expected.name);
        expect(computed.energyPerKg).toEqual(expected.energyPerKg);
        expect(computed.maxEnergyPerKg).toBe(expected.maxEnergyPerKg);
        expect(computed.proteinsPerKg).toEqual(expected.proteinsPerKg);
        expect(computed.proteins).toEqual({
          min: expected.proteins.min === undefined ? undefined : expect.closeTo(expected.proteins.min, 6),
          max: expect.closeTo(expected.proteins.max, 6),
        });
      });
    });

    it('should not alert without non-nutritional intake, even when the rounded flow goes beyond the maximum', () => {
      expect(step(2, 20).energyPerKg).toBeGreaterThan(20);
      expect(step(3, 25).energyPerKg).toBeGreaterThan(25);

      expect(targetFlows.getPhases().flatMap(p => p.steps).filter(s => s.excess)).toEqual([]);
    });
  });

  describe('non-nutritional intakes (DC-8, DC-13)', () => {

    beforeEach(() => openReferencePatient());

    describe('propofol at 10 mL/h, 264 kcal/j', () => {

      beforeEach(() => declareNonNutritionalEnergy(264));

      it('should keep the flows and the proteins, and add the intakes to the real energy', () => {
        const computed = step(2, 10);

        expect(computed.hourFlowMl).toBe(19);
        expect(computed.proteins).toBeCloseTo(34.2, 6);
        expect(computed.energy).toBeCloseTo(948, 6);
        expect(computed.energyPerKg).toBeCloseTo(13.54, 2);
        expect(computed.nonNutritionalEnergy).toBe(264);
        expect(computed.nonNutritionalEnergyPerKg).toBeCloseTo(3.77, 2);
      });

      [
        {rank: 1, step: 6, excess: undefined},
        {rank: 2, step: 10, excess: undefined},
        {rank: 2, step: 15, excess: undefined},
        {rank: 2, step: 20, excess: {energyPerKg: 3.8, energy: 268}},
        {rank: 3, step: 20, excess: undefined},
        {rank: 3, step: 25, excess: {energyPerKg: 4, energy: 278}},
      ].forEach(expected => {
        it(`should ${expected.excess ? '' : 'not '}alert on the step ${expected.step} of phase ${expected.rank}`, () => {
          const excess = step(expected.rank, expected.step).excess;

          if (expected.excess) {
            expect(excess?.energyPerKg).toBe(expected.excess.energyPerKg);
            expect(excess?.energy).toBeCloseTo(expected.excess.energy, 6);
          } else {
            expect(excess).toBeUndefined();
          }
        });
      });

      it('should compare the steps to 30 with the special case', () => {
        targetFlows.selectSpecialCase(true);

        expect(step(3, 20).excess).toBeUndefined();
        expect(step(3, 25).excess).toBeUndefined();
        expect(step(3, 30).excess?.energyPerKg).toBe(3.6);
        expect(step(3, 30).excess?.energy).toBeCloseTo(252, 6);
      });
    });

    it('should alert in phase 1 beyond 10 kcal/kg/j: propofol at 20 mL/h, 528 kcal/j', () => {
      declareNonNutritionalEnergy(528);

      expect(step(1, 6).energyPerKg).toBeCloseTo(13.71, 2);
      expect(step(1, 6).excess?.energyPerKg).toBe(3.7);
      expect(step(1, 6).excess?.energy).toBeCloseTo(260, 6);
    });

    it('should not alert at exactly the maximum, the energy being rounded to a tenth', () => {
      declareNonNutritionalEnergy(268);

      expect(step(1, 6).energy).toBeCloseTo(700, 6);
      expect(step(1, 6).excess).toBeUndefined();
    });

    it('should not publish again when the non-nutritional energy does not change', () => {
      declareNonNutritionalEnergy(264);
      const published = captor.raisedEvents.length;

      declareNonNutritionalEnergy(264);

      captor.expectEventsCount(published);
    });

    it('should alert from a tenth beyond the maximum', () => {
      declareNonNutritionalEnergy(272);

      expect(step(1, 6).excess?.energyPerKg).toBe(0.1);
      expect(step(1, 6).excess?.energy).toBeCloseTo(4, 6);
    });
  });

  describe('special case 30 (DC-11)', () => {

    beforeEach(() => openReferencePatient());

    it('should be unselected at opening', () => {
      expect(phase(3).specialCase).toEqual({energyPerKg: 30, selected: false});
      expect(phase(1).specialCase).toBeUndefined();
      expect(phase(2).specialCase).toBeUndefined();
    });

    it('should add the step 30 to phase 3 and raise its maximum to 30', () => {
      targetFlows.selectSpecialCase(true);

      expect(phase(3).specialCase).toEqual({energyPerKg: 30, selected: true});
      expect(phase(3).steps.map(s => s.targetEnergyPerKg)).toEqual([20, 25, 30]);
      expect(phase(3).energyPerKg).toEqual({min: 20, max: 30});
      expect(phase(3).maxEnergyPerKg).toBe(30);
    });

    it('should stay selected when the phase, the patient or the product change', () => {
      targetFlows.selectSpecialCase(true);

      targetFlows.selectPhase(2);
      events.publish(new PatientInfoUpdatedEvent({...PATIENT_70_KG, weightKg: 80, adjustedWeightKg: 80}));
      events.publish(new SelectedProductNutritionInfoEvent({kcalPerLiter: 1000, proteinsGramsPerLiter: 50}));

      expect(phase(3).specialCase?.selected).toBe(true);
    });

    it('should not depend on obesity', () => {
      events.publish(new SelectedPathologiesEvent([Pathology.OBESITE]));
      targetFlows.selectSpecialCase(true);

      expect(phase(3).steps.map(s => s.targetEnergyPerKg)).toEqual([20, 25, 30]);
    });
  });

  describe('pathologies (DC-5)', () => {

    beforeEach(() => openReferencePatient());

    it('should offer the three phases without pathology', () => {
      expect(targetFlows.getPhases().map(p => p.rank)).toEqual([1, 2, 3]);
    });

    [Pathology.DENUTRITION_SRI, Pathology.OBESITE, Pathology.CVVHDF, Pathology.CIRRHOTIQUE, Pathology.OH].forEach(pathology => {
      it(`should offer the same phases and steps with ${pathology}`, () => {
        const withoutPathology = targetFlows.getPhases();

        events.publish(new SelectedPathologiesEvent([pathology]));

        expect(targetFlows.getPhases()).toEqual(withoutPathology);
      });
    });

    it('should only offer phase 1, with the same figures, with anorexia', () => {
      const phase1 = phase(1);

      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));

      expect(targetFlows.getPhases()).toEqual([phase1]);
    });
  });

  describe('selected phase (DC-4, DC-10)', () => {

    beforeEach(() => openReferencePatient());

    it('should select phase 1 at opening', () => {
      expect(targetFlows.getSelectedPhase()?.rank).toBe(1);
    });

    it('should select another phase', () => {
      targetFlows.selectPhase(3);

      expect(targetFlows.getSelectedPhase()).toEqual(phase(3));
    });

    it('should keep the selected phase when the patient, the product or the pathologies change', () => {
      targetFlows.selectPhase(2);

      events.publish(new PatientInfoUpdatedEvent({...PATIENT_70_KG, weightKg: 80, adjustedWeightKg: 80}));
      events.publish(new SelectedProductNutritionInfoEvent({kcalPerLiter: 1000, proteinsGramsPerLiter: 50}));
      events.publish(new SelectedPathologiesEvent([Pathology.DENUTRITION_SRI]));

      expect(targetFlows.getSelectedPhase()?.rank).toBe(2);
    });

    it('should return to phase 1 when anorexia no longer offers the selected phase, and stay there', () => {
      targetFlows.selectPhase(3);

      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));
      expect(targetFlows.getSelectedPhase()?.rank).toBe(1);

      events.publish(new SelectedPathologiesEvent([]));
      expect(targetFlows.getSelectedPhase()?.rank).toBe(1);
    });

    it('should reject a phase that is not offered', () => {
      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));

      expect(() => targetFlows.selectPhase(2)).toThrowError('Phase 2 is not offered');
      expect(() => targetFlows.selectPhase(4)).toThrowError('Phase 4 is not offered');
    });
  });

  describe('new patient (P-6)', () => {

    beforeEach(() => openReferencePatient());

    it('should forget the patient: no phase until the new one is known (P-2, DC-3)', () => {
      events.publish(new NewPatientEvent());

      expect(targetFlows.getPhases()).toEqual([]);
      expect(targetFlows.getSelectedPhase()).toBeUndefined();
      expect(captor.raisedEvents.at(-1)).toEqual(new DailyTargetFlowsUpdatedEvent([]));
    });

    it('should return to phase 1 without the special case', () => {
      targetFlows.selectPhase(3);
      targetFlows.selectSpecialCase(true);

      events.publish(new NewPatientEvent());
      events.publish(new PatientInfoUpdatedEvent(PATIENT_70_KG));

      expect(targetFlows.getSelectedPhase()?.rank).toBe(1);
      expect(phase(3).specialCase?.selected).toBe(false);
      expect(captor.raisedEvents.at(-1)?.selectedPhase?.rank).toBe(1);
    });

    it('should publish nothing when no patient was known yet', () => {
      events.publish(new NewPatientEvent());
      const published = captor.raisedEvents.length;

      events.publish(new NewPatientEvent());

      captor.expectEventsCount(published);
    });
  });

  it('should compute the steps on the adjusted weight', () => {
    events.publish(new PatientInfoUpdatedEvent({heightCm: 182, weightKg: 86, bmi: 25.96, adjustedWeightKg: 83.61}));
    events.publish(new SelectedProductNutritionInfoEvent(PRODUCT));

    expect(step(2, 10).targetEnergy).toBeCloseTo(836.1, 6);
    expect(step(2, 10).hourFlowMl).toBe(23);
    expect(phase(2).proteins.max).toBeCloseTo(75.249, 6);
  });

  it('should publish the phases and the selected phase on each change', () => {
    openReferencePatient();
    const published = captor.raisedEvents.length;

    targetFlows.selectPhase(2);
    targetFlows.selectSpecialCase(true);

    captor.expectEventsCount(published + 2);
    const lastEvent = captor.raisedEvents.at(-1);
    expect(lastEvent?.phases).toEqual(targetFlows.getPhases());
    expect(lastEvent?.selectedPhase).toEqual(phase(2));
  });
});
