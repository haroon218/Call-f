import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { CompanyBill } from './platbill';
import { PlanChange } from './plan';
import { Entry } from './providerhelp';

/** One customer of the platform: which modules it has, who signs in, its numbers, carriers, money and phone health. */
@Component({
  selector: 'sy-company', imports: [...KIT, CompanyBill, PlanChange, Entry], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (d(); as d) { @let c = d['company'];
    <div class="head"><div><a class="back" routerLink="/platform/companies"><sy-icon name="left" [size]="15" />Companies</a><h1>{{ c['name'] }} <span class="tag" [class.free]="c['status'] === 'active'" [class.ring]="c['status'] === 'trial'" [class.bad]="c['status'] === 'suspended'">{{ c['status'] | words }}</span></h1><p>{{ c['timezone'] }}{{ c['plan_id_label'] ? ', plan ' + c['plan_id_label'] : '' }}@if (c['reseller_id']) {<br>Customer of <a [routerLink]="['/platform/resellers', c['reseller_id']]">{{ c['reseller'] }}</a>, who writes its invoices }@else if (has('reseller')) {<br><a [routerLink]="['/platform/resellers', c['id']]">Sells to companies of its own</a> }</p></div><button class="btn" (click)="edit.set(true)"><sy-icon name="edit" [size]="16" />Change details</button></div>
    <section class="kpis"><div><b>{{ on() }} <small>of {{ d['modules'].length }}</small></b><span>Modules on</span></div><div><b>{{ c['users'] }} <small>of {{ c['max_users'] }}</small></b><span>People</span></div><div><b>{{ d['numbers'].length }}</b><span>Phone numbers</span></div><div><b>{{ c['calls_30d'] | money }}</b><span>Calls in 30 days</span></div><div><b>{{ d['money'].billing_on ? (d['money'].balance | money: d['money'].currency) : 'Not counted' }}</b><span>Balance</span></div></section>
    <div class="cols"><div class="stack">
      <section class="panel"><header><h2>Modules</h2><span class="faint">Changes apply at once. Data is kept when a module is off.</span></header>
        <ul class="mods">@for (m of d['modules']; track m['key']) { <li [class.on]="has(m['key'])"><button type="button" class="sw" role="switch" [attr.aria-checked]="has(m['key'])" [attr.aria-label]="m['label']" [disabled]="busy() || !!by(m)" (click)="flip(m)"><i></i></button><div><b>{{ m['label'] }}</b><small>{{ by(m) ? 'Comes with ' + by(m) + '.' : m['hint'] }}</small></div></li> }</ul>
        @if (!calling()) { <p class="note in">This company has no calling. Its people see no phone, no queues and no call buttons.</p> }</section>
      <sy-company-bill [id]="c['id']" (choose)="plan.set($event)" />
      <section class="panel"><header><h2>People who sign in</h2><button class="btn" (click)="fresh()"><sy-icon name="plus" [size]="16" />Add person</button></header>
        <div class="grid-table"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Extension</th><th>Last sign-in</th></tr></thead><tbody>@for (p of d['people']; track p['id']) { <tr><td><b>{{ p['name'] }}</b>@if (p['status'] !== 'active') { <span class="tag">Switched off</span> }</td><td>{{ p['email'] }}</td><td>{{ p['role'] }}</td><td class="num">{{ p['extension'] }}</td><td>{{ p['last_login_at'] ? (p['last_login_at'] | ago) : 'Never' }}</td></tr> }</tbody></table></div></section></div>
      <div class="stack"><sy-entry [company]="+id()" />
        <section class="panel"><header><h2>Phone numbers</h2><a routerLink="/platform/numbers">All numbers</a></header><ul class="rows">@for (n of d['numbers']; track n['id']) { <li><b class="num">{{ n['number'] }}</b><span class="grow faint">{{ n['label'] || n['trunk'] }}</span></li> } @empty { <li class="faint">No number yet. Give one from the carrier page.</li> }</ul></section>
        <section class="panel"><header><h2>Carriers it may use</h2><a routerLink="/platform/trunks">All carriers</a></header><ul class="rows">@for (t of d['trunks']; track t['id']) { <li>@if (t['own']) { <b class="grow">{{ t['name'] }}</b><span class="tag">Its own</span> } @else { <a class="grow" [routerLink]="['/platform/trunks', t['id']]">{{ t['name'] }}</a> }</li> } @empty { <li class="faint">None, so it cannot call out.</li> }</ul></section>
        @if (calling()) { <section class="panel"><header><h2>Phone health</h2><a routerLink="/platform/health">Details</a></header><ul class="rows">@for (k of issues(); track $index) { <li><i class="dot" [class.busy]="k.level === 'warn'" [class.bad]="k.level === 'bad'"></i><span class="grow">{{ k.title }}</span></li> } @empty { <li class="faint">{{ d['health'] ? 'No problems found.' : 'Not checked yet.' }}</li> }</ul></section> }
      </div></div>
    @if (plan(); as p) { <sy-plan-change [s]="p" [platform]="true" [title]="p['plan'] ? 'Change the plan' : 'Choose a plan'" (close)="plan.set(null)" (done)="plan.set(null); load(); bill()?.load()" /> }
    @if (edit()) { <sy-record res="companies" [id]="c['id']" (close)="edit.set(false)" (saved)="edit.set(false); saved($event); bill()?.load()" /> }
    @if (add(); as f) { <sy-drawer [mid]="true" [width]="480" [title]="made() ? 'The sign-in is ready' : 'Add person'" (close)="add.set(null)">
      @if (made(); as m) { <div class="stack"><p>The password is shown only once, and must be changed at the first sign-in.</p>@for (x of [['Address', origin + '/login'], ['Email', m['email']], ['Password', m['password']]]; track x[0]) { <div><span class="label">{{ x[0] }}</span><div class="copy"><code>{{ x[1] }}</code><button class="btn small" (click)="ui.copy(x[1])">Copy</button></div></div> }@if (m['extension']) { <p>Extension <b class="num">{{ m['extension'] }}</b> is ready too.</p> }</div> }
      @else { <form id="np" class="stack" (ngSubmit)="create(f)"><label class="field"><span>Name</span><input class="in" name="n" required [(ngModel)]="f['name']"></label><label class="field"><span>Email</span><input class="in" type="email" name="e" required [(ngModel)]="f['email']"></label><label class="field"><span>Role</span><select class="in" name="r" [(ngModel)]="f['role_id']" (ngModelChange)="role(f)">@for (r of d['roles']; track r['id']) { <option [ngValue]="r['id']">{{ r['name'] }}</option> }</select></label>
        @if (calling()) { <label class="row"><input type="checkbox" name="p" [(ngModel)]="f['phone']"> Give this person an extension to make and take calls</label> }</form> }
      <ng-container foot>@if (made()) { <button class="btn main" (click)="add.set(null)">Done</button> } @else { <button class="btn main" form="np" [disabled]="busy()">Create sign-in</button> }</ng-container></sy-drawer> }
    } @else { <div class="skeleton" style="height:300px"></div> }</div>`,
  styles: `.back{display:inline-flex;gap:4px;align-items:center;margin-bottom:4px;font-weight:550}h1 .tag{vertical-align:3px;margin-left:6px}.kpis small{display:inline;font-size:14px;color:var(--ink-3);font-weight:500}.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}
    .mods{display:grid;grid-template-columns:1fr 1fr}.mods li{display:flex;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line)}.mods li:nth-child(odd){border-right:1px solid var(--line)}.mods b{font-weight:560;display:block}.mods li:not(.on) b{color:var(--ink-2)}small{color:var(--ink-3)}.note.in{margin:12px 16px;width:auto}td .tag{margin-left:8px}.rows{max-height:260px;overflow:auto}.rows li{display:flex;gap:10px;align-items:center;padding:9px 16px;border-bottom:1px solid var(--line)}.rows li:last-child{border:0}.copy{display:flex;gap:8px;align-items:center}.copy code{flex:1;background:var(--sunk);padding:8px 10px;border-radius:6px;overflow-wrap:anywhere}@media(max-width:1100px){.cols{grid-template-columns:1fr}}@media(max-width:640px){.mods{grid-template-columns:1fr}.mods li:nth-child(odd){border-right:0}}`,
})
export class Company {
  private api = inject(Api); ui = inject(Ui); private router = inject(Router); id = input.required<string>(); origin = location.origin;
  d = signal<Row | null>(null); edit = signal(false); plan = signal<Row | null>(null); bill = viewChild(CompanyBill); add = signal<Row | null>(null); made = signal<Row | null>(null); busy = signal(false);
  /** The module that brings this one with it. */
  by = (m: Row): string => { const d = this.d()!, k = Object.keys(d['brings']).find((x) => this.has(x) && d['brings'][x].includes(m['key'])); return k ? d['modules'].find((x: Row) => x['key'] === k)['label'] : ''; };
  has = (k: string): boolean => this.d()!['company'].modules.includes(k); on = () => this.d()!['modules'].filter((m: Row) => this.has(m['key'])).length; calling = computed(() => this.has('calls') || this.has('dialer'));
  issues = computed<Row[]>(() => (this.d()!['health']?.checks ?? []).filter((k: Row) => k['level'] === 'warn' || k['level'] === 'bad'));
  constructor() { effect(() => { this.id(); untracked(() => this.load()); }); }
  async load() { const d = await this.api.get('/platform/companies/' + this.id()).catch(this.ui.err); if (d) this.d.set({ ...d, modules: d.modules.filter((m: Row) => m['key'] !== 'reseller') }); }
  saved(r: Row) { if (r?.['id'] || r === undefined) this.load(); else this.router.navigateByUrl('/platform/companies'); }
  async flip(m: Row) {
    const now: string[] = this.d()!['company'].modules, off = now.includes(m['key']);
    if (off && !(await this.ui.confirm(`Switch off ${m['label']}?`, 'Its pages disappear for everyone in this company. The data stays and comes back when you switch it on again.', 'Switch off'))) return;
    this.busy.set(true); if (await this.ui.run(this.api.patch('/r/companies/' + this.id(), { modules: off ? now.filter((x) => x !== m['key']) : [...now, m['key']] }).then(() => true), `${m['label']} is ${off ? 'off' : 'on'}.`)) await this.load(); this.busy.set(false);
  }
  fresh() { this.made.set(null); const r = this.d()!['roles'], a = r.find((x: Row) => x['name'] === 'Agent') ?? r[0], f = { name: '', email: '', role_id: a?.id, phone: false }; this.role(f); this.add.set(f); }
  role(f: Row) { f['phone'] = this.calling() && !!this.d()!['roles'].find((x: Row) => x['id'] === f['role_id'])?.can_call; }
  async create(f: Row) { this.busy.set(true); const r = await this.ui.run(this.api.post(`/platform/companies/${this.id()}/people`, f)); this.busy.set(false); if (r) { this.made.set(r as Row); this.load(); } }
}
