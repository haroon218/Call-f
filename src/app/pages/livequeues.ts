import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const DEV: Record<string, [string, string]> = { NOT_INUSE: ['Free', 'free'], INUSE: ['On a call', 'busy'], BUSY: ['After a call', 'wrapup'], RINGING: ['Ringing', 'ring'], RINGINUSE: ['Ringing', 'ring'], ONHOLD: ['On hold', 'busy'], UNAVAILABLE: ['Not here', ''], INVALID: ['Unknown phone', 'bad'], UNKNOWN: ['Not known yet', 'ring'] };
const WHAT: Record<string, string> = { ENTERQUEUE: 'Started to wait', CONNECT: 'Answered', COMPLETEAGENT: 'Ended by the agent', COMPLETECALLER: 'Ended by the caller', RINGNOANSWER: 'Did not answer', ABANDON: 'Gave up', EXITWITHTIMEOUT: 'Waited too long', EXITEMPTY: 'No agent left', WITHDRAW: 'Taken out', PAUSEALL: 'Break', UNPAUSEALL: 'Back from the break', QUEUESTART: 'Asterisk started' };

/** Asterisk's own queues of every company, over its manager interface. */
@Component({
  selector: 'sy-live-queues', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Live queues</h1><p>What Asterisk itself says about the queues of all companies, every 3 seconds.</p></div>
      <div class="row wrap"><input class="in find" type="search" placeholder="Find a queue or company" aria-label="Find a queue or company" [ngModel]="q()" (ngModelChange)="q.set($event)">
        <button class="btn" (click)="act('states', '', '', 'Asterisk hears the state of every agent again.')">Tell all states again</button><button class="btn" (click)="act('read', '', '', 'Asterisk read all queues again.')"><sy-icon name="refresh" [size]="16" />Read all again</button></div></div>
      @if (bad()) { <p class="note bad">{{ bad() }}</p> }
      @if (d(); as d) {
        <section class="kpis"><div><b>{{ sum('calls') }}</b><span>Callers waiting</span></div><div><b>{{ free() }} <small>of {{ here() }}</small></b><span>Agents free</span></div><div><b>{{ sum('completed') }}</b><span>Answered today</span></div><div><b>{{ sum('abandoned') }}</b><span>Given up today</span></div><div [class.alert]="wrong()"><b>{{ wrong() }}</b><span>Differences to the server</span></div></section>
        <div class="cards">@for (x of list(); track x['name']) { <article class="panel">
          <header><div class="grow"><h2>{{ x['title'] }}</h2><small>{{ x['company'] }}, <span class="mono">{{ x['name'] }}</span>, {{ x['strategy'] }}{{ x['weight'] ? ', weight ' + x['weight'] : '' }}</small></div>
            @if (x['loaded']) { <button class="btn small quiet" (click)="act('read', x['name'], '', x['title'] + ' was read again.')">Read again</button><button class="btn small quiet" (click)="reset(x)">Reset counters</button> } @else { <span class="tag" title="Asterisk loads a queue with its first caller">Not used yet</span> }</header>
          <dl><div><dt>Waiting</dt><dd class="num">{{ x['calls'] }} of {{ x['max'] }}</dd></div><div><dt>Answered</dt><dd class="num">{{ x['completed'] }}</dd></div><div><dt>Given up</dt><dd class="num">{{ x['abandoned'] }}</dd></div><div><dt>Within {{ x['goal_seconds'] }} s</dt><dd class="num">{{ x['completed'] ? round(x['in_goal']) + '%' : '' }}</dd></div><div><dt>Average wait</dt><dd class="num">{{ x['holdtime'] | clock }}</dd></div><div><dt>Average talk</dt><dd class="num">{{ x['talktime'] | clock }}</dd></div></dl>
          @if (x['entries'].length) { <ul class="wait">@for (n of x['entries']; track n['channel']) { <li><b class="num">{{ n['position'] }}</b><span class="grow num">{{ n['caller'] || 'No number' }}@if (n['call_id']) { <small>Call {{ n['call_id'] }}</small> } @else { <small>{{ n['lost'] ? 'No call belongs to this place' : 'Just arrived' }}</small> }</span>@if (n['priority']) { <span class="tag">Priority {{ n['priority'] }}</span> }<span class="num">{{ n['wait'] | clock }}</span>@if (n['lost']) { <button class="btn small" (click)="act('remove', x['name'], n['channel'], 'The place is free again.')">Remove</button> }</li> }</ul> }
          <ul class="who">@for (m of x['members']; track m['user_id']) { <li><i [class]="'dot ' + (m['paused'] ? 'ring' : dev(m)[1])"></i><span class="grow">{{ m['name'] }}<small>Level {{ m['level'] }}, {{ m['calls_taken'] }} {{ m['calls_taken'] === 1 ? 'call' : 'calls' }}@if (at(m)) {, last {{ m['last_call'] | ago }} }</small></span>@if (m['different']) { <span class="tag bad" [title]="'The server says ' + m['different']">Different</span> }<span class="faint">{{ m['paused'] ? 'Break' + (m['reason'] ? ': ' + m['reason'] : '') : dev(m)[0] }}</span></li> } @empty { <li class="faint">{{ x['loaded'] ? 'Nobody is signed in.' : 'Agents appear with the first caller.' }}</li> }</ul></article> }
          @empty { <div class="panel empty wide"><h3>{{ q() ? 'No queue found' : 'No queues yet' }}</h3><p>{{ q() ? 'Try another name.' : 'Companies add queues on their page Queues.' }}</p></div> }</div>
        <section class="panel log"><header><h2>Asterisk's queue log</h2><span class="faint">Last 60 entries</span></header><div class="grid-table"><table><thead><tr><th>Time</th><th>Company</th><th>Queue</th><th>What</th><th>Agent</th><th>Call</th><th>Data</th></tr></thead><tbody>
          @for (e of d['log']; track e['id']) { <tr><td>{{ e['at'] | when }}</td><td>{{ e['company'] }}</td><td>{{ e['queue'] }}</td><td>{{ what[e['event']] ?? e['event'] }}</td><td>{{ e['agent'] }}</td><td class="num">{{ e['call_id'] }}</td><td class="mono">{{ e['data'] }}</td></tr> } @empty { <tr><td colspan="7" class="faint">Nothing yet.</td></tr> }</tbody></table></div></section>
      } @else if (!bad()) { <div class="skeleton" style="height:90px"></div><div class="skeleton" style="height:360px;margin-top:16px"></div> }</div>`,
  styles: `.find{width:240px}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:16px;align-items:start}.wide{grid-column:1/-1}small{display:block;color:var(--ink-3);font-size:12.5px;font-weight:430}small .mono{font-size:12px}.kpis small{display:inline;font-size:14px}
    article header{gap:4px}dl{display:grid;grid-template-columns:repeat(3,1fr);border-bottom:1px solid var(--line)}dl div{padding:9px 16px}dt{color:var(--ink-3);font-size:12.5px}dd{font-weight:580}li{display:flex;gap:10px;align-items:center;padding:8px 16px;border-top:1px solid var(--line)}li:first-child{border-top:0}.wait{border-bottom:1px solid var(--line);background:var(--ring-bg)}.wait b{width:20px}.log{margin-top:16px}.log .mono{font-size:12px;color:var(--ink-3)}
    .kpis .alert b{color:var(--bad)}@media(max-width:520px){.cards{grid-template-columns:1fr}dl{grid-template-columns:1fr 1fr}}`,
})
export class LiveQueues {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); bad = signal(''); q = signal(''); what = WHAT;
  all = computed<Row[]>(() => this.d()?.['queues'] ?? []);
  list = computed(() => { const t = this.q().trim().toLowerCase(); return this.all().filter((x) => !t || (x['title'] + ' ' + x['company'] + ' ' + x['name']).toLowerCase().includes(t)).sort((a, b) => b['calls'] - a['calls'] || +b['loaded'] - +a['loaded']); });
  private people = computed(() => { const m = new Map<number, Row>(); for (const x of this.all()) for (const p of x['members']) m.set(p['user_id'], p); return [...m.values()]; });
  free = computed(() => this.people().filter((p) => p['state'] === 'NOT_INUSE' && !p['paused']).length); here = computed(() => this.people().filter((p) => p['state'] !== 'UNAVAILABLE').length);
  wrong = computed(() => this.all().reduce((n, x) => n + x['members'].filter((m: Row) => m['different']).length + x['entries'].filter((e: Row) => e['lost']).length, 0));
  constructor() { this.load(); const t = setInterval(() => !document.hidden && this.load(), 3000); inject(DestroyRef).onDestroy(() => clearInterval(t)); }
  sum = (k: string) => this.all().reduce((n, x) => n + x[k], 0); dev = (m: Row) => DEV[m['state']] ?? [m['state'], '']; round = Math.round; at = (m: Row) => !String(m['last_call']).startsWith('0001');
  async load() { try { this.d.set(await this.api.get('/platform/live-queues')); this.bad.set(''); } catch (e: any) { this.bad.set(e?.message ?? 'Asterisk does not answer.'); } }
  async act(op: string, queue: string, channel: string, done: string) { if (await this.ui.run(this.api.post('/platform/live-queues', { op, queue, channel }), done)) this.load(); }
  async reset(x: Row) { if (await this.ui.confirm('Reset the counters of ' + x['title'] + '?', 'Asterisk counts calls and times of today from zero. The order “fewest calls” starts again too. Reports stay as they are.', 'Reset')) this.act('reset', x['name'], '', 'The counters start again.'); }
}
