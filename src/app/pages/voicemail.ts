import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-voicemail', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Voicemail</h1><p>Messages that callers left {{ api.can('recordings.listen') ? 'for the team' : 'for you' }}.</p></div></div>
    @if (rows(); as l) { <div class="cards">@for (v of l; track v['id']) { <article class="panel pad" [class.new]="!v['heard_at']"><div class="row"><span class="face">{{ v['name'] || v['from_number'] | initials }}</span><div class="grow"><b class="cut">{{ v['name'] || v['from_number'] }}</b><small>{{ v['created_at'] | ago }}{{ v['extension'] ? ', for extension ' + v['extension'] : '' }}</small></div>@if (!v['heard_at']) { <span class="tag wrapup">New</span> }</div><sy-player [path]="'/recordings/' + v['id'] + '/audio'" [seconds]="v['seconds']" /><div class="row"><button class="btn small" (click)="open.set(v['call_id'])">Details</button>@if (desk.usesPhone()) { <button class="btn small main" (click)="desk.dial(v['from_number'])"><sy-icon name="phone" [size]="14" />Call back</button> }</div></article> } @empty { <div class="panel empty wide"><h3>No voicemail</h3><p>When nobody takes a call, the caller can leave a message. It is kept here.</p></div> }</div> } @else { <div class="skeleton" style="height:180px"></div> }</div>
    @if (open(); as o) { <sy-call-detail [id]="o" [close]="shut" /> }`,
  styles: '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}.wide{grid-column:1/-1}article{display:grid;gap:12px}.new{border-color:var(--wrap)}b{display:block;font-weight:600}small{color:var(--ink-3)}',
})
export class Voicemail { api = inject(Api); desk = inject(Desk); rows = signal<Row[] | null>(null); open = signal<number | null>(null); shut = () => this.open.set(null); constructor() { const ui = inject(Ui); this.api.get('/desk/voicemails').then((r) => this.rows.set(r)).catch((e) => { ui.err(e); this.rows.set([]); }); } }
