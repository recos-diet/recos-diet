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
import {MatSnackBar} from '@angular/material/snack-bar';
import {Subject} from 'rxjs';
import {DomainErrorService} from './domain-error.service';
import {TestBed} from '@angular/core/testing';
import {HttpClient, HttpRequest, provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {environment} from '../environments/environment';
import {AppService} from './app.service';
import {AppUpdater} from './app.updater';

describe('AppUpdater', () => {
  const runningVersion = '2.3.1';
  let httpTesting: HttpTestingController;
  let open: Mock;
  let reload: Mock;
  let action: Subject<void>;
  let dismissed: Subject<void>;
  let updater: AppUpdater;
  // the real visibility of the test page depends on where it runs (jsdom, a browser tab hidden behind another window)
  let tabVisibility: DocumentVisibilityState;

  beforeEach(() => {
    action = new Subject<void>();
    dismissed = new Subject<void>();
    open = vi.fn().mockReturnValue({onAction: () => action, afterDismissed: () => dismissed});
    reload = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), {provide: MatSnackBar, useValue: {open}}]
    });
    httpTesting = TestBed.inject(HttpTestingController);
    tabVisibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => tabVisibility);
    updater = new AppUpdater({version: runningVersion} as AppService, TestBed.inject(HttpClient),
      TestBed.inject(MatSnackBar), TestBed.inject(DomainErrorService), {reload});
    vi.useFakeTimers();
  });

  afterEach(() => {
    updater.stop();
    vi.useRealTimers();
    httpTesting.verify();
  });

  const changeTabVisibility = (visibility: DocumentVisibilityState) => {
    tabVisibility = visibility;
    document.dispatchEvent(new Event('visibilitychange'));
  };

  const isVersionRequest = (request: HttpRequest<unknown>) => request.url.startsWith(location.origin + '/version.json');
  const expectVersionRequest = () => httpTesting.expectOne(isVersionRequest);

  it('should keep checking for updates after a failed check', () => {
    updater.start();
    expectVersionRequest().error(new ProgressEvent('error'));

    vi.advanceTimersByTime(environment.appUpdateCheckDelay);

    const nextChecks = httpTesting.match(isVersionRequest);
    expect(nextChecks.length).toBe(1);
    nextChecks.forEach(check => check.flush({version: runningVersion}));
  });

  it('should not ask to refresh when the online version is the running one', () => {
    updater.start();
    expectVersionRequest().flush({version: runningVersion});

    expect(open).not.toHaveBeenCalled();
  });

  it('should warn about lost input and reload only on the action', () => {
    updater.start();
    expectVersionRequest().flush({version: '2.4.0'});

    expect(open).toHaveBeenCalledExactlyOnceWith(
      'Une nouvelle version est disponible. Recharger réinitialisera la saisie en cours.',
      'Recharger', {duration: 60_000, politeness: 'polite'});
    expect(reload).not.toHaveBeenCalled();

    action.next();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('should not check for updates while the tab is hidden', () => {
    tabVisibility = 'hidden';
    updater.start();
    vi.advanceTimersByTime(environment.appUpdateCheckDelay);

    expect(httpTesting.match(isVersionRequest).length).toBe(0);
  });

  it('should check for updates when the tab comes back to the foreground', () => {
    updater.start();
    expectVersionRequest().flush({version: runningVersion});

    changeTabVisibility('hidden');
    changeTabVisibility('visible');
    expectVersionRequest().flush({version: '2.4.0'});

    expect(open).toHaveBeenCalledTimes(1);
  });

  it('should ask to refresh once back to the foreground when the tab was hidden during the check', () => {
    updater.start();
    const check = expectVersionRequest();
    tabVisibility = 'hidden';
    check.flush({version: '2.4.0'});
    expect(open).not.toHaveBeenCalled();

    changeTabVisibility('visible');
    expectVersionRequest().flush({version: '2.4.0'});

    expect(open).toHaveBeenCalledTimes(1);
  });

  it('should keep a single notification across checks and tab switches', () => {
    updater.start();
    expectVersionRequest().flush({version: '2.4.0'});
    changeTabVisibility('hidden');
    changeTabVisibility('visible');
    vi.advanceTimersByTime(environment.updateWarningSleep);

    expect(open).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it('should delay reminders from dismissal without reloading the page', () => {
    updater.start();
    expectVersionRequest().flush({version: '2.4.0'});
    vi.advanceTimersByTime(environment.appUpdateCheckDelay);
    dismissed.next();

    vi.advanceTimersByTime(environment.updateWarningSleep - 1);
    expect(httpTesting.match(isVersionRequest)).toHaveLength(0);
    expect(reload).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expectVersionRequest().flush({version: '2.4.0'});
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('should not replace a domain error reported while the version request was pending', () => {
    updater.start();
    const check = expectVersionRequest();
    TestBed.inject(DomainErrorService).consumerFailed();
    check.flush({version: '2.4.0'});

    expect(open).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });
});
