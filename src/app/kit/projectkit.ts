import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row, since } from '../core/util';
import { Drawer, Pick } from './basic';
import { Many } from './many';

export const PROJECT: Row = { open: 'In work', paused: 'Paused', done: 'Finished', cancelled: 'Cancelled' };
export const projectTag = (p: Row) => 'tag ' + (p['status'] === 'open' ? (p['late'] ? 'bad' : 'accent') : p['status'] === 'paused' ? 'ring' : '');
export const projectSays = (p: Row) => (p['status'] === 'open' && p['late'] ? 'Late' : PROJECT[p['status']]);
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }), LONG = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** 2026-06-01 as 1 Jun. */
export const shortDay = (d?: string | null) => { if (!d) return ''; const x = new Date(d.slice(0, 10) + 'T12:00'); return (x.getFullYear() === new Date().getFullYear() ? DAY : LONG).format(x); };
export const dayRange = (a?: string | null, b?: string | null) => (a && b && a !== b ? shortDay(a) + ' to ' + shortDay(b) : shortDay(b || a));

/** A new project: from a template, for a customer or out of a deal. */
@Component({
  selector: 'sy-project-new', imports: [Drawer, FormsModule, Many, Pick], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer title="New project" [width]="500" (close)="close.emit()"><form id="pn" class="stack" (ngSubmit)="save()">
      <div class="field"><span class="label">Template</span><sy-pick ref="project_templates" label="Template" placeholder="Without a template" [value]="f.template_id" (valueChange)="template($event)" />@if (t(); as t) { <small class="help">{{ about(t) }}</small> } @else { <small class="help">A template brings the steps and the tasks. You can also write them yourself.</small> }@if (bad('template_id'); as e) { <p class="err" role="alert">{{ e }}</p> }</div>
      @if (!deal()) { <div class="field"><span class="label">Customer</span><sy-pick ref="contacts" label="Customer" placeholder="Nobody, a project of our own" [value]="f.contact_id" (valueChange)="f.contact_id = $event" />@if (bad('contact_id'); as e) { <p class="err" role="alert">{{ e }}</p> }</div> }
      <label class="field"><span>Name</span><input class="in" name="name" maxlength="200" [placeholder]="deal() ? 'The name of the deal' : t() ? 'The template and the customer' : 'Office for Khan Traders'" [(ngModel)]="f.name">@if (bad('name'); as e) { <p class="err" role="alert">{{ e }}</p> }</label>
      <div class="two"><label class="field"><span>Starts</span><input class="in" type="date" name="starts" [(ngModel)]="f.starts_on">@if (bad('starts_on'); as e) { <p class="err" role="alert">{{ e }}</p> }</label>
        <label class="field"><span>Ends</span><input class="in" type="date" name="ends" [min]="f.starts_on" [(ngModel)]="f.ends_on"><small class="help">{{ t() ? 'Empty: when the last step ends.' : 'You can leave it empty.' }}</small>@if (bad('ends_on'); as e) { <p class="err" role="alert">{{ e }}</p> }</label></div>
      <div class="field"><span class="label">In charge</span><sy-pick ref="users" label="In charge" [placeholder]="deal() ? 'The owner of the deal' : 'Me'" [value]="f.lead_id" (valueChange)="f.lead_id = $event" />@if (bad('lead_id'); as e) { <p class="err" role="alert">{{ e }}</p> }</div>
      <div class="field"><span class="label">Team</span><sy-many ref="users" label="Person" [value]="team()" (valueChange)="team.set($event)" /></div>
      <label class="field"><span>What the customer pays</span><select class="in" name="bill" [(ngModel)]="f.billing"><option value="none">Nothing, or it is charged elsewhere</option><option value="steps">A price for the whole project, in parts</option><option value="hours">For each hour</option></select></label>
      @if (f.billing === 'steps') { <label class="field"><span>Price of the whole project</span><input class="in" type="number" min="0" step="0.01" name="price" [placeholder]="deal() ? 'The amount of the deal' : '0'" [(ngModel)]="f.price">@if (bad('price'); as e) { <p class="err" role="alert">{{ e }}</p> }</label> }
      @if (f.billing === 'hours') { <label class="field"><span>Price of one hour</span><input class="in" type="number" min="0" step="0.01" name="rate" [(ngModel)]="f.rate">@if (bad('rate'); as e) { <p class="err" role="alert">{{ e }}</p> }</label> }</form>
    <ng-container foot><button class="btn" (click)="close.emit()">Cancel</button><button class="btn main" form="pn" [disabled]="busy()">Start the project</button></ng-container></sy-drawer>`,
  styles: '.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
})
export class ProjectNew {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); contact = input(0); deal = input(0); close = output<void>();
  f: Row & any = { template_id: null, contact_id: null, name: '', starts_on: new Date().toLocaleDateString('en-CA'), ends_on: '', lead_id: null, billing: 'none', price: null, rate: null }; team = signal<number[]>([]); t = signal<Row | null>(null); busy = signal(false); why = signal<ApiError | null>(null);
  constructor() { effect(() => { const c = this.contact(); untracked(() => { this.f.contact_id = c || null; }); }); }
  bad = (k: string) => (this.why()?.field === k ? this.why()!.message : '');
  private steps = (t: Row): Row[] => (typeof t['steps'] === 'string' ? JSON.parse(t['steps']) : (t['steps'] ?? []));
  about(t: Row) { const l = this.steps(t), d = l.reduce((s, x) => s + (x['days'] || 0), 0); return l.length ? `${l.map((x) => x['name']).join(', ')}. ${d === 1 ? '1 day' : d + ' days'} in all.` : 'This template has no steps yet.'; }
  async template(n: number | null) { this.f.template_id = n; this.t.set(null); if (!n) return; const t = await this.api.get('/r/project_templates/' + n).catch(() => null); if (t && this.f.template_id === n) { this.f.billing = t.billing; this.f.rate = +t.rate || null; this.t.set(t); } }
  async save() {
    this.busy.set(true); this.why.set(null); const n = (v: any) => (v === null || v === '' ? undefined : +v), f = this.f;
    try {
      const r = await this.api.post('/projects', { name: f.name, template_id: n(f.template_id), contact_id: n(f.contact_id), deal_id: this.deal() || undefined, lead_id: n(f.lead_id), people: this.team(), starts_on: f.starts_on, ends_on: f.ends_on, billing: f.billing, price: f.billing === 'steps' ? n(f.price) : undefined, rate: f.billing === 'hours' ? n(f.rate) : undefined });
      this.ui.say('The project has started.'); await this.router.navigate(['/projects', r.id]);
    } catch (e) { if (e instanceof ApiError && e.field) this.why.set(e); else this.ui.err(e); } finally { this.busy.set(false); }
  }
}

/** The projects of one customer or one deal. */
@Component({
  selector: 'sy-project-box', imports: [Icon, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (rows(); as l) { @if (l.length || edit) { <section class="panel pad"><div class="row"><h2 class="grow">Projects</h2>@if (edit) { <a class="btn small" routerLink="/projects" [queryParams]="deal() ? { deal: deal() } : { contact: contact() }"><sy-icon name="plus" [size]="14" />New project</a> }</div>
      @for (p of l; track p['id']) { <a class="p" [routerLink]="['/projects', p['id']]"><span class="top"><b>{{ p['name'] }}</b><span [class]="tag(p)">{{ says(p) }}</span></span><span class="sub"><span class="bar_"><i [style.width.%]="p['progress']"></i></span><small>{{ p['now'] || (p['steps'] ? 'All steps are done' : 'No steps yet') }}</small></span></a> } @empty { <p>{{ deal() ? 'No project came out of this deal yet.' : 'No projects for this customer yet.' }}</p> }</section> } }`,
  styles: ':host{display:block}section{display:grid;gap:9px}h2{font-size:15px;margin:0}p{margin:0;color:var(--ink-2);font-size:14px}.p{display:grid;gap:7px;padding-top:10px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none;min-width:0}.top{display:flex;gap:10px;align-items:center}.top b{flex:1;min-width:0;font-weight:560;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sub{display:flex;gap:10px;align-items:center}.bar_{width:84px;height:5px;border-radius:3px;background:var(--line);overflow:hidden;flex:none}.bar_ i{display:block;height:100%;background:var(--accent)}small{color:var(--ink-2);font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
})
export class ProjectBox {
  private api = inject(Api); contact = input(0); deal = input(0); rows = signal<Row[] | null>(null); edit = this.api.can('projects.edit'); tag = projectTag; says = projectSays;
  constructor() { effect(() => { this.contact(); this.deal(); untracked(() => { this.rows.set(null); this.load(); }); }); inject(Live).soon(['projects'], () => this.load(), inject(DestroyRef), 600); }
  load() { const q = this.deal() ? 'f.deal_id=' + this.deal() : 'f.contact_id=' + this.contact(); if ((this.deal() || this.contact()) && this.api.def('projects')) this.api.get(`/r/projects?${q}&limit=20`).then((r) => this.rows.set(r.rows)).catch(() => null); }
}

/** The clock of a project that runs, at the top of every page. */
@Component({
  selector: 'sy-project-clock', imports: [Icon, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (c(); as c) { <a class="pill" [routerLink]="['/projects', c['project_id']]" [title]="'Your clock runs on ' + c['ref'] + ' ' + c['subject']"><sy-icon name="clipboard" [size]="16" /><span class="lb">{{ c['ref'] }}</span><span class="num">{{ since(c['started_at']) | clock }}</span></a> }`,
  styles: `.pill{display:flex;align-items:center;gap:8px;height:34px;padding:0 11px;border-radius:6px;font-weight:600;background:var(--busy-bg);color:var(--busy);white-space:nowrap}@media(max-width:900px){.lb,.pill .num{display:none}.pill{padding:0 9px}}`,
})
export class ProjectClock {
  private api = inject(Api); c = signal<Row | null>(null); since = since;
  constructor() { const live = inject(Live), ref = inject(DestroyRef); live.on('ticket_clock', () => this.load(), ref); live.on('hello', () => this.load(), ref); effect(() => { this.api.me(); this.load(); }); }
  private async load() { if (!this.api.def('projects') || this.api.acting()) return this.c.set(null); this.c.set((await this.api.get('/me/project-clock').catch(() => null))?.['clock'] ?? null); }
}
