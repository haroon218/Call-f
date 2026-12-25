import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { Api, Field } from '../core/api';
import { Ui } from '../core/ui';
import { Row, day, money, short, when, words } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';

/** What an own report shows: which records, which numbers, split by what. */
export interface Def { data: string; show: string; sums: { op: string; f?: string; g?: string; conds?: any[]; label?: string }[]; by: string; step: string; then: string; then_step: string; conds: any[]; at: string; period: string; from?: string; to?: string; sort: string; top: number; rest: boolean; cols: string[]; before: boolean; goal?: number; }
export interface Part { name: string; label: string; kind: string; enum?: string[]; personal?: boolean; }
export const REST = '\x01rest';

export const PERIODS: [string, string][] = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['365d', 'Last 365 days'], ['week', 'This week'], ['last_week', 'Last week'], ['month', 'This month'], ['last_month', 'Last month'], ['quarter', 'This quarter'], ['last_quarter', 'Last quarter'], ['year', 'This year'], ['last_year', 'Last year']];
export const periodName = (p: string) => (p === 'all' ? 'All the time' : p === 'custom' ? 'Own dates' : (PERIODS.find((x) => x[0] === p)?.[1] ?? 'Last 30 days'));
export const STEPS: [string, string][] = [['hour', 'Hour'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year'], ['weekday', 'Day of the week'], ['clock', 'Hour of the day']];
export const SHOWS: [string, string, string, string][] = [['number', 'Numbers', 'One or more big numbers', 'star'], ['columns', 'Columns', 'How it changes, or how names compare', 'chart'], ['line', 'Line', 'A trend over time', 'activity'], ['bars', 'Bars', 'Names, biggest first', 'list'], ['ring', 'Ring', 'Parts of a whole', 'clock'], ['table', 'Table', 'Several numbers for each name', 'file'], ['grid', 'Grid', 'Two splits, darker means more', 'grid'], ['rows', 'List', 'The records themselves', 'menu']];

const at = (k: string) => new Date(k.slice(0, 10) + 'T12:00');
/** Writes one step of the time, or a name, for people. */
export function stepName(step: string | undefined, k: string, long = true): string {
  if (k === REST) return 'All others';
  if (!step) return words(k) || 'None';
  if (!k) return 'None';
  switch (step) {
    case 'weekday': return new Date(2024, 0, +k).toLocaleDateString(undefined, { weekday: long ? 'long' : 'short' });
    case 'clock': return k.padStart(2, '0') + ':00';
    case 'hour': return long ? at(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + k.slice(11, 16) : k.slice(11, 16);
    case 'month': return new Date(k + '-15T12:00').toLocaleDateString(undefined, { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined });
    case 'quarter': return long ? `Quarter ${k.slice(6)} of ${k.slice(0, 4)}` : 'Q' + k.slice(6) + ' ' + k.slice(2, 4);
    case 'week': return (long ? 'Week of ' : '') + at(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    case 'day': return at(k).toLocaleDateString(undefined, long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });
  }
  return k;
}
export function lasting(sec: number, brief = false): string {
  const n = Math.round(sec), a = Math.abs(n);
  if (a >= 172800) return +(n / 86400).toFixed(1) + (brief ? ' d' : ' days');
  if (a >= 3600) return brief ? +(n / 3600).toFixed(1) + ' h' : Math.floor(n / 3600) + ' h ' + (Math.floor(n / 60) % 60) + ' min';
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
/** One value of a report. */
export function value(kind: string, v: any, cur = '', brief = false): string {
  if (v === null || v === undefined) return '–';
  switch (kind) {
    case 'money': return (cur && !brief ? cur + ' ' : '') + (brief ? short(+v) : money(Math.abs(v) >= 1000 ? Math.round(+v) : +(+v).toFixed(2)));
    case 'secs': return lasting(+v, brief);
    case 'ms': return +(v / 1000).toFixed(1) + ' s';
    case 'pct': return +(+v).toFixed(1) + '%';
    case 'num': return brief ? short(+v) : (+v).toLocaleString(undefined, { maximumFractionDigits: 1 });
    case 'bool': return v ? 'Yes' : 'No';
    case 'ts': return when(v);
    case 'date': return day(v);
    case 'tags': return Array.isArray(v) ? v.join(', ') : String(v);
    case 'enum': return words(v);
    case 'text': return /^[a-z]+(_[a-z]+)*$/.test(v) ? words(v) : String(v);
  }
  return String(v);
}
/** Fields of a list as the conditions know them. */
export const asFields = (l: Part[]): Field[] => l.map((f) => ({ name: f.name, label: f.label, kind: ({ money: 'num', secs: 'num', id: 'text' } as Row)[f.kind] ?? f.kind, enum: f.enum }));
export const dates = (o: Row) => { if (o['all']) return 'All the time'; const a = day(o['from']), b = day(new Date(Date.parse(o['to']) - 1000).toISOString()); return a === b ? a : a + ' to ' + b; };

/** The time that a page looks at. Own dates open two more inputs. */
export interface Span { period: string; from: string; to: string; }
@Component({
  selector: 'sy-period', imports: [...KIT], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<select class="in" [attr.aria-label]="label()" [ngModel]="span().period" (ngModelChange)="choose($event)">@if (own()) { <option value="">{{ own() }}</option> }@for (p of list; track p[0]) { <option [value]="p[0]">{{ p[1] }}</option> }@if (all()) { <option value="all">All the time</option> }<option value="custom">Own dates…</option></select>
    @if (span().period === 'custom') { <input class="in" type="date" aria-label="From" [ngModel]="span().from" [max]="span().to" (ngModelChange)="put('from', $event)"><span class="muted">to</span><input class="in" type="date" aria-label="To" [ngModel]="span().to" [min]="span().from" (ngModelChange)="put('to', $event)"> }`,
  styles: `:host{display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap}.in{width:auto}`,
})
export class Period {
  span = model<Span>({ period: '30d', from: '', to: '' }); own = input(''); all = input(false); label = input('Time'); list = PERIODS;
  choose(p: string) { const d = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10); this.span.set(p === 'custom' ? { period: p, from: this.span().from || d(29), to: this.span().to || d(0) } : { period: p, from: '', to: '' }); }
  put(k: 'from' | 'to', v: string) { if (v) this.span.set({ ...this.span(), [k]: v }); }
}
export const spanQuery = (s: Span, key = 'period') => (s.period ? `${key}=${s.period}` + (s.period === 'custom' ? `&from=${s.from}&to=${s.to}` : '') : '');

export interface Look { by: string | null; then: string | null; title: string; }

/** The answer of a report, in the form that was chosen for it. A click opens the records behind a number. */
@Component({
  selector: 'sy-rep-view', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let o = out();
    @if (o['mixed']) { <p class="note warn">The amounts are in different currencies and were added up as they are. Add a condition for the currency.</p> }
    @if (o['show'] === 'number') { <div class="nums" [class.one]="o['sums'].length === 1">@for (s of o['sums']; track $index; let i = $index) { @let v = o['total'][key(i)]; <button type="button" class="n" [disabled]="!o['look']" (click)="open(null, null, s.label)"><span>{{ s.label }}</span><b class="num">{{ val(s.kind, v) }}</b>
          @if (o['before']) { @let c = delta(s.kind, v, o['before'][key(i)]); <small>@if (c.up) { <sy-icon [name]="c.up > 0 ? 'up' : 'down'" [size]="13" /> }{{ c.text }}</small> }
          @if (!i && o['goal']) { <span class="goal" role="img" [attr.aria-label]="share(v, o['goal']) + '% of the goal'"><i [style.width.%]="min(100, share(v, o['goal']))"></i></span><small>{{ share(v, o['goal']) }}% of the goal of {{ val(s.kind, o['goal']) }}</small> }</button> }</div> }
    @else if (!o['rows'].length || (!o['count'] && o['show'] !== 'rows')) { <div class="none" [style.min-height.px]="small() ? 120 : 200"><p>Nothing in this time.</p></div> }
    @else { @switch (o['show']) {
      @case ('columns') { <sy-chart [rows]="o['rows']" x="k" [series]="series()" [height]="height()" [label]="title()" [say]="tick" [names]="name" [goal]="o['goal'] || 0" [pickable]="o['look']" (pick)="open(o['rows'][$event].k)" /> }
      @case ('line') { <sy-chart mode="line" [rows]="o['rows']" x="k" [series]="series()" [height]="height()" [label]="title()" [say]="tick" [names]="name" [goal]="o['goal'] || 0" [pickable]="o['look']" (pick)="open(o['rows'][$event].k)" /> }
      @case ('bars') { <sy-hbars [rows]="bars()" key="s0" [say]="tick" [pickable]="o['look']" (pick)="open(o['rows'][$event].k)" /> }
      @case ('ring') { <div class="ring"><svg viewBox="0 0 100 100" role="img" [attr.aria-label]="title()">@for (p of parts(); track p.k) { <circle cx="50" cy="50" r="39" pathLength="100" [attr.stroke]="p.color" [attr.stroke-dasharray]="p.len + ' 100'" [attr.stroke-dashoffset]="-p.from" [class.dim]="over() !== null && over() !== p.k" (pointerenter)="over.set(p.k)" (pointerleave)="over.set(null)" /> }</svg><div class="mid"><b class="num">{{ mid().v }}</b><small>{{ mid().l }}</small></div>
          <ul>@for (p of parts(); track p.k) { <li [class.hit]="o['look'] && p.k !== rest" (click)="open(p.k)" (pointerenter)="over.set(p.k)" (pointerleave)="over.set(null)"><i [style.background]="p.color"></i><span class="cut">{{ p.name }}</span><b class="num">{{ p.v }}</b><small class="num">{{ p.pct }}%</small></li> }</ul></div> }
      @case ('grid') { <div class="grid-table"><table class="heat"><thead><tr><th>{{ byName() }}</th>@for (t of o['then']; track t) { <th class="c">{{ nameThen(t) }}</th> }<th class="r">Total</th></tr></thead><tbody>@for (r of o['rows']; track r.k) { <tr><td>{{ name(r, true) }}</td>@for (t of o['then']; track t; let i = $index) { @let v = r['v' + i]; <td class="c num" [class.hit]="o['look'] && v && t !== rest && r.k !== rest" [class.hot]="heat(v) > .7" [style.--p]="heat(v)" (click)="v && open(r.k, t)">{{ v ? tick(v) : '' }}</td> }<td class="r num"><b>{{ val(o['sums'][0].kind, r.s0) }}</b></td></tr> }</tbody></table></div> }
      @case ('table') { <div class="grid-table"><table><thead><tr><th>{{ byName() }}</th>@for (s of o['sums']; track $index) { <th class="r">{{ s.label }}</th> }</tr></thead><tbody>@for (r of o['rows']; track r.k) { <tr [class.hit]="o['look'] && r.k !== rest" (click)="open(r.k)"><td><b>{{ name(r, true) }}</b></td>@for (s of o['sums']; track $index; let i = $index) { <td class="r num">{{ val(s.kind, r[key(i)]) }}@if (o['before']) { <small class="faint">{{ delta(s.kind, r[key(i)], r['b' + i]).brief }}</small> }</td> }</tr> }</tbody>
          <tfoot><tr><td>Total</td>@for (s of o['sums']; track $index; let i = $index) { <td class="r num">{{ val(s.kind, o['total'][key(i)]) }}</td> }</tr></tfoot></table></div> }
      @case ('rows') { <div class="grid-table"><table><thead><tr>@for (c of o['cols']; track $index) { <th [class.r]="right(c.kind)">{{ c.label }}</th> }</tr></thead><tbody>@for (r of o['rows']; track $index) { <tr>@for (c of o['cols']; track $index; let i = $index) { @let v = r['c' + i]; <td [class.r]="right(c.kind)" [class.num]="c.kind !== 'text'" [title]="c.kind === 'text' ? (v ?? '') : ''"><span class="cell">{{ v === null || v === '' ? '' : val(c.kind, v) }}</span></td> }</tr> }</tbody></table></div> }
    } }
    @if (more(); as m) { <p class="more">{{ m }}</p> }`,
  styles: `:host{display:block;min-width:0}.nums{display:flex;flex-wrap:wrap;gap:10px 34px}.n{text-align:left;display:grid;align-content:start;gap:2px;justify-items:start;padding:0;min-width:120px;cursor:pointer}.n:disabled{cursor:default;opacity:1;color:inherit}.n>span:first-child{color:var(--ink-2);font-size:13.500px}.n b{font-size:27px;font-weight:640;line-height:1.2;letter-spacing:-.01em}.one .n{width:100%}.one b{font-size:36px}.n:not(:disabled):hover b{color:var(--accent)}.n small{color:var(--ink-2);font-size:13px;display:flex;gap:4px;align-items:center}.goal{width:100%;max-width:240px;height:8px;border-radius:4px;background:var(--sunk);overflow:hidden;margin-top:7px}.goal i{display:block;height:100%;background:var(--s1);border-radius:4px}
    .none{display:grid;place-items:center;color:var(--ink-3)}.ring{display:grid;grid-template-columns:150px 1fr;gap:20px;align-items:center;position:relative;container-type:inline-size}.ring svg{width:150px;rotate:-90deg}circle{fill:none;stroke-width:15;transition:opacity .15s}circle.dim{opacity:.35}.mid{position:absolute;width:150px;left:0;text-align:center;pointer-events:none;line-height:1.2}.mid b{font-size:20px;font-weight:640;display:block}.mid small{font-size:11.500px;color:var(--ink-2);display:block;max-width:92px;margin:auto}.ring ul{display:grid;gap:3px;min-width:0}.ring li{display:grid;grid-template-columns:10px 1fr auto 44px;gap:8px;align-items:center;font-size:13.500px;padding:3px 6px;border-radius:6px}.ring li i{width:10px;height:10px;border-radius:3px}.ring li b{font-weight:600}.ring li small{color:var(--ink-3);text-align:right}
    .hit{cursor:pointer}li.hit:hover,tr.hit:hover{background:var(--sunk)}td small{display:block;font-size:12px}td b{font-weight:580}tfoot td{font-weight:640;border-top:1px solid var(--edge)}.heat td.c{text-align:center;background:color-mix(in oklab,var(--s1) calc(var(--p)*88%),transparent);min-width:46px;font-size:13px;border:1px solid var(--surface)}.heat th.c{text-align:center}.heat td.hot{color:#fff}.heat td.hit:hover{outline:2px solid var(--ink);outline-offset:-2px}.cell{display:block;max-width:300px;overflow:hidden;text-overflow:ellipsis}.more{color:var(--ink-3);font-size:13px;margin-top:10px}.note{margin-bottom:12px}
    @container (max-width:330px){.ring ul{grid-column:1/-1}}@media(max-width:560px){.ring{grid-template-columns:1fr;justify-items:center}.ring ul{width:100%}.mid{left:auto;top:52px}}`,
})
export class RepView {
  out = input.required<Row>(); height = input(240); title = input('Report'); small = input(false); look = output<Look>(); rest = REST; min = Math.min; over = signal<string | null>(null);
  key = (i: number) => 's' + i;
  cur = computed(() => this.out()['currency'] ?? ''); private kind = computed(() => this.out()['sums']?.[0]?.kind ?? 'num');
  val = (kind: string, v: any) => value(kind, v, this.cur()); tick = (n: number) => value(this.kind(), n, this.cur(), true);
  name = (r: Row, long: boolean) => stepName(this.out()['step'], r['k'], long); nameThen = (t: string) => stepName(this.out()['then_step'], t, false);
  byName = computed(() => { const o = this.out(); return o['step'] ? (STEPS.find((x) => x[0] === o['step'])?.[1] ?? '') : o['by'].label; });
  right = (k: string) => ['num', 'money', 'secs', 'ms', 'pct'].includes(k);
  share = (a: number, b: number) => Math.round((a / b) * 100);
  bars = computed<Row[]>(() => this.out()['rows'].map((r: Row) => ({ ...r, name: this.name(r, true), ...(r['k'] === REST ? { color: 'var(--s0)' } : {}) })));
  series = computed(() => { const o = this.out(), c = (i: number) => `var(--s${(i % 5) + 1})`; if (o['then']?.length) return o['then'].map((t: string, i: number) => ({ key: 'v' + i, label: stepName(o['then_step'], t), color: t === REST ? 'var(--s0)' : c(i) }));
    const l = (o['show'] === 'columns' ? o['sums'].slice(0, 1) : o['sums'].filter((s: Row) => s['kind'] === o['sums'][0].kind).slice(0, 5)).map((s: Row, i: number) => ({ key: 's' + o['sums'].indexOf(s), label: s['label'], color: c(i) }));
    return o['before'] && o['show'] === 'line' && l.length === 1 ? [...l, { key: 'b0', label: 'Before', color: 'var(--s0)' }] : l; });
  parts = computed(() => { const o = this.out(), l: Row[] = o['rows'].filter((r: Row) => +r['s0'] > 0), all = l.reduce((a, r) => a + +r['s0'], 0) || 1; let from = 0; return l.map((r, i) => { const p = (+r['s0'] / all) * 100, x = { k: r['k'], name: this.name(r, true), color: r['k'] === REST ? 'var(--s0)' : `var(--s${(i % 5) + 1})`, from, len: Math.max(p - (l.length > 1 ? 0.8 : 0), 0.3), pct: Math.round(p), v: this.val(this.kind(), r['s0']) }; from += p; return x; }); });
  mid = computed(() => { const p = this.parts().find((x) => x.k === this.over()); return p ? { v: p.pct + '%', l: p.name } : { v: this.tick(this.out()['total'].s0), l: this.out()['sums'][0].label }; });
  private top = computed(() => Math.max(1e-9, ...this.out()['rows'].flatMap((r: Row) => (this.out()['then'] ?? []).map((_: string, i: number) => +r['v' + i] || 0))));
  heat = (v: any) => Math.max(0, (+v || 0) / this.top());
  more = computed(() => { const o = this.out(); if (o['show'] === 'rows') { const n = o['count'] - o['rows'].length; return n > 0 ? `The first ${o['rows'].length} of ${money(o['count'])}. The file has all of them, up to 20,000.` : ''; } return o['more'] && !o['rows'].some((r: Row) => r['k'] === REST) && o['by']?.kind !== 'ts' ? `${o['more']} more ${o['more'] === 1 ? 'name is' : 'names are'} not shown.` : ''; });
  delta(kind: string, a: any, b: any): { up: number; text: string; brief: string } {
    const x = +(a ?? 0), y = +(b ?? 0), up = Math.sign(+(x - y).toFixed(4)); if (a == null || b == null) return { up: 0, text: 'Nothing before', brief: '' }; if (!up) return { up, text: 'As before', brief: 'as before' };
    if (kind === 'pct') { const d = (up > 0 ? '+' : '−') + Math.abs(x - y).toFixed(1); return { up, text: `${d} points, was ${this.val(kind, y)}`, brief: d + ' points' }; }
    if (!y) return { up: 0, text: 'Nothing before', brief: 'new' }; const p = (up > 0 ? '+' : '−') + Math.abs(Math.round(((x - y) / Math.abs(y)) * 100)) + '%'; return { up, text: `${p}, was ${this.val(kind, y)}`, brief: p };
  }
  open(by: string | null, then: string | null = null, title = '') { const o = this.out(); if (!o['look'] || by === REST || then === REST) return; this.look.emit({ by, then, title: title || [stepName(o['step'], by ?? ''), ...(then !== null ? [stepName(o['then_step'], then)] : [])].join(', ') }); }
}

/** The records behind one number. */
@Component({
  selector: 'sy-rep-look', imports: [...KIT, RepView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="look().title" [width]="980" (close)="close.emit()">@if (out(); as o) { <p class="muted" style="margin-bottom:12px">{{ o['count'] | money }} {{ o['count'] === 1 ? 'record' : 'records' }}, {{ dates(o) }}</p><sy-rep-view [out]="o" /> } @else { <div class="skeleton" style="height:300px"></div> }</sy-drawer>`,
})
export class RepLook {
  private api = inject(Api); private ui = inject(Ui); look = input.required<Look>(); report = input<number | null>(null); def = input<Def | null>(null); span = input<Span>({ period: '', from: '', to: '' }); close = output(); out = signal<Row | null>(null); dates = dates;
  constructor() { effect(() => { const l = this.look(); untracked(() => { const b = { look: { by: l.by, then: l.then }, ...this.span() }; this.api.post(this.report() ? `/own-reports/${this.report()}/look` : '/report-run', this.report() ? b : { ...b, def: this.def() }).then((o) => this.out.set(o), (e) => { this.ui.err(e); this.close.emit(); }); }); }); }
}

/** A saved report as a panel that loads itself. */
@Component({
  selector: 'sy-rep-panel', imports: [...KIT, RepView, RepLook], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="panel"><header><h2 class="cut" [title]="rep()['about'] || rep()['name']">{{ rep()['name'] }}</h2><small class="faint">{{ periodName(span().period || rep()['period']) }}</small><span class="grow"></span><ng-content /></header>
    <div class="pad">@if (error()) { <p class="faint">{{ error() }}</p> } @else if (out(); as o) { <sy-rep-view [out]="o" [small]="true" [height]="220" [title]="rep()['name']" (look)="look.set($event)" /> } @else { <div class="skeleton" style="height:180px"></div> }</div></section>
    @if (look(); as l) { <sy-rep-look [look]="l" [report]="rep()['id']" [span]="span()" (close)="look.set(null)" /> }`,
  styles: `:host{display:block;min-width:0}.panel{height:100%;display:flex;flex-direction:column}header h2{min-width:0}header small{white-space:nowrap}.pad{flex:1;min-width:0}`,
})
export class RepPanel {
  private api = inject(Api); rep = input.required<Row>(); span = input<Span>({ period: '', from: '', to: '' }); again = input(0); out = signal<Row | null>(null); error = signal(''); look = signal<Look | null>(null); periodName = periodName; private n = 0;
  constructor() { effect(() => { const r = this.rep()['id'], q = spanQuery(this.span()); this.again(); untracked(() => { const n = ++this.n; this.api.get(`/own-reports/${r}/data${q ? '?' + q : ''}`).then((o) => { if (n === this.n) { this.out.set(o); this.error.set(''); } }, (e) => n === this.n && this.error.set(e.message || 'This report could not be loaded.')); }); }); }
}

/** Name, words about it, and who sees it. Used for reports and dashboards. */
@Component({
  selector: 'sy-rep-share', imports: [...KIT], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="title()" [width]="520" [mid]="true" (close)="close.emit()"><div class="stack"><label class="field"><span class="label">Name</span><input class="in" [(ngModel)]="v()['name']" maxlength="100" placeholder="Calls of my team"></label><label class="field"><span class="label">About</span><textarea class="in" rows="2" [(ngModel)]="v()['about']" maxlength="500" placeholder="What it is good for"></textarea></label>
      <fieldset><legend class="label">Who sees it</legend>@for (o of who; track o[0]) { <label class="opt"><input type="radio" name="shared" [value]="o[0]" [ngModel]="shared()" (ngModelChange)="shared.set($event)"><span><b>{{ o[1] }}</b><small>{{ o[2] }}</small></span></label> }</fieldset>
      @if (shared() === 'roles') { <div class="roles">@for (r of roles(); track r['id']) { <label class="row"><input type="checkbox" [checked]="has(r['id'])" (change)="flip(r['id'])">{{ r['name'] }}</label> }</div> }</div>
    <div foot class="row"><button class="btn" (click)="close.emit()">Cancel</button><button class="btn main" [disabled]="busy()" (click)="ok()">Save</button></div></sy-drawer>`,
  styles: `fieldset{border:0;padding:0;display:grid;gap:6px}legend{margin-bottom:6px}.opt{display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid var(--line);border-radius:8px;cursor:pointer}.opt:has(:checked){border-color:var(--accent);background:var(--accent-soft)}.opt input{margin-top:4px}.opt b{font-weight:580;display:block}.opt small{color:var(--ink-3)}.roles{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}`,
})
export class RepShare {
  private api = inject(Api); title = input('Save'); start = input.required<Row>(); busy = input(false); close = output(); saved = output<Row>(); v = signal<Row>({}); shared = signal('me'); chosen = signal<number[]>([]); roles = signal<Row[]>([]);
  who = [['me', 'Only me', 'Nobody else finds it.'], ['roles', 'Some roles', 'For example only supervisors.'], ['everyone', 'Everyone who may see reports', 'It appears in their list.']];
  constructor() { effect(() => { const s = this.start(); untracked(() => { this.v.set({ name: s['name'] ?? '', about: s['about'] ?? '' }); this.shared.set(s['shared'] ?? 'me'); this.chosen.set(s['roles'] ?? []); }); }); this.api.get('/report-roles').then((r) => this.roles.set(r.rows), () => 0); }
  has = (id: number) => this.chosen().includes(id); flip(id: number) { this.chosen.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); }
  ok() { this.saved.emit({ ...this.v(), shared: this.shared(), roles: this.shared() === 'roles' ? this.chosen() : [] }); }
}

/** Takes a report as a file. */
export async function repFile(api: Api, ui: Ui, body: Row, name: string) {
  const b = await ui.run(api.bytes('/report-files', body)); if (!b) return;
  const u = URL.createObjectURL(b); Object.assign(document.createElement('a'), { href: u, download: name.replace(/[^\p{L}\p{N} _.-]+/gu, ' ').trim() + '.' + body['as'] }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
}
@Component({
  selector: 'sy-rep-file', imports: [...KIT], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button class="btn" (click)="take('xlsx')"><sy-icon name="download" [size]="16" />Excel</button><button class="btn" (click)="take('csv')"><sy-icon name="download" [size]="16" />CSV</button>`, styles: `:host{display:inline-flex;gap:8px}`,
})
export class RepFile { private api = inject(Api); private ui = inject(Ui); what = input.required<Row>(); name = input('Report'); take(as: string) { repFile(this.api, this.ui, { ...this.what(), name: this.name(), as }, this.name()); } }
export const REPKIT = [Period, RepView, RepLook, RepPanel, RepShare, RepFile];
