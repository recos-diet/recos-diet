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

import {DOCUMENT, Injectable, inject} from '@angular/core';
import {MatSnackBar, MatSnackBarRef, TextOnlySnackBar} from '@angular/material/snack-bar';

export const DOMAIN_ERROR_MESSAGE =
  'Une erreur est survenue, les recommandations affichées peuvent être incomplètes : rechargez la page.';

export const DOMAIN_ERROR_ACTION = 'Recharger';

/**
 * Tells the user that a consumer of the domain events failed: the domain went on, but what the page shows may miss
 * part of the last change. The bus already logged the error.
 */
@Injectable({
  providedIn: 'root'
})
export class DomainErrorService {

  private readonly snackBar = inject(MatSnackBar);

  private readonly location = inject(DOCUMENT).location;

  // one change can make several consumers fail: one message is enough
  private openedSnackBar?: MatSnackBarRef<TextOnlySnackBar>;

  get isShowingError(): boolean {
    return !!this.openedSnackBar;
  }

  consumerFailed(): void {
    if (this.openedSnackBar) {
      return;
    }
    // no duration: it stays until the page is reloaded
    const snackBar = this.snackBar.open(DOMAIN_ERROR_MESSAGE, DOMAIN_ERROR_ACTION);
    this.openedSnackBar = snackBar;
    snackBar.onAction().subscribe(() => this.location.reload());
    snackBar.afterDismissed().subscribe(() => this.openedSnackBar = undefined);
  }
}
