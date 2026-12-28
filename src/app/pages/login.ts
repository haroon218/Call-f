import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Mark, brand } from '../core/brand';
import { Icon } from '../core/icons';
import { Row } from '../core/util';
import { SecondStep } from '../kit/secondstep';

/** What can happen on the way over Google, Microsoft or another service. */
const SIGN: Record<string, string> = {
  service: 'The service did not answer as it should. Try again in a moment, or ask your administrator.', old: 'That took too long. Begin the sign-in again.', stopped: 'The sign-in was stopped.', slow: 'Too many attempts. Wait a few minutes and try again.',
  unknown: 'We do not know this account here. Ask your administrator, or sign in with your password and connect the service under “Your account”.', other: 'This address belongs to another account of the service than last time. Ask your administrator.', full: 'Your company has no free place for another person. Ask your administrator.',
  network: 'Your company allows the sign-in only from its own network.', suspended: 'The account of your company is closed. Ask your administrator.', closed: 'The account of your company is closed. Ask your administrator.', idle: 'You were signed out because nothing happened for a while.',
};

@Component({
  selector: 'sy-login', imports: [FormsModule, Icon, Mark, RouterLink, SecondStep], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="side">
      <header>@if (brand()['logo']) { <img [src]="brand()['logo']" [alt]="brand()['name']"> } @else { <sy-mark /><b>{{ brand()['name'] }}</b> }</header>
      @if (forgot()) { <form (ngSubmit)="ask()"><h1>{{ asked() ? 'Look into your inbox' : 'New password' }}</h1>
        @if (asked()) { <p class="muted">If {{ email }} belongs to an account, a link is on its way. It works for one hour. Look into the spam folder too.</p> }
        @else { <p class="muted">We send you a link with which you choose a new one.</p><label class="field"><span>Email</span><input class="in" type="email" name="fe" autocomplete="username" [(ngModel)]="email" required autofocus></label>@if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }<button class="btn main" [disabled]="busy()">{{ busy() ? 'One moment' : 'Send the link' }}</button> }
        <button type="button" class="btn quiet" (click)="forgot.set(false); asked.set(false); error.set('')">Back to sign-in</button></form> }
      @else if (must()) { <div class="form"><h1>One more step</h1><p class="muted">Your company asks everybody for a second step at the sign-in. It takes one minute, and only once.</p><sy-second-step (done)="after()" /><button type="button" class="btn quiet" (click)="api.logout(); must.set(false)">Use another account</button></div> }
      @else if (finding()) { <form (ngSubmit)="find()"><h1>Sign in with your company</h1><p class="muted">Type your email address at work. We then send you to the sign-in of your company.</p><label class="field"><span>Email</span><input class="in" type="email" name="we" autocomplete="username" [(ngModel)]="email" required autofocus></label>@if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }
        <button class="btn main" [disabled]="busy()">{{ busy() ? 'One moment' : 'Continue' }}</button><button type="button" class="btn quiet" (click)="finding.set(false); error.set('')">Back to sign-in</button></form> }
      @else { <form (ngSubmit)="go()">
        <h1>{{ forced() ? 'Choose your password' : code2() ? 'Enter your code' : company() ? 'Sign in to ' + company() : 'Sign in' }}</h1><p class="muted">{{ forced() ? 'You signed in with a temporary password. Pick your own to continue.' : code2() ? (lost() ? 'Type one of the codes that you saved when you set up the second step.' : 'Open your authenticator app and type the 6 digits.') : 'Use the email and password from your administrator.' }}</p>
        @if (forced()) {
          <label class="field"><span>New password</span><span class="pw"><input class="in" [type]="see() ? 'text' : 'password'" name="n" autocomplete="new-password" [(ngModel)]="fresh" required autofocus><button type="button" (click)="see.set(!see())">{{ see() ? 'Hide' : 'Show' }}</button></span></label><p class="help">At least 10 characters.</p>
        } @else {
          <div class="stack" [hidden]="code2()">
            <label class="field"><span>Email</span><input class="in" type="email" name="e" autocomplete="username" [(ngModel)]="email" required autofocus></label>
            <label class="field"><span>Password</span><span class="pw"><input class="in" [type]="see() ? 'text' : 'password'" name="p" autocomplete="current-password" [(ngModel)]="password" (keyup)="caps.set(!!$event.getModifierState?.('CapsLock'))" required><button type="button" (click)="see.set(!see())" [attr.aria-pressed]="see()">{{ see() ? 'Hide' : 'Show' }}</button></span></label>
            @if (caps()) { <p class="help">Caps Lock is on.</p> }
          </div>
          @if (code2()) { @if (lost()) { <label class="field"><span>Recovery code</span><input class="in code" name="r" autocomplete="off" autocapitalize="off" maxlength="14" [(ngModel)]="code"></label> } @else { <label class="field"><span>6-digit code</span><input class="in code num" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="code" autofocus></label> }<button type="button" class="link" (click)="lost.set(!lost()); code = ''; error.set('')">{{ lost() ? 'Use the app instead' : 'I do not have my phone' }}</button> }
        }
        @if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }
        <button class="btn main" [disabled]="busy()">{{ busy() ? 'One moment' : forced() ? 'Save password' : code2() ? 'Confirm' : 'Sign in' }}</button>
        @if (said() && !error()) { <p class="note" role="status">{{ said() }}</p> }
        @if (code2() && !forced()) { <button type="button" class="btn quiet" (click)="code2.set(false); byWay.set(false); code = ''; error.set('')">Use another account</button> }
        @else if (!forced()) { @if (ways().length || finds()) { <div class="or"><span>or</span></div>@for (w of ways(); track w['id']) { <a class="btn" [href]="'/api/auth/go/' + w['id']"><sy-icon name="key" [size]="16" />Continue with {{ w['name'] }}</a> }@if (finds() && !company()) { <button type="button" class="btn" (click)="finding.set(true); error.set('')"><sy-icon name="building" [size]="16" />Sign in with your company</button> } }
          @if (mail()) { <button type="button" class="btn quiet" (click)="forgot.set(true); error.set('')">Forgot your password?</button> } @else { <p class="help">Forgot your password? Your administrator can set a new one under Team, People.</p> }@if (brand()['signup']) { <p class="new">New here? <a routerLink="/signup">Create an account</a></p> } }
      </form> }
      <footer>@if (up() !== null) { <i [class]="'dot ' + (up() ? 'free' : 'bad')"></i>{{ up() ? 'Phone system is running' : 'Phone system is not reachable' }} }</footer>
    </section>
    <section class="board" aria-hidden="true">
      <div><h2>{{ brand()['title'] || 'Every call, message and order reaches the right person.' }}</h2>@if (brand()['words']) { <p>{{ brand()['words'] }}</p> }</div>
      <svg viewBox="0 0 720 520">
        @for (r of rows; track r) { <line x1="0" x2="720" [attr.y1]="r" [attr.y2]="r" /> }
        @for (c of cords; track c.d) { <path class="cord" pathLength="1" [attr.d]="c.d" [attr.stroke]="c.c" [style.animation-delay]="c.t" /> }
        @for (j of left; track j[0]) { <g [attr.transform]="'translate(0 ' + j[1] + ')'"><rect x="0" y="-21" width="186" height="42" rx="7" /><circle cx="186" r="8" /><circle class="hole" cx="186" r="3" /><text x="16" y="5">{{ j[0] }}</text></g> }
        @for (j of right; track j[0]) { <g [attr.transform]="'translate(534 ' + j[1] + ')'"><rect x="0" y="-21" width="186" height="42" rx="7" /><circle r="8" /><circle class="hole" r="3" /><text x="24" y="5">{{ j[0] }}</text></g> }
      </svg>
    </section>`,
  styles: `
    :host { display: grid; grid-template-columns: minmax(420px, 5fr) 7fr; min-height: 100dvh; background: var(--surface); }
    .side { display: grid; grid-template-rows: auto 1fr auto; padding: 30px clamp(24px, 4vw, 56px); } header { display: flex; align-items: center; gap: 11px; font-size: 16px; } header b { font-weight: 600; } header img { max-height: 40px; max-width: 220px; object-fit: contain; object-position: left; } .new { text-align: center; border-top: 1px solid var(--line); padding-top: 16px; margin-top: 3px; }
    form, .form { align-self: center; justify-self: center; width: 100%; max-width: 360px; display: grid; gap: 15px; padding: 32px 0; } h1 { font-size: 29px; letter-spacing: -.02em; } h1 + p { margin: -9px 0 8px; font-size: 14.5px; }
    .in, .btn { height: 42px; font-size: 14.5px; } .btn { margin-top: 3px; } .pw { position: relative; display: block; margin: 0; } .pw .in { padding-right: 62px; } .pw button { position: absolute; right: 4px; top: 4px; height: 34px; padding: 0 11px; border-radius: 5px; color: var(--accent); font-weight: 550; font-size: 13px; } .pw button:hover { background: var(--accent-soft); } .code { font-size: 21px; letter-spacing: .3em; text-align: center; } .help { margin: 0; } .or { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: center; color: var(--ink-3); font-size: 13px; } .or::before, .or::after { content: ''; height: 1px; background: var(--line); } a.btn { text-decoration: none; } .link { justify-self: start; color: var(--accent); font-weight: 550; font-size: 13px; } .stack[hidden] { display: none; }
    footer { display: flex; align-items: center; gap: 9px; color: var(--ink-2); min-height: 20px; font-size: 13px; }
    .board { background: var(--rail); color: #fff; padding: clamp(28px, 4.5vw, 72px); display: grid; align-content: center; gap: clamp(28px, 6vh, 64px); overflow: hidden; } h2 { font-size: clamp(26px, 2.7vw, 40px); line-height: 1.16; font-weight: 600; letter-spacing: -.022em; max-width: 17ch; text-wrap: balance; } .board p { margin-top: 16px; max-width: 52ch; font-size: 15.5px; color: #c4cfe6; white-space: pre-line; }
    svg { display: block; } .board svg { width: 100%; max-width: 760px; } .board line { stroke: rgb(255 255 255 / .07); } .board rect { fill: rgb(255 255 255 / .06); stroke: rgb(255 255 255 / .16); } .board circle { fill: #c3cfeb; } .board .hole { fill: var(--rail); } .board text { fill: #e3e9f7; font: 500 15.5px var(--font); }
    .cord { fill: none; stroke-width: 6; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1; animation: patch 14s cubic-bezier(.6, 0, .2, 1) infinite backwards; } @keyframes patch { 0% { stroke-dashoffset: 1; } 8%, 72% { stroke-dashoffset: 0; } 80%, 100% { stroke-dashoffset: -1; } }
    @media (prefers-reduced-motion: reduce) { .cord { animation: none; stroke-dashoffset: 0; } }
    @media (max-width: 900px) { :host { grid-template-columns: 1fr; } .board { display: none; } .side { padding: 22px 22px 18px; } form, .form { align-self: start; margin-top: 6vh; } }`,
})
export class Login {
  api = inject(Api); private router = inject(Router);
  brand = brand; mail = computed(() => !!brand()['reset']); forgot = signal(false); private q = new URLSearchParams(location.search); email = ''; password = ''; code = ''; fresh = '';
  see = signal(false); caps = signal(false); up = signal<boolean | null>(null);
  left = [['Phone call', 60], ['WhatsApp message', 160], ['Shop order', 260], ['Web form', 360], ['Missed call', 460]]; right = [['Sales', 60], ['Support', 160], ['Order desk', 260], ['Ayesha, 102', 360], ['Callback list', 460]]; rows = [10, 110, 210, 310, 410, 510];
  cords = [[60, 160, '#6f97ff', 0], [160, 60, '#f3b14b', 1.6], [260, 260, '#b39bfa', 3.1], [360, 460, '#ec92d2', 4.4], [460, 360, '#5bbcf5', 5.9]].map(([a, b, c, t]) => ({ d: `M192 ${a}C340 ${a} 380 ${b} 528 ${b}`, c, t: t + 's' }));
  constructor() { fetch('/healthz').then((r) => r.json()).then((h) => this.up.set(!!h.asterisk)).catch(() => this.up.set(false)); this.email = this.q.get('email') ?? ''; if (this.mail() && this.q.get('forgot')) this.forgot.set(true);
    const why = this.q.get('sign') || this.api.why, c = this.q.get('c') ?? ''; if (why === 'code') { this.byWay.set(true); this.code2.set(true); } else if (['idle', 'stopped'].includes(why)) this.said.set(SIGN[why]); else if (SIGN[why]) this.error.set(SIGN[why]);
    this.api.why = ''; if (why) history.replaceState(null, '', '/login' + (c ? '?c=' + encodeURIComponent(c) : ''));
    fetch('/api/auth/ways' + (c ? '?c=' + encodeURIComponent(c) : '')).then((r) => (r.ok ? r.json() : null)).then((r) => { if (r) { this.ways.set(r.ways); this.company.set(r.company); this.finds.set(r.find); } }).catch(() => 0); }
  ways = signal<Row[]>([]); company = signal(''); finds = signal(false); finding = signal(false); byWay = signal(false); lost = signal(false); said = signal(''); must = signal(!!this.api.me()?.['must_two_step'] && !this.api.me()?.['must_change_password']);
  async find() {
    this.busy.set(true); this.error.set('');
    try { const l = (await this.api.post('/auth/ways', { email: this.email })).ways; if (l.length === 1) return location.assign(`/api/auth/go/${l[0].id}?email=${encodeURIComponent(this.email)}`); if (l.length) { this.ways.set(l); this.finding.set(false); } else this.error.set('No company with this address signs in with a service here. Use your password.'); } catch (e) { this.error.set((e as Error).message); }
    this.busy.set(false);
  }
  /** Everything is right with the person: what is still missing, or in. */
  async after() { if (this.must()) await this.api.loadMe(); this.must.set(false); if (this.api.me()?.['must_change_password']) { this.forced.set(true); return; } if (this.api.me()?.['must_two_step']) { this.forced.set(false); this.must.set(true); return; } this.router.navigateByUrl(home(this.api)); }
  asked = signal(false);
  async ask() { this.busy.set(true); this.error.set(''); try { const r = await fetch('/api/auth/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: this.email }) }); if (!r.ok) throw new Error((await r.json()).error?.message); this.asked.set(true); } catch (e) { this.error.set((e as Error).message || 'The server cannot be reached. Try again.'); } this.busy.set(false); }
  code2 = signal(false); error = signal(''); busy = signal(false);
  forced = signal(!!this.api.me()?.['must_change_password']);
  async go() {
    this.busy.set(true); this.error.set(''); this.said.set('');
    try {
      if (this.byWay()) { this.api.leave(); this.api.token = (await this.api.post('/auth/code', { code: this.code })).access; await this.api.loadMe(); this.byWay.set(false); this.code2.set(false); }
      else if (this.forced()) { await this.api.post('/me/password', { current: this.password, next: this.fresh }); await this.api.login(this.api.me()!['email'], this.fresh, this.code); }
      else await this.api.login(this.email, this.password, this.code);
      await this.after();
    } catch (e) { if (e instanceof ApiError && e.code === 'old') { this.byWay.set(false); this.code2.set(false); } const ask = e instanceof ApiError && e.code === 'code_needed' && !this.code2(); if (ask) this.code2.set(true); this.error.set(ask ? '' : (e as Error).message); }
    this.busy.set(false);
  }
}
export const home = (api: Api) => (api.me()?.['client'] ? '/portal' : !api.company() ? '/platform' : api.me()?.['closed'] ? '/your-plan' : (api.me()?.['menu'] ?? [])[0]?.path ?? '/account');
