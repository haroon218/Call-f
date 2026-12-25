import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Mark, brand } from '../core/brand';
import { Icon } from '../core/icons';
import { PIPES, Row, money } from '../core/util';

async function ask(path: string, body?: object): Promise<Row> {
  let r: Response; try { r = await fetch('/api' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); } catch { throw new Error('The server cannot be reached. Check your connection.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error?.message ?? 'Something went wrong. Try again.'), { field: d.error?.field, status: r.status }); return d;
}
const HEAD = `<header>@if (brand()['logo']) { <img [src]="brand()['logo']" [alt]="brand()['name']"> } @else { <sy-mark /><b>{{ brand()['name'] }}</b> }<span class="grow"></span><a routerLink="/login">Sign in</a></header>`;
const LOOK = `:host{display:block;min-height:100dvh;background:var(--ground)}header{display:flex;align-items:center;gap:11px;padding:18px clamp(18px,4vw,48px);font-size:16px}header b{font-weight:600}header a{font-weight:560;font-size:14px}header img{max-height:38px;max-width:220px;object-fit:contain}main{max-width:1160px;margin:0 auto;padding:10px clamp(16px,3vw,32px) 60px}h1{font-size:clamp(24px,3vw,32px);letter-spacing:-.02em}`;

/** A company opens its own account. */
@Component({
  selector: 'sy-signup', imports: [FormsModule, RouterLink, Icon, Mark, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: HEAD + `<main>@if (d(); as d) {
    @if (!d['on']) { <section class="panel say"><h1>Accounts are opened by us</h1><p>@if (d['email']) { Write to <a [href]="'mailto:' + d['email']">{{ d['email'] }}</a>, and we set it up with you. } @else { Please contact us, and we set it up with you. }</p><a class="btn" routerLink="/login">Back to sign-in</a></section> }
    @else if (sent()) { <section class="panel say"><h1>Look into your inbox</h1><p>We sent a link to <b>{{ sent() }}</b>. Open it to confirm your address and to choose a password. It works for two days.</p><p class="faint">Nothing there? Look into the spam folder, or <button type="button" class="as" (click)="sent.set('')">check the address</button>.</p></section> }
    @else { <h1>Create your account</h1><p class="lead">{{ d['text'] || (days() ? 'Try everything for ' + days() + ' days. You pay nothing until you choose to stay.' : 'Choose a plan and start today.') }}</p>
      <div class="pickbar"><h2>1. Choose a plan</h2>@if (yearly()) { <div class="seg" role="group" aria-label="How you pay">@for (c of [['month', 'Monthly'], ['year', 'Yearly']]; track c[0]) { <button type="button" [class.on]="cycle() === c[0]" [attr.aria-pressed]="cycle() === c[0]" (click)="cycle.set(c[0])">{{ c[1] }}</button> }</div> }</div>
      <div class="plans" role="radiogroup" aria-label="Plan">@for (p of d['plans']; track p['id']) { <button type="button" class="panel" role="radio" [attr.aria-checked]="f.plan_id === p['id']" [class.on]="picked() === p['id']" (click)="pick(p)">@if (p['best']) { <span class="tag accent">Most chosen</span> }<b>{{ p['name'] }}</b><span class="price">{{ per(p) | money: p['currency'] }}<small> a month</small></span><small class="faint">{{ cycle() === 'year' ? total(p) + ' once a year' : 'paid each month' }}{{ p['setup_fee'] ? ', and ' + cash(p['setup_fee'], p['currency']) + ' once for the setup' : '' }}{{ d['tax_rate'] && !d['tax_included'] ? ', plus ' + (d['tax_name'] || 'tax') : '' }}</small><p>{{ p['about'] }}</p>
        <ul><li><sy-icon name="check" [size]="15" />{{ p['max_users'] }} people{{ p['user_price'] ? ', more for ' + cash(p['user_price'], p['currency']) + ' each' : '' }}</li>@if (calls(p)) { <li><sy-icon name="check" [size]="15" />{{ p['max_channels'] }} calls at once</li> }@for (m of p['modules']; track m) { <li><sy-icon name="check" [size]="15" />{{ d['modules'][m] || (m | words) }}</li> }@for (t of p['points']; track t) { <li><sy-icon name="check" [size]="15" />{{ t }}</li> }</ul><small class="end">{{ p['trial_days'] ? p['trial_days'] + ' days free' : 'Starts with the first payment' }}</small></button> }</div>
      <form class="panel" (ngSubmit)="go()"><h2>2. Tell us who you are</h2><div class="two">
        <label class="field"><span>Company</span><input class="in" name="organization" autocomplete="organization" required maxlength="80" [(ngModel)]="f.company"></label><label class="field"><span>Your name</span><input class="in" name="name" autocomplete="name" required maxlength="80" [(ngModel)]="f.name"></label>
        <label class="field"><span>Work email</span><input class="in" type="email" name="email" autocomplete="email" required [(ngModel)]="f.email"></label><label class="field"><span>Phone (optional)</span><input class="in" type="tel" name="tel" autocomplete="tel" maxlength="30" [(ngModel)]="f.phone"></label></div>
        <label class="hp" aria-hidden="true">Homepage<input name="homepage" tabindex="-1" autocomplete="off" [(ngModel)]="f.homepage"></label>
        @if (d['terms_url'] || d['privacy_url']) { <label class="row ag"><input type="checkbox" name="terms" required [(ngModel)]="f.terms"><span>I accept @if (d['terms_url']) { the <a [href]="d['terms_url']" target="_blank" rel="noopener noreferrer">terms</a> }@if (d['terms_url'] && d['privacy_url']) { and }@if (d['privacy_url']) { the <a [href]="d['privacy_url']" target="_blank" rel="noopener noreferrer">privacy notice</a> }.</span></label> }
        @if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }
        <div class="row wrap"><button class="btn main big" [disabled]="busy()">{{ busy() ? 'One moment' : 'Create account' }}</button><span class="faint">{{ d['approve'] ? 'We look at every new account, usually within a day.' : 'No card needed.' }}</span></div></form> }
  } @else { @if (error()) { <p class="note bad">{{ error() }}</p> } @else { <div class="skeleton" style="height:380px"></div> } }</main>`,
  styles: LOOK + `.lead{color:var(--ink-2);font-size:15.5px;margin:6px 0 26px;max-width:64ch;white-space:pre-line}h2{font-size:16px}.pickbar{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;min-height:34px}
    .plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-bottom:26px;align-items:stretch}.plans button{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:5px;text-align:left;padding:20px}.plans button:hover{border-color:var(--accent)}.plans .on{outline:2px solid var(--accent);outline-offset:-1px;border-color:transparent}.plans .tag{position:absolute;right:14px;top:18px}.plans b{font-size:15.5px;font-weight:600}.price{font-size:27px;font-weight:600;letter-spacing:-.02em;margin-top:4px}.price small{font-size:13.5px;font-weight:450;color:var(--ink-2);letter-spacing:0}.plans p{margin:8px 0 4px;color:var(--ink-2)}.plans ul{display:grid;gap:6px}.plans li{display:flex;gap:8px;align-items:flex-start}.plans li sy-icon{color:var(--accent);margin-top:2px;flex:none}.end{margin-top:auto;padding-top:14px;font-weight:560}
    form{padding:24px;display:grid;gap:18px}.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.in,.big{height:42px}.big{padding:0 22px}.ag{align-items:flex-start}.hp{position:absolute;left:-9999px}.say{max-width:560px;margin:8vh auto 0;padding:34px;display:grid;gap:12px;justify-items:start}.as{color:var(--accent);font-weight:560}@media(max-width:640px){.two{grid-template-columns:1fr}form{padding:18px}}`,
})
export class Signup {
  brand = brand; cash = money; d = signal<Row | null>(null); sent = signal(''); error = signal(''); busy = signal(false); picked = signal(0);
  private q = new URLSearchParams(location.search); cycle = signal(this.q.get('cycle') === 'year' ? 'year' : 'month');
  f = { company: '', name: '', email: this.q.get('email') ?? '', phone: '', plan_id: 0, terms: false, homepage: '' };
  yearly = computed(() => (this.d()?.['plans'] ?? []).some((p: Row) => p['price_year'] > 0)); days = computed(() => Math.max(0, ...(this.d()?.['plans'] ?? []).map((p: Row) => p['trial_days'])));
  year = (p: Row) => p['price_year'] || p['price_month'] * 12; per = (p: Row) => (this.cycle() === 'year' ? Math.round((this.year(p) / 12) * 100) / 100 : p['price_month']); total = (p: Row) => money(this.year(p), p['currency']);
  calls = (p: Row) => p['modules'].some((m: string) => ['calls', 'dialer', 'robocall'].includes(m));
  constructor() { ask('/signup').then((d) => { this.d.set(d); const l: Row[] = d['plans'] ?? [], p = l.find((x) => String(x['id']) === this.q.get('plan')) ?? l.find((x) => x['best']) ?? l[0]; if (p) this.pick(p); }).catch((e) => this.error.set(e.message)); }
  pick(p: Row) { this.f.plan_id = p['id']; this.picked.set(p['id']); }
  async go() { this.busy.set(true); this.error.set(''); const z = Intl.DateTimeFormat().resolvedOptions().timeZone; try { const r = await ask('/signup', { ...this.f, cycle: this.cycle(), timezone: z, country_code: '', from: this.q.get('utm_source') ?? this.q.get('from') ?? document.referrer.slice(0, 200) }); this.sent.set(r['sent']); scrollTo(0, 0); } catch (e: any) { this.error.set(e.message); } this.busy.set(false); }
}

/** The link in the email leads here. */
@Component({
  selector: 'sy-welcome', imports: [FormsModule, RouterLink, Mark], changeDetection: ChangeDetectionStrategy.OnPush,
  template: HEAD + `<main><section class="panel">
    @if (dead()) { <h1>This link does not work any more</h1><p class="muted">{{ dead() }}</p><a class="btn main" routerLink="/signup">Sign up</a> }
    @else if (waiting()) { <h1>Thank you. We look at it now</h1><p class="muted">Your address is confirmed. We open the account for {{ w()?.['company'] }} soon and write to {{ w()?.['email'] }} as soon as you can sign in.</p> }
    @else if (w(); as w) { <form (ngSubmit)="go()"><h1>Welcome, {{ w['name'] }}</h1><p class="muted">Choose a password for {{ w['email'] }}, then the account for {{ w['company'] }} opens.{{ w['trial_days'] ? ' The first ' + w['trial_days'] + ' days are free.' : '' }}</p><input type="email" autocomplete="username" [value]="w['email']" hidden>
      <label class="field"><span>Password</span><span class="pw"><input class="in" [type]="see() ? 'text' : 'password'" name="n" autocomplete="new-password" minlength="10" required autofocus [(ngModel)]="pw"><button type="button" (click)="see.set(!see())">{{ see() ? 'Hide' : 'Show' }}</button></span></label><p class="help">At least 10 characters.</p>
      @if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }<button class="btn main" [disabled]="busy()">{{ busy() ? 'Opening your account' : 'Open my account' }}</button></form> }
    @else { <div class="skeleton" style="height:180px"></div> }</section></main>`,
  styles: LOOK + `section{max-width:460px;margin:7vh auto 0;padding:32px;display:grid;gap:14px}form{display:grid;gap:14px}h1{font-size:23px}.in,.btn{height:42px}a.btn{justify-self:start}.pw{position:relative;display:block}.pw .in{padding-right:62px}.pw button{position:absolute;right:4px;top:4px;height:34px;padding:0 11px;color:var(--accent);font-weight:550;font-size:13px}.help{margin:-8px 0 0}`,
})
export class Welcome {
  private api = inject(Api); private router = inject(Router); brand = brand; private token = location.hash.slice(1); w = signal<Row | null>(null); dead = signal(''); waiting = signal(false); error = signal(''); busy = signal(false); see = signal(false); pw = '';
  constructor() { history.replaceState(null, '', '/welcome'); ask('/signup/look', { token: this.token }).then((w) => this.w.set(w)).catch((e) => this.dead.set(e.message)); }
  async go() {
    this.busy.set(true); this.error.set('');
    try { const r = await ask('/signup/confirm', { token: this.token, password: this.pw }); if (r['waiting']) this.waiting.set(true); else await this.api.login(r['email'], this.pw).then(() => this.router.navigateByUrl('/')).catch(() => this.router.navigate(['/login'], { queryParams: { email: r['email'] } })); }
    catch (e: any) { if (e.status === 404) this.dead.set(e.message); else this.error.set(e.message); }
    this.busy.set(false);
  }
}
