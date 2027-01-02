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
import {Observable} from 'rxjs';
import {BreakpointObserver, Breakpoints} from '@angular/cdk/layout';
import {map} from 'rxjs/operators';
import {environment} from '../environments/environment';
import {HttpClient} from '@angular/common/http';
import {AppUpdater} from './app.updater';
import {MatSnackBar} from '@angular/material/snack-bar';
import {DomainErrorService} from './domain-error.service';

@Injectable({
  providedIn: 'root'
})
export class AppService {

  version: string = environment.appVersion;

  public readonly isHandset$: Observable<boolean>;

  constructor() {
    const breakpointObserver = inject(BreakpointObserver);
    const http = inject(HttpClient);

    this.isHandset$ = breakpointObserver.observe(Breakpoints.Handset).pipe(map(result => result.matches));
    if (environment.production) {
      new AppUpdater(this, http, inject(MatSnackBar), inject(DomainErrorService), location).start();
    }
  }

  getAppInfo() {
    return {
      version: this.version
    };
  }

}
