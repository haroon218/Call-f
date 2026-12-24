import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { Api } from './core/api';
import { Messages } from './kit/basic';

@Component({ selector: 'app-root', imports: [RouterOutlet, Messages], changeDetection: ChangeDetectionStrategy.OnPush, template: '<router-outlet /><sy-messages />' })
export class App {
  constructor() {
    const api = inject(Api), router = inject(Router);
    let was = false;
    effect(() => { const me = api.me(); if (was && !me) router.navigateByUrl('/login'); was = !!me; }); // signed out or the session ended
  }
}
