import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';

/** The account of a customer, on the page of the contact. Only there when the company uses customer accounts. */
@Component({
  selector: 'sy-account-box', imports: PIPES, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @if (d['on']) { <section class="panel pad"><div class="row wrap"><h2 class="grow">Customer account</h2>@if (d['account'].blocked) { <span class="tag bad">Blocked</span> }
      @if (d['invite'] && !d['account'].blocked && d['email']) { <button class="btn small" [disabled]="busy()" (click)="invite()">{{ d['account'].invited_at || d['account'].first_at ? 'Send a link again' : 'Invite' }}</button> }</div>
    <p>@if (d['account'].last_at) { Last visit {{ d['account'].last_at | ago }}, {{ d['account'].visits }} {{ d['account'].visits === 1 ? 'sign-in' : 'sign-ins' }}. } @else if (d['account'].invited_at) { Invited {{ d['account'].invited_at | ago }}{{ d['account'].invited_by ? ' by ' + d['account'].invited_by : '' }}. Not signed in yet. } @else if (d['email'] || d['phone']) { Can sign in with their {{ d['email'] ? 'email address' : 'phone number' }}. Has not done so yet. } @else { Cannot sign in, because the address for the code is missing. }</p>
    @if (d['may']) { <div class="sws">@if (d['account'].has_org) { <label><input type="checkbox" [checked]="d['account'].whole" (change)="set({ whole: !d['account'].whole })"><span>Sees everything of their company<small>{{ d['account'].colleagues === 1 ? 'Nobody else belongs to it yet' : 'Requests, quotes, invoices and files of all ' + d['account'].colleagues + ' contacts' }}</small></span></label> }<button class="btn small" (click)="block()">{{ d['account'].blocked ? 'Let in again' : 'Block' }}</button></div> }</section> } }`,
  styles: ':host{display:block}section{display:grid;gap:8px}h2{font-size:15px;margin:0}p{margin:0;color:var(--ink-2);font-size:14px}.sws{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px;margin-top:4px}label{display:flex;gap:10px;align-items:flex-start;font-size:14px;cursor:pointer}input{margin-top:3px;width:16px;height:16px;accent-color:var(--accent)}small{display:block;color:var(--ink-3);font-size:12.5px}.sws .btn{margin-left:auto}',
})
export class AccountBox {
  private api = inject(Api); private ui = inject(Ui); id = input.required<number>(); d = signal<Row | null>(null); busy = signal(false);
  constructor() { effect(() => { const n = this.id(); untracked(() => { this.d.set(null); this.load(n); }); }); inject(Live).soon(['portal_people'], () => this.load(this.id()), inject(DestroyRef)); }
  load(n: number) { if (+n && ['crm', 'robocall', 'meta'].some((m) => this.api.mod(m))) this.api.get('/customer-accounts/' + n).then((d) => n === this.id() && this.d.set(d)).catch(() => null); }
  async invite() { this.busy.set(true); const d = await this.ui.run(this.api.post(`/customer-accounts/${this.id()}/invite`), 'The invitation is on its way.'); this.busy.set(false); if (d) this.d.set(d); }
  async set(v: Row) { const d = await this.ui.run(this.api.put('/customer-accounts/' + this.id(), v), 'Saved.'); if (d) this.d.set(d); else this.d.update((x) => x && { ...x }); }
  async block() { const b = this.d()!['account'].blocked; if (b || (await this.ui.confirm('Block this customer?', 'They are signed out at once and get no more codes. Links to single invoices and tickets still work.', 'Block'))) this.set({ blocked: !b }); }
}
