import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, pct, span, words } from '../core/util';
import { KIT, SAYS, Table } from '../kit';
import { AddPeople, Progress } from './dialkit';

/** All lead lists of the company. */
@Component({
  selector: 'sy-lead-lists', imports: [...KIT, AddPeople, Progress], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Lead lists</h1><p>The people that your campaigns call. Keep one list for each source, and see in the report which one brings success.</p></div>@if (edit) { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add lead list</button> }</div>
    <section class="panel"><header><label class="find"><sy-icon name="search" [size]="16" /><input class="in" type="search" aria-label="Search lead lists" placeholder="Search lead lists" [ngModel]="q()" (ngModelChange)="q.set($event)"></label><select class="in" style="width:auto" aria-label="Campaign" [ngModel]="camp()" (ngModelChange)="camp.set($event)"><option value="">All campaigns</option><option value="none">In no campaign</option>@for (c of camps(); track c) { <option [value]="c">{{ c }}</option> }</select></header>
      @if (rows()) { @if (shown().length) { <div class="grid-table"><table><thead><tr><th>List</th><th>Campaign</th><th>Progress</th><th class="r">People</th><th class="r">Called</th><th class="r">Left</th><th>Last day</th>@if (edit) { <th></th> }</tr></thead><tbody>@for (l of shown(); track l['id']) { <tr class="go" tabindex="0" [routerLink]="'/lead-lists/' + l['id']"><td><b>{{ l['name'] }}</b><small class="cut">{{ l['about'] }}</small></td><td>@if (l['campaign_id']) { {{ l['campaign_id_label'] }} } @else { <span class="faint">None</span> }@if (!l['active']) { <span class="tag">Off</span> }</td><td style="width:24%"><sy-progress [of]="l['stats']" /></td><td class="r num">{{ l['stats'].total | money }}</td><td class="r num">{{ l['stats'].called | money }}</td><td class="r num">{{ l['stats'].pending | money }}</td><td>{{ l['expires_on'] ? (l['expires_on'] | day) : '' }}</td>
          @if (edit) { <td class="r act" (click)="$event.stopPropagation()"><button class="btn small" (click)="add.set(l)"><sy-icon name="upload" [size]="15" />Add people</button><button class="icon" [attr.aria-label]="'Settings of ' + l['name']" title="Settings" (click)="form.set({ id: l['id'] })"><sy-icon name="gear" [size]="16" /></button></td> }</tr> }</tbody></table></div> }
        @else { <div class="empty"><h3>{{ q() || camp() ? 'Nothing matches' : 'No lead lists yet' }}</h3><p>{{ q() || camp() ? 'Change the search or the campaign.' : 'Add a list, then add people from a file or from your contacts.' }}</p></div> } } @else { <div class="pad"><div class="skeleton" style="height:180px"></div></div> }</section></div>
    @if (form(); as f) { <sy-record res="dial_lists" [id]="f.id" (close)="form.set(null)" (saved)="!f.id && $event['id'] ? router.navigateByUrl('/lead-lists/' + $event['id']) : load()" /> }
    @if (add(); as l) { <sy-add-people [list]="l" (close)="add.set(null); $event && load()" /> }`,
  styles: '.find{position:relative;width:240px}.find sy-icon{position:absolute;left:10px;top:10px;color:var(--ink-3)}.find .in{padding-left:33px}small{display:block;color:var(--ink-3);max-width:280px}td .tag{margin-left:7px}.act{white-space:nowrap}.act .icon{vertical-align:middle;margin-left:4px}',
})
export class LeadLists {
  private api = inject(Api); private ui = inject(Ui); router = inject(Router); edit = this.api.can('campaigns.edit');
  rows = signal<Row[] | null>(null); q = signal(''); camp = signal(''); form = signal<{ id: number | null } | null>(null); add = signal<Row | null>(null);
  camps = computed(() => [...new Set((this.rows() ?? []).map((l) => l['campaign_id_label']).filter(Boolean))].sort());
  shown = computed(() => { const q = this.q().toLowerCase(), c = this.camp(); return (this.rows() ?? []).filter((l) => (l['name'] + ' ' + l['about']).toLowerCase().includes(q) && (!c || (c === 'none' ? !l['campaign_id'] : l['campaign_id_label'] === c))); });
  constructor() { this.load(); let t: any; const ref = inject(DestroyRef); inject(Live).on('campaign', () => { clearTimeout(t); t = setTimeout(() => this.load(), 900); }, ref); ref.onDestroy(() => clearTimeout(t)); }
  async load() { const r = await this.api.get('/r/dial_lists?size=500').catch(this.ui.err); if (r) this.rows.set(r.rows); }
}

/** One lead list: how it does, and everybody in it. */
@Component({
  selector: 'sy-lead-list', imports: [...KIT, AddPeople, Progress], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (d(); as d) { @let l = d['list']; @let t = d['totals'];
      <div class="head"><div><a class="back" routerLink="/lead-lists"><sy-icon name="left" [size]="15" />Lead lists</a><h1>{{ l.name }}@if (!l.active) { <span class="tag">Off</span> }</h1><p>@if (l.campaign_id) { Called by <a [routerLink]="'/campaigns/' + l.campaign_id">{{ l.campaign_id_label }}</a> } @else { No campaign calls this list. Choose one in the settings. }{{ l.about ? ' · ' + l.about : '' }}</p></div>
        @if (edit) { <div class="row wrap"><button class="btn" (click)="who.set('missed'); some.set([]); again.set(true)" [disabled]="!l.stats.called"><sy-icon name="refresh" [size]="16" />Call again</button><button class="btn" (click)="form.set(true)"><sy-icon name="gear" [size]="16" />Settings</button><button class="btn main" (click)="add.set(true)"><sy-icon name="upload" [size]="16" />Add people</button></div> }</div>
      <div class="kpis"><div><b>{{ l.stats.total | money }}</b><span>people</span></div><div><b>{{ l.stats.pending | money }}</b><span>still to call</span></div><div><b>{{ pct(t.people, t.calls) }}%</b><span>of {{ t.calls | money }} calls answered</span></div><div><b>{{ t.wins | money }}</b><span>successes</span></div><div><b>{{ span(t.talk) }}</b><span>talk time</span></div></div>
      @if (l.stats.double) { <p class="note" style="margin-bottom:14px">{{ l.stats.double | money }} {{ l.stats.double === 1 ? 'person is' : 'people are' }} not called from this list, because {{ l.campaign_id ? 'another list of the campaign has them already' : 'the list is in no campaign' }}.</p> }
      <section class="panel pad stack" style="margin-bottom:16px"><sy-progress [of]="l.stats" [words]="true" />@if (d['results'].length) { <div class="row wrap">@for (r of d['results']; track r.name) { <span class="tag">{{ says(r) }} <b class="num">{{ r.n | money }}</b></span> }</div> }</section>
      <sy-table res="campaign_contacts" heading="People" [fixed]="{ list_id: +id() }" [hide]="['list_id', 'campaign_id']" live="campaign" (changed)="load()" /> } @else { <div class="skeleton" style="height:420px"></div> }</div>
    @if (form()) { <sy-record res="dial_lists" [id]="+id()" (close)="form.set(false)" (saved)="$event['deleted'] ? router.navigateByUrl('/lead-lists') : load()" /> }
    @if (add()) { <sy-add-people [list]="d()!['list']" (close)="add.set(false); $event && load()" /> }
    @if (again()) { <sy-drawer title="Call people again" [mid]="true" [width]="480" (close)="again.set(false)"><div class="stack"><p class="muted">They are called from the beginning, with all tries. Numbers on the do-not-call list stay out.</p>
      @for (w of whos; track w[0]) { <label class="row"><input type="radio" name="who" [checked]="who() === w[0]" (change)="who.set(w[0])"><span>{{ w[1] }}</span></label> }
      @if (who() === 'results') { <div class="res">@for (r of d()!['results']; track r.name) { <label class="row"><input type="checkbox" [checked]="some().includes(r.name)" (change)="flip(r.name)"><span>{{ says(r) }} <span class="faint">({{ r.n | money }})</span></span></label> }</div> }</div>
      <ng-container foot><button class="btn" (click)="again.set(false)">Cancel</button><button class="btn main" [disabled]="busy() || (who() === 'results' && !some().length)" (click)="call()">Call again</button></ng-container></sy-drawer> }`,
  styles: '.back{display:inline-flex;gap:4px;align-items:center;font-size:13px;font-weight:560;margin-bottom:4px}h1{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.kpis span{color:var(--ink-2);font-size:13px}.tag b{margin-left:5px}.res{display:grid;gap:8px;padding-left:26px}@media(max-width:700px){.kpis{grid-auto-flow:row;grid-template-columns:1fr 1fr}}',
})
export class LeadList {
  private api = inject(Api); private ui = inject(Ui); router = inject(Router); edit = this.api.can('campaigns.edit'); pct = pct; span = span; id = input.required<string>();
  d = signal<Row | null>(null); form = signal(false); add = signal(false); again = signal(false); who = signal('missed'); some = signal<string[]>([]); busy = signal(false); table = viewChild(Table);
  whos = [['missed', 'Everybody who was not reached'], ['all', 'Everybody, also those who are finished'], ['results', 'Only people with these results']];
  constructor() { const ref = inject(DestroyRef); let t: any; effect(() => { this.id(); untracked(() => { this.d.set(null); this.load(); }); }); inject(Live).on('campaign', () => { clearTimeout(t); t = setTimeout(() => this.load(), 900); }, ref); ref.onDestroy(() => clearTimeout(t)); }
  async load() { const id = this.id(), r = await this.api.get(`/lead-lists/${id}/stats`).catch(this.ui.err); if (id !== this.id()) return; if (r) this.d.set(r); else if (!this.d()) this.router.navigateByUrl('/lead-lists'); }
  says = (r: Row) => (r['outcome'] ? r['name'] : (SAYS['campaign_contacts.result'][r['name']] ?? words(r['name'])));
  flip(n: string) { this.some.update((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n])); }
  async call() { this.busy.set(true); const r = await this.ui.run(this.api.post(`/lead-lists/${this.id()}/again`, { who: this.who(), results: this.some() })); this.busy.set(false); if (r) { this.ui.say(r['people'] === 1 ? '1 person is called again.' : r['people'].toLocaleString() + ' people are called again.'); this.again.set(false); this.load(); this.table()?.load(); } }
}

/** Numbers that no campaign may call. */
@Component({
  selector: 'sy-do-not-call', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Do not call</h1><p>No campaign ever calls these numbers. People also come here by themselves when an agent chooses an outcome that means “do not call”.</p></div></div>
    <sy-table res="dnc">@if (edit) { <button ngProjectAs="[tools]" class="btn" (click)="imp.set(true)"><sy-icon name="upload" [size]="16" />Add a file</button> }</sy-table></div>
    @if (imp()) { <sy-import title="Add numbers from a file" path="/dnc/import" [fields]="['phone', 'reason']" [need]="['phone']" [tagged]="false" (close)="imp.set(false)" (imported)="table()?.load()" /> }`,
})
export class DoNotCall { edit = inject(Api).can('campaigns.edit'); imp = signal(false); table = viewChild(Table); }
