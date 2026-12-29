import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { ago, hhmm, parts, pct, Row, short } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';
import { startSum } from './start';

@Component({
  selector: 'sy-home', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>{{ hello }}, {{ (api.me()?.['name'] || '').split(' ')[0] }}</h1><p>{{ today }}</p></div></div>
      @if (begin(); as s) { <section class="panel pad begin"><div class="grow"><h2>Getting started: {{ s.mustDone }} of {{ s.must }} important steps are done</h2><p class="muted">Next: {{ s.next?.['name'] }}. {{ s.next?.['why'] }}</p></div><a class="btn main" routerLink="/getting-started">Go on</a></section> }
      @if (d(); as d) {
        @if (calling && d['team']; as t) {
          <section class="kpis"><div><b>{{ t.calls | money }}</b><span>Calls today</span></div><div><b>{{ t.answered + t.abandoned ? pct(t.answered, t.answered + t.abandoned) + '%' : 'n/a' }}</b><span>Answered</span></div><div><b>{{ t.avg_wait | span }}</b><span>Average wait</span></div><div [class.late]="t.abandoned"><b>{{ t.abandoned }}</b><span>Hung up while waiting</span></div>@if (desk.floor(); as f) { <a routerLink="/floor"><b>{{ f['calls'].length }}</b><span>On the line now</span></a> }
          </section> }
        <div class="g">
          @if (calling && d['hours']) { <section class="panel w2"><header><h2>Calls by hour</h2></header><div class="pad">@if (!d['team']?.calls) { <p class="faint">The first call of the day starts this chart.</p> } @else { <sy-chart [rows]="hours()" x="hour" [series]="inout" label="Calls by hour today" [height]="230" /> }</div></section> }
          @if (api.can('contacts.view')) { <section class="panel"><header><h2>Targets</h2></header><div class="pad stack">
            @for (t of d['targets']; track t.id) { <div><div class="row"><b class="grow">{{ t.name }}</b><span class="num faint">{{ sh(+t.value) }} of {{ sh(+t.goal) }}</span></div><div class="bar"><i [style.width.%]="cap(t)"></i></div><small class="faint">{{ cap(t) }}% of this {{ t.period }}{{ t.team ? ', whole team' : '' }}</small></div> } @empty { <p class="faint">No targets yet. Add them under Sales, Targets.</p> }</div></section> }
          @if (api.can('contacts.view')) { <section class="panel"><header><h2>My next steps</h2>@if (api.can('contacts.view')) { <a routerLink="/tasks">All tasks</a> }</header><ul class="tasks">
            @for (t of d['tasks']; track t.id) { <li><button class="tick" (click)="done(t)" [attr.aria-label]="'Done: ' + t.title"></button><div class="grow"><b class="cut">{{ t.title }}</b><small [class.late]="late(t)">{{ t.due_at | ago }}@if (t.contact) {, <a [routerLink]="['/contacts', t.contact_id]">{{ t.contact }}</a>}</small></div>@if (t.phone && desk.usesPhone()) { <button class="icon" (click)="desk.dial(t.phone)" [attr.aria-label]="'Call ' + t.contact"><sy-icon name="phone" [size]="16" /></button> }</li> } @empty { <li class="faint">Nothing to do. Enjoy it.</li> }</ul></section> }
          @if (d['tickets']; as l) { <section class="panel"><header><h2>My tickets</h2><a routerLink="/tickets">All tickets</a></header><ul class="tasks">@for (t of l; track t.id) { <li><div class="grow"><a class="cut" [routerLink]="['/tickets', t.id]"><b>{{ t.subject }}</b></a><small [class.late]="late(t)">{{ t.ref }}{{ t.contact ? ', ' + t.contact : '' }}{{ t.due_at ? (late(t) ? ', late' : ', due ') : '' }}{{ t.due_at && !late(t) ? (t.due_at | ago) : '' }}</small></div></li> } @empty { <li class="faint">No open ticket is yours.</li> }</ul></section> }
          @if (d['meetings']; as l) { <section class="panel"><header><h2>Next meetings</h2><a routerLink="/calendar">Calendar</a></header><ul class="tasks">@for (m of l; track m.id) { <li><span class="at num">{{ at(m.starts_at) }}</span><button class="grow open" (click)="meet.set(m.id)"><b class="cut">{{ m.title }}</b><small>{{ soon(m) }}</small></button></li> } @empty { <li class="faint">No meeting today or tomorrow.</li> }</ul></section> }
          @if (api.can('agent.use')) { <section class="panel me"><header><h2>My day</h2>@if (due(); as n) { <a routerLink="/desk"><span class="tag ring">{{ n }} {{ n === 1 ? 'callback is' : 'callbacks are' }} due</span></a> }</header><div class="trio"><div><b class="num">{{ d['me'].calls }}</b><span>calls</span></div><div><b class="num">{{ d['me'].talk | span }}</b><span>talking</span></div><div><b class="num">{{ d['me'].wins }}</b><span>successes</span></div></div>@if (desk.usesPhone()) { <a class="btn main" routerLink="/desk">Open agent desk</a> }</section> }
          @if (d['orders']; as o) { <section class="panel"><header><h2>Orders today</h2><a routerLink="/orders">Open</a></header><div class="pad"><b class="huge num">{{ o.today }}</b><div class="split" role="img" [attr.aria-label]="o.confirmed + ' confirmed, ' + o.cancelled + ' cancelled'">@if (o.confirmed) { <i style="background:var(--s1)" [style.flex]="o.confirmed"></i> }@if (o.cancelled) { <i style="background:var(--s4)" [style.flex]="o.cancelled"></i> }@if (o.today - o.confirmed - o.cancelled > 0) { <i style="background:var(--line)" [style.flex]="o.today - o.confirmed - o.cancelled"></i> }</div><p class="key"><span><i style="background:var(--s1)"></i>{{ o.confirmed }} confirmed</span><span><i style="background:var(--s4)"></i>{{ o.cancelled }} cancelled</span></p>@if (o.waiting) { <p class="note warn">{{ o.waiting }} customers wait for a person.</p> }</div></section> }
          @if (d['deals']; as o) { <section class="panel"><header><h2>Pipeline</h2><a routerLink="/deals">Open</a></header><div class="pad"><b class="huge num">{{ sh(o.open) }}</b><p class="muted">in {{ o.n }} open deals</p><p class="won">{{ o.won | money }} won this month</p></div></section> }
        </div>
        @if (meet(); as m) { <sy-meeting [id]="m" (close)="meet.set(null)" (changed)="load()" /> }
      } @else { <div class="skeleton" style="height:150px;border-radius:8px"></div> }
    </div>`,
  styles: `
    .begin{display:flex;gap:16px;align-items:center;margin-bottom:16px;border-left:3px solid var(--accent)}@media(max-width:560px){.begin{flex-direction:column;align-items:stretch}}
    .at{font-weight:620;min-width:44px}.open{text-align:left;min-width:0}
    .g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:stretch}.w2{grid-column:span 2}.tasks{padding:4px 16px}.tasks li{display:flex;gap:11px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}.tasks li:last-child{border:0}.tasks b{display:block;font-weight:560}small{font-size:12.500px;color:var(--ink-3)}.late{color:var(--bad)}.tick{width:20px;height:20px;border-radius:50%;border:2px solid var(--ink-3);flex:none}.tick:hover{background:var(--accent);border-color:var(--accent)}
    .bar{margin:6px 0 3px}.trio{display:grid;grid-template-columns:repeat(3,1fr);padding:18px 16px;gap:10px}.trio b{font-size:20px;font-weight:640;display:block}.trio span{color:var(--ink-2)}.me .btn{margin:0 16px 16px;display:flex}.huge{font-size:32px;font-weight:640;line-height:1.1}.split{display:flex;gap:2px;height:12px;margin:12px 0 8px}.split i{border-radius:3px}.key{display:flex;gap:14px;font-size:13px;color:var(--ink-2);margin-bottom:8px}.key span{display:flex;gap:6px;align-items:center}.key i{width:9px;height:9px;border-radius:3px}.won{margin-top:10px;font-weight:580;color:var(--free)}
    @media(max-width:1100px){.g{grid-template-columns:1fr 1fr}}@media(max-width:720px){.g{grid-template-columns:1fr}.w2{grid-column:auto}}`,
})
export class Home {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui);
  calling = this.api.can('floor.view') || this.api.can('calls.view'); d = signal<Row | null>(null); pct = pct; sh = short;
  hello = ((h) => (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'))(Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: this.api.company()?.['timezone'] })));
  today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: this.api.company()?.['timezone'] });
  inout = [{ key: 'inbound', label: 'Inbound', color: 'var(--s1)' }, { key: 'outbound', label: 'Outbound', color: 'var(--s2)' }];
  hours = computed(() => { const h: Row[] = this.d()?.['hours'] ?? [], on = h.filter((x) => x['inbound'] + x['outbound'] > 0).map((x) => x['hour']); const a = Math.min(8, ...on), b = Math.max(20, ...on); return h.filter((x) => x['hour'] >= a && x['hour'] <= b); });
  due = computed(() => (this.desk.data()?.['callbacks'] ?? []).filter((c: Row) => c['due']).length);
  meet = signal<number | null>(null); at = (t: string) => hhmm(parts(t).min); soon = (m: Row) => (parts(m['starts_at']).key === parts(Date.now()).key ? (Date.parse(m['starts_at']) < Date.now() ? 'Now' : 'Today, ' + ago(m['starts_at'])) : 'Tomorrow') + (m['contact'] && !m['title'].includes(m['contact']) ? ', ' + m['contact'] : '');
  begin = signal<ReturnType<typeof startSum> | null>(null);
  constructor() { this.load(); if ((this.api.me()?.['menu'] ?? []).some((m: Row) => m['key'] === 'start')) this.api.get('/start').then((r) => { const s = startSum(r.steps); if (s.mustDone < s.must) this.begin.set(s); }, () => 0); }
  load() { this.api.get('/home').then((d) => this.d.set(d)).catch(this.ui.err); }
  cap = (t: Row) => Math.min(100, pct(t['value'], t['goal']));
  late = (t: Row) => t['due_at'] && Date.parse(t['due_at']) < Date.now();
  async done(t: Row) { if (await this.ui.run(this.api.patch('/r/tasks/' + t['id'], { done_at: new Date().toISOString() }).then(() => true), 'Done.')) this.load(); }
}
