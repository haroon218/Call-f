import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, STATE } from '../core/util';
import { KIT } from '../kit';

/** People down the side, queues across the top. A cell says whether a person belongs to the queue, how early they ring, and whether they are signed in. */
@Component({
  selector: 'sy-queue-agents', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Queue agents</h1><p>Who answers which queue. Level 1 rings first, level 2 when nobody on level 1 is free. The switch signs a person in or out without taking them off the list.</p></div><input class="in find" type="search" placeholder="Find a person" aria-label="Find a person" [ngModel]="q()" (ngModelChange)="q.set($event)"></div>
      @if (d(); as d) { <section class="panel"><div class="grid-table"><table>
        <thead><tr><th class="who">Person</th>@for (k of d['queues']; track k.id) { <th><b>{{ k.name }}</b><small>{{ count(k.id, true) }} of {{ count(k.id) }} signed in{{ k.enabled ? '' : ', queue is off' }}</small>@if (d['can_assign']) { <button class="link" (click)="everyone(k, count(k.id) < people().length)">{{ count(k.id) < people().length ? 'Add everyone' : 'Remove everyone' }}</button> }</th> } @empty { <th>No queues yet. Add one on the page Queues.</th> }</tr></thead>
        <tbody>@for (u of people(); track u['id']) { <tr>
          <td class="who"><div class="row"><span class="face">{{ u['name'] | initials }}</span><span><b class="cut">{{ u['name'] }}</b><small>{{ state(u) }}{{ u['extension'] ? ', extension ' + u['extension'] : ', no extension' }}</small></span></div></td>
          @for (k of d['queues']; track k.id) { @let m = cell(k.id, u['id']); <td [class.here]="m?.['signed_in']" [class.out]="m && !m['signed_in']">
            @if (m) { <span class="c"><button role="switch" class="sw" [attr.aria-checked]="m['signed_in']" [attr.aria-label]="u['name'] + ' signed in to ' + k.name" [disabled]="!d['can_sign']" (click)="set([{ queue_id: k.id, user_id: u['id'], signed_in: !m['signed_in'] }])"><i></i></button>
              <select class="in" [attr.aria-label]="'Level of ' + u['name'] + ' in ' + k.name" [disabled]="!d['can_assign']" [ngModel]="m['level']" (ngModelChange)="set([{ queue_id: k.id, user_id: u['id'], level: +$event }])">@for (n of levels; track n) { <option [ngValue]="n">Level {{ n }}</option> }<option [ngValue]="0">Remove</option></select></span> }
            @else if (d['can_assign']) { <button class="add" [attr.aria-label]="'Add ' + u['name'] + ' to ' + k.name" (click)="set([{ queue_id: k.id, user_id: u['id'], level: 1 }])"><sy-icon name="plus" [size]="14" />Add</button> }
          </td> }</tr> } @empty { <tr><td class="faint" [attr.colspan]="d['queues'].length + 1">{{ q() ? 'Nobody by this name.' : 'Nobody may take calls yet. Add people on the page People and give them the role Agent.' }}</td></tr> }</tbody></table></div></section>
        <p class="help" style="margin-top:12px">Agents can also sign in and out by themselves: in the menu with their state, or from a desk phone with *45 and the queue number, and *46 to sign out. Queues marked “Agents may join by themselves” are open to everyone who takes calls.</p>
      } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `
    .find{width:220px}.grid-table{max-height:calc(100dvh - 230px);overflow:auto}th{vertical-align:top;min-width:176px}th b{display:block;color:var(--ink);font-size:13.500px;font-weight:600}small{display:block;color:var(--ink-3);font-size:12px;font-weight:430}.link{color:var(--accent);font-size:12px;font-weight:500}.link:hover{text-decoration:underline}
    td,th{border-right:1px solid var(--line)}td:last-child,th:last-child{border-right:0}.who{position:sticky;left:0;z-index:2;background:var(--surface);min-width:230px}th.who{z-index:3;background:light-dark(#f2f5f9,#121826)}td.who b{font-weight:550;display:block}
    td.here{background:color-mix(in oklab,var(--accent-soft),transparent 45%)}.c{display:flex;gap:9px;align-items:center}.c .in{width:96px;height:30px}.out .in{opacity:.7}.add{display:flex;gap:5px;align-items:center;height:30px;padding:0 10px;border-radius:6px;color:var(--ink-3);border:1px dashed var(--edge)}.add:hover{color:var(--accent);border-color:var(--accent);background:var(--accent-soft)}`,
})
export class QueueAgents {
  private api = inject(Api); private ui = inject(Ui); private desk = inject(Desk);
  d = signal<Row | null>(null); q = signal(''); levels = [1, 2, 3, 4, 5];
  people = computed<Row[]>(() => (this.d()?.['people'] ?? []).filter((u: Row) => u['name'].toLowerCase().includes(this.q().toLowerCase())));
  private map = computed(() => new Map<string, Row>((this.d()?.['members'] ?? []).map((m: Row) => [m['queue_id'] + ':' + m['user_id'], m])));
  cell = (k: number, u: number) => this.map().get(k + ':' + u);
  count = (k: number, inside = false) => (this.d()?.['members'] ?? []).filter((m: Row) => m['queue_id'] === k && (!inside || m['signed_in'])).length;
  state = (u: Row) => STATE[(this.desk.floor()?.['agents'] ?? []).find((a: Row) => a['user_id'] === u['id'])?.['state'] ?? 'offline'][0];
  constructor() { this.load(); }
  load() { return this.api.get('/queue-agents').then((d) => this.d.set(d)).catch(this.ui.err); }
  async set(set: Row[]) { if (await this.ui.run(this.api.put('/queue-agents', { set }).then(() => true))) this.load(); }
  async everyone(k: Row, add: boolean) { if (!add && !(await this.ui.confirm('Remove everyone from ' + k['name'] + '?', 'Callers in this queue then wait until someone is added.', 'Remove everyone'))) return; this.set(this.people().filter((u) => !!this.cell(k['id'], u['id']) !== add).map((u) => ({ queue_id: k['id'], user_id: u['id'], level: add ? 1 : 0 }))); }
}
