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
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {EventsCaptor} from '../shared.spec';
import {FlowUnit, NonNutritionalIntakeDefinition, NonNutritionalIntakes} from './non-nutritional-intakes';
import {NonNutritionalIntakesUpdatedEvent} from './non-nutritional-intakes.events';

// Same intakes as assets/non-nutritional-intakes.json (rule DC-12 of docs/regles-recommandations.md).
const INTAKES: NonNutritionalIntakeDefinition[] = [
  {name: 'Propofol', flowUnit: FlowUnit.ML_PER_HOUR, kcalPerLiter: 1100},
  {
    name: 'Glucosé', flowUnit: FlowUnit.ML_PER_DAY, variants: [
      {name: '2,5 %', kcalPerLiter: 100},
      {name: '5 % / Polyionique', kcalPerLiter: 200},
      {name: '10 %', kcalPerLiter: 400},
      {name: '30 %', kcalPerLiter: 1200},
    ]
  },
  {name: 'CVVH citrate', kcalPerDay: 200},
];

describe('NonNutritionalIntakes', () => {

  let events: InMemoryDomainEventBus;
  let intakes: NonNutritionalIntakes;
  let captor: EventsCaptor<NonNutritionalIntakesUpdatedEvent>;

  beforeEach(() => {
    events = new InMemoryDomainEventBus();
    intakes = new NonNutritionalIntakes({read: () => INTAKES}, events);
    captor = new EventsCaptor(NonNutritionalIntakesUpdatedEvent, events);
  });

  afterEach(() => {
    captor.close();
  });

  const intake = (name: string) => intakes.getIntakes().find(candidate => candidate.name === name);

  it('should open with no intake selected, the first variant of each intake and no energy', () => {
    expect(intakes.getIntakes()).toEqual([
      {name: 'Propofol', selected: false, flowUnit: FlowUnit.ML_PER_HOUR, variants: [], variant: undefined, flow: undefined, energy: undefined},
      {
        name: 'Glucosé', selected: false, flowUnit: FlowUnit.ML_PER_DAY,
        variants: ['2,5 %', '5 % / Polyionique', '10 %', '30 %'], variant: '2,5 %', flow: undefined, energy: undefined
      },
      {name: 'CVVH citrate', selected: false, flowUnit: undefined, variants: [], variant: undefined, flow: undefined, energy: undefined},
    ]);
    expect(intakes.getEnergy()).toBe(0);
  });

  describe('energy', () => {

    it('should count a propofol flow in mL/h over 24 hours', () => {
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 10);

      expect(intake('Propofol')?.energy).toBeCloseTo(264, 6);
      expect(intakes.getEnergy()).toBeCloseTo(264, 6);
    });

    [
      {variant: '2,5 %', energy: 50},
      {variant: '5 % / Polyionique', energy: 100},
      {variant: '10 %', energy: 200},
      {variant: '30 %', energy: 600},
    ].forEach(({variant, energy}) => {
      it(`should count 500 mL/j of glucosé ${variant} as ${energy} kcal/j`, () => {
        intakes.selectVariant('Glucosé', variant);
        intakes.updateFlow('Glucosé', 500);

        expect(intakes.getEnergy()).toBeCloseTo(energy, 6);
      });
    });

    it('should count the fixed intake of CVVH citrate without any flow', () => {
      intakes.select('CVVH citrate', true);

      expect(intake('CVVH citrate')?.energy).toBe(200);
      expect(intakes.getEnergy()).toBe(200);
    });

    it('should add up the selected intakes', () => {
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 10);
      intakes.selectVariant('Glucosé', '5 % / Polyionique');
      intakes.updateFlow('Glucosé', 500);
      intakes.select('CVVH citrate', true);

      expect(intakes.getEnergy()).toBeCloseTo(564, 6);
    });

    it('should not count a selected intake whose flow is missing', () => {
      intakes.select('Propofol', true);

      expect(intake('Propofol')).toEqual(expect.objectContaining({selected: true, flow: undefined, energy: undefined}));
      expect(intakes.getEnergy()).toBe(0);
    });

    [NaN, -1, Infinity].forEach(flow => {
      it(`should not count an invalid flow (${flow})`, () => {
        intakes.select('Propofol', true);
        intakes.updateFlow('Propofol', 10);

        intakes.updateFlow('Propofol', flow);

        expect(intake('Propofol')).toEqual(expect.objectContaining({flow: undefined, energy: undefined}));
        expect(intakes.getEnergy()).toBe(0);
      });
    });

    it('should give the energy per kg of adjusted weight once the patient is known', () => {
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 10);
      expect(intakes.getEnergyPerKg()).toBeUndefined();

      events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));

      expect(intakes.getEnergyPerKg()).toBeCloseTo(3.77, 2);
      expect(captor.raisedEvents.at(-1)?.energyPerKg).toBeCloseTo(3.77, 2);
    });

    it('should publish the energy per kg again when the adjusted weight changes', () => {
      events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 10);

      events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 80, bmi: 27.68, adjustedWeightKg: 80}));

      expect(captor.raisedEvents.at(-1)?.energyPerKg).toBeCloseTo(3.3, 6);
    });

    it('should forget the adjusted weight for a new patient (P-2)', () => {
      events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));

      events.publish(new NewPatientEvent());
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 10);

      expect(intakes.getEnergyPerKg()).toBeUndefined();
      expect(captor.raisedEvents.at(-1)?.energyPerKg).toBeUndefined();
    });

    it('should count a zero flow as no energy', () => {
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 0);

      expect(intake('Propofol')).toEqual(expect.objectContaining({flow: 0, energy: 0}));
    });
  });

  describe('selection', () => {

    it('should ignore the flow of an intake that is not selected', () => {
      intakes.updateFlow('Propofol', 10);

      expect(intake('Propofol')?.flow).toBeUndefined();
      intakes.select('Propofol', true);
      expect(intakes.getEnergy()).toBe(0);
    });

    it('should clear the flow when the intake is unselected, so that selecting it again starts empty', () => {
      intakes.select('Propofol', true);
      intakes.updateFlow('Propofol', 10);

      intakes.select('Propofol', false);
      expect(intake('Propofol')).toEqual(expect.objectContaining({selected: false, flow: undefined, energy: undefined}));

      intakes.select('Propofol', true);
      expect(intake('Propofol')).toEqual(expect.objectContaining({selected: true, flow: undefined, energy: undefined}));
    });

    it('should keep the chosen variant when the intake is unselected', () => {
      intakes.selectVariant('Glucosé', '30 %');

      intakes.select('Glucosé', false);

      expect(intake('Glucosé')).toEqual(expect.objectContaining({selected: false, variant: '30 %'}));
    });

    it('should select the intake when one of its variants is chosen', () => {
      intakes.selectVariant('Glucosé', '10 %');

      expect(intake('Glucosé')).toEqual(expect.objectContaining({selected: true, variant: '10 %'}));
    });

    it('should keep the flow when another variant is chosen', () => {
      intakes.selectVariant('Glucosé', '5 % / Polyionique');
      intakes.updateFlow('Glucosé', 500);

      intakes.selectVariant('Glucosé', '30 %');

      expect(intakes.getEnergy()).toBeCloseTo(600, 6);
    });

    it('should select several intakes together', () => {
      intakes.select('Propofol', true);
      intakes.select('CVVH citrate', true);

      expect(intakes.getIntakes().filter(candidate => candidate.selected).map(candidate => candidate.name))
        .toEqual(['Propofol', 'CVVH citrate']);
    });
  });

  describe('invalid calls', () => {

    it('should reject an unknown intake', () => {
      expect(() => intakes.select('Morphine', true)).toThrowError('Unknown non-nutritional intake: Morphine');
    });

    it('should reject an unknown variant', () => {
      expect(() => intakes.selectVariant('Glucosé', '50 %')).toThrowError('Unknown variant of Glucosé: 50 %');
    });

    it('should reject a variant of an intake without variants', () => {
      expect(() => intakes.selectVariant('Propofol', '1 %')).toThrowError('Unknown variant of Propofol: 1 %');
    });

    it('should reject a flow for a fixed intake', () => {
      expect(() => intakes.updateFlow('CVVH citrate', 10)).toThrowError('CVVH citrate has no flow');
    });
  });

  it('should return to the opening state for a new patient', () => {
    const opening = intakes.getIntakes();
    intakes.select('Propofol', true);
    intakes.updateFlow('Propofol', 10);
    intakes.selectVariant('Glucosé', '30 %');
    intakes.updateFlow('Glucosé', 500);
    intakes.select('CVVH citrate', true);

    events.publish(new NewPatientEvent());

    expect(intakes.getIntakes()).toEqual(opening);
    expect(intakes.getEnergy()).toBe(0);
    expect(captor.raisedEvents.at(-1)).toEqual(new NonNutritionalIntakesUpdatedEvent(opening, 0));
  });

  it('should publish the intakes and their energy on each change', () => {
    intakes.select('CVVH citrate', true);
    intakes.select('Propofol', true);
    intakes.updateFlow('Propofol', 10);

    captor.expectEventsCount(3);
    const lastEvent = captor.raisedEvents[2];
    expect(lastEvent.intakes).toEqual(intakes.getIntakes());
    expect(lastEvent.energy).toBeCloseTo(464, 6);
  });
});
