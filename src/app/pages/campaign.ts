import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api, Field } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, pct, span, words } from '../core/util';
import { Cond, KIT } from '../kit';
import { CHARTS } from '../kit/charts';
import { AddPeople, HOW, Progress } from './dialkit';
import { Talks } from './dialtalks';

/** One campaign: what it does now, its lists, its conditions and its results. */
@Component({
  selector: 'sy-campaign', imports: [...KIT, ...CHARTS, AddPeople, Progress, Talks], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (c(); as c) {
    <div class="head"><div><a class="back" routerLink="/campaigns"><sy-icon name="left" [size]="15" />Campaigns</a><h1>{{ c['name'] }}<span [class]="'tag ' + (c['status'] | tone)">{{ c['status'] | words }}</span></h1><p>{{ c['mode'] | words }}: {{ how[c['mode']] }}</p></div>
      @if (edit) { <div class="row wrap"><button class="btn" (click)="phone = ''; test.set(true)"><sy-icon name="phone" [size]="16" />Test call</button><button class="btn" (click)="form.set(true)"><sy-icon name="gear" [size]="16" />Settings</button>@if (c['status'] === 'running') { <button class="btn main" (click)="act('pause')"><sy-icon name="pause" [size]="16" />Pause</button> } @else { <button class="btn main" [disabled]="!st()?.['counts'].total && !c['keep_open']" (click)="act('start')"><sy-icon name="play" [size]="16" />Start</button> }</div> }</div>
    @if (st(); as s) {
      @let n = s['counts']; @let t = stats()?.['totals'];
      <div class="kpis"><div><b>{{ n.pending | money }}</b><span>to call</span></div><div><b>{{ n.ready | money }}</b><span>can be called now</span></div><div><b>{{ t?.attempts ?? 0 | money }}</b><span>calls made</span></div><div><b>{{ pct(t?.people, t?.attempts) }}%</b><span>of calls answered</span></div>@if (c['mode'] === 'broadcast') { <div><b>{{ n.done | money }}</b><span>people finished</span></div> } @else { <div><b>{{ ab() }}%</b><span>nobody free, limit {{ c['abandon_cap'] || 3 }}%</span></div>@if (c['mode'] === 'ai') { <div><b>{{ s['agents'].ready }}</b><span>AI lines free</span></div> } @else { <div><b>{{ s['agents'].ready }} of {{ s['agents'].signed }}</b><span>agents free</span></div> } }</div>
      @for (w of s['why']; track w.text) { <p class="note" [class.warn]="w.level === 'warn'" [class.bad]="w.level === 'bad'"><sy-icon [name]="w.level === 'info' ? 'info' : 'warn'" [size]="16" /><span>{{ w.text }}@if (w.path === '/lead-lists' && edit) { <button class="link" (click)="add.set(true)">Add people</button> } @else if (w.path && can(w.path)) { <a [routerLink]="w.path">Open</a> }</span></p> }
      <div class="g"><div class="stack">
        <section class="panel"><header><h2>Lead lists</h2><span class="faint">{{ mixes[c['mix']] }}</span>@if (edit) { <button class="btn small" (click)="add.set(true)"><sy-icon name="plus" [size]="15" />Add people</button> }</header>
          <div class="grid-table"><table><thead><tr><th>List</th><th>Progress</th><th class="r">People</th><th class="r">Left</th>@if (c['mix'] === 'share') { <th class="r">Share</th> }<th>On</th></tr></thead><tbody>@for (l of s['lists']; track l.id) { <tr class="go" [routerLink]="'/lead-lists/' + l.id"><td><b>{{ l.name }}</b>@if (l.expires_on) { <small>until {{ l.expires_on | day }}</small> }</td><td style="width:34%"><sy-progress [of]="l.stats" /></td><td class="r num">{{ l.stats.total | money }}</td><td class="r num">{{ l.stats.pending | money }}</td>
            @if (c['mix'] === 'share') { <td class="r" (click)="$event.stopPropagation()"><input class="in sh" type="number" min="0" max="100" [attr.aria-label]="'Share of ' + l.name" [disabled]="!edit" [value]="l.share" #v (change)="list(l, { share: +v.value })"></td> }
            <td (click)="$event.stopPropagation()"><button role="switch" class="swt" [disabled]="!edit" [attr.aria-checked]="l.active" [attr.aria-label]="l.name + ' is called'" (click)="list(l, { active: !l.active })"><i></i></button></td></tr> } @empty { <tr><td colspan="6"><div class="empty"><h3>No people yet</h3><p>Add a file or choose people from your contacts.</p></div></td></tr> }</tbody></table></div></section>
        @if (c['mode'] === 'ai' && talks(); as t) { <sy-talks [t]="t" [id]="+id()" /> }
        <section class="panel"><header><h2>Conditions</h2><span class="faint" role="status">{{ fits() }}</span></header><div class="pad stack"><p class="help">Without conditions, everybody in the lists is called. Use the columns of your file or what you know about the contact.</p>
          @if (edit) { <sy-filters res="campaign_contacts" [more]="cols()" [skip]="skip" [conds]="conds()" (condsChange)="set($event)" />@if (dirty()) { <div class="row"><button class="btn small main" (click)="keep()">Save conditions</button><button class="btn small quiet" (click)="conds.set(c['filter'] ?? []); dirty.set(false); count()">Undo</button></div> } } @else if (!conds().length) { <p class="faint">No conditions.</p> }</div></section>
        @if (c['mode'] !== 'ai' && stats(); as r) { <section class="panel"><header><h2>Agents</h2></header><div class="grid-table"><table><thead><tr><th>Name</th><th class="r">Calls</th><th class="r">Talk time</th><th class="r">Successes</th><th class="r">Per call</th></tr></thead><tbody>@for (a of r['agents']; track a.name) { <tr><td><b>{{ a.name }}</b></td><td class="r num">{{ a.calls }}</td><td class="r num">{{ span(a.talk) }}</td><td class="r num">{{ a.wins }}</td><td class="r num">{{ pct(a.wins, a.calls) }}%</td></tr> } @empty { <tr><td class="faint" colspan="5">No agent has talked yet.</td></tr> }</tbody></table></div></section> }
      </div><div class="stack">
        @if (stats(); as r) { <section class="panel"><header><h2>What happened to the calls</h2></header><div class="pad">@if (r['results'].length) { <sy-hbars [rows]="named(r['results'])" /> } @else { <p class="faint">No calls yet.</p> }</div></section>
          @if (r['dispositions'].length) { <section class="panel"><header><h2>Outcomes</h2></header><div class="pad"><sy-hbars [rows]="r['dispositions']" color="var(--s3)" /></div></section> } }
        <section class="panel"><header><h2>Where the people live</h2></header>@if (s['zones'].length) { <ul>@for (z of s['zones']; track $index) { <li><div class="grow"><b>{{ place(z) }}</b><small>{{ z.people | money }} {{ z.people === 1 ? 'person' : 'people' }}{{ z.more ? ', or ' + z.more + (z.more === 1 ? ' other time zone' : ' other time zones') : '' }}</small></div><span class="num">{{ z.time }}</span><span class="tag" [class.free]="z.open">{{ z.open ? 'Open' : 'Closed' }}</span></li> }</ul><p class="help pad">{{ c['by_zone'] ? 'Each person is called from ' + c['window_start'] + ' to ' + c['window_end'] + ' in their own time.' : 'Everybody is called from ' + c['window_start'] + ' to ' + c['window_end'] + ', ' + c['timezone'] + '.' }}</p> } @else { <div class="pad faint">Nobody waits for a call.</div> }</section>
        @if (edit && n.failed) { <section class="panel pad stack"><p>{{ n.failed | money }} {{ n.failed === 1 ? 'person was' : 'people were' }} not reached.</p><button class="btn small" style="justify-self:start" (click)="again()"><sy-icon name="refresh" [size]="15" />Call them again</button></section> }
      </div></div> } @else { <div class="skeleton" style="height:320px"></div> } } @else { <div class="skeleton" style="height:420px"></div> }</div>
    @if (form()) { <sy-record res="campaigns" [id]="+id()" [width]="720" [hide]="['filter']" (close)="form.set(false)" (saved)="$event['deleted'] ? router.navigateByUrl('/campaigns') : load()" /> }
    @if (add()) { <sy-add-people [campaign]="c()" [lists]="st()?.['lists'] ?? []" (close)="add.set(false); $event && load()" /> }
    @if (test()) { <sy-drawer title="Test call" [mid]="true" [width]="440" (close)="test.set(false)"><form id="tst" class="stack" (ngSubmit)="ring()"><p class="muted">{{ c()!['mode'] === 'broadcast' ? 'Your phone rings and plays the call flow, as a customer hears it.' : c()!['mode'] === 'ai' ? 'Your phone rings, and the AI agent talks with you, as with a customer. The result shows below, and no contact changes.' : 'Your phone rings, and the call goes to the queue of this campaign, as for a customer.' }} Nobody in the lists is called.</p><label class="field"><span>Your phone number</span><input class="in" name="p" type="tel" [(ngModel)]="phone" placeholder="+92 300 1234567" required></label></form><ng-container foot><button class="btn" (click)="test.set(false)">Cancel</button><button class="btn main" form="tst" [disabled]="busy()">Call me</button></ng-container></sy-drawer> }`,
  styles: `.back{display:inline-flex;gap:4px;align-items:center;font-size:13px;font-weight:560;margin-bottom:4px}h1{display:flex;gap:10px;align-items:center;flex-wrap:wrap}h1 .tag{letter-spacing:0}.kpis span{color:var(--ink-2);font-size:13px}.note{display:flex;gap:9px;margin-bottom:10px;align-items:flex-start}.note sy-icon{flex:none;margin-top:2px}.note a,.link{margin-left:7px;color:var(--accent);font-weight:600;text-decoration:underline}
    .g{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:16px;align-items:start;margin-top:6px}header .faint{margin-left:auto;font-size:13px}header .btn{margin-left:4px}small{display:block;color:var(--ink-3)}.sh{width:74px;height:32px;text-align:right}ul{padding:4px 16px 0}li{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li b{font-weight:560}p.help.pad{padding-top:4px}
    .swt{width:36px;height:20px;border-radius:10px;background:var(--edge);position:relative;display:block}.swt i{position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .12s}.swt[aria-checked=true]{background:var(--accent)}.swt[aria-checked=true] i{left:18px}@media(max-width:1000px){.g{grid-template-columns:minmax(0,1fr)}}@media(max-width:700px){section header{flex-wrap:wrap}header .faint{margin-left:0;width:100%;order:3}.kpis{grid-auto-flow:row;grid-template-columns:1fr 1fr}}`,
})
export class Campaign {
  private api = inject(Api); private ui = inject(Ui); router = inject(Router); how = HOW; pct = pct; span = span; edit = this.api.can('campaigns.edit'); id = input.required<string>();
  c = signal<Row | null>(null); st = signal<Row | null>(null); stats = signal<Row | null>(null); talks = signal<Row | null>(null); form = signal(false); add = signal(false); test = signal(false); busy = signal(false); phone = '';
  conds = signal<Cond[]>([]); dirty = signal(false); fit = signal<Row | null>(null); skip = ['status', 'campaign_id', 'result', 'waits', 'next_attempt_at', 'attempts', 'contact_id', 'zone']; private t: any;
  mixes: Row = { together: 'Called as one big list', order: 'One list after the other', share: 'The calls are shared between them' };
  cols = computed<Field[]>(() => (this.st()?.['columns'] ?? []).flatMap((x: Row) => [{ name: (x['number'] ? 'number.' : 'data.') + x['name'], label: x['name'] + ' (from the file)', kind: x['number'] ? 'num' : 'text' } as Field]));
  ab = computed(() => { const t = this.stats()?.['totals']; return t?.people ? ((t.abandoned / t.people) * 100).toFixed(1) : 0; });
  fits = computed(() => { const f = this.fit(); return f && this.conds().length ? `${f['fit'].toLocaleString()} of ${f['all'].toLocaleString()} people fit` : ''; });
  constructor() {
    const ref = inject(DestroyRef); let t: any; const soon = () => { clearTimeout(t); t = setTimeout(() => this.load(), 600); };
    effect(() => { this.id(); untracked(() => { this.c.set(null); this.st.set(null); this.dirty.set(false); this.load(); }); });
    inject(Live).on('campaign', soon, ref); const i = setInterval(() => this.c()?.['status'] === 'running' && this.load(), 6000); ref.onDestroy(() => { clearInterval(i); clearTimeout(t); clearTimeout(this.t); });
  }
  async load() {
    const id = this.id(); const c = await this.api.get('/r/campaigns/' + id).catch(this.ui.err); if (!c || id !== this.id()) { if (!c && !this.c()) this.router.navigateByUrl('/campaigns'); return; }
    this.c.set(c); if (!this.dirty()) this.conds.set(c['filter'] ?? []);
    const [a, b] = await Promise.all([this.api.get(`/campaigns/${id}/state`).catch(this.ui.err), this.api.get(`/campaigns/${id}/stats`).catch(this.ui.err)]); if (id !== this.id()) return; if (a) this.st.set(a); if (b) this.stats.set(b);
    if (!this.dirty() && this.conds().length) this.count();
    if (c['mode'] === 'ai') { const t = await this.api.get(`/campaigns/${id}/talks`).catch(this.ui.err); if (t && id === this.id()) this.talks.set(t); }
  }
  async act(a: string) { await this.ui.run(this.api.post(`/campaigns/${this.id()}/act/${a}`), a === 'start' ? 'The campaign is dialing.' : a === 'pause' ? 'Paused. Calls already going on continue.' : 'They are called once more.'); this.load(); }
  async again() { if (await this.ui.confirm('Call these people again?', 'Everybody who was not reached is called from the beginning. Numbers on the do-not-call list stay out.', 'Call again')) this.act('reset'); }
  async list(l: Row, v: Row) { await this.ui.run(this.api.patch('/r/dial_lists/' + l['id'], v), 'Saved.'); this.load(); }
  set(l: Cond[]) { this.conds.set(l); this.dirty.set(true); clearTimeout(this.t); this.t = setTimeout(() => this.count(), 400); }
  async count() { const f = this.conds(), r = await this.api.post(`/campaigns/${this.id()}/people`, { filter: f }).catch(() => null); if (f === this.conds()) this.fit.set(r); }
  async keep() { if (await this.ui.run(this.api.patch('/r/campaigns/' + this.id(), { filter: this.conds() }).then(() => true), 'Saved.')) { this.dirty.set(false); this.load(); } }
  async ring() { this.busy.set(true); if (await this.ui.run(this.api.post(`/campaigns/${this.id()}/test`, { phone: this.phone }).then(() => true), 'Your phone rings in a moment.')) this.test.set(false); this.busy.set(false); }
  can = (path: string) => (this.api.me()?.['menu'] ?? []).some((m: Row) => m['path'] === path);
  place = (z: Row) => (z['known'] ? z['zone'].split('/').pop().replace(/_/g, ' ') : 'Not known, we use ' + z['zone']);
  named = (r: Row[]) => r.map((x) => ({ name: SAY[x['result']] ?? (words(x['result']) || 'Other'), n: x['n'] }));
}
const SAY: Row = { ivr: 'Heard the message', live: 'Calling now', abandoned: 'No agent was free', machine: 'Answering machine', answered: 'Spoke to an agent', ai: 'Talked with the AI' };
