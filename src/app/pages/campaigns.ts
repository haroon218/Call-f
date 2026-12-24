import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, pct, span, words } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';

const HOW: Row = { preview: 'Agent looks first', progressive: 'One call per free agent', power: 'Fixed ratio', predictive: 'Adjusts itself', broadcast: 'Plays a call flow' };

@Component({
  selector: 'sy-campaigns', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Dialer campaigns</h1><p>Load a list, and the system dials it while your agents talk.</p></div><div class="row wrap"><div class="seg">@for (v of [['list','Campaigns'],['dnc','Do not call'],['callbacks','Callbacks']]; track v[0]) { <button [class.on]="view() === v[0]" (click)="view.set(v[0])">{{ v[1] }}</button> }</div>@if (edit && view() === 'list') { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add campaign</button> }</div></div>
      @if (view() !== 'list') { <sy-table [res]="view()" /> } @else {
        <div class="cards">@for (c of rows(); track c['id']) {
          <article class="panel" [class.run]="c['status'] === 'running'">
            <header><button class="name" (click)="show(c)"><b>{{ c['name'] }}</b><small>{{ c['mode'] | words }}: {{ how[c['mode']] }}</small></button><span [class]="'tag ' + (c['status'] | tone)">{{ c['status'] | words }}</span></header>
            @let s = c['stats'];
            <div class="split" role="img" [attr.aria-label]="s.done + ' reached, ' + s.failed + ' not reached, ' + s.pending + ' left'">@if (s.done) { <i [style.flex]="s.done" style="background:var(--s1)"></i> }@if (s.dialing) { <i [style.flex]="s.dialing" style="background:var(--s3)" class="live"></i> }@if (s.failed) { <i [style.flex]="s.failed" style="background:var(--s4)"></i> }@if (s.pending || !s.total) { <i [style.flex]="s.pending || 1" style="background:var(--line)"></i> }</div>
            <p class="key"><span><i style="background:var(--s1)"></i>{{ s.done | money }} reached</span><span><i style="background:var(--s4)"></i>{{ s.failed | money }} not reached</span><span><i style="background:var(--line)"></i>{{ s.pending | money }} left</span>@if (s.dialing) { <span><i style="background:var(--s3)"></i>{{ s.dialing }} calling</span> }</p>
            <footer>@if (edit) { @if (c['status'] === 'running') { <button class="btn small" (click)="act(c, 'pause')"><sy-icon name="pause" [size]="15" />Pause</button> } @else { <button class="btn small main" [disabled]="!s.total" (click)="act(c, 'start')"><sy-icon name="play" [size]="15" />Start</button> }<button class="btn small" (click)="imp.set(c)"><sy-icon name="upload" [size]="15" />Add list</button><button class="btn small" (click)="form.set({ id: c['id'] })">Settings</button> }<button class="btn small quiet" (click)="show(c)">Results</button></footer>
          </article> } @empty { @if (rows()) { <div class="panel empty wide"><h3>No campaigns yet</h3><p>Create one, add a list of numbers and press Start. Calls only go out in the hours you set, and never to numbers on the do-not-call list.</p></div> } @else { <div class="skeleton" style="height:160px"></div> } }</div> }
    </div>
    @if (form(); as f) { <sy-record res="campaigns" [id]="f.id" [width]="600" (close)="form.set(null)" (saved)="load()" /> }
    @if (imp(); as c) { <sy-import [title]="'Add a list to ' + c['name']" [path]="'/campaigns/' + c['id'] + '/import'" [fields]="['name', 'phone']" [tagged]="false" (close)="imp.set(null)" (imported)="load()" /> }
    @if (open(); as c) { <sy-drawer [title]="c['name']" [width]="760" (close)="open.set(null)"><button extra class="btn small" (click)="again(c)">Call the list again</button>
      <div class="stack"><div class="tabs">@for (t of [['r','Results'],['l','List']]; track t[0]) { <button [class.on]="tab() === t[0]" (click)="tab.set(t[0])">{{ t[1] }}</button> }</div>
        @if (tab() === 'l') { <sy-table res="campaign_contacts" [fixed]="{ campaign_id: c['id'] }" live="campaign" /> }
        @else if (st(); as s) {
          <div class="nums"><div><b class="num">{{ s['totals'].attempts | money }}</b><span>calls made</span></div><div><b class="num">{{ pct(s['totals'].people, s['totals'].attempts) }}%</b><span>people reached</span></div><div><b class="num">{{ ab(s) }}%</b><span>abandoned, limit {{ c['abandon_cap'] || 3 }}%</span></div><div><b class="num">{{ s['totals'].avg_talk | span }}</b><span>average talk</span></div></div>
          <section class="panel"><header><h2>What happened to the calls</h2></header><div class="pad"><sy-hbars [rows]="named(s['results'])" /></div></section>
          <section class="panel"><header><h2>Outcomes</h2></header><div class="pad"><sy-hbars [rows]="s['dispositions']" color="var(--s3)" /></div></section>
          <section class="panel"><header><h2>Agents</h2></header><div class="grid-table"><table><thead><tr><th>Name</th><th class="r">Calls</th><th class="r">Talk time</th><th class="r">Successes</th><th class="r">Per call</th></tr></thead><tbody>@for (a of s['agents']; track a.name) { <tr><td><b>{{ a.name }}</b></td><td class="r num">{{ a.calls }}</td><td class="r num">{{ span(a.talk) }}</td><td class="r num">{{ a.wins }}</td><td class="r num">{{ pct(a.wins, a.calls) }}%</td></tr> } @empty { <tr><td class="faint" colspan="5">No agent has talked yet.</td></tr> }</tbody></table></div></section> }
      </div></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(370px,1fr));gap:16px}article{padding:16px;display:grid;gap:11px}article.run{border-color:color-mix(in oklab,var(--free) 55%,var(--line))}article header{padding:0;border:0;min-height:0}.name{text-align:left;margin-right:auto}.name b{font-size:16px;font-weight:620;display:block}.name:hover b{color:var(--accent)}small{color:var(--ink-3)}.split{display:flex;gap:2px;height:12px}.split i{border-radius:3px;min-width:3px}.live{animation:pulse 1.2s infinite}.key{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;color:var(--ink-2)}.key span{display:flex;gap:6px;align-items:center}.key i{width:9px;height:9px;border-radius:3px}footer{display:flex;gap:7px;flex-wrap:wrap}.wide{grid-column:1/-1}.nums{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.nums b{display:block;font-size:24px;font-weight:640}.nums span{color:var(--ink-2);font-size:13px}@media(max-width:600px){.cards{grid-template-columns:1fr}.nums{grid-template-columns:1fr 1fr}}`,
})
export class Campaigns {
  private api = inject(Api); private ui = inject(Ui); how = HOW; pct = pct; span = span; edit = this.api.can('campaigns.edit');
  view = signal('list'); rows = signal<Row[] | null>(null); form = signal<{ id: number | null } | null>(null); imp = signal<Row | null>(null); open = signal<Row | null>(null); st = signal<Row | null>(null); tab = signal('r');
  constructor() {
    this.load(); let t: any; const ref = inject(DestroyRef);
    inject(Live).on('campaign', () => { clearTimeout(t); t = setTimeout(() => { this.load(); if (this.open()) this.stats(this.open()!); }, 700); }, ref);
    const i = setInterval(() => this.rows()?.some((r) => r['status'] === 'running') && this.load(), 8000); ref.onDestroy(() => { clearInterval(i); clearTimeout(t); });
  }
  async load() { const r = await this.api.get('/r/campaigns?size=200').catch(this.ui.err); if (r) this.rows.set(r.rows); }
  async act(c: Row, a: string) { await this.ui.run(this.api.post(`/campaigns/${c['id']}/act/${a}`), a === 'start' ? c['name'] + ' is dialing.' : a === 'pause' ? 'Paused. Calls already going on continue.' : 'The list starts from the beginning.'); this.load(); }
  async again(c: Row) { if (await this.ui.confirm('Call the whole list again?', 'Everyone in the list is called once more, except numbers on the do-not-call list.', 'Call again')) { await this.act(c, 'reset'); } }
  show(c: Row) { this.open.set(c); this.tab.set('r'); this.st.set(null); this.stats(c); }
  async stats(c: Row) { this.st.set((await this.api.get(`/campaigns/${c['id']}/stats`).catch(this.ui.err)) ?? null); }
  ab = (s: Row) => (s['totals'].people ? ((s['totals'].abandoned / s['totals'].people) * 100).toFixed(1) : 0);
  named = (r: Row[]) => r.map((x) => ({ name: words(x['result']) || 'Other', n: x['n'] }));
}
