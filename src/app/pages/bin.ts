import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const DAYS: [number, string][] = [[0, 'Delete at once'], [7, '7 days'], [14, '14 days'], [30, '30 days'], [60, '60 days'], [90, '90 days'], [180, '180 days']];
/** Words for what went along. Everything else is counted together. */
const PARTS: Record<string, string> = {
  notes: 'Notes', tasks: 'Tasks', ticket_items: 'Messages and history', media_files: 'Files', record_files: 'Files', deals: 'Deals', contacts: 'Contacts', tickets: 'Tickets', calls: 'Calls', orders: 'Orders', conversations: 'Chats', emails: 'Emails', sms: 'SMS',
  payments: 'Payments', parcels: 'Parcels', quotes: 'Quotes', bills: 'Invoices', meetings: 'Meetings', deal_moves: 'Steps of the deal', quote_events: 'History', paper_people: 'People who sign', paper_log: 'History', paper_looks: 'Visits', papers: 'Documents', quote_versions: 'Older versions', visitors: 'Website visits', carts: 'Carts', consents: 'Consents',
  topic_choices: 'Choices of topics', reward_moves: 'Points', reward_members: 'Membership', survey_answers: 'Answers', campaign_contacts: 'Numbers to call', record_log: 'History', records: 'Records', campaigns: 'Campaigns', messages: 'Messages', bill_plans: 'Repeating invoices',
  sequence_people: 'Series they are in', outreach_people: 'People it went to', shop_items: 'Products', chat_products: 'Products', chat_orders: 'Chat orders', flow_versions: 'Older versions', help_notes: 'Notes of readers', bill_events: 'History',
};

/** What people deleted, and the way back. */
@Component({
  selector: 'sy-bin', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Recycle bin</h1><p>What you or a colleague deleted waits here. It comes back with everything that belonged to it.</p></div>
      @if (d(); as d) { @if (manage) { <label class="keep"><span>Keep for</span><select class="in" [ngModel]="d['days']" (ngModelChange)="keep(+$event)" aria-label="Keep for">@for (x of days(); track x[0]) { <option [ngValue]="x[0]">{{ x[1] }}</option> }</select></label> } }</div>
    @if (d(); as d) { @if (!d['days']) { <p class="note">Nothing is kept now: what somebody deletes is gone at once.@if (!manage) { An administrator can change that. }</p> }
      <section class="panel"><div class="tools"><div class="find"><sy-icon name="search" [size]="15" /><input class="in" type="search" placeholder="Search names and people" aria-label="Search" [ngModel]="q()" (ngModelChange)="q.set($event); soon()"></div>
        <select class="in" aria-label="Kind" [ngModel]="kind()" (ngModelChange)="kind.set($event); load()"><option value="">Everything</option>@for (k of d['kinds']; track k.res) { <option [value]="k.res">{{ k.label }}, {{ k.n }}</option> }</select><span class="grow"></span>
        @if (picked().size) { <button class="btn main small" [disabled]="busy()" (click)="back([...picked()])"><sy-icon name="undo" [size]="15" />Bring back {{ picked().size }}</button>@if (manage) { <button class="btn small danger" [disabled]="busy()" (click)="drop([...picked()])">Delete for good</button> } }
        @else if (manage && all()) { <button class="btn small" [disabled]="busy()" (click)="drop([])">Empty the bin</button> }</div>
        @if (rows().length) { <div class="grid-table"><table><thead><tr><th class="ck"><input type="checkbox" aria-label="Choose all on this page" [checked]="picked().size === rows().length" (change)="pickAll()"></th><th>What</th><th>Deleted by</th><th>When</th><th>Goes for good</th><th><span class="sr">Action</span></th></tr></thead>
          <tbody>@for (r of rows(); track r['id']) { <tr class="go" (click)="show(r)"><td class="ck" (click)="$event.stopPropagation()"><input type="checkbox" [attr.aria-label]="'Choose ' + r['title']" [checked]="picked().has(r['id'])" (change)="pick(r['id'])"></td><td><button class="what">{{ r['title'] || 'No name' }}</button><small>{{ cap(r) + (r['n'] ? ', with ' + r['n'] + ' more' : '') }}</small></td><td>{{ r['who'] || 'An app' }}</td><td [title]="r['at'] | when">{{ r['at'] | ago }}</td><td class="num">{{ left(r) }}</td><td class="act"><button class="btn small" [disabled]="busy()" (click)="$event.stopPropagation(); back([r['id']])">Bring back</button></td></tr> }</tbody></table></div>
          @if (more()) { <div class="foot"><button class="btn small" (click)="load(true)">Show older ones</button></div> }
        } @else { <div class="empty"><sy-icon name="trash" [size]="22" /><h3>{{ q() || kind() ? 'Nothing found' : 'The bin is empty' }}</h3><p>{{ q() || kind() ? 'Try other words or another kind.' : 'When somebody deletes a contact, a deal, a campaign or a page, it waits here.' }}</p></div> }</section>
      <p class="faint">Phones, queues, users, numbers, connections and ads are not in it, because they also live in other systems. Deleting a person after a data request removes them here too.</p>
    } @else { <div class="skeleton" style="height:420px"></div> }</div>
    @if (open(); as o) { <sy-drawer [title]="o['title'] || 'No name'" [width]="440" (close)="open.set(null)"><dl class="facts"><dt>Kind</dt><dd>{{ cap(o) }}</dd><dt>Deleted by</dt><dd>{{ o['who'] || 'An app' }}</dd><dt>When</dt><dd>{{ o['at'] | when }}</dd><dt>Goes for good</dt><dd>{{ o['until'] | when }}</dd></dl>
      @if (parts(); as p) { @if (p.went.length) { <h3>Went along</h3><ul>@for (x of p.went; track x[0]) { <li><span>{{ x[0] }}</span><b class="num">{{ x[1] | money }}</b></li> }</ul> }@if (p.lost.length) { <h3>Stayed, without the link</h3><ul>@for (x of p.lost; track x[0]) { <li><span>{{ x[0] }}</span><b class="num">{{ x[1] | money }}</b></li> }</ul> }@if (!p.went.length && !p.lost.length) { <p class="muted">Nothing else hung on it.</p> } @else { <p class="faint">All of it comes back, and the links are made again.</p> } } @else { <div class="skeleton" style="height:120px"></div> }
      <ng-container foot>@if (manage) { <button class="btn danger" [disabled]="busy()" (click)="drop([o['id']])">Delete for good</button> }<span class="grow"></span><button class="btn main" [disabled]="busy()" (click)="back([o['id']])">Bring back</button></ng-container></sy-drawer> }`,
  styles: `.keep{display:flex;align-items:center;gap:10px;color:var(--ink-2)}.keep select{width:160px}.tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid var(--line)}.tools select{width:210px}.find{position:relative;width:260px}.find sy-icon{position:absolute;left:11px;top:50%;translate:0 -50%;color:var(--ink-3)}.find .in{padding-left:33px;width:100%}.ck{width:38px}small{display:block;color:var(--ink-2);font-size:13px}.what{font-weight:560;color:var(--ink);text-align:left}.go{cursor:pointer}.act{text-align:right}.foot{padding:12px;text-align:center}.note{margin-bottom:14px}.panel{margin-bottom:14px}.facts{display:grid;grid-template-columns:auto 1fr;gap:8px 20px;margin:0 0 18px}.facts dt{color:var(--ink-2)}.facts dd{margin:0}h3{font-size:13.5px;margin:16px 0 6px}ul{list-style:none;margin:0;padding:0}li{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)}@media(max-width:640px){.find,.tools select{width:100%}}`,
})
export class Bin {
  private api = inject(Api); private ui = inject(Ui); private ref = inject(DestroyRef); private t = 0;
  manage = this.api.can('privacy.edit'); d = signal<Row | null>(null); rows = signal<Row[]>([]); more = signal(false); q = signal(''); kind = signal(''); picked = signal<Set<number>>(new Set()); open = signal<Row | null>(null); parts = signal<{ went: [string, number][]; lost: [string, number][] } | null>(null); busy = signal(false);
  all = computed(() => (this.d()?.['kinds'] ?? []).reduce((n: number, k: Row) => n + k['n'], 0));
  days = computed(() => { const d = this.d()?.['days'] ?? 30; return DAYS.some((x) => x[0] === d) ? DAYS : [...DAYS, [d, d + ' days'] as [number, string]].sort((a, b) => a[0] - b[0]); });
  constructor() { this.load(); inject(Live).soon(['bin'], () => this.load(), this.ref, 600); }
  soon() { clearTimeout(this.t); this.t = setTimeout(() => this.load(), 250) as any; }
  async load(on = false) {
    const last = on ? this.rows().at(-1)?.['id'] : 0, r = await this.ui.run(this.api.get(`/bin?q=${encodeURIComponent(this.q())}&kind=${this.kind()}&before=${last || 0}`)); if (!r) return;
    this.d.set(r); this.more.set(r.rows.length > 50); const l = r.rows.slice(0, 50); this.rows.update((o) => (on ? [...o, ...l] : l)); const here = new Set(this.rows().map((x) => x['id'])); this.picked.update((p) => new Set([...p].filter((x) => here.has(x))));
  }
  cap = (r: Row) => { const s: string = this.d()!['one'][r['res']] ?? ''; return s.charAt(0).toUpperCase() + s.slice(1); };
  left(r: Row) { const n = Math.ceil((+new Date(r['until']) - Date.now()) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`; }
  pick(n: number) { this.picked.update((p) => { const s = new Set(p); if (!s.delete(n)) s.add(n); return s; }); }
  pickAll() { this.picked.update((p) => (p.size === this.rows().length ? new Set() : new Set(this.rows().map((r) => r['id'])))); }
  async show(r: Row) {
    this.parts.set(null); this.open.set(r); const l: Row[] = (await this.ui.run(this.api.get('/bin/' + r['id']))) ?? [];
    const sum = (kind: string) => { const m = new Map<string, number>(); for (const x of l) if (x['kind'] === kind) { const k = PARTS[x['tab']] ?? (kind === 'row' ? 'Its own details' : 'Other places'); m.set(k, (m.get(k) ?? 0) + x['n']); } return [...m].sort((a, b) => b[1] - a[1]); };
    this.parts.set({ went: sum('row'), lost: sum('link') });
  }
  async back(ids: number[]) {
    this.busy.set(true); const r = await this.ui.run(this.api.post('/bin/restore', { ids })); this.busy.set(false); if (!r) return;
    this.ui.say(r.failed ? `${r.done} are back, ${r.failed} not: ${r.why}` : (r.done === 1 ? 'It is back.' : r.done + ' are back.') + (r.lost ? ` ${r.lost} small parts are not, because what they belonged to is gone.` : ''), r.failed ? 'error' : 'good'); this.open.set(null); this.load();
  }
  async drop(ids: number[]) {
    const n = ids.length || this.all(); if (!(await this.ui.confirm(ids.length ? `Delete ${n === 1 ? 'this' : 'these ' + n} for good?` : `Empty the bin, ${n} ${n === 1 ? 'thing' : 'things'}?`, 'Nobody can bring it back after this.', 'Delete for good'))) return;
    this.busy.set(true); const r = await this.ui.run(this.api.post('/bin/empty', ids.length ? { ids } : { all: true })); this.busy.set(false); if (r) { this.ui.say('Gone for good.'); this.open.set(null); this.load(); }
  }
  async keep(days: number) {
    const was = this.d()!['days']; if (days < was && !(await this.ui.confirm(days ? `Keep things for ${days} days?` : 'Delete at once from now on?', days ? 'What waits here for longer goes for good now.' : 'The bin is emptied now, and nothing can be brought back any more.', days ? 'Keep ' + days + ' days' : 'Delete at once'))) { this.d.update((d) => ({ ...d! })); this.load(); return; }
    if ((await this.ui.run(this.api.put('/bin/days', { days }), 'Saved.')) !== undefined) { await this.api.loadMe(); this.load(); }
  }
}
