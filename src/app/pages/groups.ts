import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, words } from '../core/util';
import { KIT } from '../kit';

const HOW: Row = { all: 'All phones ring together', order: 'One phone after the other', random: 'One after the other, in a random order' };

@Component({
  selector: 'sy-groups', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Ring groups</h1><p>One number rings several people. Without waiting music and statistics; for those use a queue.</p></div>@if (edit) { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add ring group</button> }</div>
    <div class="cards">@for (g of rows(); track g['id']) { <article class="panel" [class.off]="!g['enabled']"><header><h2>{{ g['name'] }}</h2>@if (g['number']) { <span class="tag num">{{ g['number'] }}</span> }@if (!g['enabled']) { <span class="tag bad">Off</span> }</header>
      <ol>@for (m of of(g); track m['id']) { <li>@if (g['strategy'] !== 'all') { <i class="num">{{ $index + 1 }}</i> }<span class="face">{{ m['extension_id_label'] | initials }}</span><b class="grow cut">{{ m['extension_id_label'] }}</b>@if (edit) { @if (g['strategy'] === 'order' && $index) { <button class="icon" (click)="up(g, $index)" aria-label="Earlier"><sy-icon name="up" [size]="15" /></button> }<button class="icon" (click)="drop(m)" aria-label="Remove"><sy-icon name="x" [size]="15" /></button> }</li> } @empty { <li class="faint">No phone rings yet.</li> }</ol>
      @if (edit) { <div class="add"><sy-pick ref="extensions" placeholder="Add a phone" label="Add a phone" [(value)]="pick" (chosen)="add(g, $event)" /></div> }
      <footer><span>{{ how[g['strategy']] }}, {{ g['ring_seconds'] }} s</span><span>{{ g['else_type'] ? 'Then on to ' + (g['else_number'] || (g['else_type'] === 'ai' ? 'an AI agent' : 'a ' + low(g['else_type']))) : 'Then the caller hears that nobody is there' }}</span>@if (edit) { <button class="btn small" (click)="form.set({ id: g['id'] })">Settings</button> }</footer></article> }
      @empty { @if (rows()) { <div class="panel empty wide"><h3>No ring groups yet</h3><p>For example a front desk: three phones ring together, and the first to answer has the call.</p></div> } @else { <div class="skeleton" style="height:180px"></div> } }</div></div>
    @if (form(); as f) { <sy-record res="ring_groups" [id]="f.id" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px;align-items:start}.wide{grid-column:1/-1}.off{opacity:.65}ol{padding:6px 14px;list-style:none}li{display:flex;align-items:center;gap:10px;min-height:46px;border-bottom:1px solid var(--line)}li:last-child{border:0}li i{font-style:normal;color:var(--ink-3);width:12px}b{font-weight:570}.add{padding:0 14px 12px}footer{border-top:1px solid var(--line);padding:12px 14px;display:grid;gap:3px;color:var(--ink-2);font-size:13px;justify-items:start}footer .btn{margin-top:8px}',
})
export class Groups {
  private api = inject(Api); private ui = inject(Ui); how = HOW; edit = this.api.editable('ring_groups'); rows = signal<Row[] | null>(null); members = signal<Row[]>([]); form = signal<{ id: number | null } | null>(null); pick: number | null = null; low = (s: string) => words(s).toLowerCase(); of = (g: Row) => this.members().filter((m) => m['group_id'] === g['id']);
  constructor() { this.load(); }
  async load() { const [g, m] = await Promise.all([this.api.get('/r/ring_groups?size=200'), this.api.get('/r/ring_group_members?size=500')]).catch((e) => { this.ui.err(e); return [{ rows: [] }, { rows: [] }]; }); this.members.set(m.rows); this.rows.set(g.rows); }
  async add(g: Row, x: Row | null) { if (!x) return; if (await this.ui.run(this.api.post('/r/ring_group_members', { group_id: g['id'], extension_id: x['id'], position: Math.min(100, Math.max(0, ...this.of(g).map((m) => m['position'])) + 1) }))) this.load(); this.pick = null; }
  async drop(m: Row) { if (await this.ui.run(this.api.del('/r/ring_group_members/' + m['id']).then(() => true))) this.load(); }
  async up(g: Row, i: number) { const l = this.of(g).map((m) => m['id']); [l[i - 1], l[i]] = [l[i], l[i - 1]]; await this.ui.run(Promise.all(l.map((id, n) => this.api.patch('/r/ring_group_members/' + id, { position: n + 1 }))).then(() => true)); this.load(); }
}
