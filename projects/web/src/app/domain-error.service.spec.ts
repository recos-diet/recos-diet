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

import type {Mock} from 'vitest';
import {DOCUMENT} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {MatSnackBar} from '@angular/material/snack-bar';
import {Subject} from 'rxjs';
import {DOMAIN_ERROR_ACTION, DOMAIN_ERROR_MESSAGE, DomainErrorService} from './domain-error.service';

describe('DomainErrorService', () => {

  let open: Mock;
  let reload: Mock;
  let action: Subject<void>;
  let dismissed: Subject<void>;
  let service: DomainErrorService;

  beforeEach(() => {
    action = new Subject<void>();
    dismissed = new Subject<void>();
    open = vi.fn().mockReturnValue({onAction: () => action, afterDismissed: () => dismissed});
    reload = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {provide: MatSnackBar, useValue: {open}},
        // the page itself would reload the test runner
        {provide: DOCUMENT, useValue: {location: {reload}}}
      ]
    });
    service = TestBed.inject(DomainErrorService);
  });

  it('should tell the user to reload the page', () => {
    service.consumerFailed();

    expect(open).toHaveBeenCalledExactlyOnceWith(DOMAIN_ERROR_MESSAGE, DOMAIN_ERROR_ACTION);
  });

  it('should open a single message when several consumers fail', () => {
    service.consumerFailed();
    service.consumerFailed();

    expect(open).toHaveBeenCalledTimes(1);
  });

  it('should reload the page from the action of the message', () => {
    service.consumerFailed();

    action.next();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('should open the message again once it was dismissed', () => {
    service.consumerFailed();
    dismissed.next();

    service.consumerFailed();

    expect(open).toHaveBeenCalledTimes(2);
  });
});
