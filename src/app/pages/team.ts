import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-team', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Team and roles</h1><p>{{ about[tab()] }}</p></div></div>
      <div class="tabs">@for (t of tabs; track t[0]) { <button [class.on]="tab() === t[0]" (click)="tab.set(t[0])">{{ t[1] }}</button> }</div>
      @switch (tab()) {
        @case ('people') { <sy-table res="users" start="name" /> } @case ('shifts') { <sy-table res="shifts" start="-starts_at" /> } @case ('targets') { <sy-table res="targets" /> }
        @case ('roles') { <div class="cols"><section class="panel list">@for (r of roles(); track r['id']) { <button [class.on]="cur()?.['id'] === r['id']" (click)="choose(r)"><b>{{ r['name'] }}</b><small>{{ r['people'] }} {{ r['people'] === 1 ? 'person' : 'people' }}</small></button> }@if (edit) { <button class="new" (click)="fresh()"><sy-icon name="plus" [size]="15" />New role</button> }</section>
          @if (cur(); as r) { <section class="panel pad stack"><div class="two"><label class="field"><span>Name</span><input class="in" [ngModel]="r['name']" (ngModelChange)="set({ name: $event })" [disabled]="locked()"></label><label class="field"><span>Description</span><input class="in" [ngModel]="r['description']" (ngModelChange)="set({ description: $event })" [disabled]="locked()"></label></div>
            @if (r['id'] === 1 || locked()) { @if (r['is_system'] && r['name'] === 'Administrator') { <p class="note">Administrators can always do everything. This keeps you from locking yourself out.</p> } }
            <div class="seg"><button [class.on]="view() === 'p'" (click)="view.set('p')">What they may do</button><button [class.on]="view() === 's'" (click)="view.set('s')">Their sidebar</button></div>
            @if (view() === 'p') { <div class="mods">@for (m of mods(); track m['key']) { <fieldset [disabled]="locked()"><legend><label class="row"><input type="checkbox" [checked]="all(m)" [indeterminate]="some(m) && !all(m)" (change)="flipAll(m)"><b>{{ m['label'] }}</b></label></legend>@for (p of m['perms']; track p.key) { <label class="row"><input type="checkbox" [checked]="has(p.key)" (change)="flip(p.key)">{{ p.label }}</label> }</fieldset> }</div> }
            @else { <p class="muted">Choose what this role sees, and in which order. Pages without the permission are never shown.</p><div class="side"><ul>@for (i of items(); track i['key']; let n = $index) { <li [class.no]="hidden(i['key'])" [class.lack]="lacks(i)"><sy-icon [name]="i['icon']" [size]="17" /><span class="grow">{{ i['label'] }}@if (lacks(i)) { <small>No permission</small> }</span><button class="icon" [disabled]="locked() || !n" (click)="move(n, -1)" [attr.aria-label]="'Move ' + i['label'] + ' up'"><sy-icon name="up" [size]="15" /></button><button class="icon" [disabled]="locked() || n === items().length - 1" (click)="move(n, 1)" [attr.aria-label]="'Move ' + i['label'] + ' down'"><sy-icon name="down" [size]="15" /></button><label class="row"><input type="checkbox" [checked]="!hidden(i['key'])" [disabled]="locked()" (change)="hide(i['key'])"> Show</label></li> }</ul></div> }
            @if (!locked()) { <div class="row end">@if (r['id'] && !r['is_system']) { <button class="btn quiet danger" style="margin-right:auto" (click)="drop(r)">Delete role</button> }<button class="btn main" [disabled]="!dirty()" (click)="save()">Save role</button></div> }</section> }</div> }
      }</div>`,
  styles: `.tabs{margin-bottom:16px}.cols{display:grid;grid-template-columns:230px 1fr;gap:16px;align-items:start}.list{padding:6px;display:grid}.list button{display:grid;text-align:left;padding:9px 12px;border-radius:9px}.list button:hover{background:var(--sunk)}.list .on{background:var(--accent-soft)}small{color:var(--ink-3);display:block}.list .new{display:flex;gap:8px;align-items:center;color:var(--accent);font-weight:560}.two{display:grid;grid-template-columns:1fr 2fr;gap:14px}.mods{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}fieldset{border:1px solid var(--line);border-radius:12px;padding:6px 14px 12px;margin:0}fieldset .row{padding:3px 0;align-items:flex-start}legend{padding:0 4px}.side{max-width:520px}li{display:flex;align-items:center;gap:10px;height:46px;border-bottom:1px solid var(--line)}.no span,.lack span{color:var(--ink-3)}.end{justify-content:flex-end}@media(max-width:800px){.cols,.two{grid-template-columns:1fr}}`,
})
export class Team {
  private api = inject(Api); private ui = inject(Ui); edit = this.api.can('roles.edit'); tab = signal('people'); view = signal('p'); tabs = [['people', 'People'], ...(this.edit ? [['roles', 'Roles']] : []), ['shifts', 'Shifts'], ['targets', 'Targets']];
  about: Row = { people: 'Everyone who can sign in.', roles: 'What each role may do and see.', shifts: 'Who works when.', targets: 'Goals that show up on the overview.' };
  roles = signal<Row[]>([]); cat = signal<Row>({}); cur = signal<Row | null>(null); dirty = signal(false);
  mods = computed<Row[]>(() => { const on: string[] = this.api.me()?.['company']?.modules ?? []; return (this.cat()['modules'] ?? []).filter((m: Row) => m['key'] === 'core' || on.includes(m['key'])); });
  locked = computed(() => !this.edit || (this.cur()?.['is_system'] && this.cur()?.['name'] === 'Administrator'));
  items = computed<Row[]>(() => { const ord: string[] = this.cur()?.['sidebar']?.order ?? [], i = (k: string) => (ord.indexOf(k) < 0 ? 99 : ord.indexOf(k)), mods = this.mods().map((m) => m['key']); return [...(this.cat()['menu'] ?? [])].filter((m: Row) => !m['module'] || mods.includes(m['module'])).sort((a: Row, b: Row) => i(a['key']) - i(b['key'])); });
  constructor() { if (this.edit) { this.load(); this.api.get('/platform/catalog').then((c) => this.cat.set(c)).catch(this.ui.err); } }
  async load(id?: number) { const r = await this.api.get('/r/roles?size=100&sort=id').catch(this.ui.err); if (!r) return; this.roles.set(r.rows); this.choose(r.rows.find((x: Row) => x['id'] === id) ?? r.rows[1] ?? r.rows[0]); }
  async choose(r: Row) { if (this.dirty() && !(await this.ui.confirm('Discard your changes?', 'The role is not saved yet.', 'Discard'))) return; this.cur.set(structuredClone(r)); this.dirty.set(false); }
  fresh() { this.cur.set({ name: '', description: '', permissions: [], sidebar: { order: [], hidden: [] } }); this.dirty.set(true); }
  set(x: Row) { this.cur.update((r) => ({ ...r, ...x })); this.dirty.set(true); }
  has = (k: string) => (this.cur()?.['permissions'] ?? []).includes(k); all = (m: Row) => m['perms'].every((p: Row) => this.has(p['key'])); some = (m: Row) => m['perms'].some((p: Row) => this.has(p['key']));
  flip(k: string) { const l: string[] = this.cur()!['permissions']; this.set({ permissions: l.includes(k) ? l.filter((x) => x !== k) : [...l, k] }); }
  flipAll(m: Row) { const ks = m['perms'].map((p: Row) => p['key']), l: string[] = this.cur()!['permissions'].filter((x: string) => !ks.includes(x)); this.set({ permissions: this.all(m) ? l : [...l, ...ks] }); }
  hidden = (k: string) => (this.cur()?.['sidebar']?.hidden ?? []).includes(k); lacks = (i: Row) => !!i['perm'] && !this.has(i['perm']);
  hide(k: string) { const s = this.cur()!['sidebar'] ?? {}, h: string[] = s.hidden ?? []; this.set({ sidebar: { ...s, hidden: h.includes(k) ? h.filter((x) => x !== k) : [...h, k] } }); }
  move(n: number, d: number) { const l = this.items().map((i) => i['key']); [l[n], l[n + d]] = [l[n + d], l[n]]; this.set({ sidebar: { ...this.cur()!['sidebar'], order: l } }); }
  async save() { const r = this.cur()!, b = { name: r['name'], description: r['description'], permissions: r['permissions'], sidebar: r['sidebar'] }; const out = await this.ui.run((r['id'] ? this.api.patch('/r/roles/' + r['id'], b) : this.api.post('/r/roles', b)).then((x) => x ?? {}), 'Saved. People with this role see it when they reload.'); if (out) { this.dirty.set(false); this.load(r['id'] ?? out.id); } }
  async drop(r: Row) { if (await this.ui.confirm('Delete the role ' + r['name'] + '?', 'Give its people another role first.', 'Delete')) if (await this.ui.run(this.api.del('/r/roles/' + r['id']).then(() => true), 'Deleted.')) { this.dirty.set(false); this.load(); } }
}
