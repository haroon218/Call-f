import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, fromLocal } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-tasks', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page slim">
      <div class="head"><div><h1>Tasks</h1><p>{{ groups()[0][1].length ? groups()[0][1].length + (groups()[0][1].length === 1 ? ' is late.' : ' are late.') : 'Nothing is late.' }}</p></div>
        <div class="row wrap"><sy-list-files res="tasks" (imported)="load()" /><div class="seg"><button [class.on]="who() === 'me'" (click)="who.set('me'); load()">Mine</button><button [class.on]="who() === ''" (click)="who.set(''); load()">Everyone</button></div><div class="seg"><button [class.on]="!done()" (click)="done.set(false); load()">To do</button><button [class.on]="done()" (click)="done.set(true); load()">Done</button></div></div></div>
      @if (edit && !done()) { <form class="panel quick" (ngSubmit)="add()"><sy-icon name="plus" /><input name="t" placeholder="What needs to be done?" aria-label="New task" [ngModel]="text()" (ngModelChange)="text.set($event)"><select class="in" name="k" aria-label="Type" [(ngModel)]="kind"><option value="call">Call</option><option value="email">Email</option><option value="meeting">Meeting</option><option value="todo">To do</option></select><input class="in" type="datetime-local" name="d" aria-label="Due" [(ngModel)]="due"><button class="btn main" [disabled]="!text().trim()">Add</button></form> }
      @for (g of groups(); track g[0]) { @if (g[1].length) { <h2 [class.late]="g[0] === 'Late'">{{ g[0] }}</h2><ul class="panel">@for (t of g[1]; track t['id']) {
        <li><button class="tick" [class.on]="t['done_at']" [disabled]="!edit" (click)="tick(t)" [attr.aria-label]="(t['done_at'] ? 'Not done: ' : 'Done: ') + t['title']">@if (t['done_at']) { <sy-icon name="check" [size]="13" /> }</button><sy-icon class="k" [name]="icon[t['kind']]" [size]="16" /><button class="grow t" (click)="form.set(t['id'])"><b>{{ t['title'] }}</b><small>{{ t['due_at'] | when }}{{ t['assignee_id_label'] && who() !== 'me' ? ', ' + t['assignee_id_label'] : '' }}</small></button>@if (t['contact_phone'] && !t['done_at']) { <sy-tel icon [n]="t['contact_phone']" [who]="t['contact_id_label']" /> }@if (t['contact_id']) { <a [routerLink]="['/contacts', t['contact_id']]">{{ t['contact_id_label'] }}</a> }</li> }</ul> } }
      @if (rows() && !rows()!.length) { <div class="panel empty"><h3>{{ done() ? 'Nothing finished yet' : 'All done' }}</h3><p>Tasks also appear when someone asks for a call back.</p></div> }
    </div>
    @if (form(); as f) { <sy-record res="tasks" [id]="f" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: '.slim{max-width:900px}.quick{display:flex;gap:9px;align-items:center;padding:9px 12px;margin-bottom:18px;color:var(--ink-3)}.quick input:first-of-type{flex:1;border:0;background:none;height:38px;outline:0;font-size:15px;color:var(--ink);min-width:120px}.quick .in{width:auto}h2{font-size:14px;margin:18px 2px 7px;color:var(--ink-2)}h2.late{color:var(--bad)}li{display:flex;gap:12px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--line)}li:last-child{border:0}.tick{width:21px;height:21px;border-radius:50%;border:2px solid var(--ink-3);display:grid;place-items:center;flex:none}.tick:hover{border-color:var(--accent)}.tick.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}.k{color:var(--ink-3)}.t{text-align:left}.t b{display:block;font-weight:560}.t small{color:var(--ink-3)}@media(max-width:700px){.quick{flex-wrap:wrap}}',
})
export class Tasks {
  private api = inject(Api); desk = inject(Desk); private ui = inject(Ui); icon: Row = { call: 'phone', email: 'mail', meeting: 'users', todo: 'check' };
  rows = signal<Row[] | null>(null); who = signal('me'); done = signal(false); form = signal<number | null>(null); edit = this.api.can('contacts.edit'); text = signal(''); kind = 'call'; due = '';
  groups = computed<[string, Row[]][]>(() => {
    const r = this.rows() ?? [], n = Date.now(), e = new Date(); e.setHours(23, 59, 59); const end = e.getTime(), at = (t: Row) => (t['due_at'] ? Date.parse(t['due_at']) : Infinity);
    if (this.done()) return [['Late', []], ['Finished', r]];
    return [['Late', r.filter((t) => at(t) < n)], ['Today', r.filter((t) => at(t) >= n && at(t) <= end)], ['Next 7 days', r.filter((t) => at(t) > end && at(t) <= end + 7 * 864e5)], ['Later', r.filter((t) => at(t) > end + 7 * 864e5 && at(t) < Infinity)], ['No date', r.filter((t) => at(t) === Infinity)]];
  });
  constructor() { this.load(); }
  private turn = 0;
  async load() { const n = ++this.turn, r = await this.ui.run(this.api.get(`/r/tasks?size=300&f.done_at=${this.done() ? 'notnull&sort=-done_at' : 'null'}${this.who() ? '&f.assignee_id=me' : ''}`)); if (n === this.turn) this.rows.set(r?.rows ?? []); }
  async tick(t: Row) { if (await this.ui.run(this.api.patch('/r/tasks/' + t['id'], { done_at: t['done_at'] ? null : new Date().toISOString() }).then(() => true))) this.load(); }
  async add() { const t = this.text().trim(); if (!t) return; if (await this.ui.run(this.api.post('/r/tasks', { title: t, kind: this.kind, due_at: this.due ? fromLocal(this.due) : null, assignee_id: this.api.me()?.['id'] }).then(() => true))) { this.text.set(''); this.due = ''; this.load(); } }
}
