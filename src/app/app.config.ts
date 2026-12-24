import { ApplicationConfig, Injectable, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { Api } from './core/api';
import { BRAND } from './core/brand';

@Injectable()
class Titles extends TitleStrategy {
  private t = inject(Title);
  updateTitle(s: RouterStateSnapshot) { const t = this.buildTitle(s); this.t.setTitle(t ? t + ' | ' + BRAND : BRAND); }
}
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(), provideRouter(routes, withComponentInputBinding()), { provide: TitleStrategy, useClass: Titles },
    provideAppInitializer(() => { const t = localStorage.getItem('sy.theme'); if (t === 'dark' || t === 'light') document.documentElement.dataset['theme'] = t; return inject(Api).load().then(() => undefined, () => undefined); }),
  ],
};
