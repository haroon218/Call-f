import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, Field } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row, day, money, when, wayTo } from '../core/util';
import { Drawer } from './basic';
import { Record_ } from './record';

/** What a field of a record says, in words. */
export function told(f: Field, r: Row): string {
  const own = f.name.startsWith('custom.'), k = own ? f.name.slice(7) : f.name, v = own ? r['custom']?.[k] : r[k];
  if (v === null || v === undefined || v === '') return '';
  if (f.kind === 'ref') return (own ? r['custom_labels']?.[k] : r[k + '_label']) ?? '';
  return f.kind === 'bool' ? (v ? 'Yes' : 'No') : f.kind === 'date' ? day(v) : f.kind === 'ts' ? when(v) : f.kind === 'num' ? money(v, r['currency'] && k === 'amount' ? r['currency'] : '') : Array.isArray(v) ? v.join(', ') : f.names?.[v] ?? String(v);
}

/** The buttons that automations put on a record. */
@Component({
  selector: 'sy-buttons', imports: [Drawer, FormsModule, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (b of l(); track b['id']) { <button type="button" class="btn" [class.small]="small()" [disabled]="busy()" (click)="press(b)"><sy-icon name="bolt" [size]="15" />{{ b['label'] }}</button> }
    @if (ask(); as b) { <sy-drawer [title]="b['label']" [mid]="true" [width]="440" (close)="ask.set(null)"><form id="pr" class="stack" (ngSubmit)="go(b)"><label class="field"><span>{{ b['ask'] }}</span><textarea class="in" name="t" rows="3" [(ngModel)]="text"></textarea></label></form><ng-container foot><button class="btn" (click)="ask.set(null)">Cancel</button><button class="btn main" form="pr" [disabled]="busy() || !text.trim()">{{ b['label'] }}</button></ng-container></sy-drawer> }`,
  styles: ':host{display:contents}',
})
export class Buttons {
  private api = inject(Api); private ui = inject(Ui); res = input.required<string>(); ids = input.required<number[]>(); small = input(false); done = output<void>();
  l = signal<Row[]>([]); ask = signal<Row | null>(null); busy = signal(false); text = '';
  constructor() { effect(() => { const r = this.res(); this.api.get('/automation-buttons/' + r).then((l: Row[]) => this.l.set(['deals', 'contacts'].includes(this.res()) ? l.filter((g) => !['quotes', 'papers', 'bills', 'bill_plans'].includes(g['res'])) : l), () => this.l.set([])); }); }
  press(b: Row) { this.text = ''; if (b['ask']) this.ask.set(b); else this.go(b); }
  async go(b: Row) {
    this.busy.set(true); const r = await this.ui.run(this.api.post(`/automations/${b['id']}/press`, { ids: this.ids(), answer: this.text })); this.busy.set(false); if (!r) return;
    this.ask.set(null); this.ui.say(r.started === r.of ? `“${b['label']}” is on its way.` : r.started ? `Started for ${r.started} of ${r.of}. ${r.why}` : r.why, r.started ? undefined : 'error');
    setTimeout(() => this.done.emit(), 1800); // what it changes shows up here
  }
}

/** Records of other kinds that belong to this one. */
@Component({
  selector: 'sy-related', imports: [Icon, Record_, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (g of full(); track g['res'] + g['key']) { <section class="panel"><header><h2>{{ g['label'] }}@if (g['by']) { <small>{{ g['by'] }}</small> }<span class="n num">{{ g['total'] }}</span></h2>@if (g['can_edit']) { <button class="btn small" (click)="add(g)"><sy-icon name="plus" [size]="15" />Add {{ g['one'] }}</button> }</header>
      <div class="grid-table"><table><tbody>@for (r of g['rows']; track r['id']) { <tr class="go" tabindex="0" (click)="open(g, r)" (keydown.enter)="open(g, r)"><td><b>{{ r['title'] || r['name'] || r['subject'] || r['number'] }}</b>@if (r['ref']) { <small>{{ r['ref'] }}</small> }</td>@for (f of cols(g); track f.name) { <td class="cut">@if (f.colors && r[f.name]) { <span class="tag"><i [style.background]="f.colors[r[f.name]]"></i>{{ say(f, r) }}</span> } @else { {{ say(f, r) }} }</td> }<td class="r faint">{{ r['created_at'] | ago }}</td></tr> }</tbody></table></div>
      @if (g['total'] > g['rows'].length) { <p class="faint pad">The newest {{ g['rows'].length }} of {{ g['total'] }}.</p> }</section> }
    @if (none().length) { <div class="row wrap add">@for (g of all() ? none() : none().slice(0, 5); track g['res'] + g['key']) { <button class="btn small" (click)="add(g)"><sy-icon name="plus" [size]="15" />Add {{ g['one'] }}@if (g['by']) { ({{ g['by'] }}) }</button> }@if (!all() && none().length > 5) { <button class="btn small quiet" (click)="all.set(true)">{{ none().length - 5 }} more</button> }</div> }
    @if (form(); as f) { <sy-record [res]="f['res']" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: ':host{display:grid;gap:14px}:host:empty{display:none}h2{display:flex;gap:8px;align-items:baseline}h2 small{font-weight:500;color:var(--ink-3);font-size:12.5px}td small{display:block;color:var(--ink-3);font-size:12.5px}.n{color:var(--ink-3);font-weight:500}.tag i{width:8px;height:8px;border-radius:3px}b{font-weight:580}',
})
export class Related {
  private api = inject(Api); private router = inject(Router); res = input.required<string>(); id = input.required<number>(); name = input('');
  all = signal(false); l = signal<Row[]>([]); form = signal<Row | null>(null); full = computed(() => this.l().filter((g) => g['total'])); none = computed(() => this.l().filter((g) => !g['total'] && g['can_edit'])); say = told;
  constructor() { effect(() => { this.res(); this.id(); untracked(() => this.load()); }); }
  load() { this.api.get(`/related/${this.res()}/${this.id()}`).then((l) => this.l.set(l), () => this.l.set([])); }
  cols = (g: Row) => this.api.columns(g['res']).filter((f) => f.list && f.name !== g['key'] && !['title', 'name', 'subject', 'ref', 'number', 'created_at'].includes(f.name) && !['json', 'long', 'secret', 'virtual', 'ints'].includes(f.kind)).slice(0, 4);
  open(g: Row, r: Row) { const w = wayTo(g['res'], r['id']); if (['contacts', 'organizations', 'tickets', 'quotes', 'papers', 'bills', 'bill_plans'].includes(g['res']) || g['res'].startsWith('x_')) this.router.navigate(w.path); else this.form.set({ res: g['res'], id: r['id'] }); }
  add(g: Row) { const k = g['field'], own = g['key'].startsWith('custom.'); this.form.set({ res: g['res'], pre: own ? { custom: { [k]: this.id() }, custom_labels: { [k]: this.name() } } : { [k]: this.id(), [k + '_label']: this.name() } }); }
}
