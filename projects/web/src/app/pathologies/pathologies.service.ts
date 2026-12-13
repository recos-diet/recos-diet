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

import {Injectable, inject} from '@angular/core';
import {Pathology, SelectablePathologiesUpdatedEvent, SelectedPathologiesEvent} from '@recos-diet/domain';
import {BehaviorSubject} from 'rxjs';
import {DomainService} from '../domain.service';

@Injectable({
  providedIn: 'root'
})
export class PathologiesService {

  private domainService = inject(DomainService);

  private readonly pathologies;

  private readonly selectedPathologies = new BehaviorSubject<Pathology[]>([]);
  readonly selectedPathologies$ = this.selectedPathologies.asObservable();

  private readonly selectablePathologies: BehaviorSubject<Pathology[]>;
  readonly selectablePathologies$;

  constructor() {
    this.pathologies = this.domainService.pathologies;
    this.selectablePathologies = new BehaviorSubject(this.pathologies.selectablePathologies);
    this.selectablePathologies$ = this.selectablePathologies.asObservable();
    this.domainService.EventBus().subscribe(SelectedPathologiesEvent,
      evt => this.selectedPathologies.next(evt.pathologies));
    this.domainService.EventBus().subscribe(SelectablePathologiesUpdatedEvent,
      evt => this.selectablePathologies.next(evt.pathologies));
  }

  selectPathology(pathology: Pathology) {
    this.pathologies.addPathologyToSelection(pathology);
  }

  unselectPathology(pathology: Pathology) {
    this.pathologies.removePathologyFromSelection(pathology);
  }

}
