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

import {Pathologies} from './pathologies';
import {Pathology} from './pathologies.data';
import {SelectablePathologiesUpdatedEvent, SelectedPathologiesEvent} from './pathologies.event';
import {NewPatientEvent, PatientInfoUpdatedEvent} from '../patient/patient.events';
import {DomainEventBus} from '../domain.events';
import {EventsCaptor} from '../shared.spec';
import {InMemoryDomainEventBus} from '../in-memory-domain-event-bus';

function patientInfoUpdatedEvent(bmi: number): PatientInfoUpdatedEvent {
  return new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: bmi, adjustedWeightKg: 70});
}

const ALL_BUT_OBESITY = [
  Pathology.ANOREXIE_MENTALE,
  Pathology.CIRRHOTIQUE,
  Pathology.CVVHDF,
  Pathology.DENUTRITION_SRI,
  Pathology.OH,
];

const ALL_BUT_OBESITY_AND_ANOREXIA = ALL_BUT_OBESITY.filter(pathology => pathology !== Pathology.ANOREXIE_MENTALE);

describe('Pathologies', () => {

  let events: DomainEventBus;
  let eventsCaptor: EventsCaptor<SelectedPathologiesEvent>;
  let selectableEventsCaptor: EventsCaptor<SelectablePathologiesUpdatedEvent>;
  let pathologies: Pathologies;

  beforeEach(() => {
    events = new InMemoryDomainEventBus();
    pathologies = new Pathologies(events);
  });

  afterEach(() => {
    eventsCaptor.close();
    selectableEventsCaptor.close();
  });

  function givenBmi(bmi: number) {
    events.publish(patientInfoUpdatedEvent(bmi));
  }

  function givenSelectedPathologies(selectedPathologies: Pathology[]) {
    pathologies.selectPathologies(selectedPathologies);
    eventsCaptor = new EventsCaptor(SelectedPathologiesEvent, events);
    selectableEventsCaptor = new EventsCaptor(SelectablePathologiesUpdatedEvent, events);
  }

  it('should open without pathology, anorexia not selectable while the bmi is unknown (P-2)', () => {
    givenSelectedPathologies([]);

    expect(pathologies.selectedPathologies).toEqual([]);
    expect(pathologies.selectablePathologies).toEqual(ALL_BUT_OBESITY_AND_ANOREXIA);
  });

  describe('obesity', () => {

    it('should select obesity when bmi reaches 30', () => {
      givenSelectedPathologies([Pathology.CIRRHOTIQUE]);

      events.publish(patientInfoUpdatedEvent(30));

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.CIRRHOTIQUE, Pathology.OBESITE]);
    });

    it('should unselect obesity when bmi falls below 30', () => {
      givenSelectedPathologies([Pathology.CVVHDF, Pathology.OBESITE]);

      events.publish(patientInfoUpdatedEvent(29.9));

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.CVVHDF]);
    });

    it('should not publish when obesity stays selected', () => {
      givenSelectedPathologies([Pathology.OBESITE]);

      events.publish(patientInfoUpdatedEvent(35));

      eventsCaptor.expectEventsCount(0);
    });

    it('should not publish when bmi stays below 30', () => {
      givenSelectedPathologies([Pathology.CVVHDF]);

      events.publish(patientInfoUpdatedEvent(24));

      eventsCaptor.expectEventsCount(0);
    });

    it('should not be selectable by hand', () => {
      givenSelectedPathologies([]);

      pathologies.addPathologyToSelection(Pathology.OBESITE);

      eventsCaptor.expectEventsCount(0);
      expect(pathologies.isPathologySelectable(Pathology.OBESITE)).toBe(false);
    });

    it('should replace anorexia with obesity in a single event', () => {
      givenBmi(15);
      givenSelectedPathologies([Pathology.ANOREXIE_MENTALE]);

      events.publish(patientInfoUpdatedEvent(34.6));

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.OBESITE]);
      expect(pathologies.selectedPathologies).toEqual([Pathology.OBESITE]);
      expect(pathologies.selectablePathologies).toEqual(ALL_BUT_OBESITY_AND_ANOREXIA);
    });
  });

  describe('anorexia exclusivity', () => {

    beforeEach(() => givenBmi(15));

    it('should unselect the other pathologies when anorexia is selected', () => {
      givenSelectedPathologies([Pathology.CVVHDF, Pathology.OH]);

      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.ANOREXIE_MENTALE]);
      expect(pathologies.selectedPathologies).toEqual([Pathology.ANOREXIE_MENTALE]);
    });

    it('should keep anorexia alone when selected with other pathologies', () => {
      givenSelectedPathologies([]);

      pathologies.selectPathologies([Pathology.DENUTRITION_SRI, Pathology.ANOREXIE_MENTALE, Pathology.CIRRHOTIQUE]);

      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.ANOREXIE_MENTALE]);
    });

    it('should not select another pathology while anorexia is selected', () => {
      givenSelectedPathologies([Pathology.ANOREXIE_MENTALE]);

      pathologies.addPathologyToSelection(Pathology.DENUTRITION_SRI);

      eventsCaptor.expectEventsCount(0);
      expect(pathologies.selectedPathologies).toEqual([Pathology.ANOREXIE_MENTALE]);
    });

    it('should only let anorexia be unselected while it is selected', () => {
      givenSelectedPathologies([Pathology.CVVHDF]);

      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);

      expect(pathologies.selectablePathologies).toEqual([Pathology.ANOREXIE_MENTALE]);
      selectableEventsCaptor.expectEventsCount(1);
      expect(selectableEventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.ANOREXIE_MENTALE]);
    });

    it('should restore no pathology when anorexia is unselected', () => {
      givenSelectedPathologies([Pathology.CVVHDF, Pathology.OH]);
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);

      pathologies.removePathologyFromSelection(Pathology.ANOREXIE_MENTALE);

      expect(pathologies.selectedPathologies).toEqual([]);
      expect(pathologies.selectablePathologies).toEqual(ALL_BUT_OBESITY);
    });
  });

  describe('anorexia and bmi', () => {

    it('should let anorexia be selected below a bmi of 18', () => {
      givenSelectedPathologies([]);

      events.publish(patientInfoUpdatedEvent(17.9));
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);

      expect(pathologies.selectedPathologies).toEqual([Pathology.ANOREXIE_MENTALE]);
    });

    it('should keep anorexia selected below a bmi of 18', () => {
      givenBmi(15);
      givenSelectedPathologies([Pathology.ANOREXIE_MENTALE]);

      events.publish(patientInfoUpdatedEvent(17.9));

      eventsCaptor.expectEventsCount(0);
      selectableEventsCaptor.expectEventsCount(0);
      expect(pathologies.isPathologySelectable(Pathology.ANOREXIE_MENTALE)).toBe(true);
    });

    it('should unselect anorexia when bmi reaches 18', () => {
      givenBmi(15);
      givenSelectedPathologies([Pathology.ANOREXIE_MENTALE]);

      events.publish(patientInfoUpdatedEvent(18));

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([]);
      expect(pathologies.selectablePathologies).toEqual(ALL_BUT_OBESITY_AND_ANOREXIA);
    });

    it('should make anorexia unselectable when bmi reaches 18', () => {
      givenBmi(15);
      givenSelectedPathologies([Pathology.CVVHDF]);

      events.publish(patientInfoUpdatedEvent(18));
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);

      eventsCaptor.expectEventsCount(0);
      selectableEventsCaptor.expectEventsCount(1);
      expect(selectableEventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual(ALL_BUT_OBESITY_AND_ANOREXIA);
      expect(pathologies.selectedPathologies).toEqual([Pathology.CVVHDF]);
    });

    it('should drop anorexia from a selection when bmi is 18 or more', () => {
      givenBmi(24);
      givenSelectedPathologies([]);

      pathologies.selectPathologies([Pathology.ANOREXIE_MENTALE, Pathology.OH]);

      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([Pathology.OH]);
    });

    it('should make anorexia selectable again when bmi falls below 18, without selecting it', () => {
      givenBmi(15);
      givenSelectedPathologies([Pathology.ANOREXIE_MENTALE]);
      events.publish(patientInfoUpdatedEvent(20));

      events.publish(patientInfoUpdatedEvent(17));

      expect(pathologies.selectedPathologies).toEqual([]);
      expect(pathologies.selectablePathologies).toEqual(ALL_BUT_OBESITY);
    });
  });

  describe('new patient', () => {

    it('should unselect every pathology', () => {
      givenSelectedPathologies([Pathology.CIRRHOTIQUE, Pathology.OH]);

      events.publish(new NewPatientEvent());

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([]);
    });

    it('should make the other pathologies selectable again when anorexia was selected', () => {
      givenBmi(15);
      givenSelectedPathologies([Pathology.ANOREXIE_MENTALE]);

      events.publish(new NewPatientEvent());

      expect(pathologies.selectedPathologies).toEqual([]);
      expect(pathologies.selectablePathologies).toEqual(ALL_BUT_OBESITY_AND_ANOREXIA);
    });

    it('should unselect obesity too: the bmi of the new patient is unknown (P-2)', () => {
      givenBmi(34.6);
      givenSelectedPathologies([Pathology.CVVHDF, Pathology.OBESITE]);

      events.publish(new NewPatientEvent());

      eventsCaptor.expectEventsCount(1);
      expect(eventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual([]);
    });

    it('should not allow anorexia until the bmi of the new patient is known', () => {
      givenBmi(15);
      givenSelectedPathologies([]);

      events.publish(new NewPatientEvent());

      expect(pathologies.isPathologySelectable(Pathology.ANOREXIE_MENTALE)).toBe(false);
      selectableEventsCaptor.expectEventsCount(1);
      expect(selectableEventsCaptor.mapSingleEvent(evt => evt.pathologies)).toEqual(ALL_BUT_OBESITY_AND_ANOREXIA);

      givenBmi(15);
      expect(pathologies.isPathologySelectable(Pathology.ANOREXIE_MENTALE)).toBe(true);
    });

    it('should not publish when no pathology is selected', () => {
      givenSelectedPathologies([]);

      events.publish(new NewPatientEvent());

      eventsCaptor.expectEventsCount(0);
      selectableEventsCaptor.expectEventsCount(0);
    });
  });

  it('should not publish when adding a selected pathology', () => {
    givenSelectedPathologies([Pathology.CVVHDF]);

    pathologies.addPathologyToSelection(Pathology.CVVHDF);

    eventsCaptor.expectEventsCount(0);
  });

  it('should not publish when removing an unselected pathology', () => {
    givenSelectedPathologies([Pathology.CVVHDF]);

    pathologies.removePathologyFromSelection(Pathology.ANOREXIE_MENTALE);

    eventsCaptor.expectEventsCount(0);
  });

});
