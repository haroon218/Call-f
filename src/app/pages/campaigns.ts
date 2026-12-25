import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { AddPeople, HOW, Progress } from './dialkit';

@Component({
  selector: 'sy-campaigns', imports: [...KIT, AddPeople, Progress], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Dialer campaigns</h1><p>Add people, and the system calls them while your agents talk.</p></div><div class="row wrap">@if (edit) { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add campaign</button> }</div></div>
      <div class="cards">@for (c of rows(); track c['id']) {
        <article class="panel" [class.run]="c['status'] === 'running'">
          <header><a [routerLink]="'/campaigns/' + c['id']"><b>{{ c['name'] }}</b><small>{{ c['mode'] | words }}: {{ how[c['mode']] }}</small></a><span [class]="'tag ' + (c['status'] | tone)">{{ c['status'] | words }}</span></header>
          <sy-progress [of]="c['stats']" [words]="true" />
          <footer>@if (edit) { @if (c['status'] === 'running') { <button class="btn small" (click)="act(c, 'pause')"><sy-icon name="pause" [size]="15" />Pause</button> } @else { <button class="btn small main" [disabled]="!c['stats'].total && !c['keep_open']" (click)="act(c, 'start')"><sy-icon name="play" [size]="15" />Start</button> }<button class="btn small" (click)="add.set(c)"><sy-icon name="upload" [size]="15" />Add people</button><button class="btn small" (click)="form.set({ id: c['id'] })">Settings</button> }<a class="btn small quiet" [routerLink]="'/campaigns/' + c['id']">Open</a></footer>
        </article> } @empty { @if (rows()) { <div class="panel empty wide"><h3>No campaigns yet</h3><p>Create one, add people and press Start. Calls only go out in the hours you set, and never to numbers on the do-not-call list.</p></div> } @else { <div class="skeleton" style="height:160px"></div> } }</div>
    </div>
    @if (form(); as f) { <sy-record res="campaigns" [id]="f.id" [width]="620" [hide]="['filter']" (close)="form.set(null)" (saved)="saved(f.id, $event)" /> }
    @if (add(); as c) { <sy-add-people [campaign]="c" [lists]="lists()" (close)="add.set(null); $event && load()" /> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(370px,1fr));gap:16px}article{padding:16px;display:grid;gap:12px;align-content:start}article.run{border-color:color-mix(in oklab,var(--free) 55%,var(--line))}article header{padding:0;border:0;min-height:0}header a{margin-right:auto;color:inherit}header a:hover{text-decoration:none}header b{font-size:16px;font-weight:620;display:block}header a:hover b{color:var(--accent)}small{color:var(--ink-3)}footer{display:flex;gap:7px;flex-wrap:wrap}.wide{grid-column:1/-1}@media(max-width:600px){.cards{grid-template-columns:1fr}}`,
})
export class Campaigns {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); how = HOW; edit = this.api.can('campaigns.edit');
  rows = signal<Row[] | null>(null); form = signal<{ id: number | null } | null>(null); add = signal<Row | null>(null); all = signal<Row[]>([]);
  lists = () => this.all().filter((l) => l['campaign_id'] === this.add()?.['id']);
  constructor() {
    this.load(); let t: any; const ref = inject(DestroyRef);
    inject(Live).on('campaign', () => { clearTimeout(t); t = setTimeout(() => this.load(), 700); }, ref);
    const i = setInterval(() => this.rows()?.some((r) => r['status'] === 'running') && this.load(), 8000); ref.onDestroy(() => { clearInterval(i); clearTimeout(t); });
  }
  async load() { const [r, l] = await Promise.all([this.api.get('/r/campaigns?size=200').catch(this.ui.err), this.api.get('/r/dial_lists?size=500').catch(() => null)]); if (r) this.rows.set(r.rows); if (l) this.all.set(l.rows); }
  async act(c: Row, a: string) { await this.ui.run(this.api.post(`/campaigns/${c['id']}/act/${a}`), a === 'start' ? c['name'] + ' is dialing.' : 'Paused. Calls already going on continue.'); this.load(); }
  saved(id: number | null, r: Row) { if (!id && r['id']) this.router.navigateByUrl('/campaigns/' + r['id']); else this.load(); }
}
