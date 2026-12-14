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
import {MatCheckbox} from '@angular/material/checkbox';
import {MatTooltip} from '@angular/material/tooltip';
import {By} from '@angular/platform-browser';
import {InMemoryDomainEventBus, Pathologies, Pathology, Patient, WarningLevel} from '@recos-diet/domain';
import {of} from 'rxjs';
import {DomainService} from '../../domain.service';
import {PathologiesWarningsService} from '../warnings/pathologies-warnings.service';
import {PathologiesComponent} from './pathologies.component';

const OBESITY_REASON = 'Cochée automatiquement à partir d\'un IMC de 30.';
const ANOREXIA_REASON = 'Ne peut être cochée que si l\'IMC est inférieur à 18.';
const EXCLUDED_BY_ANOREXIA_REASON = 'L\'anorexie mentale exclut les autres pathologies.';

describe('PathologiesComponent', () => {
  let fixture: ComponentFixture<PathologiesComponent>;
  let patient: Patient;
  let pathologies: Pathologies;

  beforeEach(async () => {
    const bus = new InMemoryDomainEventBus();
    pathologies = new Pathologies(bus);
    // opening without height nor weight (P-2): the BMI is unknown
    patient = new Patient(bus);
    await TestBed.configureTestingModule({
      imports: [PathologiesComponent],
      providers: [
        {provide: DomainService, useValue: {pathologies, EventBus: () => bus}},
        {
          provide: PathologiesWarningsService,
          useValue: {warnings$: of([]), nutritionistOpinionRequirementLevel$: of(WarningLevel.NONE)}
        },
        {provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}},
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PathologiesComponent);
    await render();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function updateSize(heightCm: number, weightKg: number): Promise<void> {
    patient.updateSize({heightCm, weightKg});
    await render();
  }

  function itemOf(pathology: Pathology) {
    const item = fixture.debugElement.queryAll(By.css('li'))
      .find(li => li.query(By.directive(MatCheckbox)).nativeElement.textContent.trim() === pathology);
    if (!item) {
      throw new Error(`no checkbox for ${pathology}`);
    }
    const checkbox = item.query(By.directive(MatCheckbox)).componentInstance as MatCheckbox;
    const input: HTMLInputElement = item.nativeElement.querySelector('input[type=checkbox]');
    const tooltip = item.query(By.directive(MatTooltip)).injector.get(MatTooltip);
    return {item, checkbox, input, tooltip};
  }

  /**
   * The reason shown by the tooltip, and read by screen readers through the aria-describedby of the checkbox; null
   * when there is none.
   */
  function disabledReasonOf(pathology: Pathology): string | null {
    const {item, input, tooltip} = itemOf(pathology);
    const describedBy = input.getAttribute('aria-describedby');
    const description = describedBy ?
      item.nativeElement.ownerDocument.getElementById(describedBy)?.textContent?.trim() ?? null :
      null;
    expect(description).toBe(tooltip.disabled ? null : tooltip.message);
    return description;
  }

  describe('obesity', () => {

    it('should be unchecked, disabled and explain why while the BMI is unknown', () => {
      expect(itemOf(Pathology.OBESITE).checkbox.checked).toBe(false);
      expect(itemOf(Pathology.OBESITE).checkbox.disabled).toBe(true);
      expect(disabledReasonOf(Pathology.OBESITE)).toBe(OBESITY_REASON);
    });

    it('should be disabled and explain why when the BMI is below 30', async () => {
      await updateSize(170, 70);

      expect(itemOf(Pathology.OBESITE).checkbox.disabled).toBe(true);
      expect(disabledReasonOf(Pathology.OBESITE)).toBe(OBESITY_REASON);
    });

    it('should be checked, disabled and explain why from a BMI of 30', async () => {
      await updateSize(170, 90);

      const {checkbox} = itemOf(Pathology.OBESITE);
      expect(checkbox.checked).toBe(true);
      expect(checkbox.disabled).toBe(true);
      expect(disabledReasonOf(Pathology.OBESITE)).toBe(OBESITY_REASON);
    });
  });

  describe('anorexia', () => {

    it('should be disabled and explain why while the BMI is unknown', () => {
      expect(itemOf(Pathology.ANOREXIE_MENTALE).checkbox.disabled).toBe(true);
      expect(disabledReasonOf(Pathology.ANOREXIE_MENTALE)).toBe(ANOREXIA_REASON);
    });

    it('should be disabled and explain why when the BMI is at least 18', async () => {
      await updateSize(170, 70);

      expect(itemOf(Pathology.ANOREXIE_MENTALE).checkbox.disabled).toBe(true);
      expect(disabledReasonOf(Pathology.ANOREXIE_MENTALE)).toBe(ANOREXIA_REASON);
    });

    it('should be enabled without reason below a BMI of 18', async () => {
      await updateSize(170, 50);

      expect(itemOf(Pathology.ANOREXIE_MENTALE).checkbox.disabled).toBe(false);
      expect(disabledReasonOf(Pathology.ANOREXIE_MENTALE)).toBeNull();
    });

    it('should stay enabled without reason once checked', async () => {
      await updateSize(170, 50);
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);
      await render();

      expect(itemOf(Pathology.ANOREXIE_MENTALE).checkbox.checked).toBe(true);
      expect(disabledReasonOf(Pathology.ANOREXIE_MENTALE)).toBeNull();
    });
  });

  describe('other pathologies', () => {

    const others = Object.values(Pathology)
      .filter(pathology => pathology !== Pathology.OBESITE && pathology !== Pathology.ANOREXIE_MENTALE);

    it('should be enabled without reason', () => {
      others.forEach(pathology => {
        expect(itemOf(pathology).checkbox.disabled, pathology).toBe(false);
        expect(disabledReasonOf(pathology), pathology).toBeNull();
      });
    });

    it('should be disabled, focusable and explain why when anorexia is checked', async () => {
      await updateSize(170, 50);
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);
      await render();

      others.forEach(pathology => {
        const {checkbox, input} = itemOf(pathology);
        expect(checkbox.disabled, pathology).toBe(true);
        expect(input.getAttribute('aria-disabled'), pathology).toBe('true');
        expect(input.tabIndex, pathology).toBe(0);
        expect(disabledReasonOf(pathology), pathology).toBe(EXCLUDED_BY_ANOREXIA_REASON);
      });
    });

    it('should be enabled again without reason once anorexia is unchecked', async () => {
      await updateSize(170, 50);
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);
      await render();
      pathologies.removePathologyFromSelection(Pathology.ANOREXIE_MENTALE);
      await render();

      others.forEach(pathology => {
        expect(itemOf(pathology).checkbox.disabled, pathology).toBe(false);
        expect(disabledReasonOf(pathology), pathology).toBeNull();
      });
    });

    it('should stay unchecked when a disabled checkbox is clicked', async () => {
      await updateSize(170, 50);
      pathologies.addPathologyToSelection(Pathology.ANOREXIE_MENTALE);
      await render();

      itemOf(Pathology.CIRRHOTIQUE).input.click();
      await render();

      expect(pathologies.selectedPathologies).toEqual([Pathology.ANOREXIE_MENTALE]);
      expect(itemOf(Pathology.CIRRHOTIQUE).checkbox.checked).toBe(false);
    });
  });

  describe('keyboard', () => {

    it('should keep a disabled checkbox with a reason focusable, and announce it as disabled', () => {
      const {input} = itemOf(Pathology.OBESITE);

      expect(input.disabled).toBe(false);
      expect(input.tabIndex).toBe(0);
      expect(input.getAttribute('aria-disabled')).toBe('true');
    });

    it('should show the tooltip when the checkbox gets the focus, and hide it when it loses it', () => {
      const {input, tooltip} = itemOf(Pathology.OBESITE);
      const show = vi.spyOn(tooltip, 'show');
      const hide = vi.spyOn(tooltip, 'hide');

      input.dispatchEvent(new FocusEvent('focusin', {bubbles: true}));
      expect(show).toHaveBeenCalled();

      input.dispatchEvent(new FocusEvent('focusout', {bubbles: true}));
      expect(hide).toHaveBeenCalled();
    });

    it('should leave obesity unchanged when its disabled checkbox is clicked', async () => {
      const {input} = itemOf(Pathology.OBESITE);

      input.click();
      await render();

      expect(pathologies.selectedPathologies).toEqual([]);
      expect(itemOf(Pathology.OBESITE).checkbox.checked).toBe(false);
    });
  });
});
