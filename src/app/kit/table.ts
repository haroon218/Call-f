import { ChangeDetectionStrategy, Component, DestroyRef, TemplateRef, computed, contentChild, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Api, Field } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { clock, PIPES, Row, ago, day, money, tone, words } from '../core/util';
import { Pick } from './basic';
import { Record_ } from './record';
import { Tel } from './tel';

/** A searchable, sortable list of one resource, with the add and edit form. */
@Component({
  selector: 'sy-table', imports: [Icon, Record_, Pick, Tel, NgTemplateOutlet, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = def();
    @if (d) {
    <section class="panel">
      <header class="tbar">
        @if (heading()) { <h2>{{ heading() === true ? d.label : heading() }}</h2> }
        @if (d.search?.length) { <label class="find"><sy-icon name="search" [size]="16" /><input class="in" type="search" [attr.aria-label]="'Search ' + d.label" [placeholder]="'Search ' + low(d.label)" #s (input)="type(s.value)"></label> }
        @for (f of filters(); track f.name) {
          @if (f.kind === 'ref') { <sy-pick class="flt" [ref]="f.ref!" [placeholder]="f.label" [label]="f.label" (valueChange)="filter(f.name, $event)" /> }
          @else { <select class="in flt" [attr.aria-label]="f.label" #v (change)="filter(f.name, v.value)"><option value="">{{ f.label }}: all</option>@for (o of f.enum; track o) { <option [value]="o">{{ o | words }}</option> }</select> }
        }
        <span class="grow"></span>
        <ng-content select="[tools]" />
        @if (canAdd()) { <button class="btn main" (click)="add()"><sy-icon name="plus" [size]="16" />Add {{ d.one }}</button> }
      </header>
      @if (rows(); as rs) {
        @if (!rs.length) {
          <div class="empty"><h3>{{ filtered() ? 'Nothing matches' : 'No ' + d.one + ' yet' }}</h3><p>{{ filtered() ? 'Change the search or the filters.' : d.empty }}</p>@if (canAdd() && !filtered()) { <button class="btn main" (click)="add()">Add {{ d.one }}</button> }</div>
        } @else {
          <div class="grid-table"><table>
            <thead><tr>@for (f of cols(); track f.name) { <th [class.r]="isNum(f)" [attr.aria-sort]="sort() === f.name ? 'ascending' : sort() === '-' + f.name ? 'descending' : null"><button (click)="order(f.name)">{{ f.label }}@if (sort().replace('-', '') === f.name) { <sy-icon [name]="sort()[0] === '-' ? 'down' : 'up'" [size]="13" /> }</button></th> }@if (actions()) { <th></th> }</tr></thead>
            <tbody>@for (r of rs; track r['id']) {
              <tr class="go" tabindex="0" (click)="open(r)" (keydown.enter)="open(r)">
                @for (f of cols(); track f.name; let first = $first) {
                  <td [class.r]="isNum(f)" [class.num]="isNum(f)"><div class="cut">
                    @let v = r[f.name];
                    @if (f.kind === 'bool') { <span class="tag" [class.free]="v">{{ v ? 'Yes' : 'No' }}</span> }
                    @else if (isState(f)) { @if (v) { <span [class]="'tag ' + tone(v)">{{ v.toString().toLowerCase() | words }}</span> } }
                    @else if (f.kind === 'tags') { @for (t of (v || []).slice(0, 3); track t) { <span class="tag">{{ t }}</span>&ngsp; } @if (v?.length > 3) { <span class="faint">+{{ v.length - 3 }}</span> } }
                    @else if (v && f.name === 'phone' && res() !== 'dnc') { @if (first) { <b><sy-tel [n]="v" /></b> } @else { <sy-tel [n]="v" [who]="r['name'] || r['customer_name'] || ''" /> } }
                    @else if (f.name === 'contact_id' && r['contact_phone']) { <span class="who">{{ cell(f, r) }}<sy-tel icon [n]="r['contact_phone']" [who]="cell(f, r)" /></span> }
                    @else if (first) { <b>{{ cell(f, r) }}</b> } @else { {{ cell(f, r) }} }
                  </div></td>
                }
                @if (actions(); as a) { <td class="r act" (click)="$event.stopPropagation()"><ng-container *ngTemplateOutlet="a; context: { $implicit: r }" /></td> }
              </tr> }
            </tbody></table></div>
          @if (total() > size()) { <footer><span class="faint">{{ (page() - 1) * size() + 1 }} to {{ min(page() * size(), total()) }} of {{ total() | money }}</span><button class="btn small" [disabled]="page() === 1" (click)="page.set(page() - 1)">Previous</button><button class="btn small" [disabled]="page() * size() >= total()" (click)="page.set(page() + 1)">Next</button></footer> }
        }
      } @else { <div class="pad stack">@for (n of [1,2,3,4,5,6]; track n) { <div class="skeleton" style="height:22px"></div> }</div> }
    </section>
    @if (form(); as f) { <sy-record [res]="res()" [id]="f.id" [preset]="fixed()" [hide]="hide()" (close)="form.set(null)" (saved)="load(); changed.emit($event)" /> }
    }`,
  styles: `.who{display:inline-flex;align-items:center;gap:4px}.who sy-tel{margin:-5px 0}
    .tbar { flex-wrap: wrap; } .tbar h2 { margin-right: 6px; } .find { position: relative; width: 250px; } .find sy-icon { position: absolute; left: 10px; top: 10px; color: var(--ink-3); } .find .in { padding-left: 33px; } .flt { width: 158px; }
    th button { font-weight: inherit; display: inline-flex; gap: 4px; align-items: center; color: inherit; } td { max-width: 260px; } b { font-weight: 580; } .act { white-space: nowrap; }
    footer { display: flex; gap: 8px; align-items: center; padding: 10px 14px; border-top: 1px solid var(--line); } footer span { margin-right: auto; }`,
})
export class Table {
  private api = inject(Api); private ui = inject(Ui);
  res = input.required<string>();
  fixed = input<Row>({});
  hide = input<string[]>([]);
  extra = input<Row>({}); // more filters, set by the page
  heading = input<string | boolean>('');
  size = input(50);
  noAdd = input(false);
  start = input('');
  live = input('');
  custom = input(false); // the page opens rows by itself
  opened = output<Row>();
  changed = output<Row>();
  actions = contentChild<TemplateRef<any>>('actions');
  def = computed(() => this.api.def(this.res()));
  rows = signal<Row[] | null>(null);
  total = signal(0);
  page = signal(1);
  sort = signal('');
  q = signal('');
  flt = signal<Row>({});
  form = signal<{ id: number | null } | null>(null);
  filtered = computed(() => !!this.q() || Object.values(this.flt()).some((v) => v));
  cols = computed(() => this.def()!.fields.filter((f) => f.list && !this.hide().includes(f.name) && !(f.name in this.fixed())));
  filters = computed(() => this.cols().filter((f) => (f.kind === 'enum' && f.enum!.length > 1) || (f.kind === 'ref' && ['queues', 'users', 'meta_accounts', 'stores'].includes(f.ref!))).slice(0, 3));
  canAdd = computed(() => !this.noAdd() && this.api.editable(this.res()) && !this.def()!.no_create);
  tone = tone; min = Math.min;
  private n = 0; private t: any;
  constructor() {
    const ref = inject(DestroyRef), live = inject(Live);
    effect(() => { this.sort(); this.page(); this.q(); this.flt(); this.fixed(); this.extra(); this.res(); untracked(() => this.load()); });
    effect(() => { const l = this.live(); if (l) untracked(() => live.on(l, () => { clearTimeout(this.t); this.t = setTimeout(() => this.load(), 400); }, ref)); });
  }
  isNum = (f: Field) => ['num', 'int'].includes(f.kind);
  isState = (f: Field) => f.kind === 'enum' || ['status', 'result', 'effective_status', 'mode'].includes(f.name);
  low = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.toLowerCase());
  cell(f: Field, r: Row): string {
    const v = r[f.name];
    if (v === null || v === undefined || v === '') return '';
    if (f.name === 'action' || f.name === 'entity') return words(v);
    switch (f.kind) { case 'ref': return r[f.name + '_label'] ?? ''; case 'ts': return ago(v); case 'date': return day(v); case 'num': return f.name === 'seconds' ? clock(v) : money(v, r['currency'] && ['amount', 'price', 'daily_budget', 'price_month'].includes(f.name) ? r['currency'] : ''); case 'json': return Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? Object.entries(v).map(([k, x]) => words(k) + ': ' + (Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : String(v); case 'time': return String(v).slice(0, 5); }
    return String(v);
  }
  type(v: string) { clearTimeout(this.t); this.t = setTimeout(() => { this.page.set(1); this.q.set(v); }, 220); }
  filter(k: string, v: any) { this.page.set(1); this.flt.update((f) => ({ ...f, [k]: v })); }
  order(k: string) { this.sort.set(this.sort() === k ? '-' + k : this.sort() === '-' + k ? '' : k); }
  add() { this.form.set({ id: null }); }
  open(r: Row) { if (this.custom()) this.opened.emit(r); else this.form.set({ id: r['id'] }); }
  async load() {
    const p = new URLSearchParams({ page: String(this.page()), size: String(this.size()) }), n = ++this.n;
    if (this.q()) p.set('q', this.q());
    if (this.sort() || this.start()) p.set('sort', this.sort() || this.start());
    for (const [k, v] of Object.entries({ ...this.fixed(), ...this.extra(), ...this.flt() })) if (v !== '' && v !== null && v !== undefined) p.set('f.' + k, String(v));
    try { const r = await this.api.get(`/r/${this.res()}?${p}`); if (n === this.n) { this.rows.set(r.rows); this.total.set(r.total); } } catch (e) { this.ui.err(e); if (!this.rows()) this.rows.set([]); }
  }
}
