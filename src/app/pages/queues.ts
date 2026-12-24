import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const HOW: Row = { longest_idle: 'Whoever waited longest gets the call', round_robin: 'Agents take turns', fewest_calls: 'Whoever had the fewest calls today', ring_all: 'Everyone rings, the first to answer wins', skills: 'The most skilled free agent first', linear: 'Always in the same order', random: 'Any free agent' };

@Component({
  selector: 'sy-queues', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Queues</h1><p>Where callers wait, and who answers them.</p></div><div class="row wrap">@if (api.can('callbacks.view')) { <div class="seg"><button [class.on]="view() === 'q'" (click)="view.set('q')">Queues</button><button [class.on]="view() === 'c'" (click)="view.set('c')">Callbacks</button></div> }@if (edit && view() === 'q') { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add queue</button> }</div></div>
      @if (view() === 'c') { <sy-table res="callbacks" /> } @else {
      <div class="cards">@for (q of rows(); track q['id']) { <article class="panel pad" [class.off]="!q['enabled']"><div class="row"><h2 class="grow">{{ q['name'] }}</h2><span class="tag num" title="Dial this number to reach the queue">{{ q['number'] }}</span>@if (!q['enabled']) { <span class="tag bad">Off</span> }</div><p class="muted">{{ how[q['strategy']] }}</p>
        <dl><div><dt>Rings each agent</dt><dd>{{ q['ring_seconds'] }} s</dd></div><div><dt>Answer goal</dt><dd>{{ q['sla_seconds'] }} s</dd></div><div><dt>Wrap-up</dt><dd>{{ q['wrapup_seconds'] }} s</dd></div><div><dt>Longest wait</dt><dd>{{ q['max_wait_seconds'] | clock }}</dd></div></dl>
        <p class="tags">@if (q['required_skill']) { <span class="tag">Needs {{ q['required_skill'] }}</span> }@if (q['priority']) { <span class="tag">Priority {{ q['priority'] }}</span> }@if (q['callback_enabled']) { <span class="tag">Offers a callback</span> }@if (q['announce_position']) { <span class="tag">Tells the position</span> }@if (q['record_calls']) { <span class="tag">Records calls</span> }</p>
        <div class="row"><button class="btn small" (click)="people(q)"><sy-icon name="users" [size]="15" />{{ q['members'] }} agents</button><button class="btn small quiet" (click)="form.set({ id: q['id'] })">Settings</button></div></article> }
        @empty { @if (rows()) { <div class="panel empty wide"><h3>No queues yet</h3><p>Callers wait in a queue until an agent is free.</p></div> } }</div> }</div>
    @if (form(); as f) { <sy-record res="queues" [id]="f.id" (close)="form.set(null)" (saved)="load()" /> }
    @if (open(); as q) { <sy-drawer [title]="'Agents in ' + q['name']" [width]="520" (close)="open.set(null); load()"><p class="muted" style="margin-bottom:12px">Level 1 agents are tried first. Level 2 rings only when no one on level 1 is free, and so on.</p>
      <ul>@for (u of users(); track u['id']) { @let m = member(u); <li><label class="row grow"><input type="checkbox" [checked]="!!m" [disabled]="!edit" (change)="flip(u)"><span class="face">{{ u['label'] | initials }}</span><span>{{ u['label'] }}</span></label>@if (m) { <select class="in" [attr.aria-label]="'Level of ' + u['label']" [disabled]="!edit" [ngModel]="m['level']" (ngModelChange)="level(m, $event)">@for (n of [1,2,3,4,5]; track n) { <option [ngValue]="n">Level {{ n }}</option> }</select> }</li> }</ul></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}.wide{grid-column:1/-1}article{display:grid;gap:12px;align-content:start}.off{opacity:.65}dl{display:grid;grid-template-columns:1fr 1fr;gap:8px 20px}dl div{display:flex;justify-content:space-between}dt{color:var(--ink-2)}dd{font-weight:580}.tags{display:flex;flex-wrap:wrap;gap:6px}article>.row:last-child{margin-top:auto}li{display:flex;align-items:center;gap:10px;height:50px;border-bottom:1px solid var(--line)}li select{width:100px}`,
})
export class Queues {
  api = inject(Api); private ui = inject(Ui); how = HOW; edit = this.api.can('queues.edit'); view = signal('q'); rows = signal<Row[] | null>(null); form = signal<{ id: number | null } | null>(null); open = signal<Row | null>(null); users = signal<Row[]>([]); members = signal<Row[]>([]);
  constructor() { this.load(); }
  async load() { const r = await this.api.get('/r/queues?size=200&sort=name').catch(this.ui.err); if (r) this.rows.set(r.rows); }
  async people(q: Row) { this.open.set(q); this.members.set([]); const [u, m] = await Promise.all([this.api.get('/lookup/users'), this.api.get(`/r/queue_members?size=500&f.queue_id=${q['id']}`)]).catch((e) => { this.ui.err(e); return [[], { rows: [] }]; }); this.users.set(u); this.members.set(m.rows); }
  member = (u: Row) => this.members().find((m) => m['user_id'] === u['id']);
  async flip(u: Row) { const m = this.member(u), q = this.open()!; if (m) { if (await this.ui.run(this.api.del('/r/queue_members/' + m['id']).then(() => true))) this.members.update((l) => l.filter((x) => x !== m)); } else { const r = await this.ui.run(this.api.post('/r/queue_members', { queue_id: q['id'], user_id: u['id'], level: 1 })); if (r) this.members.update((l) => [...l, { id: r.id, user_id: u['id'], level: 1 }]); } }
  async level(m: Row, n: number) { if (await this.ui.run(this.api.patch('/r/queue_members/' + m['id'], { level: n }).then(() => true))) this.members.update((l) => l.map((x) => (x === m ? { ...x, level: n } : x))); }
}
