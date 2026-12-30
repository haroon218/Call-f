import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, STATE, pct, since, span } from '../core/util';
import { KIT } from '../kit';

/** Who waits, in the order in which they are served, and everything a supervisor can do about it. */
@Component({
  selector: 'sy-control', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Queue control</h1><p>Callers are served from the top. Change the order, hand a caller to one agent, or move them to another queue.</p></div></div>
      @if (desk.floor(); as f) {
        @for (w of warnings(); track w.text) { <p class="note alarm" [class.bad]="w.bad" [class.warn]="!w.bad"><sy-icon name="warn" [size]="16" /><span class="grow">{{ w.text }}</span>@if (picked() !== w.id) { <button class="btn small quiet" (click)="picked.set(w.id)">Show queue</button> }</p> }
        <section class="kpis">
          <div [class.late]="rows().length"><b>{{ rows().length }}</b><span>Waiting</span></div><div [class.late]="longest() > goal()"><b>{{ longest() | clock }}</b><span>Longest wait now</span></div><div><b>{{ free() }}</b><span>Agents free</span></div><div><b>{{ talks().length }}</b><span>Talking now</span></div><div><b>{{ sum('offered') ? sla() + '%' : 'n/a' }}</b><span>Answered in time today</span></div><div><b>{{ sum('abandoned') }}</b><span>Gave up today</span></div>
        </section>
        <div class="cols">
          <aside class="panel" aria-label="Queues">
            <button [class.on]="!picked()" (click)="picked.set(0)"><b class="grow">All queues</b><em class="num" [class.hot]="total()">{{ total() }}</em></button>
            @for (q of f['queues']; track q.id) { <button [class.on]="picked() === q.id" (click)="picked.set(q.id)"><span class="grow"><b class="cut">{{ q.name }}</b><small>{{ q.ready }} free, {{ q.busy }} busy, {{ inside(q) }} of {{ q.members.length }} signed in</small></span><em class="num" [class.hot]="q.waiting.length">{{ q.waiting.length }}</em></button> }
          </aside>
          <div class="stack">
            <section class="panel"><header><h2>Waiting callers</h2>@if (!picked() && f['queues'].length > 1) { <span class="faint small">All queues, next caller first</span> }</header>
              @if (rows().length) { <div class="grid-table"><table><thead><tr><th class="r">Next</th><th>Caller</th>@if (!picked()) { <th>Queue</th> }<th>Waits</th><th>Priority</th><th>Given to</th><th></th></tr></thead><tbody>
                @for (w of rows(); track w['call_id']; let n = $index) { <tr [class.rings]="w['ringing']">
                  <td class="r num">{{ n + 1 }}</td>
                  <td><b class="cut nm">@if (w['contact_id'] && see) { <a [routerLink]="['/contacts', w['contact_id']]">{{ w['name'] || (w['from'] | nr) }}</a> } @else { {{ w['name'] || (w['from'] | nr) }} }@if (w['via'] | via; as v) { <sy-icon [name]="v === 'Website' ? 'globe' : 'whatsapp'" [size]="14" [title]="v + ' call'" /> }</b>@if (w['name']) { <small class="num">{{ w['from'] | nr }}</small> }</td>
                  @if (!picked()) { <td>{{ w['q'].name }}</td> }
                  <td class="wait"><b class="num" [class.badtxt]="sec(w) > w['q'].sla_seconds">{{ sec(w) | clock }}</b><i class="bar"><i [style.width.%]="cap(w)" [class.over]="sec(w) > w['q'].sla_seconds"></i></i></td>
                  <td>@if (ctl) { <span class="step"><button (click)="prio(w, -1)" aria-label="Lower priority"><sy-icon name="minus" [size]="14" /></button><b class="num">{{ w['priority'] }}</b><button (click)="prio(w, 1)" aria-label="Higher priority"><sy-icon name="plus" [size]="14" /></button></span> } @else { {{ w['priority'] }} }</td>
                  <td>@if (w['ringing']) { <span class="tag ring">Ringing</span> } @else if (w['for_user']) { <span class="tag accent">{{ person(w['for_user']) }}@if (ctl) { <button (click)="run(w, 'release')" aria-label="Back to everyone"><sy-icon name="x" [size]="12" /></button> }</span> } @else { <span class="faint nw">Next free agent</span> }</td>
                  <td class="ops">@if (ctl) {
                    <button class="btn small" [disabled]="first(w)" (click)="run(w, 'first')">Serve next</button>
                    <button class="icon" title="One place up" aria-label="One place up" [disabled]="first(w)" (click)="run(w, 'up')"><sy-icon name="up" [size]="16" /></button><button class="icon" title="One place down" aria-label="One place down" [disabled]="lastOne(w)" (click)="run(w, 'down')"><sy-icon name="down" [size]="16" /></button>
                    <button class="btn small" (click)="give.set(w)"><sy-icon name="transfer" [size]="15" />Send to</button>
                    <button class="icon red" title="End this call" aria-label="End this call" (click)="end(w)"><sy-icon name="hangup" [size]="16" /></button> }</td></tr> }
              </tbody></table></div> } @else { <div class="empty"><h3>Nobody is waiting</h3><p>{{ free() ? free() + (free() === 1 ? ' agent is' : ' agents are') + ' free for the next caller.' : 'No agent is free. The next caller has to wait.' }}</p></div> }
            </section>
            <div class="two">
              <section class="panel"><header><h2>Agents</h2>@if (picked()) { <span class="faint small">Level 1 rings first</span> }</header><ul class="ag">
                @for (a of agents(); track a['user_id']) { <li><span class="face">{{ a['name'] | initials }}</span><div class="grow"><b class="cut">{{ a['name'] }}</b><small>{{ st(a)[0] }}{{ a['registered'] ? '' : ', no phone' }} <span class="num">{{ secs(a['since']) | clock }}</span></small></div>
                  @if (picked()) { <span class="tag">Level {{ level(a) }}</span>@if (ctl) { <button class="btn small" [class.quiet]="signed(a)" (click)="sign(a)">{{ signed(a) ? 'Sign out' : 'Sign in' }}</button> } @else { <span class="tag" [class.free]="signed(a)">{{ signed(a) ? 'Signed in' : 'Signed out' }}</span> } }
                  <i [class]="'dot ' + st(a)[1]"></i></li> } @empty { <li class="faint">No agents here. Put people in this queue on the page Queue agents.</li> }</ul></section>
              <section class="panel"><header><h2>Talking now</h2><span class="tag busy num">{{ talks().length }}</span></header><ul class="ag">
                @for (c of talks(); track c['id']) { <li><div class="grow"><b class="cut">{{ c['name'] || c['phone'] }}</b><small>{{ c['user'] }}{{ picked() ? '' : ', ' + c['queue'] }}{{ c['status'] === 'held' ? ', on hold' : '' }}</small></div><span class="num">{{ secs(c['connected']) | clock }}</span>
                  @if (mon) { <button class="icon" title="Listen" aria-label="Listen" (click)="desk.listen(c['id'], 'listen')"><sy-icon name="ear" [size]="16" /></button><button class="icon" title="Whisper to the agent" aria-label="Whisper to the agent" (click)="desk.listen(c['id'], 'whisper')"><sy-icon name="whisper" [size]="16" /></button> }@if (ctl) { <button class="icon" title="Move this call" aria-label="Move this call" (click)="give.set({ call_id: c['id'], name: c['name'], from: c['phone'], talking: true })"><sy-icon name="transfer" [size]="16" /></button> }</li> } @empty { <li class="faint">No conversations.</li> }</ul></section>
            </div>
            @if (picked() && day(); as d) { <section class="panel"><header><h2>Finished calls</h2><a routerLink="/reports/queues">Queue report</a></header><div class="grid-table"><table><thead><tr><th>Caller</th><th>Arrived</th><th class="r">Waited</th><th class="r">Talked</th><th>Agent</th><th>Result</th></tr></thead><tbody>@for (c of d['calls']; track c.id) { <tr><td><b>{{ c.name || c.phone }}</b></td><td>{{ c.queued_at | when }}</td><td class="r num">{{ c.wait_seconds | clock }}</td><td class="r num">{{ c.talk_seconds | clock }}</td><td>{{ c.agent }}</td><td><span [class]="'tag ' + (c.result | tone)">{{ c.result | words }}</span></td></tr> } @empty { <tr><td colspan="6" class="faint">No calls yet.</td></tr> }</tbody></table></div></section> }
          </div>
        </div>
      } @else { <div class="skeleton" style="height:300px"></div> }
    </div>
    @if (give(); as w) { <sy-drawer [mid]="true" [width]="460" [title]="'Send ' + (w['name'] || w['from']) + ' to'" (close)="give.set(null)">
      <input class="in" type="search" placeholder="Agent or queue" aria-label="Agent or queue" [ngModel]="q()" (ngModelChange)="q.set($event)" autofocus>
      <ul class="to">@if (!w['talking']) { <li class="h">Agents. The caller keeps the place and rings only this person.</li>@for (a of able(); track a['user_id']) { <li><button (click)="send(w, a)"><i [class]="'dot ' + st(a)[1]"></i><b class="grow">{{ a['name'] }}</b><small>{{ st(a)[0] }}</small></button></li> } @empty { <li class="faint">No agent with a connected phone.</li> } }
        <li class="h">Queues{{ w['talking'] ? '' : '. The time already waited still counts.' }}</li>@for (k of others(w); track k['id']) { <li><button (click)="move(w, k)"><b class="grow">{{ k['name'] }}</b><small>{{ k['ready'] }} free, {{ k['waiting'].length }} waiting</small></button></li> }</ul></sy-drawer> }`,
  styles: `.nm{display:flex;gap:6px;align-items:center}
    .alarm{display:flex;gap:10px;align-items:center;margin-bottom:8px}.alarm.bad{color:var(--bad)}.alarm.warn{color:var(--ring)}.small{font-size:12.500px}.cols{display:grid;grid-template-columns:252px minmax(0,1fr);gap:16px;align-items:start}
    aside{padding:6px;display:grid;gap:2px}aside button{display:flex;gap:8px;align-items:center;text-align:left;padding:8px 10px;border-radius:6px}aside button:hover{background:var(--sunk)}aside .on{background:var(--accent-soft)}aside b{display:block;font-weight:550}small{display:block;color:var(--ink-3);font-size:12px}aside em{font-style:normal;font-weight:600;min-width:26px;text-align:center;border-radius:4px;background:var(--sunk);line-height:22px;padding:0 6px}aside .hot{background:var(--ring-bg);color:var(--ring)}
    td b{font-weight:550}.wait b{display:block}.wait .bar{display:block;width:92px;height:4px;margin-top:4px}.wait .over{background:var(--bad)}.badtxt{color:var(--bad)}.step{display:inline-flex;align-items:center;border:1px solid var(--edge);border-radius:6px;overflow:hidden}.step button{width:27px;height:27px;display:grid;place-items:center}.step button:hover{background:var(--sunk)}.step b{min-width:26px;text-align:center}.ops{white-space:nowrap;text-align:right;max-width:none}.ops>*{vertical-align:middle;margin-left:3px}.red{color:var(--bad)}.rings td{background:var(--ring-bg)}.tag button{display:grid}
    .nw{white-space:nowrap}.two{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}.ag{padding:2px 14px}.ag li{display:flex;gap:10px;align-items:center;min-height:50px;border-bottom:1px solid var(--line)}.ag li:last-child{border:0}.ag b{display:block;font-weight:550}
    .to{margin-top:10px;max-height:50vh;overflow:auto}.to .h{padding:10px 4px 4px;color:var(--ink-2);font-size:12.500px;font-weight:550}.to button{display:flex;gap:10px;align-items:center;width:100%;padding:9px 10px;border-radius:6px;text-align:left}.to button:hover{background:var(--accent-soft)}
    @media(max-width:1150px){.two{grid-template-columns:1fr}}@media(max-width:900px){.cols{grid-template-columns:1fr}aside{grid-auto-flow:column;grid-auto-columns:max-content;overflow-x:auto}aside small{display:none}}`,
})
export class Control {
  desk = inject(Desk); private api = inject(Api); private ui = inject(Ui);
  ctl = this.api.can('floor.control'); mon = this.api.can('floor.monitor') && this.desk.usesPhone(); see = this.api.can('contacts.view');
  picked = signal(0); give = signal<Row | null>(null); q = signal(''); day = signal<Row | null>(null);
  private qs = computed<Row[]>(() => this.desk.floor()?.['queues'] ?? []);
  private shown = computed(() => this.qs().filter((q) => !this.picked() || q['id'] === this.picked()));
  private people = computed<Row[]>(() => this.desk.floor()?.['agents'] ?? []);
  /** The server sorts each queue. Across queues the queue's own priority counts too, as it does when calls are handed out. */
  rows = computed<Row[]>(() => this.shown().flatMap((q) => q['waiting'].map((w: Row) => ({ ...w, q }))).sort((a: Row, b: Row) => b['q'].priority + b['priority'] - a['q'].priority - a['priority'] || Date.parse(a['since']) - Date.parse(b['since'])));
  total = computed(() => this.qs().reduce((n, q) => n + q['waiting'].length, 0));
  agents = computed(() => { const o = ['available', 'ringing', 'on_call', 'wrapup', 'break', 'offline'], ids = new Set(this.shown().flatMap((q) => q['members'].map((m: Row) => m['user_id']))); return this.people().filter((a) => ids.has(a['user_id'])).sort((a, b) => (this.picked() ? this.level(a) - this.level(b) : 0) || o.indexOf(a['state']) - o.indexOf(b['state']) || a['name'].localeCompare(b['name'])); });
  free = computed(() => this.agents().filter((a) => a['state'] === 'available' && a['registered'] && this.shown().some((q) => a['signed_in'].includes(q['id']))).length);
  talks = computed<Row[]>(() => (this.desk.floor()?.['calls'] ?? []).filter((c: Row) => ['talking', 'held'].includes(c['status']) && this.shown().some((q) => q['id'] === c['queue_id'])));
  sum = (k: string) => this.shown().reduce((n, q) => n + q[k], 0);
  sla = computed(() => pct(this.sum('in_sla'), this.sum('answered') + this.sum('abandoned')));
  longest = computed(() => Math.max(0, ...this.rows().map((w) => since(w['since']))));
  goal = computed(() => Math.min(...this.shown().map((q) => q['sla_seconds']), 3600));
  warnings = computed(() => this.qs().flatMap((q) => {
    const out: { id: number; text: string; bad: boolean }[] = [], n = q['waiting'].length, long = Math.max(0, ...q['waiting'].map((w: Row) => since(w['since'])));
    if (n > q['warn_waiting']) out.push({ id: q['id'], bad: true, text: `${q['name']}: ${n} callers wait. The limit is ${q['warn_waiting']}.` });
    if (long > q['warn_seconds']) out.push({ id: q['id'], bad: true, text: `${q['name']}: someone has been waiting for more than ${span(q['warn_seconds'])}.` });
    if (n && !q['ready'] && !q['busy']) out.push({ id: q['id'], bad: true, text: `${q['name']}: callers wait and nobody is there to answer.` });
    return out;
  }));
  st = (a: Row) => STATE[a['state']] ?? ['', '']; sec = (w: Row) => since(w['since']); secs = since;
  cap = (w: Row) => Math.min(100, (this.sec(w) / (w['q'].sla_seconds || 20)) * 100);
  person = (id: number) => this.people().find((a) => a['user_id'] === id)?.['name'] ?? '';
  inside = (q: Row) => q['members'].filter((m: Row) => m['signed_in']).length;
  private mem = (a: Row) => this.shown()[0]?.['members'].find((m: Row) => m['user_id'] === a['user_id']);
  level = (a: Row) => this.mem(a)?.['level'] ?? 1; signed = (a: Row) => !!this.mem(a)?.['signed_in'];
  first = (w: Row) => w['q'].waiting[0]?.['call_id'] === w['call_id']; lastOne = (w: Row) => w['q'].waiting.at(-1)?.['call_id'] === w['call_id'];
  able = computed(() => this.people().filter((a) => a['registered'] && a['state'] !== 'offline' && a['name'].toLowerCase().includes(this.q().toLowerCase())));
  others = (w: Row) => this.qs().filter((k) => k['id'] !== w['q']?.id && k['name'].toLowerCase().includes(this.q().toLowerCase()));
  constructor() {
    const ended = computed(() => this.shown().reduce((n, q) => n + q['offered'], 0));
    effect(() => { const id = this.picked(); ended(); untracked(() => { if (id) this.api.get(`/queue/${id}/today`).then((d) => this.day.set(d)).catch(this.ui.err); }); });
    effect(() => { if (this.give()) this.q.set(''); });
  }
  run(w: Row, op: string, more: Row = {}) { return this.ui.run(this.api.post('/queue/calls/' + w['call_id'], { op, ...more }).then(() => true)); }
  prio(w: Row, by: number) { this.run(w, 'priority', { priority: w['priority'] + by }); }
  async send(w: Row, a: Row) { if (await this.run(w, 'give', { user_id: a['user_id'] })) this.give.set(null); }
  async move(w: Row, k: Row) { if (await this.desk.act('transfer', { type: 'queue', id: k['id'] }, w['call_id'])) this.give.set(null); }
  async end(w: Row) { if (await this.ui.confirm('End this call?', (w['name'] || w['from']) + ' will be cut off.', 'End call')) this.desk.act('hangup', {}, w['call_id']); }
  sign(a: Row) { this.ui.run(this.api.put('/queue-agents', { set: [{ queue_id: this.picked(), user_id: a['user_id'], signed_in: !this.signed(a) }] }).then(() => true)); }
}
