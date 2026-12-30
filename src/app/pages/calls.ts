import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-calls', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Call history<sy-sees k="calls" /></h1><p>{{ total() | money }} calls{{ busyF() ? ' match' : '' }}.</p></div></div>
      <section class="panel"><header class="flt">
        <input class="in s" type="search" placeholder="Name or number" aria-label="Name or number" #q (input)="type(q.value)">
        <select class="in" aria-label="Direction" #d (change)="put('direction', d.value)"><option value="">In and out</option><option value="inbound">Inbound</option><option value="outbound">Outbound</option><option value="internal">Internal</option></select>
        @if (wa || web) { <select class="in" aria-label="Way" #y (change)="put('via', y.value)"><option value="">Any way</option><option value="phone">Phone</option>@if (wa) { <option value="whatsapp">WhatsApp</option> }@if (web) { <option value="web">Website</option> }</select> }
        <select class="in" aria-label="Result" #r (change)="put('result', r.value)"><option value="">Any result</option>@for (x of ['answered','abandoned','no_answer','busy','voicemail','callback','failed','declined','not_allowed','not_reached']; track x) { <option [value]="x">{{ x | words }}</option> }</select>
        <sy-pick class="p" ref="queues" placeholder="Queue" label="Queue" (valueChange)="put('queue', $event)" /><sy-pick class="p" ref="users" placeholder="Agent" label="Agent" (valueChange)="put('agent', $event)" /><sy-pick class="p" ref="dispositions" placeholder="Outcome" label="Outcome" (valueChange)="put('disposition', $event)" />
        <select class="in" aria-label="Period" #w (change)="put('from', w.value ? from(+w.value) : '')"><option value="">Any time</option><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></header>
        @if (rows(); as rs) { <div class="grid-table"><table><thead><tr><th></th><th>Who</th>@if (said()) { <th>What it was about</th> }<th>Result</th><th>Agent</th><th>Queue</th><th>Outcome</th><th class="r">Waited</th><th class="r">Talked</th><th class="r">Score</th><th>When</th><th></th></tr></thead><tbody>
          @for (c of rs; track c['id']) { <tr class="go" tabindex="0" (click)="open.set(c['id'])" (keydown.enter)="open.set(c['id'])"><td class="ic"><sy-icon [name]="c['direction'] === 'inbound' ? 'in' : c['direction'] === 'outbound' ? 'outgoing' : 'swap'" [size]="16" [title]="c['direction']" /></td><td><b>{{ c['contact'] || (num(c) | nr) }}</b>@if (c['via'] | via; as v) { <sy-icon class="wa" [name]="v === 'Website' ? 'globe' : 'whatsapp'" [size]="14" [title]="v + ' call'" /> }@if (c['contact']) { <small class="num">{{ num(c) | nr }}</small> }</td>@if (said()) { <td class="ab"><div>@if (c['mood'] === 'unhappy') { <i title="Unhappy customer"></i> }{{ c['summary'] }}</div></td> }<td><span [class]="'tag ' + (c['result'] | tone)">{{ (c['result'] || c['status']) | words }}</span></td><td>{{ c['agent'] }}</td><td>{{ c['queue'] }}</td><td>{{ c['disposition'] }}</td><td class="r num">{{ c['wait_seconds'] ? (c['wait_seconds'] | clock) : '' }}</td><td class="r num">{{ c['talk_seconds'] ? (c['talk_seconds'] | clock) : '' }}</td><td class="r num">{{ c['score'] ? c['score'] + '%' : '' }}</td><td>{{ c['started_at'] | when }}</td><td>@if (c['recordings']) { <sy-icon name="play" [size]="15" title="Has a recording" /> }</td></tr> }
          @empty { <tr><td colspan="12"><div class="empty"><h3>No calls{{ busyF() ? ' match' : ' yet' }}</h3><p>{{ busyF() ? 'Change the filters.' : 'Every call is listed here with its recording and outcome.' }}</p></div></td></tr> }</tbody></table></div>
          @if (total() > 50) { <footer><span class="faint">Page {{ page() }} of {{ pages() }}</span><button class="btn small" [disabled]="page() === 1" (click)="page.set(page() - 1)">Newer</button><button class="btn small" [disabled]="page() >= pages()" (click)="page.set(page() + 1)">Older</button></footer> } } @else { <div class="pad"><div class="skeleton" style="height:300px"></div></div> }</section>
    </div>
    @if (open(); as o) { <sy-call-detail [id]="o" [close]="shut" /> }`,
  styles: '.ab{max-width:280px;white-space:normal!important}.ab div{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;line-height:1.4;color:var(--ink-2)}.ab i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--bad);margin-right:6px}.flt{flex-wrap:wrap}.flt .in{width:auto}.flt .s{width:200px}.flt .p{width:140px}.ic{color:var(--ink-3);width:34px}small{display:block;color:var(--ink-3)}.wa{display:inline-block;margin-left:6px;vertical-align:-2px}b{font-weight:580}footer{display:flex;gap:8px;justify-content:flex-end;align-items:center;padding:10px 14px;border-top:1px solid var(--line)}',
})
export class Calls {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui); openId = input<string>(undefined, { alias: 'open' });
  rows = signal<Row[] | null>(null); said = computed(() => !!this.rows()?.some((c) => c['summary'])); total = signal(0); page = signal(1); f = signal<Row>({}); open = signal<number | null>(null); shut = () => this.open.set(null); private t: any; private n = 0;
  web = this.api.can('floor.view|calls.view') && (this.api.me()?.['company']?.modules ?? []).includes('calls');
  wa = (this.api.me()?.['menu'] ?? []).some((m: Row) => ['wa-calls', 'call-permissions'].includes(m['key']));
  pages = computed(() => Math.max(1, Math.ceil(this.total() / 50))); busyF = computed(() => Object.values(this.f()).some(Boolean));
  num = (c: Row) => (c['direction'] === 'inbound' ? c['from_number'] : c['to_number']); from = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
  constructor() { effect(() => { const f = this.f(), p = this.page(); untracked(() => this.load(f, p)); }); }
  ngOnInit() { if (this.openId()) this.open.set(+this.openId()!); }
  put(k: string, v: any) { this.page.set(1); this.f.update((f) => ({ ...f, [k]: v ?? '' })); }
  type(v: string) { clearTimeout(this.t); this.t = setTimeout(() => this.put('q', v), 250); }
  async load(f: Row, p: number) { const n = ++this.n, q = new URLSearchParams({ page: String(p) }); for (const [k, v] of Object.entries(f)) if (v) q.set(k, String(v)); const r = await this.api.get('/calls?' + q).catch(this.ui.err); if (n === this.n) { this.rows.set(r?.rows ?? []); this.total.set(r?.total ?? 0); } }
}
