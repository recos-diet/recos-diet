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

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {MATERIAL_ANIMATIONS} from '@angular/material/core';
import {HarnessLoader} from '@angular/cdk/testing';
import {TestbedHarnessEnvironment} from '@angular/cdk/testing/testbed';
import {MatCheckboxHarness} from '@angular/material/checkbox/testing';
import {MatSelectHarness} from '@angular/material/select/testing';
import {
  DailyTargetFlows,
  InMemoryDomainEventBus,
  NewPatientEvent,
  NonNutritionalIntakes,
  Pathologies,
  Pathology,
  PatientInfoUpdatedEvent,
  SelectedPathologiesEvent,
  SelectedProductNutritionInfoEvent
} from '@recos-diet/domain';
import {DomainService} from '../domain.service';
import {TargetFlowsComponent} from './target-flows.component';
import {JsonTargetFlowPhases, MemoryTargetFlowPhasesRepository} from '../../infra/memory-target-flow-phases.repository';
import {JsonNonNutritionalIntakes, MemoryNonNutritionalIntakesRepository} from '../../infra/memory-non-nutritional-intakes.repository';
import phasesAsset from '../../assets/target-flow-phases.json';
import intakesAsset from '../../assets/non-nutritional-intakes.json';

describe('TargetFlowsComponent', () => {

  let fixture: ComponentFixture<TargetFlowsComponent>;
  let loader: HarnessLoader;
  let events: InMemoryDomainEventBus;
  let targetFlows: DailyTargetFlows;
  let intakes: NonNutritionalIntakes;

  beforeEach(async () => {
    events = new InMemoryDomainEventBus();
    targetFlows = new DailyTargetFlows(new MemoryTargetFlowPhasesRepository(phasesAsset as JsonTargetFlowPhases), events);
    intakes = new NonNutritionalIntakes(new MemoryNonNutritionalIntakesRepository(intakesAsset as JsonNonNutritionalIntakes), events);
    const pathologies = new Pathologies(events);
    // 70 kg, Nutrison Protein Plus Energy: the reference example of the specification
    events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));
    events.publish(new SelectedProductNutritionInfoEvent({kcalPerLiter: 1500, proteinsGramsPerLiter: 75}));
    events.publish(new SelectedPathologiesEvent([]));
    await TestBed.configureTestingModule({
      imports: [TargetFlowsComponent],
      providers: [
        {provide: DomainService, useValue: {targetFlows, nonNutritionalIntakes: intakes, pathologies, EventBus: () => events}},
        {provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}},
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(TargetFlowsComponent);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const host = (): HTMLElement => fixture.nativeElement;
  // the non-breaking spaces of the French number format become plain spaces
  const text = (element: Element | null | undefined) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const tabs = () => Array.from(host().querySelectorAll<HTMLButtonElement>('[role=tab]'));
  const panel = () => host().querySelector('[role=tabpanel]');
  const stepBodies = () => Array.from(panel()?.querySelectorAll('.step-body') ?? []);
  const intakeRow = (name: string) => Array.from(host().querySelectorAll('.nn-row')).find(row => text(row).startsWith(name));
  const flowInput = (name: string) => host().querySelector<HTMLInputElement>(`input[data-intake="${name}"]`);
  const flowErrors = () => Array.from(host().querySelectorAll('.nn mat-error')).map(error => text(error));
  const checkbox = (label: string | RegExp) => loader.getHarness(MatCheckboxHarness.with({label}));

  async function clickTab(rank: number) {
    tabs()[rank - 1].click();
    await render();
  }

  async function typeFlow(name: string, value: string) {
    const input = flowInput(name);
    if (!input) {
      throw new Error(`No flow field for ${name}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await render();
  }

  async function leaveFlow(name: string) {
    flowInput(name)?.dispatchEvent(new Event('blur'));
    await render();
  }

  describe('phase selector (DC-10)', () => {

    it('should show the three phases with the bounds of the recommendations, phase 1 selected', () => {
      expect(tabs().map(tab => text(tab))).toEqual([
        '1 Défaillance(s) stabilisée(s) Énergie 6 kcal/kg/j Protéines ≤ 0,4 g/kg/j',
        '2 Phase aiguë tardive Énergie 10 à 20 kcal/kg/j Protéines ≤ 0,9 g/kg/j',
        '3 Réhabilitation Énergie 20 à 25 kcal/kg/j Protéines 1,2 à 1,5 g/kg/j',
      ]);
      expect(tabs().map(tab => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    });

    it('should only show the selected phase, phase 1 at opening', () => {
      expect(text(panel())).toContain('Défaillance(s) stabilisée(s)');
      expect(text(panel())).toContain('Cible protéique de la phase ≤ 28 g/j');
      expect(text(panel())).not.toContain('Réalimentation progressive');
      expect(stepBodies().map(step => text(step))).toEqual([
        'Cible énergétique 6 kcal/kg/j soit 420 kcal/j Débit cible 12 mL/h Énergie réelle 6,2 kcal/kg/j 432 kcal/j ' +
        'Protéines réelles 0,31 g/kg/j 21,6 g/j Protéines dans la cible',
      ]);
    });

    it('should select a phase with a click', async () => {
      await clickTab(2);

      expect(targetFlows.getSelectedPhase()?.rank).toBe(2);
      expect(tabs().map(tab => tab.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
      expect(text(panel())).toContain('Réalimentation progressive');
      expect(text(panel())).toContain('Cible protéique de la phase ≤ 63 g/j');
      expect(stepBodies().map(step => text(step.querySelector('.step-head')))).toEqual([
        'Cible énergétique 10 kcal/kg/j soit 700 kcal/j',
        'Cible énergétique 15 kcal/kg/j soit 1 050 kcal/j',
        'Cible énergétique 20 kcal/kg/j soit 1 400 kcal/j',
      ]);
      expect(text(stepBodies()[2].querySelector('.pill'))).toBe('Protéines au-dessus de la cible (+7,2 g/j)');
    });

    it('should move between the phases with the arrow keys', async () => {
      const press = async (key: string) => {
        const selectedTab = tabs().find(tab => tab.getAttribute('aria-selected') === 'true');
        selectedTab?.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
        await render();
      };

      await press('ArrowRight');
      expect(targetFlows.getSelectedPhase()?.rank).toBe(2);
      expect(document.activeElement).toBe(tabs()[1]);

      await press('ArrowLeft');
      await press('ArrowLeft');
      expect(targetFlows.getSelectedPhase()?.rank).toBe(1);
    });

    it('should only offer phase 1 with anorexia, and say why (DC-5)', async () => {
      await clickTab(3);

      events.publish(new SelectedPathologiesEvent([Pathology.ANOREXIE_MENTALE]));
      await render();

      expect(tabs().map(tab => text(tab.querySelector('.chev-name')))).toEqual(['Défaillance(s) stabilisée(s)']);
      expect(text(panel())).toContain('Anorexie mentale : phase 1 uniquement.');
    });
  });

  describe('special case (DC-11)', () => {

    it('should add the step 30 to phase 3', async () => {
      await clickTab(3);
      expect(text(stepBodies()[0].querySelector('.pill'))).toBe('Protéines sous la cible (−13,8 g/j)');

      await (await checkbox(/Cas particulier 30 kcal\/kg\/j/)).check();
      await render();

      expect(stepBodies()).toHaveLength(3);
      expect(text(stepBodies()[2].querySelector('.step-head'))).toBe('Cible énergétique 30 kcal/kg/j soit 2 100 kcal/j cas particulier');
      expect(text(tabs()[2])).toContain('Énergie 20 à 30 kcal/kg/j');
    });
  });

  describe('non-nutritional intakes (DC-12, DC-13)', () => {

    it('should list the intakes, none selected, without total', async () => {
      expect(await Promise.all(['Propofol', 'Glucosé', 'CVVH citrate'].map(async name => (await checkbox(name)).isChecked())))
        .toEqual([false, false, false]);
      expect(host().querySelectorAll('.nn input[data-intake]')).toHaveLength(0);
      expect(host().querySelector('.nn-total')).toBeNull();
    });

    it('should count a propofol flow in mL/h and add it to the real energy', async () => {
      await (await checkbox('Propofol')).check();
      await render();
      expect(text(intakeRow('Propofol'))).toContain('mL/h');

      await typeFlow('Propofol', '10');

      expect(text(intakeRow('Propofol'))).toContain('264 kcal/j');
      expect(text(host().querySelector('.nn-total'))).toBe('Total des apports non nutritionnels 3,8 kcal/kg/j soit 264 kcal/j');
      expect(text(stepBodies()[0])).toContain('Énergie réelle totale 9,9 kcal/kg/j 696 kcal/j dont 3,8 kcal/kg/j non nutritionnelles');
      expect(panel()?.querySelector('.alert')).toBeNull();
    });

    it('should alert on the steps beyond the maximum of the phase', async () => {
      await (await checkbox('Propofol')).check();
      await render();
      await typeFlow('Propofol', '10');

      await clickTab(2);

      expect(stepBodies().map(step => text(step.querySelector('.alert')))).toEqual([
        '',
        '',
        'Au-delà de la cible énergétique maximale recommandée de 20 kcal/kg/j : +3,8 kcal/kg/j (+268 kcal/j)',
      ]);
    });

    it('should accept a decimal comma', async () => {
      await (await checkbox('Propofol')).check();
      await render();

      await typeFlow('Propofol', '12,5');

      expect(intakes.getEnergy()).toBeCloseTo(330, 6);
      expect(flowErrors()).toEqual([]);
    });

    it('should not count a flow with two decimals, and say why', async () => {
      await (await checkbox('Propofol')).check();
      await render();

      await typeFlow('Propofol', '12,55');

      expect(intakes.getEnergy()).toBe(0);
      expect(flowErrors()).toEqual(['Entier ou une décimale (ex. 12,5)']);
    });

    it('should ask for the flow once its field is left empty', async () => {
      await (await checkbox('Propofol')).check();
      await render();
      expect(flowErrors()).toEqual([]);

      await leaveFlow('Propofol');

      expect(flowErrors()).toEqual(['Débit obligatoire']);
    });

    it('should empty the flow when the intake is unchecked, and start empty again', async () => {
      const propofol = await checkbox('Propofol');
      await propofol.check();
      await render();
      await typeFlow('Propofol', '10');
      await leaveFlow('Propofol');

      await propofol.uncheck();
      await render();
      expect(flowInput('Propofol')).toBeNull();

      await propofol.check();
      await render();
      expect(flowInput('Propofol')?.value).toBe('');
      expect(flowErrors()).toEqual([]);
      expect(intakes.getEnergy()).toBe(0);
    });

    it('should check glucosé when a variant is chosen, and count its flow in mL/j', async () => {
      const variants = await loader.getHarness(MatSelectHarness);
      await variants.open();
      await variants.clickOptions({text: '30 %'});
      await render();

      expect(await (await checkbox('Glucosé')).isChecked()).toBe(true);
      expect(text(intakeRow('Glucosé'))).toContain('mL/j');

      await typeFlow('Glucosé', '500');

      expect(text(intakeRow('Glucosé'))).toContain('600 kcal/j');
    });

    it('should count CVVH citrate without any flow', async () => {
      await (await checkbox('CVVH citrate')).check();
      await render();

      expect(flowInput('CVVH citrate')).toBeNull();
      expect(text(intakeRow('CVVH citrate'))).toContain('200 kcal/j');
    });
  });

  it('should return to its opening state for a new patient (P-6)', async () => {
    await (await checkbox('Propofol')).check();
    await render();
    await typeFlow('Propofol', '10');
    await clickTab(3);

    events.publish(new NewPatientEvent());
    await render();

    expect(await (await checkbox('Propofol')).isChecked()).toBe(false);
    expect(flowInput('Propofol')).toBeNull();
    expect(host().querySelector('.nn-total')).toBeNull();
    expect(tabs()).toEqual([]);

    events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));
    await render();
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
  });

  describe('without height nor weight (P-2, DC-3)', () => {

    const message = () => host().querySelector('.unknown-patient');

    beforeEach(async () => {
      events.publish(new NewPatientEvent());
      await render();
    });

    it('should ask for the height and the weight instead of showing the phases', () => {
      expect(text(message())).toBe('Renseignez la taille et le poids du patient pour calculer les débits cibles.');
      expect(tabs()).toEqual([]);
      expect(panel()).toBeNull();
    });

    it('should show the phases as soon as the patient is known', async () => {
      events.publish(new PatientInfoUpdatedEvent({heightCm: 170, weightKg: 70, bmi: 24.22, adjustedWeightKg: 70}));
      await render();

      expect(message()).toBeNull();
      expect(tabs()).toHaveLength(3);
      expect(text(panel())).toContain('Débit cible 12 mL/h');
    });

    it('should total the non-nutritional intakes in kcal/j only', async () => {
      await (await checkbox('Propofol')).check();
      await render();
      await typeFlow('Propofol', '10');

      expect(text(host().querySelector('.nn-total'))).toBe('Total des apports non nutritionnels 264 kcal/j');
    });
  });
});
