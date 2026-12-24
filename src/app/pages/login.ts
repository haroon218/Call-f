import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { BRAND } from '../core/brand';

@Component({
  selector: 'sy-login', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="art" aria-hidden="true">
      <svg viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">
          <path d="M-20 170H250l90 130H820" stroke="#1d5a59"/><path d="M-20 300H180l180 260H820" stroke="#2f8a83"/><path d="M-20 430H330l90-130" stroke="#1d5a59"/><path d="M-20 560H820" stroke="#1d5a59"/><path d="M-20 690H300l90-130" stroke="#f3b14b"/><path d="M-20 820H480l180-260" stroke="#1d5a59"/><path d="M560 300l90-130H820" stroke="#7fd6c8"/><path d="M600 690H820M510 820h310" stroke="#1d5a59"/>
        </g>
        <g fill="#0d2f30" stroke-width="8"><circle cx="340" cy="300" r="17" stroke="#2f8a83"/><circle cx="390" cy="560" r="17" stroke="#f3b14b"/><circle cx="560" cy="300" r="17" stroke="#7fd6c8"/><circle cx="660" cy="560" r="17" stroke="#2f8a83"/></g>
        <g class="cars"><rect width="58" height="22" x="-29" y="-11" rx="11" fill="#7fd6c8"/><rect width="58" height="22" x="-29" y="-11" rx="11" fill="#f3b14b"/><rect width="58" height="22" x="-29" y="-11" rx="11" fill="#fff"/></g>
      </svg>
      <p>Every call, chat and order on the right track.</p>
    </section>
    <form (ngSubmit)="go()">
      <h1>{{ brand }}</h1><p class="muted">{{ forced() ? 'Choose your own password to continue.' : 'Sign in to your workspace.' }}</p>
      @if (forced()) {
        <label class="field"><span>New password</span><input class="in" type="password" name="n" autocomplete="new-password" [(ngModel)]="fresh" required></label>
      } @else {
        <label class="field"><span>Email</span><input class="in" type="email" name="e" autocomplete="username" [(ngModel)]="email" required autofocus></label>
        <label class="field"><span>Password</span><input class="in" type="password" name="p" autocomplete="current-password" [(ngModel)]="password" required></label>
        @if (code2()) { <label class="field"><span>6-digit code</span><input class="in" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="code"></label> }
      }
      @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
      <button class="btn main" [disabled]="busy()">{{ forced() ? 'Save password' : 'Sign in' }}</button>
    </form>`,
  styles: `
    :host { display: grid; grid-template-columns: 1.25fr 1fr; min-height: 100dvh; background: var(--surface); }
    .art { background: #0d2f30; position: relative; overflow: hidden; } svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .art p { position: absolute; left: 48px; right: 48px; bottom: 44px; color: #fff; font-size: clamp(26px, 3vw, 40px); line-height: 1.12; font-weight: 640; letter-spacing: -.02em; max-width: 13ch; text-shadow: 0 0 24px #0d2f30, 0 0 8px #0d2f30; }
    .cars rect { offset-rotate: auto; animation: ride 9s linear infinite; } .cars rect:nth-child(1) { offset-path: path('M-40 300H180l180 260H840'); } .cars rect:nth-child(2) { offset-path: path('M-40 690H300l90-130H840'); animation-duration: 12s; animation-delay: -5s; } .cars rect:nth-child(3) { offset-path: path('M-40 430H330l90-130H560l90-130H840'); animation-duration: 11s; animation-delay: -8s; }
    @keyframes ride { from { offset-distance: 0%; } to { offset-distance: 100%; } }
    form { align-self: center; justify-self: center; width: min(350px, calc(100vw - 40px)); display: grid; gap: 14px; } h1 { font-size: 30px; } h1 + p { margin: -10px 0 8px; } .in { height: 42px; } .btn { height: 42px; margin-top: 4px; }
    @media (max-width: 820px) { :host { grid-template-columns: 1fr; grid-template-rows: 30vh 1fr; } .art p { font-size: 24px; left: 20px; bottom: 16px; } form { align-self: start; margin-top: 28px; } }`,
})
export class Login {
  private api = inject(Api); private router = inject(Router);
  brand = BRAND; email = ''; password = ''; code = ''; fresh = '';
  code2 = signal(false); error = signal(''); busy = signal(false);
  forced = signal(!!this.api.me()?.['must_change_password']);
  async go() {
    this.busy.set(true); this.error.set('');
    try {
      if (this.forced()) { await this.api.post('/me/password', { current: this.password, next: this.fresh }); await this.api.login(this.api.me()!['email'], this.fresh, this.code); }
      else await this.api.login(this.email, this.password, this.code);
      if (this.api.me()?.['must_change_password']) { this.forced.set(true); this.busy.set(false); return; }
      this.router.navigateByUrl(home(this.api));
    } catch (e) { if (e instanceof ApiError && e.code === 'code_needed') this.code2.set(true); this.error.set((e as Error).message); }
    this.busy.set(false);
  }
}
export const home = (api: Api) => (api.me()?.['client'] ? '/portal' : !api.company() ? '/platform' : (api.me()?.['menu'] ?? [])[0]?.path ?? '/account');
