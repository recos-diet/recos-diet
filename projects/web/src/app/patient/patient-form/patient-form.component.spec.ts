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

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {MATERIAL_ANIMATIONS} from '@angular/material/core';
import {MatTooltip} from '@angular/material/tooltip';
import {By} from '@angular/platform-browser';
import {Bibliography, InMemoryDomainEventBus, Patient} from '@recos-diet/domain';
import {DomainService} from '../../domain.service';
import {PatientFormComponent} from './patient-form.component';

describe('PatientFormComponent', () => {
  let fixture: ComponentFixture<PatientFormComponent>;
  let patient: Patient;

  beforeEach(async () => {
    patient = new Patient(new InMemoryDomainEventBus());
    await TestBed.configureTestingModule({
      imports: [PatientFormComponent],
      providers: [
        // bibliography: an overweight patient shows the adjusted weight and its references (app-biblio-links)
        {provide: DomainService, useValue: {patient, bibliography: new Bibliography({read: () => []})}},
        {provide: MATERIAL_ANIMATIONS, useValue: {animationsDisabled: true}},
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PatientFormComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  async function type(name: string, value: string): Promise<void> {
    const input: HTMLInputElement = fixture.nativeElement.querySelector(`input[name=${name}]`);
    input.dispatchEvent(new Event('focus'));
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const errors = () => Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('mat-error'))
    .map(e => (e.textContent ?? '').trim());

  const readonlyValue = (label: string) => {
    const field = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('mat-form-field'))
      .find(f => f.querySelector('mat-label')?.textContent?.trim() === label);
    return (field?.querySelector('input[readonly]') as HTMLInputElement | null)?.value;
  };

  const header = () => (fixture.nativeElement.querySelector('mat-panel-description').textContent ?? '').trim();

  const inputValue = (name: string) =>
    (fixture.nativeElement.querySelector(`input[name=${name}]`) as HTMLInputElement).value;

  describe('opening (P-2)', () => {

    it('should open with empty fields, without error nor BMI, the header asking for the size', () => {
      expect(inputValue('height')).toBe('');
      expect(inputValue('weight')).toBe('');
      expect(errors()).toEqual([]);
      expect(readonlyValue('IMC')).toBe('');
      expect(readonlyValue('Poids ajusté (kg)')).toBeUndefined();
      expect(header()).toBe('Taille et poids à renseigner');
    });

    it('should wait for both the height and the weight to show the size and the BMI', async () => {
      await type('height', '200');
      expect(header()).toBe('Taille et poids à renseigner');
      expect(readonlyValue('IMC')).toBe('');

      await type('weight', '88');
      expect(header()).toBe('200cm/88kg');
      expect(readonlyValue('IMC')).toBe('22');
    });
  });

  // DC-14 of docs/regles-recommandations.md: a decimal comma, no trailing zero
  it('should display the weight of the header, the adjusted weight and the BMI with a decimal comma', async () => {
    await type('height', '170');
    await type('weight', '76.5');

    expect(fixture.nativeElement.querySelector('mat-panel-description').textContent).toContain('170cm/76,5kg');
    // ideal weight 25 × 1.7² = 72.25, adjusted weight 72.25 + 0.25 × (76.5 − 72.25) = 73.3125
    expect(readonlyValue('Poids ajusté (kg)')).toBe('73,3');
    // 76.5 / 1.7² = 26.47
    expect(readonlyValue('IMC')).toBe('26,5');
  });

  it('should display the BMI without a trailing zero', async () => {
    await type('height', '200');
    await type('weight', '88');

    // 88 / 2² = 22
    expect(readonlyValue('IMC')).toBe('22');
  });

  it('should update patient size with valid values', async () => {
    await type('height', '180');
    await type('weight', '82.5');
    expect(patient.heightCm).toBe(180);
    expect(patient.weightKg).toBe(82.5);
    expect(errors()).toEqual([]);
  });

  [
    {name: 'height', value: '', message: 'Taille attendue entre 100 et 300 cm'},
    {name: 'height', value: '17', message: 'Taille attendue entre 100 et 300 cm'},
    {name: 'weight', value: '', message: 'Poids attendu entre 10 et 700 kg'},
    {name: 'weight', value: '0.5', message: 'Poids attendu entre 10 et 700 kg'},
  ].forEach(param => {
    it(`should keep patient size and show an error when ${param.name} is '${param.value}'`, async () => {
      await type('height', '170');
      await type('weight', '70');

      await type(param.name, param.value);
      expect(patient.heightCm).toBe(170);
      expect(patient.weightKg).toBe(70);
      expect(errors()).toEqual([param.message]);
      expect(fixture.nativeElement.querySelector('mat-panel-description').textContent).not.toContain('NaN');
    });
  });

  describe('new patient', () => {

    async function clickNewPatient(): Promise<void> {
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('mat-action-row button');
      expect(button.textContent).toContain('Nouveau patient');
      button.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    it('should empty the height and the weight, without error', async () => {
      await type('height', '180');
      await type('weight', '82.5');

      await clickNewPatient();

      expect(patient.heightCm).toBeUndefined();
      expect(patient.weightKg).toBeUndefined();
      expect(inputValue('height')).toBe('');
      expect(inputValue('weight')).toBe('');
      expect(readonlyValue('IMC')).toBe('');
      expect(errors()).toEqual([]);
      expect(header()).toBe('Taille et poids à renseigner');
    });

    it('should explain what the button does in a tooltip', () => {
      const tooltip = fixture.debugElement.query(By.directive(MatTooltip)).injector.get(MatTooltip);

      expect(tooltip.message).toContain('Efface les saisies du patient courant : ni taille ni poids, aucune pathologie');
      expect(tooltip.message).toContain('débits cibles en phase 1, sans cas particulier ni apport non nutritionnel');
    });

    it('should clear an invalid entry and its error', async () => {
      await type('height', '17');
      expect(errors()).toEqual(['Taille attendue entre 100 et 300 cm']);

      await clickNewPatient();

      expect(inputValue('height')).toBe('');
      expect(errors()).toEqual([]);
    });
  });
});
