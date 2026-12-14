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

import type {Mock, MockInstance} from 'vitest';
import {Domain} from './domain';
import {DomainEvent, DomainEventType} from './domain.events';
import {ConsumerErrorHandler, InMemoryDomainEventBus} from './in-memory-domain-event-bus';
import {NutritionInfo, ProductInfo, ProductNutritionRepository, ProductsRepository} from './nutrition/products';
import {NutritionType} from './nutrition/nutrition';
import {Pathology} from './pathologies/pathologies.data';
import {WarningsRead} from './pathologies/warnings';
import {Warning, WarningLevel} from './warnings.data';
import {
  MicronutrimentExclusionsRead,
  MicronutrimentRecommendation,
  MicronutrimentRecommendationsRead
} from './micronutriments/micronutriments';
import {SelectedPathologiesEvent} from './pathologies/pathologies.event';
import {SelectedNutritionTypeEvent} from './nutrition/nutrition.events';
import {SelectedProductEvent} from './nutrition/products.events';
import {DailyTargetFlowsUpdatedEvent} from './target-flows/daily-target-flows.events';
import {PatientInfoUpdatedEvent} from './patient/patient.events';
import {TargetFlowPhaseDefinition} from './target-flows/daily-target-flows';
import {FlowUnit, NonNutritionalIntakeDefinition} from './target-flows/non-nutritional-intakes';
import {EventsCaptor} from './shared.spec';

// Extract of products.json: the first product of each type is its default product.
const PRODUCTS: ProductInfo[] = [
  {name: 'Nutrison Protein Plus Energy', indications: [], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Peptamen HN', indications: ['malabsorption'], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Sondalis Junior Standard', indications: ['anorexie mentale'], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: true, compatibleWithEer: false},
  {name: 'Nutrison Protein intense', indications: [], nutritionType: NutritionType.ENTERALE, compatibleWithAnorexia: false, compatibleWithEer: true},
  {name: 'Réanutriflex Omega N8', indications: ['Réa', 'sans électrolyte'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Olimel N9', indications: ['sans électrolyte'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: false, compatibleWithEer: false},
  {name: 'Periolimel N4E', indications: ['VVP', 'Midline'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: true, compatibleWithEer: false},
  {name: 'SMOFKABIVEN PROTEINE N10', indications: ['Réa', 'CVVH'], nutritionType: NutritionType.PARENTERALE, compatibleWithAnorexia: false, compatibleWithEer: true},
];

const PHASES: TargetFlowPhaseDefinition[] = [
  {name: 'Défaillance(s) stabilisée(s)', energyStepsPerKg: [6], maxEnergyPerKg: 10, proteinsPerKg: {max: 0.4}, offeredWithAnorexia: true},
  {name: 'Phase aiguë tardive', energyStepsPerKg: [10, 15, 20], maxEnergyPerKg: 20, proteinsPerKg: {max: 0.9}},
  {name: 'Réhabilitation', energyStepsPerKg: [20, 25], maxEnergyPerKg: 25, proteinsPerKg: {min: 1.2, max: 1.5}, specialCaseEnergyPerKg: 30},
];

const INTAKES: NonNutritionalIntakeDefinition[] = [
  {name: 'Propofol', flowUnit: FlowUnit.ML_PER_HOUR, kcalPerLiter: 1100},
  {name: 'Glucosé', flowUnit: FlowUnit.ML_PER_DAY, variants: [{name: '2,5 %', kcalPerLiter: 100}, {name: '30 %', kcalPerLiter: 1200}]},
  {name: 'CVVH citrate', kcalPerDay: 200},
];

class TestRepository implements ProductsRepository, ProductNutritionRepository, WarningsRead,
  MicronutrimentRecommendationsRead, MicronutrimentExclusionsRead {

  read(): ProductInfo[] {
    return PRODUCTS;
  }

  productInfo(name: string): ProductInfo {
    const product = PRODUCTS.find(entity => entity.name === name);
    if (!product) {
      throw new Error(`Unknown product: ${name}`);
    }
    return product;
  }

  productDescription(): string {
    return '';
  }

  productNutritionInfo(): NutritionInfo {
    return {kcalPerLiter: 1000, proteinsGramsPerLiter: 50};
  }

  nutritionistOpinionRequirement(): WarningLevel {
    return WarningLevel.NONE;
  }

  pathologyWarnings(): Warning[] {
    return [];
  }

  productWarnings(): Warning[] {
    return [];
  }

  sharedRecommendations(): MicronutrimentRecommendation[] {
    return [];
  }

  pathologyRecommendations(): MicronutrimentRecommendation[] {
    return [];
  }

  pathologyNutrimentExclusions(): string[] {
    return [];
  }
}

function newDomain(events: InMemoryDomainEventBus): Domain {
  const repository = new TestRepository();
  return new Domain(events, repository, repository, {read: () => []},
    repository, repository, repository, repository, {read: () => PHASES}, {read: () => INTAKES});
}

describe('Domain', () => {

  let events: InMemoryDomainEventBus;
  let domain: Domain;

  beforeEach(() => {
    events = new InMemoryDomainEventBus();
    domain = newDomain(events);
  });

  afterEach(() => {
    domain.micronutriments.close();
    domain.warnings.close();
  });

  function openingState() {
    return {
      heightCm: domain.patient.heightCm,
      weightKg: domain.patient.weightKg,
      pathologies: domain.pathologies.selectedPathologies,
      selectablePathologies: domain.pathologies.selectablePathologies,
      nutritionType: domain.nutrition.getSelectedNutritionType(),
      product: domain.products.getSelectedProduct()?.name,
      availableProducts: domain.products.listAvailableProducts().map(product => product.name),
      targetFlowPhases: domain.targetFlows.getPhases(),
      selectedPhase: domain.targetFlows.getSelectedPhase()?.rank,
      nonNutritionalIntakes: domain.nonNutritionalIntakes.getIntakes(),
    };
  }

  describe('new patient', () => {

    it('should open without height nor weight, without pathology, with the default product (P-2)', () => {
      expect(openingState()).toEqual(expect.objectContaining({
        heightCm: undefined,
        weightKg: undefined,
        pathologies: [],
        nutritionType: NutritionType.ENTERALE,
        product: 'Nutrison Protein Plus Energy',
      }));
      expect(domain.patient.bmi).toBeUndefined();
      expect(domain.pathologies.isPathologySelectable(Pathology.ANOREXIE_MENTALE)).toBe(false);
    });

    it('should compute no target flow until both the height and the weight are known (DC-3)', () => {
      expect(domain.targetFlows.getPhases()).toEqual([]);
      expect(domain.targetFlows.getSelectedPhase()).toBeUndefined();

      domain.patient.updateSize({heightCm: 170});
      expect(domain.targetFlows.getPhases()).toEqual([]);

      domain.patient.updateSize({weightKg: 70});
      expect(domain.targetFlows.getPhases().map(phase => phase.rank)).toEqual([1, 2, 3]);
      expect(domain.targetFlows.getSelectedPhase()?.rank).toBe(1);
    });

    it('should select obesity as soon as the bmi reaches 30 from the opening state (PA-1)', () => {
      domain.patient.updateSize({heightCm: 160});
      expect(domain.pathologies.selectedPathologies).toEqual([]);

      domain.patient.updateSize({weightKg: 110});

      expect(domain.pathologies.selectedPathologies).toEqual([Pathology.OBESITE]);
      expect(domain.products.getSelectedProduct()?.name).toBe('Nutrison Protein Plus Energy');
    });

    it('should return to the opening state from a patient with EER in parenteral nutrition', () => {
      const opening = openingState();
      domain.pathologies.addPathologyToSelection(Pathology.CVVHDF);
      domain.nutrition.selectNutritionType(NutritionType.PARENTERALE);
      expect(domain.pathologies.selectedPathologies).toEqual([Pathology.CVVHDF]);
      expect(domain.products.listAvailableProducts().map(product => product.name)).toEqual(['SMOFKABIVEN PROTEINE N10']);
      expect(domain.products.getSelectedProduct()?.name).toBe('SMOFKABIVEN PROTEINE N10');

      domain.patient.newPatient();

      expect(openingState()).toEqual(opening);
    });

    it('should return to the opening state from an obese patient with EER', () => {
      const opening = openingState();
      domain.patient.updateSize({heightCm: 160, weightKg: 110});
      domain.pathologies.addPathologyToSelection(Pathology.CVVHDF);
      expect(domain.pathologies.selectedPathologies).toEqual([Pathology.OBESITE, Pathology.CVVHDF]);
      expect(domain.products.getSelectedProduct()?.name).toBe('Nutrison Protein intense');

      domain.patient.newPatient();

      expect(openingState()).toEqual(opening);
    });

    it('should return to the opening state from an anorexic patient', () => {
      const opening = openingState();
      domain.patient.updateSize({heightCm: 170, weightKg: 45});
      domain.pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);
      domain.nutrition.selectNutritionType(NutritionType.PARENTERALE);
      expect(domain.products.getSelectedProduct()?.name).toBe('Periolimel N4E');

      domain.patient.newPatient();

      expect(openingState()).toEqual(opening);
      expect(domain.pathologies.isPathologySelectable(Pathology.ANOREXIE_MENTALE)).toBe(false);
    });

    it('should open the target flows on phase 1, without special case nor non-nutritional intake', () => {
      domain.patient.updateSize({heightCm: 170, weightKg: 70});

      expect(openingState().selectedPhase).toBe(1);
      expect(domain.nonNutritionalIntakes.getIntakes().filter(intake => intake.selected)).toEqual([]);
      expect(domain.targetFlows.getPhases().map(phase => phase.rank)).toEqual([1, 2, 3]);
      expect(domain.targetFlows.getPhases()[2].specialCase?.selected).toBe(false);
    });

    it('should return the target flows to their opening state', () => {
      const opening = openingState();
      domain.patient.updateSize({heightCm: 170, weightKg: 70});
      domain.targetFlows.selectPhase(3);
      domain.targetFlows.selectSpecialCase(true);
      domain.nonNutritionalIntakes.select('Propofol', true);
      domain.nonNutritionalIntakes.updateFlow('Propofol', 10);
      domain.nonNutritionalIntakes.selectVariant('Glucosé', '30 %');
      domain.nonNutritionalIntakes.select('CVVH citrate', true);

      domain.patient.newPatient();

      expect(openingState()).toEqual(opening);
      expect(domain.nonNutritionalIntakes.getEnergyPerKg()).toBeUndefined();
    });

    it('should forget the last selected product of each nutrition type', () => {
      domain.products.selectProduct('Peptamen HN');
      domain.nutrition.selectNutritionType(NutritionType.PARENTERALE);
      domain.products.selectProduct('Olimel N9');

      domain.patient.newPatient();
      expect(domain.products.getSelectedProduct()?.name).toBe('Nutrison Protein Plus Energy');

      domain.nutrition.selectNutritionType(NutritionType.PARENTERALE);
      expect(domain.products.getSelectedProduct()?.name).toBe('Réanutriflex Omega N8');
    });

    it('should end with the events of the opening state, for the views', () => {
      domain.patient.updateSize({heightCm: 160, weightKg: 110});
      domain.pathologies.addPathologyToSelection(Pathology.OH);
      domain.nutrition.selectNutritionType(NutritionType.PARENTERALE);
      domain.products.selectProduct('Olimel N9');
      const pathologiesCaptor = new EventsCaptor(SelectedPathologiesEvent, events);
      const nutritionTypeCaptor = new EventsCaptor(SelectedNutritionTypeEvent, events);
      const productCaptor = new EventsCaptor(SelectedProductEvent, events);
      const targetFlowsCaptor = new EventsCaptor(DailyTargetFlowsUpdatedEvent, events);

      domain.patient.newPatient();

      expect(pathologiesCaptor.raisedEvents.at(-1)?.pathologies).toEqual([]);
      expect(nutritionTypeCaptor.raisedEvents.at(-1)?.selectedNutritionType).toBe(NutritionType.ENTERALE);
      expect(productCaptor.raisedEvents.at(-1)?.selectedProduct).toBe('Nutrison Protein Plus Energy');
      expect(targetFlowsCaptor.raisedEvents.at(-1)?.phases).toEqual([]);
      expect(targetFlowsCaptor.raisedEvents.at(-1)?.selectedPhase).toBeUndefined();
      [pathologiesCaptor, nutritionTypeCaptor, productCaptor, targetFlowsCaptor].forEach(captor => captor.close());
    });

    it('should publish nothing when the site is in its opening state', () => {
      const patientCaptor = new EventsCaptor(PatientInfoUpdatedEvent, events);
      const pathologiesCaptor = new EventsCaptor(SelectedPathologiesEvent, events);
      const nutritionTypeCaptor = new EventsCaptor(SelectedNutritionTypeEvent, events);
      const productCaptor = new EventsCaptor(SelectedProductEvent, events);
      const targetFlowsCaptor = new EventsCaptor(DailyTargetFlowsUpdatedEvent, events);
      const captors = [patientCaptor, pathologiesCaptor, nutritionTypeCaptor, productCaptor, targetFlowsCaptor];

      domain.patient.newPatient();

      captors.forEach(captor => captor.expectEventsCount(0));
      captors.forEach(captor => captor.close());
    });
  });
});

describe('Domain with a consumer that throws, served before the sub-domains', () => {

  let events: InMemoryDomainEventBus;
  let domain: Domain;
  let onConsumerError: Mock<ConsumerErrorHandler>;
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    onConsumerError = vi.fn<ConsumerErrorHandler>();
    events = new InMemoryDomainEventBus(onConsumerError);
    const eventTypes: DomainEventType<DomainEvent>[] = [PatientInfoUpdatedEvent, SelectedPathologiesEvent, SelectedProductEvent];
    eventTypes.forEach(eventType => events.subscribe(eventType, () => {
      throw new Error('consumer failure');
    }));
    domain = newDomain(events);
  });

  afterEach(() => {
    domain.micronutriments.close();
    domain.warnings.close();
  });

  it('should still reach the final state of the cascade', () => {
    const pathologiesCaptor = new EventsCaptor(SelectedPathologiesEvent, events);
    const productCaptor = new EventsCaptor(SelectedProductEvent, events);
    const targetFlowsCaptor = new EventsCaptor(DailyTargetFlowsUpdatedEvent, events);

    domain.patient.updateSize({heightCm: 160, weightKg: 110});
    domain.pathologies.addPathologyToSelection(Pathology.CVVHDF);

    expect(domain.pathologies.selectedPathologies).toEqual([Pathology.OBESITE, Pathology.CVVHDF]);
    expect(pathologiesCaptor.raisedEvents.at(-1)?.pathologies).toEqual([Pathology.OBESITE, Pathology.CVVHDF]);
    expect(domain.products.getSelectedProduct()?.name).toBe('Nutrison Protein intense');
    expect(productCaptor.raisedEvents.at(-1)?.selectedProduct).toBe('Nutrison Protein intense');
    expect(domain.targetFlows.getPhases().map(phase => phase.rank)).toEqual([1, 2, 3]);
    expect(targetFlowsCaptor.raisedEvents.at(-1)?.phases.map(phase => phase.rank)).toEqual([1, 2, 3]);
    [pathologiesCaptor, productCaptor, targetFlowsCaptor].forEach(captor => captor.close());
  });

  it('should report each failure', () => {
    domain.patient.updateSize({heightCm: 160, weightKg: 110});

    expect(onConsumerError).toHaveBeenCalledWith(expect.any(PatientInfoUpdatedEvent), expect.any(Error));
    expect(onConsumerError).toHaveBeenCalledWith(expect.any(SelectedPathologiesEvent), expect.any(Error));
    expect(consoleError).toHaveBeenCalled();
  });
});
