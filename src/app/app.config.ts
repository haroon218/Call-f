import { ApplicationConfig, Injectable, effect, inject, signal, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { Api } from './core/api';
import { brand, loadBrand } from './core/brand';

@Injectable()
class Titles extends TitleStrategy {
  private t = inject(Title); private page = signal('');
  constructor() { super(); effect(() => this.t.setTitle([this.page(), brand()['name']].filter(Boolean).join(' | '))); }
  updateTitle(s: RouterStateSnapshot) { this.page.set(this.buildTitle(s) ?? ''); }
}
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(), provideRouter(routes, withComponentInputBinding()), { provide: TitleStrategy, useClass: Titles },
    provideAppInitializer(() => { const t = localStorage.getItem('sy.theme'); if (t === 'dark' || t === 'light') document.documentElement.dataset['theme'] = t; return Promise.all([loadBrand(), inject(Api).load()]).then(() => undefined, () => undefined); }),
  ],
};
