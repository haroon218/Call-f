import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-missed', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Missed calls</h1><p>{{ open() ? open() + ' callers still wait for an answer.' : 'Everyone who called has been answered.' }}</p></div><div class="row wrap"><label class="row"><input type="checkbox" [checked]="all()" (change)="all.set(!all())"> Show answered since</label><div class="seg">@for (r of [['today','Today'],['7d','7 days'],['30d','30 days']]; track r[0]) { <button [class.on]="range() === r[0]" (click)="range.set(r[0])">{{ r[1] }}</button> }</div></div></div>
    <section class="panel">@if (rows()) { <div class="grid-table"><table><thead><tr><th>Caller</th><th class="r">Calls</th><th>Last call</th><th>What happened</th><th>Queue</th><th>Since then</th><th></th></tr></thead><tbody>@for (r of shown(); track r['call_id']) { <tr class="go" (click)="call.set(r['call_id'])"><td><b>{{ r['name'] || r['phone'] }}</b>@if (r['conversation_id']) { <sy-icon class="wa" name="whatsapp" [size]="14" title="WhatsApp call" /> } @else if (r['via'] === 'web') { <sy-icon class="wa" name="globe" [size]="14" title="Website call" /> }@if (r['name']) { <small class="num">{{ r['phone'] }}</small> }</td><td class="r num">{{ r['n'] }}</td><td>{{ r['last_at'] | ago }}</td><td><span [class]="'tag ' + (r['result'] | tone)">{{ r['result'] | words }}</span></td><td>{{ r['queue'] }}</td>
        <td>@if (r['spoken_at']) { <span class="tag free">Answered {{ r['spoken_at'] | ago }}</span> } @else if (r['planned_at']) { <span class="tag ring">Callback {{ r['planned_at'] | when }}</span> } @else { <span class="tag bad">Nobody called back</span> }</td>
        <td class="r act" (click)="$event.stopPropagation()">@if (!r['spoken_at'] && !r['phone'] && r['contact_id'] && api.can('contacts.view')) { <a class="btn small" [routerLink]="['/contacts', r['contact_id']]">Open the contact</a> } @else if (!r['spoken_at']) { @if (!r['planned_at']) { <button class="btn small quiet" (click)="plan.set({ phone: r['phone'], contact_id: r['contact_id'], user_id: api.me()?.['id'], user_id_label: api.me()?.['name'] })">Plan</button> }@if (desk.usesPhone()) { <button class="btn small main" (click)="r['conversation_id'] ? desk.chat(r['conversation_id']) : desk.dial(r['phone'])"><sy-icon name="phone" [size]="14" />Call back</button> } }</td></tr> } @empty { <tr><td colspan="7"><div class="empty"><h3>Nobody is waiting</h3><p>Callers who hung up or found nobody are listed here until someone has spoken with them.</p></div></td></tr> }</tbody></table></div> } @else { <div class="pad"><div class="skeleton" style="height:240px"></div></div> }</section></div>
    @if (call(); as o) { <sy-call-detail [id]="o" [close]="shut" /> }@if (plan(); as p) { <sy-record res="callbacks" title="Plan a callback" [preset]="p" (close)="plan.set(null)" (saved)="load(range())" /> }`,
  styles: '.wa{display:inline-block;margin-left:6px;vertical-align:-2px}small{display:block;color:var(--ink-3)}b{font-weight:580}.act{white-space:nowrap}',
})
export class Missed {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui); range = signal('7d'); rows = signal<Row[] | null>(null); all = signal(false); call = signal<number | null>(null); plan = signal<Row | null>(null); shut = () => this.call.set(null);
  open = computed(() => (this.rows() ?? []).filter((r) => !r['spoken_at']).length); shown = computed(() => (this.rows() ?? []).filter((r) => this.all() || !r['spoken_at']));
  constructor() { effect(() => { const r = this.range(); untracked(() => this.load(r)); }); }
  async load(r: string) { const d = await this.api.get('/missed?range=' + r).catch(this.ui.err); this.rows.set(d?.rows ?? []); }
}
