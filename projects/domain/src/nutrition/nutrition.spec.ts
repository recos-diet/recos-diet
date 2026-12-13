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

import {Nutrition, NutritionType} from './nutrition';
import {SelectedNutritionTypeEvent} from './nutrition.events';
import {NewPatientEvent} from '../patient/patient.events';
import {DomainEventBus} from '../domain.events';
import {EventsCaptor} from '../shared.spec';
import {InMemoryDomainEventBus} from '../in-memory-domain-event-bus';

describe('Nutrition', () => {

  let events: DomainEventBus;
  let eventsCaptor: EventsCaptor<SelectedNutritionTypeEvent>;
  let nutrition: Nutrition;

  beforeEach(() => {
    events = new InMemoryDomainEventBus();
    nutrition = new Nutrition(events);
    eventsCaptor = new EventsCaptor(SelectedNutritionTypeEvent, events);
  });

  afterEach(() => {
    eventsCaptor.close();
  });

  it('should select enteral nutrition by default', () => {
    expect(nutrition.getSelectedNutritionType()).toBe(NutritionType.ENTERALE);
  });

  it('should return to enteral nutrition for a new patient', () => {
    nutrition.selectNutritionType(NutritionType.PARENTERALE);

    events.publish(new NewPatientEvent());

    expect(nutrition.getSelectedNutritionType()).toBe(NutritionType.ENTERALE);
    eventsCaptor.expectEventsCount(2);
    expect(eventsCaptor.raisedEvents[1].selectedNutritionType).toBe(NutritionType.ENTERALE);
  });

  it('should not publish for a new patient in enteral nutrition', () => {
    events.publish(new NewPatientEvent());

    eventsCaptor.expectEventsCount(0);
  });
});
