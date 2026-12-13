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

import {Component, inject} from '@angular/core';
import {faDisease, faExclamationCircle} from '@fortawesome/free-solid-svg-icons';
import {Pathologies, Pathology} from '@recos-diet/domain';
import {Observable} from 'rxjs';
import {PathologiesService} from '../pathologies.service';
import {map} from 'rxjs/operators';
import {PathologiesWarningsService} from '../warnings/pathologies-warnings.service';
import {
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
  MatExpansionPanelDescription
} from '@angular/material/expansion';
import {FaIconComponent} from '@fortawesome/angular-fontawesome';
import {MatCheckbox} from '@angular/material/checkbox';
import {PathologiesWarningsComponent} from '../warnings/pathologies-warnings.component';
import {AsyncPipe} from '@angular/common';
import {MatTooltip} from '@angular/material/tooltip';

@Component({
  selector: 'app-pathologies',
  templateUrl: './pathologies.component.html',
  styleUrls: ['./pathologies.component.css'],
  imports: [
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    FaIconComponent,
    MatExpansionPanelDescription,
    MatCheckbox,
    PathologiesWarningsComponent,
    AsyncPipe,
    MatTooltip
  ]
})
export class PathologiesComponent {

  private pathologyService = inject(PathologiesService);

  faDisease = faDisease;
  faExclamationCircle = faExclamationCircle;

  allPathologies: Pathology[];
  selectedPathologies$: Observable<Pathology[]>;
  readonly selectablePathologies$: Observable<Pathology[]>;
  patientHasObesity$: Observable<boolean>;

  readonly hasWarnings$: Observable<boolean>;

  constructor() {
    const warningsService = inject(PathologiesWarningsService);

    this.selectedPathologies$ = this.pathologyService.selectedPathologies$;
    this.selectablePathologies$ = this.pathologyService.selectablePathologies$;
    this.patientHasObesity$ = this.selectedPathologies$.pipe(map(selectedPathologies => selectedPathologies.includes(Pathology.OBESITE)));
    this.hasWarnings$ = warningsService.warnings$.pipe(
      map(warnings => warnings.length > 0)
    );
    this.allPathologies = Object.values(Pathology);
  }

  /**
   * Why the checkbox of a pathology that cannot be checked or unchecked by hand is disabled, shown in its tooltip:
   * obesity follows the BMI (PA-1), anorexia needs a BMI below 18 (PA-2) and excludes the other pathologies (PA-3).
   */
  disabledReasonOf(pathology: Pathology): string {
    switch (pathology) {
      case Pathology.OBESITE:
        return `Cochée automatiquement à partir d'un IMC de ${Pathologies.OBESITY_BMI}.`;
      case Pathology.ANOREXIE_MENTALE:
        return `Ne peut être cochée que si l'IMC est inférieur à ${Pathologies.ANOREXIA_EXCLUDED_BMI}.`;
      default:
        return `${Pathology.ANOREXIE_MENTALE} exclut les autres pathologies : décochez-la pour cocher celle-ci.`;
    }
  }
  isObesity(pathology: Pathology) {
    return pathology === Pathology.OBESITE
  }

  isAnorexia(pathology: Pathology) {
    return pathology === Pathology.ANOREXIE_MENTALE
  }

  isSelected(pathology: Pathology): Observable<boolean> {
    return this.selectedPathologies$.pipe(
      map(pathologies => pathologies.includes(pathology))
    )
  }

  pathologySelectionChange(pathology: Pathology, selected: boolean) {
    if (selected) {
      this.pathologyService.selectPathology(pathology);
    } else {
      this.pathologyService.unselectPathology(pathology);
    }
  }
}
