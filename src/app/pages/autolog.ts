import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, wayTo, words } from '../core/util';
import { KIT } from '../kit';
import { STEP, eventName } from '../kit/autokit';

export const STATE: Record<string, [string, string]> = { ready: ['Starts now', ''], running: ['Runs now', 'busy'], waiting: ['Waits', 'ring'], done: ['Done', 'free'], failed: ['Failed', 'bad'], stopped: ['Stopped', ''] };

/** What an automation did, step by step. */
@Component({
  selector: 'sy-auto-steps-log', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol>@for (x of log(); track $index) { <li [class.bad]="!x['ok']"><span class="p num">{{ nice(x['p']) }}</span><div><b>{{ name(x['type']) }}</b>@if (x['text']) { <p>{{ x['text'] }}</p> }@if (x['error']) { <p class="err">{{ x['error'] }}</p> }@if (x['at']) { <small>{{ x['at'] | when }}</small> }</div></li> } @empty { <li class="faint">No step so far.</li> }</ol>`,
  styles: `ol{list-style:none;margin:0;padding:0;display:grid;gap:2px}li{display:flex;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}.p{min-width:34px;color:var(--ink-3);font-size:12.5px;padding-top:2px}p{color:var(--ink-2);overflow-wrap:anywhere;white-space:pre-wrap}b{font-weight:570}small{color:var(--ink-3);font-size:12.5px}`,
})
export class AutoLogSteps { log = input<Row[]>([]); name = (t: string) => STEP[t]?.[0] ?? words(t); nice = (p: string) => p.replace(/\.a/g, ' yes ').replace(/\.b/g, ' no '); }

@Component({
  selector: 'sy-auto-log', imports: [...KIT, AutoLogSteps], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Automation log</h1><p>Every start of an automation: what it did, what it waits for, and what went wrong. Kept for 60 days after the end.</p></div></div>
    <section class="panel"><header class="wrap"><label class="find"><sy-icon name="search" [size]="16" /><input class="in" type="search" placeholder="Search a record or person" aria-label="Search" #s (input)="type(s.value)"></label>
      <select class="in flt" aria-label="Automation" [ngModel]="auto()" (ngModelChange)="auto.set($event); page.set(1)"><option value="">All automations</option>@for (a of autos(); track a['id']) { <option [value]="'' + a['id']">{{ a['name'] }}</option> }</select><select class="in flt" aria-label="State" [ngModel]="state()" (ngModelChange)="state.set($event); page.set(1)"><option value="">All states</option>@for (x of states; track x[0]) { <option [value]="x[0]">{{ x[1] }}</option> }</select><span class="grow"></span>@if (auto() && waiting()) { <button class="btn small danger" (click)="stopAll()">Stop all that wait</button> }<button class="btn small" (click)="load()"><sy-icon name="refresh" [size]="15" />Refresh</button></header>
      @if (rows(); as rs) { @if (rs.length) { <div class="grid-table"><table><thead><tr><th>Automation</th><th>For</th><th>State</th><th>Steps</th><th>Started</th><th>What is next</th></tr></thead><tbody>@for (r of rs; track r['id']) { <tr class="go" tabindex="0" (click)="open(r['id'])" (keydown.enter)="open(r['id'])"><td><b>{{ r['name'] }}</b></td><td class="cut">{{ r['title'] || r['contact'] }}</td><td><span [class]="'tag ' + st(r)[1]">{{ st(r)[0] }}</span></td><td class="num">{{ r['steps'] }}</td><td>{{ r['started_at'] | ago }}</td><td class="cut">{{ r['error'] || next(r) }}</td></tr> }</tbody></table></div>
        @if (total() > 50) { <footer class="row pad"><span class="faint grow">{{ (page() - 1) * 50 + 1 }} to {{ min(page() * 50, total()) }} of {{ total() | money }}</span><button class="btn small" [disabled]="page() === 1" (click)="page.set(page() - 1)">Previous</button><button class="btn small" [disabled]="page() * 50 >= total()" (click)="page.set(page() + 1)">Next</button></footer> } }
        @else { <div class="empty"><h3>Nothing here</h3><p>As soon as an automation starts, it shows up here.</p></div> } } @else { <div class="pad"><div class="skeleton" style="height:120px"></div></div> }</section></div>
    @if (d(); as d) { <sy-drawer [title]="d['name']" [width]="600" (close)="d_.set(null)"><div class="stack"><div class="row wrap"><span [class]="'tag ' + st(d)[1]">{{ st(d)[0] }}</span><span class="muted">{{ d['started_at'] | when }}{{ d['user'] ? ', because of ' + d['user'] : '' }}</span>@if (way(d); as w) { <a class="btn small" [routerLink]="w.path" [queryParams]="w.q">Open {{ d['title'] || 'the record' }}</a> }@if (d['contact_id'] && d['entity'] !== 'contacts' && crm) { <a class="btn small" [routerLink]="['/contacts', d['contact_id']]">Open {{ d['contact'] }}</a> }</div>
        @if (d['error']) { <p class="note bad">{{ d['error'] }}</p> } @if (d['status'] === 'waiting') { <p class="note">{{ next(d) }}</p> }
        <sy-auto-steps-log [log]="d['log']" /><details><summary>Values</summary><dl>@for (v of vals(d); track v[0]) { <dt>{{ v[0] }}</dt><dd>{{ v[1] }}</dd> }</dl></details></div>
      <ng-container foot><a class="btn quiet" style="margin-right:auto" [routerLink]="['/automations', d['automation_id']]">Open the automation</a>@if (d['status'] === 'waiting') { <button class="btn danger" (click)="act(d, 'stop')">Stop</button><button class="btn main" (click)="act(d, 'now')">Go on now</button> }@if (d['status'] === 'failed') { <button class="btn main" (click)="act(d, 'again')">Try the step again</button> }</ng-container></sy-drawer> }`,
  styles: `.find{position:relative;width:230px}.find sy-icon{position:absolute;left:10px;top:9px;color:var(--ink-3)}.find .in{padding-left:33px}.flt{width:200px}b{font-weight:570}summary{cursor:pointer;font-weight:560}dl{display:grid;grid-template-columns:minmax(110px,auto) minmax(0,1fr);gap:5px 14px;margin-top:10px;font-size:13px}dt{color:var(--ink-3)}dd{overflow-wrap:anywhere}`,
})
export class AutoLog {
  private api = inject(Api); private ui = inject(Ui); router = inject(Router); automation = input(''); run = input(''); auto = signal(''); state = signal(''); q = signal(''); page = signal(1); rows = signal<Row[] | null>(null); total = signal(0); autos = signal<Row[]>([]); d_ = signal<Row | null>(null); d = this.d_.asReadonly(); min = Math.min; crm = this.api.has('contacts');
  states = [['going', 'Not finished'], ['waiting', 'Waits'], ['failed', 'Failed'], ['done', 'Done'], ['stopped', 'Stopped']]; waiting = computed(() => this.rows()?.some((r) => r['status'] === 'waiting')); private t: any;
  constructor() { this.api.get('/r/automations?size=200').then((r) => this.autos.set(r.rows), () => 0); effect(() => { this.auto(); this.state(); this.q(); this.page(); untracked(() => this.load()); }); }
  ngOnInit() { this.auto.set(this.automation() ?? ''); if (this.run()) this.open(+this.run()); }
  type(v: string) { clearTimeout(this.t); this.t = setTimeout(() => { this.page.set(1); this.q.set(v); }, 220); }
  st = (r: Row) => STATE[r['status']] ?? ['', '']; way = (d: Row) => (d['row_id'] && d['entity'] && d['event'] !== 'record.deleted' && this.api.has(d['entity']) ? wayTo(d['entity'], d['row_id']) : null); vals = (d: Row): [string, string][] => Object.entries<string>(d['vars'] ?? {}).filter(([k, v]) => v !== '' && !k.startsWith('_')).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  next(r: Row) { return r['status'] !== 'waiting' ? '' : (r['wait_event'] ? 'Waits for “' + eventName(r['wait_event']) + '”, at most until ' : 'Goes on ') + new Date(r['wake_at']).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: this.api.company()?.timezone }); }
  async load() { const r = await this.ui.run(this.api.get('/automation-runs?' + new URLSearchParams({ page: '' + this.page(), ...(this.auto() ? { automation: this.auto() } : {}), ...(this.state() ? { status: this.state() } : {}), ...(this.q() ? { q: this.q() } : {}) }))); if (r) { this.rows.set(r.rows); this.total.set(r.total); } else if (!this.rows()) this.rows.set([]); }
  async open(id: number) { const d = await this.ui.run(this.api.get('/automation-runs/' + id)); if (d) this.d_.set(d); }
  async act(d: Row, what: string) { if (await this.ui.run(this.api.post(`/automation-runs/${d['id']}/${what}`).then(() => true), what === 'stop' ? 'Stopped.' : 'It goes on.')) { setTimeout(async () => { await this.load(); if (this.d_()?.['id'] === d['id']) this.open(d['id']); }, 900); } }
  async stopAll() { if (await this.ui.confirm('Stop everything that waits?', 'The steps that are left are not done.', 'Stop all')) { const r = await this.ui.run(this.api.post(`/automations/${this.auto()}/stop-all`)); if (r) { this.ui.say(`${r.stopped} stopped.`); this.load(); } } }
}
