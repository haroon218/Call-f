import { ChangeDetectionStrategy, Component, DestroyRef, TemplateRef, computed, contentChild, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api, Field } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { clock, PIPES, Row, ago, day, money, since, tone, words } from '../core/util';
import { Drawer, Pick } from './basic';
import { Record_, SAYS } from './record';
import { Cond, Filters } from './filters';
import { Tel } from './tel';
import { BULK, Bulk } from './bulk';
import { ListFiles } from './listimport';

/** A searchable, sortable list of one resource, with the add and edit form. */
@Component({
  selector: 'sy-table', imports: [Bulk, Icon, ListFiles, Drawer, Record_, Pick, Tel, Filters, FormsModule, NgTemplateOutlet, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = def();
    @if (d) {
    <section class="panel">
      <header class="tbar">
        @if (heading()) { <h2>{{ heading() === true ? d.label : heading() }}</h2> }
        @if (views().length) { <select class="in flt vw" aria-label="View" [ngModel]="view()?.['id'] ?? 0" (ngModelChange)="choose(+$event)"><option [value]="0">All {{ low(d.label) }}</option>@for (g of groups(); track g[0]) { <optgroup [label]="g[0]">@for (v of g[1]; track v['id']) { <option [value]="v['id']">{{ v['name'] }}</option> }</optgroup> }</select> }
        @if (d.search?.length) { <label class="find"><sy-icon name="search" [size]="16" /><input class="in" type="search" [attr.aria-label]="'Search ' + d.label" [placeholder]="'Search ' + low(d.label)" #s (input)="type(s.value)"></label> }
        @for (f of filters(); track f.name) {
          @if (f.kind === 'ref') { <sy-pick class="flt" [ref]="f.ref!" [placeholder]="f.label" [label]="f.label" (valueChange)="filter(f.name, $event)" /> }
          @else { <select class="in flt" [attr.aria-label]="f.label" #v (change)="filter(f.name, v.value)"><option value="">{{ f.label }}: all</option>@for (o of f.enum; track o) { <option [value]="o">{{ says(f, o) }}</option> }</select> }
        }
        @if (full()) { <button class="btn" [class.lit]="active()" [attr.aria-expanded]="panel()" (click)="panel.set(!panel()); panel() && !conds().length && begin()"><sy-icon name="filter" [size]="16" />Filter{{ active() ? ' (' + active() + ')' : '' }}</button><button class="btn quiet" aria-label="Choose columns" title="Choose columns" (click)="picking.set(true)"><sy-icon name="cols" [size]="16" /></button> }
        <span class="grow"></span>
        @if (full() && own) { <sy-list-files [res]="res()" [query]="query()" (imported)="load()" /> }
        <ng-content select="[tools]" />
        @if (canAdd()) { <button class="btn main" (click)="add()"><sy-icon name="plus" [size]="16" />Add {{ d.one }}</button> }
      </header>
      @if (panel()) { <div class="fbar"><sy-filters [res]="res()" [conds]="conds()" (condsChange)="page.set(1); conds.set($event)" />
        <div class="row wrap">@if (view(); as v) { @if (v['mine'] || boss) { <button class="btn small" (click)="keep(v)">Save changes to “{{ v['name'] }}”</button><button class="btn small quiet danger" (click)="forget(v)">Delete view</button> } }@if (own) { <button class="btn small" (click)="name.set(''); team.set(false); saving.set(true)"><sy-icon name="bookmark" [size]="15" />Save as a view</button> }@if (conds().length) { <button class="btn small quiet" (click)="choose(0)">Clear</button> }</div></div> }
      @if (picked().size || every()) { <sy-bulk [res]="res()" [ids]="chosenIds()" [all]="every()" [total]="total()" [query]="query()" [more]="whole() && total() > picked().size" (takeAll)="every.set(true)" (clear)="none()" (done)="load()" /> }
      @if (rows(); as rs) {
        @if (!rs.length) {
          <div class="empty"><h3>{{ filtered() ? 'Nothing matches' : 'No ' + d.one + ' yet' }}</h3><p>{{ filtered() ? 'Change the search or the filters.' : d.empty }}</p>@if (canAdd() && !filtered()) { <button class="btn main" (click)="add()">Add {{ d.one }}</button> }</div>
        } @else {
          <div class="grid-table"><table>
            <thead><tr>@if (bulk()) { <th class="ck"><input type="checkbox" aria-label="Choose all on this page" [checked]="whole() || every()" [indeterminate]="!whole() && !every() && !!picked().size" (change)="pickAll()"></th> }@for (f of cols(); track f.name) { <th [class.r]="isNum(f)" [attr.aria-sort]="sort() === f.name ? 'ascending' : sort() === '-' + f.name ? 'descending' : null"><button (click)="order(f.name)">{{ f.label }}@if (sort().replace('-', '') === f.name) { <sy-icon [name]="sort()[0] === '-' ? 'down' : 'up'" [size]="13" /> }</button></th> }@if (actions()) { <th></th> }</tr></thead>
            <tbody>@for (r of rs; track r['id']) {
              <tr class="go" tabindex="0" (click)="open(r)" (keydown.enter)="open(r)">
                @if (bulk()) { <td class="ck" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()"><input type="checkbox" [attr.aria-label]="'Choose ' + (r['name'] || r['title'] || r['subject'] || 'line ' + r['id'])" [checked]="every() || picked().has(r['id'])" (change)="pickOne(r['id'])"></td> }
                @for (f of cols(); track f.name; let first = $first) {
                  <td [class.r]="isNum(f)" [class.num]="isNum(f)"><div class="cut">
                    @let v = val(f, r);
                    @if (f.kind === 'bool') { <span class="tag" [class.free]="v">{{ v ? 'Yes' : 'No' }}</span> }
                    @else if (isState(f)) { @if (v && f.colors) { <span class="tag step"><i [style.background]="f.colors[v]"></i>{{ says(f, v) }}</span> } @else if (v) { <span [class]="'tag ' + tone(v)">{{ says(f, v) }}</span> } }
                    @else if (f.kind === 'ints' && f.ref) { {{ (r[f.name + '_names'] ?? []).slice(0, 3).join(', ') }}@if (v?.length > 3) { <span class="faint"> +{{ v.length - 3 }}</span> } }
                    @else if (f.kind === 'tags') { @for (t of (v || []).slice(0, 3); track t) { <span class="tag">{{ said(f, t) }}</span>&ngsp; } @if (v?.length > 3) { <span class="faint">+{{ v.length - 3 }}</span> } }
                    @else if (v && (f.own === 'link' || f.name === 'website')) { <a [href]="v.includes('://') ? v : 'https://' + v" target="_blank" rel="noopener noreferrer" (click)="$event.stopPropagation()">{{ v.replace('https://', '') }}</a> }
                    @else if (v && f.name === 'phone' && res() !== 'dnc') { @if (first) { <b><sy-tel [n]="v" /></b> } @else { <sy-tel [n]="v" [who]="r['name'] || r['customer_name'] || ''" /> } }
                    @else if (f.name === 'due_at' && v) { <span class="tag" [class.bad]="since(v) > 0" [class.ring]="since(v) <= 0 && since(v) > -3600">{{ since(v) > 0 ? 'Late' : ago(v) }}</span> }
                    @else if (f.name === 'subject' && r['unread']) { <b><i class="new" title="Not read yet"></i>{{ v }}</b> }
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
    @if (picking()) { <sy-drawer title="Columns" [width]="380" (close)="picking.set(false)"><p class="muted" style="margin-bottom:12px">What this list shows. Only you see the change, unless you save it as a view for the team.</p>
      @for (f of all(); track f.name) { <label class="row pc"><input type="checkbox" [checked]="shown(f.name)" (change)="flip(f.name)"><span>{{ f.label }}</span></label> }
      <ng-container foot><button class="btn" (click)="setCols(null)">Back to standard</button><button class="btn main" (click)="picking.set(false)">Done</button></ng-container></sy-drawer> }
    @if (saving()) { <sy-drawer title="Save as a view" [mid]="true" [width]="420" (close)="saving.set(false)"><form id="vw" class="stack" (ngSubmit)="keep(null)"><div><label class="label" for="vname">Name</label><input class="in" id="vname" name="n" maxlength="60" [ngModel]="name()" (ngModelChange)="name.set($event)"></div><label class="row"><input type="checkbox" name="t" [ngModel]="team()" (ngModelChange)="team.set($event)"><span>Everyone in the company can use it</span></label></form><ng-container foot><button class="btn" (click)="saving.set(false)">Cancel</button><button class="btn main" form="vw" [disabled]="!name().trim()">Save view</button></ng-container></sy-drawer> }
    @if (form(); as f) { <sy-record [res]="res()" [id]="f.id" [preset]="fixed()" [hide]="hide()" (close)="form.set(null)" (saved)="load(); changed.emit($event)" /> }
    }`,
  styles: `.tbar:empty{display:none}.step{gap:6px}.step i{width:8px;height:8px;border-radius:3px;flex:none}.new{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent);margin-right:7px}.ck{width:38px;padding-right:0!important}.ck input{display:block}.who{display:inline-flex;align-items:center;gap:4px}.who sy-tel{margin:-5px 0}
    .fbar { display: grid; gap: 12px; padding: 12px 14px; background: var(--sunk); border-bottom: 1px solid var(--line); } .lit { color: var(--accent); border-color: var(--accent); } .vw { font-weight: 580; } .pc { padding: 7px 0; border-bottom: 1px solid var(--line); }
    .tbar { flex-wrap: wrap; } .tbar h2 { margin-right: 6px; } .find { position: relative; width: 220px; } .find sy-icon { position: absolute; left: 10px; top: 10px; color: var(--ink-3); } .find .in { padding-left: 33px; } .flt { width: 146px; }
    th button { font-weight: inherit; display: inline-flex; gap: 4px; align-items: center; color: inherit; } td { max-width: 260px; } b { font-weight: 580; } .act { white-space: nowrap; }
    footer { display: flex; gap: 8px; align-items: center; padding: 10px 14px; border-top: 1px solid var(--line); } footer span { margin-right: auto; }`,
})
export class Table {
  since = since; ago = ago;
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
  filtered = computed(() => !!this.q() || !!this.active() || Object.values(this.flt()).some((v) => v));
  conds = signal<Cond[]>([]); panel = signal(false); picking = signal(false); saving = signal(false); name = signal(''); team = signal(false); chosen = signal<string[] | null>(null); views = signal<Row[]>([]); view = signal<Row | null>(null);
  /** A page that is this list can be filtered and saved as a view. A small list inside another page cannot. */
  full = computed(() => !this.heading() && !Object.keys(this.fixed()).length && !!this.def()?.search?.length);
  own = !!this.api.company(); boss = this.api.can('settings.edit');
  active = computed(() => this.conds().filter((c) => ['set', 'empty', 'not', 'is'].includes(c.o) || (c.v != null && c.v !== '' && c.v.length !== 0)).length);
  groups = computed<[string, Row[]][]>(() => ([['My views', this.views().filter((v) => v['mine'])], ['From your team', this.views().filter((v) => !v['mine'])]] as [string, Row[]][]).filter((g) => g[1].length));
  all = computed(() => this.api.columns(this.res()).filter((f) => !['json', 'secret', 'virtual', 'long', 'ints'].includes(f.kind) && f.name !== 'position' && !(f.name === 'org_id' && this.res() === 'contacts') && !this.hide().includes(f.name) && !(f.name in this.fixed())));
  cols = computed(() => { const c = this.chosen(), all = this.api.columns(this.res()).filter((f) => !this.hide().includes(f.name) && !(f.name in this.fixed())); return c?.length ? all.filter((f) => c.includes(f.name)) : all.filter((f) => f.list); });
  shown = (n: string) => this.cols().some((f) => f.name === n);
  filters = computed(() => this.cols().filter((f) => (f.kind === 'enum' && f.enum!.length > 1) || (f.kind === 'ref' && ['queues', 'users', 'meta_accounts', 'stores'].includes(f.ref!))).slice(0, this.full() ? 2 : 3));
  canAdd = computed(() => !this.noAdd() && this.api.editable(this.res()) && !this.def()!.no_create);
  tone = tone; min = Math.min;
  /** Lines that are chosen, to change them together. */
  bulk = computed(() => this.full() && (BULK.includes(this.res()) || this.res().startsWith('x_')) && this.api.editable(this.res())); picked = signal<Set<number>>(new Set()); every = signal(false); query = signal('');
  chosenIds = computed(() => [...this.picked()]); whole = computed(() => !!this.rows()?.length && this.rows()!.every((r) => this.picked().has(r['id'])));
  none() { this.picked.set(new Set()); this.every.set(false); }
  pickOne(id: number) { const s = this.every() ? new Set(this.rows()!.map((r) => r['id'])) : new Set(this.picked()); if (s.has(id)) s.delete(id); else s.add(id); this.every.set(false); this.picked.set(s); }
  pickAll() { if (this.every()) return this.none(); const s = new Set(this.picked()), on = this.whole(); for (const r of this.rows() ?? []) if (on) s.delete(r['id']); else s.add(r['id']); this.picked.set(s); }
  private n = 0; private t: any;
  constructor() {
    const ref = inject(DestroyRef), live = inject(Live);
    effect(() => { const r = this.res(), on = this.full(); untracked(() => { this.conds.set([]); this.view.set(null); this.views.set([]); this.panel.set(false); this.chosen.set(on ? JSON.parse(localStorage.getItem('sy.cols.' + r) ?? 'null') : null); if (on && this.own) this.api.get('/views/' + r).then((v) => r === this.res() && this.views.set(v), () => 0); }); });
    effect(() => { this.sort(); this.page(); this.q(); this.conds(); this.flt(); this.fixed(); this.extra(); this.res(); untracked(() => this.load()); });
    effect(() => { this.q(); this.conds(); this.flt(); this.extra(); this.res(); untracked(() => this.none()); });
    let live_: any; // a timer of its own: news must not take back what somebody is typing
    const soon = () => { live_ ??= setTimeout(() => { live_ = undefined; this.load(); }, 400); }; ref.onDestroy(() => { clearTimeout(this.t); clearTimeout(live_); }); live.on('changed', (e) => e['res'] === this.res() && soon(), ref);
    effect(() => { const l = this.live(); if (l) untracked(() => live.on(l, soon, ref)); });
  }
  isNum = (f: Field) => ['num', 'int'].includes(f.kind) && f.name !== 'call_id';
  said = (f: Field, v: any) => SAYS[this.res() + '.' + f.name]?.[v] ?? v;
  says = (f: Field, v: any) => f.names?.[v] ?? SAYS[this.res() + '.' + f.name]?.[v] ?? words(String(v).toLowerCase());
  val = (f: Field, r: Row) => (f.own ? r['custom']?.[f.name.slice(7)] : r[f.name]);
  isState = (f: Field) => !f.own && f.kind === 'enum' || ['status', 'result', 'effective_status', 'mode'].includes(f.name);
  low = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.toLowerCase());
  cell(f: Field, r: Row): string {
    const v = this.val(f, r);
    if (f.name === 'contact_id' && !v && (this.res() === 'visitors' || this.res() === 'carts')) return 'Unknown visitor';
    if (v === null || v === undefined || v === '') return '';
    if (f.name === 'mac') return v.toUpperCase().match(/../g).join(':');
    if (f.name === 'call_id') return r['contact'] || 'Call ' + v;
    if (f.name === 'action' || f.name === 'entity') return words(v);
    switch (f.kind) { case 'ref': return (f.own ? r['custom_labels']?.[f.name.slice(7)] : r[f.name + '_label']) ?? ''; case 'ts': return ago(v); case 'date': return day(v); case 'num': return f.name === 'seconds' ? clock(v) : money(v, r['currency'] && ['amount', 'price', 'daily_budget', 'price_month'].includes(f.name) ? r['currency'] : ''); case 'json': return Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? Object.entries(v).map(([k, x]) => words(k) + ': ' + (Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : String(v); case 'time': return String(v).slice(0, 5); }
    return String(v);
  }
  begin() { const f = this.cols()[0]?.name ?? 'id'; this.conds.set([{ f, o: 'has' }]); }
  setCols(c: string[] | null) { this.chosen.set(c); const k = 'sy.cols.' + this.res(); if (c) localStorage.setItem(k, JSON.stringify(c)); else localStorage.removeItem(k); }
  flip(n: string) { const c = this.cols().map((f) => f.name), l = c.includes(n) ? c.filter((x) => x !== n) : [...c, n]; if (l.length) this.setCols(l); }
  choose(id: number) { const v = this.views().find((x) => x['id'] === id) ?? null; this.view.set(v); this.page.set(1); this.conds.set(structuredClone(v?.['filters'] ?? [])); this.sort.set(v?.['sort'] ?? ''); this.chosen.set(v?.['columns']?.length ? v['columns'] : JSON.parse(localStorage.getItem('sy.cols.' + this.res()) ?? 'null')); if (!v) this.panel.set(false); }
  async keep(v: Row | null) {
    const b = { id: v?.['id'] ?? 0, name: v?.['name'] ?? this.name().trim(), shared: v?.['shared'] ?? this.team(), filters: this.conds(), columns: this.chosen() ?? [], sort: this.sort() };
    const r = await this.ui.run(this.api.post('/views/' + this.res(), b), 'View saved.'); if (!r) return;
    this.saving.set(false); this.views.set(await this.api.get('/views/' + this.res())); this.view.set(this.views().find((x) => x['id'] === r['id']) ?? null);
  }
  async forget(v: Row) { if (!(await this.ui.confirm(`Delete the view “${v['name']}”?`, 'The records in it stay.', 'Delete'))) return; if (await this.ui.run(this.api.del(`/views/${this.res()}/${v['id']}`).then(() => true), 'View deleted.')) { this.views.update((l) => l.filter((x) => x !== v)); this.choose(0); } }
  type(v: string) { clearTimeout(this.t); this.t = setTimeout(() => { this.page.set(1); this.q.set(v); }, 220); }
  filter(k: string, v: any) { this.page.set(1); this.flt.update((f) => ({ ...f, [k]: v })); }
  order(k: string) { this.sort.set(this.sort() === k ? '-' + k : this.sort() === '-' + k ? '' : k); }
  add() { this.form.set({ id: null }); }
  open(r: Row) { if (this.custom()) this.opened.emit(r); else this.form.set({ id: r['id'] }); }
  async load() {
    const p = new URLSearchParams({ page: String(this.page()), size: String(this.size()) }), n = ++this.n;
    if (this.q()) p.set('q', this.q());
    if (this.active()) p.set('w', JSON.stringify(this.conds()));
    if (this.sort() || this.start()) p.set('sort', this.sort() || this.start());
    for (const [k, v] of Object.entries({ ...this.fixed(), ...this.extra(), ...this.flt() })) if (v !== '' && v !== null && v !== undefined) p.set('f.' + k, String(v));
    const only = new URLSearchParams(p); only.delete('page'); only.delete('size'); only.delete('sort'); this.query.set(String(only));
    try { const r = await this.api.get(`/r/${this.res()}?${p}`); if (n === this.n) { this.rows.set(r.rows); this.total.set(r.total); } } catch (e) { this.ui.err(e); if (!this.rows()) this.rows.set([]); }
  }
}
