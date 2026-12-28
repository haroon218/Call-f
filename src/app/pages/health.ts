import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, when, words } from '../core/util';
import { KIT } from '../kit';
import { Chart } from '../kit/charts';
import { TestCall, TryRoute } from '../kit/calltest';

const LEVEL: Record<string, [string, string, string]> = { bad: ['Problem', 'bad', 'warn'], warn: ['Warning', 'ring', 'warn'], info: ['Note', '', 'info'], ok: ['Works', 'free', 'check'] };
const TRUNK: Record<string, [string, string]> = { online: ['Reachable', 'free'], registered: ['Signed in', 'free'], offline: ['No answer', 'bad'], rejected: ['Sign-in refused', 'bad'], waiting: ['Not signed in', 'bad'], off: ['Switched off', ''] };

/** The state of the phone system: what is wrong, why, and what to do. The platform sees all companies, a company sees itself. */
@Component({
  selector: 'sy-health', imports: [KIT, Chart, TestCall, TryRoute], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Phone health</h1><p>@if (d()) { Checked {{ h()['at'] | ago }} in {{ h()['took_ms'] }} ms. The server looks at everything once a minute by itself. } @else { Checking the phone system. }</p></div><button class="btn main" [disabled]="busy()" (click)="load(true)"><sy-icon name="refresh" [size]="16" />{{ busy() ? 'Checking' : 'Check now' }}</button></div>
      @if (d(); as d) {
        <section class="state" [class]="'state ' + h()['level']"><sy-icon [name]="h()['level'] === 'ok' ? 'check' : 'warn'" [size]="24" /><div class="grow"><h2>{{ headline() }}</h2><p>{{ h()['level'] === 'ok' ? 'All ' + h()['checks'].length + ' checks passed.' : 'The most serious one is at the top. Each comes with what to do about it.' }}</p></div>
          <div class="count"><b class="num">{{ n('bad') }}</b>Problems</div><div class="count"><b class="num">{{ n('warn') }}</b>Warnings</div><div class="count"><b class="num">{{ n('ok') }}</b>Working</div></section>
        @if (platform) { <section class="kpis">
          <div><b>{{ f()['calls'] ?? 0 }}</b><span>Calls now</span></div><div><b>{{ f()['channels'] ?? 0 }}</b><span>Open lines</span></div><div><b>{{ f()['phones_on'] ?? 0 }} <small>of {{ f()['phones'] ?? 0 }}</small></b><span>Phones connected</span></div><div><b>{{ upTrunks() }} <small>of {{ onTrunks() }}</small></b><span>Carriers reachable</span></div><div><b>{{ f()['mos'] ? f()['mos'].toFixed(1) : 'n/a' }}@if (f()['mos']) { <small> of 4.4</small> }</b><span>Sound quality, last day</span></div><div><b>{{ gb(f()['recordings_free']) }}</b><span>Free for recordings</span></div></section> }
        <div class="cols"><div class="stack">
          <section class="panel"><header><h2>What needs attention</h2>
            @if (companies().length > 1) { <select class="in co" aria-label="Company" [ngModel]="co()" (ngModelChange)="co.set($event)"><option value="">All companies</option>@for (c of companies(); track c) { <option [value]="c">{{ c }}</option> }</select> }</header>
            <ul class="find">@for (c of issues(); track c['key']) { <li [class]="lv(c)[1]"><span [class]="'mark ' + lv(c)[1]"><sy-icon [name]="lv(c)[2]" [size]="17" /></span><div class="grow"><h3>{{ c['title'] }}</h3>@if (c['text']) { <p>{{ c['text'] }}</p> }@if (c['fix']) { <p class="fix"><b>What to do</b> {{ c['fix'] }}</p> }<small>{{ lv(c)[0] }}, {{ c['area'] }}{{ platform && c['company'] ? ', ' + c['company'] : '' }}{{ began()[c['key']] ? ', since ' + at(began()[c['key']]) : '' }}</small></div>
              @if (c['key'] === 'stray') { <button class="btn small" (click)="endLines()">End lost lines</button> } @else if (c['admin'] || c['link']) { <button class="btn small" (click)="go(c)">{{ c['admin'] || !platform ? 'Open page' : 'Open company' }}</button> }</li> }
              @empty { <li class="none"><sy-icon name="check" [size]="18" />Nothing needs attention{{ co() ? ' at ' + co() : '' }}.</li> }</ul></section>
          <section class="panel"><header><h2>Carriers</h2></header><div class="grid-table"><table><thead><tr><th>Carrier</th>@if (platform) { <th>Used by</th> }<th>State</th><th class="r">Answer time</th><th>Lines in use</th><th class="r">Failed, last hour</th><th class="r">Sound</th><th></th></tr></thead><tbody>
            @for (t of h()['trunks']; track t['id']) { <tr><td><b>{{ t['name'] }}</b>@if (t['secure']) { <sy-icon [name]="t['tls_problem'] ? 'warn' : 'lock'" [size]="13" [title]="t['tls_problem'] || 'Encrypted line'" /> }<small class="mono">{{ t['host'] }}</small></td>@if (platform) { <td>{{ t['company'] || 'Every company' }}</td> }<td><span [class]="'tag ' + ts(t)[1]">{{ ts(t)[0] }}</span>@if (t['last_good']) { <small>Last answered {{ t['last_good'] | when }}</small> }</td><td class="r num">{{ t['rtt_ms'] ? ms(t['rtt_ms']) : '' }}</td><td><div class="use"><span class="bar"><i [style.width.%]="(100 * t['used']) / t['max']"></i></span><span class="num">{{ t['used'] }} of {{ t['max'] }}</span></div></td><td class="r num" [class.badtxt]="t['failed']">{{ t['tried'] ? t['failed'] + ' of ' + t['tried'] : 'No calls' }}</td><td class="r num">{{ t['mos'] ? t['mos'].toFixed(1) : '' }}</td><td class="r">@if (t['enabled'] && canCall) { <button class="btn small" (click)="test.set({ trunk_id: t['id'], name: t['name'] })">Test call</button> }</td></tr> }
            @empty { <tr><td colspan="9"><div class="empty"><h3>No carriers</h3><p>{{ platform ? 'Add a shared carrier, so that companies can call outside.' : 'Add a trunk, or ask your provider for a shared one.' }}</p></div></td></tr> }</tbody></table></div></section>
          <section class="panel"><header><h2>Outgoing calls that failed</h2><span class="faint">Last 7 days</span></header><div class="grid-table"><table><thead><tr><th>Time</th>@if (platform) { <th>Company</th> }<th>Number</th><th>Carrier</th><th>Result</th><th>Why</th></tr></thead><tbody>@for (c of d['failures']; track c['id']) { <tr><td>{{ c['started_at'] | when }}</td>@if (platform) { <td>{{ c['company'] }}</td> }<td class="num">{{ c['to_number'] }}</td><td>{{ c['trunk'] || 'None' }}</td><td><span class="tag bad">{{ w(c['result']) }}</span></td><td class="why">{{ c['reason'] || (c['result'] === 'no_balance' ? 'The balance was used up.' : '') }}</td></tr> } @empty { <tr><td colspan="6" class="faint">No failed calls.</td></tr> }</tbody></table></div></section>
          <section class="panel"><header><h2>Calls with bad sound</h2><span class="faint">Last 7 days</span></header><div class="grid-table"><table><thead><tr><th>Time</th>@if (platform) { <th>Company</th> }<th>Where</th><th class="r">Quality</th><th class="r">Lost packets</th><th class="r">Jitter</th><th class="r">Delay</th></tr></thead><tbody>@for (c of d['poor']; track $index) { <tr><td>{{ c['at'] | when }}</td>@if (platform) { <td>{{ c['company'] }}</td> }<td>{{ c['agent'] ? 'Phone of ' + c['agent'] : c['trunk'] || 'Outside' }}</td><td class="r"><span class="tag bad">{{ c['silent'] ? 'No sound' : c['mos'].toFixed(1) }}</span></td><td class="r num">{{ c['loss'] }}%</td><td class="r num">{{ c['jitter_ms'] }} ms</td><td class="r num">{{ c['rtt_ms'] }} ms</td></tr> } @empty { <tr><td colspan="7" class="faint">No calls with bad sound.</td></tr> }</tbody></table></div></section>
          <section class="panel"><header><h2>Problems that are over</h2></header><div class="grid-table"><table><thead><tr><th>Problem</th>@if (platform) { <th>Company</th> }<th>Started</th><th class="r">Lasted</th></tr></thead><tbody>@for (e of d['history']; track e['id']) { <tr><td><i [class]="'dot ' + (e['level'] === 'bad' ? 'bad' : 'ring')"></i> {{ e['title'] }}</td>@if (platform) { <td>{{ e['company'] }}</td> }<td>{{ e['started_at'] | when }}</td><td class="r num">{{ took(e) | span }}</td></tr> } @empty { <tr><td colspan="4" class="faint">Nothing yet.</td></tr> }</tbody></table></div></section>
        </div>
        <aside class="stack">
          <sy-try-route [base]="base" />
          <section class="panel pad"><h2>Calls in the last 24 hours</h2><sy-chart [rows]="hours()" [series]="cs" x="t" [height]="170" label="Calls and failed calls for each hour" /></section>
          <section class="panel"><header><h2>What was checked</h2></header>@for (a of areas(); track a.name) { <details [open]="a.bad"><summary><span class="grow">{{ a.name }}</span>@if (a.bad) { <span class="tag bad">{{ a.bad }}</span> } @else { <sy-icon class="okay" name="check" [size]="16" /> }</summary><ul>@for (c of a.list; track c['key']) { <li><i [class]="'dot ' + (lv(c)[1] || '')"></i><div><b>{{ c['title'] }}</b>@if (c['level'] === 'ok' || c['level'] === 'info') { <small>{{ c['text'] }}</small> }</div></li> }</ul></details> }</section>
        </aside></div>
      } @else { <div class="skeleton" style="height:90px"></div><div class="skeleton" style="height:360px;margin-top:16px"></div> }
    </div>
    @if (test(); as t) { <sy-test-call [trunk]="t['trunk_id']" [name]="t['name']" [base]="base" (close)="test.set(null); load()" /> }`,
  styles: `
    .state{display:flex;align-items:center;gap:14px;padding:14px 18px;border-radius:var(--r);margin-bottom:12px;background:var(--free-bg);color:var(--free)}.state.bad{background:var(--bad-bg);color:var(--bad)}.state.warn{background:var(--ring-bg);color:var(--ring)}.state h2{font-size:17px}.state p{color:var(--ink-2)}.count{color:var(--ink-2);font-size:12.5px;text-align:center;min-width:74px}.count b{display:block;font-size:22px;line-height:1.1;color:var(--ink);font-weight:600}
    .kpis small{display:inline;font-size:14px;color:var(--ink-3);font-weight:500}.cols{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}small{display:block;color:var(--ink-3);font-size:12.5px}.co{width:200px}
    .find>li{display:flex;gap:12px;align-items:flex-start;padding:13px 16px;border-bottom:1px solid var(--line)}.find>li:last-child{border:0}.find p{color:var(--ink-2);max-width:82ch}.find .fix{color:var(--ink);margin-top:3px}.fix b{font-weight:600;margin-right:4px}.find small{margin-top:4px}.mark{width:30px;height:30px;border-radius:6px;display:grid;place-items:center;flex:none;background:var(--away-bg);color:var(--ink-2)}.mark.bad{background:var(--bad-bg);color:var(--bad)}.mark.ring{background:var(--ring-bg);color:var(--ring)}.none{color:var(--free);align-items:center!important}
    .use{display:flex;gap:9px;align-items:center;white-space:nowrap}.use .bar{width:48px;height:5px}td b{font-weight:560}.badtxt{color:var(--bad)}.why{min-width:240px;color:var(--ink-2)}td .dot{display:inline-block;margin-right:6px}
    aside h2{margin-bottom:2px}
    details{border-bottom:1px solid var(--line)}details:last-child{border:0}summary{display:flex;gap:8px;align-items:center;padding:10px 16px;cursor:pointer;font-weight:550;list-style:none}summary::-webkit-details-marker{display:none}summary:hover{background:var(--sunk)}.okay{color:var(--free)}details li{display:flex;gap:10px;padding:4px 16px 8px}details .dot{margin-top:6px}details b{font-weight:500}
    @media(max-width:1180px){.cols{grid-template-columns:1fr}}@media(max-width:700px){.state{flex-wrap:wrap}.state .grow{flex:1 1 calc(100% - 60px)}.state .count{margin-left:0}.find>li{flex-wrap:wrap}}`,
})
export class Health {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router);
  platform = this.router.url.startsWith('/platform'); base = this.platform ? '/platform/health' : '/telephony/health'; canCall = this.platform || this.api.can('telephony.edit');
  d = signal<Row | null>(null); busy = signal(false); co = signal(''); test = signal<Row | null>(null);
  cs = [{ key: 'ok', label: 'Went through', color: 'var(--s1)' }, { key: 'failed', label: 'Failed', color: 'var(--s2)' }];
  h = computed<Row>(() => this.d()!['health']); f = computed<Row>(() => this.h()['figures'] ?? {});
  hours = computed<Row[]>(() => this.d()!['hours'].map((x: Row) => ({ t: String(new Date(x['at']).getHours()).padStart(2, '0') + ':00', ok: x['calls'] - x['failed'], failed: x['failed'] })));
  began = computed<Row>(() => Object.fromEntries(this.d()!['open'].map((e: Row) => [e['key'], e['started_at']])));
  companies = computed(() => [...new Set<string>(this.h()['checks'].filter((c: Row) => c['level'] !== 'ok').map((c: Row) => c['company']).filter(Boolean))].sort());
  issues = computed<Row[]>(() => this.h()['checks'].filter((c: Row) => c['level'] !== 'ok' && (!this.co() || c['company'] === this.co())));
  areas = computed(() => { const m = new Map<string, Row[]>(); for (const c of this.h()['checks']) m.set(c['area'], [...(m.get(c['area']) ?? []), c]); return [...m].map(([name, list]) => ({ name, list, bad: list.filter((c) => c['level'] === 'bad' || c['level'] === 'warn').length })).sort((a, b) => b.bad - a.bad || a.name.localeCompare(b.name)); });
  onTrunks = computed(() => this.h()['trunks'].filter((t: Row) => t['enabled']).length); upTrunks = computed(() => this.h()['trunks'].filter((t: Row) => ['online', 'registered'].includes(t['state'])).length);
  headline = computed(() => { const b = this.n('bad'), w = this.n('warn'), p = (n: number, a: string) => `${n} ${a}${n === 1 ? '' : 's'}`; return b ? p(b, 'problem') + (w ? ' and ' + p(w, 'warning') : '') : w ? p(w, 'warning') : 'The phone system is healthy'; });
  constructor() {
    this.load(); const t = setInterval(() => !document.hidden && this.load(), 20000); inject(DestroyRef).onDestroy(() => clearInterval(t));
  }
  n = (l: string) => this.h()['checks'].filter((c: Row) => c['level'] === l).length;
  lv = (c: Row) => LEVEL[c['level']]; ts = (t: Row) => TRUNK[t['state']] ?? ['Unknown', '']; w = words;
  ms = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + ' s' : Math.max(1, Math.round(n)) + ' ms');
  at = when;
  gb = (n?: number) => (n ? (n >= 2 ** 40 ? (n / 2 ** 40).toFixed(1) + ' TB' : Math.round(n / 2 ** 30) + ' GB') : 'n/a');
  took = (e: Row) => (Date.parse(e['ended_at']) - Date.parse(e['started_at'])) / 1000;
  async load(fresh = false) { if (fresh) this.busy.set(true); const d = await this.api.get(this.base + (fresh ? '?fresh=1' : '')).catch((e) => { if (fresh || !this.d()) this.ui.err(e); }); this.busy.set(false); if (d) this.d.set(d); }
  async go(c: Row) { if (c['admin']) this.router.navigateByUrl(c['admin']); else if (!this.platform) this.router.navigateByUrl(c['link']); else this.api.open(c['company_id'], c['link']).catch(this.ui.err); }
  async endLines() { const r = await this.ui.run<any>(this.api.post(this.base + '/end-lines')); if (r) { this.ui.say(r.ended === 1 ? '1 line ended.' : r.ended + ' lines ended.'); this.load(true); } }
}
