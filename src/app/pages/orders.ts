import { ChangeDetectionStrategy, Component, effect, inject, input, linkedSignal, output, signal, untracked, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, pct } from '../core/util';
import { KIT, Table } from '../kit';
import { CHARTS } from '../kit/charts';
import { SAYS } from '../kit/record';
import { RiskBar, Why, lackWords, pastWords } from './orderkit';

const HELD: Row = { balance: 'Waiting: the balance is used up. The call goes out when it is filled up.', price: 'Waiting: there is no price for this destination yet.', barred: 'Not called: your provider does not allow calls to this destination.', callers: 'Waiting: every caller number rests. The call goes out when one may call again.', quiet: 'Waiting for the hours in which you call.' };
const BY: Row = { call: 'in the call', agent: 'by your team', rule: 'by an order path', page: 'on the order page', payment: 'by a payment', whatsapp: 'on WhatsApp', ai: 'by the AI', shop: 'in the shop', api: 'by another system' };

/** One order: what was bought, how risky it is, what the customer said, and where the parcel is. */
@Component({
  selector: 'sy-order', imports: [...KIT, RiskBar, Why], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="o() ? (o()!['kind'] === 'undelivered' ? 'Parcel of order ' : 'Order ') + (o()!['number'] || o()!['external_id'] || '') : 'Order'" [width]="620" (close)="close.emit()">@if (o(); as o) { <div class="stack">
      <div class="row"><div class="grow"><h2>{{ o['customer_name'] || 'No name' }}</h2><sy-tel [n]="o['phone']" [who]="o['customer_name']" /></div><div class="amt"><b class="num">{{ o['amount'] | money: o['currency'] }}</b>@if (o['paid'] > 0) { <span class="tag free">{{ o['paid'] >= o['amount'] ? 'Paid' : (o['paid'] | money: o['currency']) + ' paid' }}</span> }</div></div>
      @if (o['status'] === 'review') { <section class="panel ask"><h3>Your decision</h3><p>{{ o['path'] ? 'The path “' + o['path'] + '” says that a person should look at this order.' : 'A person should look at this order.' }}</p>@if (edit) { <div class="row wrap"><button class="btn main" [disabled]="busy()" (click)="toCall(o)"><sy-icon name="phone" [size]="16" />Call the customer</button><button class="btn" [disabled]="busy()" (click)="set(o, 'confirmed')">Confirm it</button><button class="btn danger" [disabled]="busy()" (click)="set(o, 'cancelled')">Cancel it</button></div> }</section> }
      @if (o['status'] === 'pending' && o['hold']) { <p class="note warn">{{ held[o['hold']] || 'This order is waiting.' }}</p> }
      @if (o['twin_id']) { <p class="note warn">It looks the same as order <button class="link" (click)="at.set(o['twin_id'])">{{ o['twin_number'] }}</button>.</p> }
      <section class="panel"><ul>@for (i of o['items'] ?? []; track $index) { <li><span class="grow">{{ i.name }}</span><span class="num">{{ i.qty }}</span></li> } @empty { <li class="faint">No items were sent.</li> }</ul></section>
      <section class="panel"><header><h2>Risk</h2><span class="grow"></span><sy-risk [points]="o['risk']" [level]="o['level']" /></header><div class="pad"><p class="muted">{{ past(o) }}{{ o['code_ok'] ? '. The phone number is proven by a code' : '' }}.</p><sy-why [why]="o['risk_why'] ?? []" />@if (o['path']) { <p class="muted pt">Path: {{ o['path'] }}</p> }</div></section>
      <section class="panel"><header><h2>Address</h2>@if (o['address_ok']) { <span class="tag free">Complete</span> } @else { <span class="tag ring">Something is missing</span> }<span class="grow"></span>@if (edit && !addr()) { <button class="btn small" (click)="addr.set({ address: o['address'], city: o['city'] })">Correct</button> }</header><div class="pad stack">
          @if (addr(); as a) { <label class="field"><span>Address</span><textarea class="in" rows="2" name="ad" [(ngModel)]="a['address']"></textarea></label><label class="field"><span>City</span><input class="in" name="ci" [(ngModel)]="a['city']"></label><div class="row"><button class="btn small main" [disabled]="busy()" (click)="move(o, a)">Save</button><button class="btn small quiet" (click)="addr.set(null)">Cancel</button><span class="faint">The shop gets it too.</span></div> }
          @else { <p>{{ o['address'] || 'No address was sent.' }}{{ o['city'] && !(o['address'] || '').toLowerCase().includes(o['city'].toLowerCase()) ? ', ' + o['city'] : '' }}</p>@if (o['address_lacks']?.length) { <p class="muted">It needs {{ lacks(o['address_lacks']) }}.</p> }@if (o['old_address']) { <p class="faint">Before: {{ o['old_address'] }}</p> } }</div></section>
      @if (o['offer_state']) { <p class="muted">Offer: {{ o['offer'] || 'deleted' }}, {{ o['offer_state'] === 'taken' ? 'taken for ' + (o['offer_amount'] | money: o['currency']) : o['offer_state'] === 'declined' ? 'not taken' : 'the customer heard it' }}.</p> }
      <section class="panel"><header><h2>Parcel</h2><span [class]="'tag ' + (o['delivery'] | tone)">{{ parcel[o['delivery'] || ''] }}</span></header><div class="pad stack">@if (o['delivery_at']) { <p class="muted">Since {{ o['delivery_at'] | when }}{{ o['delivery_note'] ? ': ' + o['delivery_note'] : '' }}</p> }
          @if (edit && o['kind'] === 'order') { <div class="row wrap">@for (d of ['sent', 'failed', 'delivered', 'returned']; track d) { @if (d !== o['delivery']) { <button class="btn small" [disabled]="busy()" (click)="sent(o, d)">{{ parcel[d] }}</button> } }</div> }</div></section>
      <div><span class="label">Status</span><select class="in" aria-label="Status" [ngModel]="o['status']" (ngModelChange)="set(o, $event)" [disabled]="!edit">@for (s of states; track s) { <option [value]="s">{{ says[s] || (s | words) }}</option> }</select><p class="help">Confirm and cancel are also written to the shop.</p></div>
      <label class="field"><span>Note</span><textarea class="in" rows="2" name="no" [ngModel]="o['note']" [ngModelOptions]="{ updateOn: 'blur' }" (ngModelChange)="note(o, $event)" [disabled]="!edit" placeholder="For your team"></textarea></label>
      <p class="muted">Received {{ o['created_at'] | when }}, called {{ o['attempts'] }} {{ o['attempts'] === 1 ? 'time' : 'times' }}{{ o['decided_at'] ? ', decided ' : '' }}{{ o['decided_at'] | when }}{{ o['decided_at'] && by[o['decided_by']] ? ' ' + by[o['decided_by']] : '' }}.</p>
      <div class="row wrap">@if (o['last_call_id']) { <button class="btn" (click)="listen.emit(o['last_call_id'])"><sy-icon name="history" [size]="16" />Listen to the last call</button> }@if (o['link']) { <button class="btn" (click)="ui.copy(url(o))"><sy-icon name="link" [size]="16" />Copy the order page</button> }<a class="btn" routerLink="/buyers" [queryParams]="{ phone: o['phone'] }"><sy-icon name="users" [size]="16" />This buyer</a></div></div> } @else { <div class="skeleton" style="height:340px"></div> }</sy-drawer>`,
  styles: `.amt{text-align:right;display:grid;gap:5px;justify-items:end}.amt b{font-size:20px;font-weight:640}li{display:flex;gap:12px;padding:9px 14px;border-bottom:1px solid var(--line)}li:last-child{border:0}.ask{padding:14px 16px;border-color:var(--ring);display:grid;gap:9px}.ask h3{font-size:15px}.pt{padding-top:9px}.link{color:var(--accent);text-decoration:underline;font-weight:580}`,
})
export class Order {
  private api = inject(Api); ui = inject(Ui); id = input.required<number>(); at = linkedSignal(() => this.id()); close = output<void>(); changed = output<void>(); listen = output<number>(); o = signal<Row | null>(null); addr = signal<Row | null>(null); busy = signal(false);
  edit = this.api.can('orders.edit'); held = HELD; by = BY; past = pastWords; lacks = lackWords; says = SAYS['orders.status']; parcel: Row = { ...SAYS['orders.delivery'], delivered: 'Delivered' }; states = this.api.def('orders')!.fields.find((f) => f.name === 'status')!.enum!;
  url = (o: Row) => location.origin + '/o/' + o['link'];
  constructor() { effect(() => { this.at(); untracked(() => { this.o.set(null); this.load(); }); }); }
  async load() { const o = await this.ui.run(this.api.get('/r/orders/' + this.at())); if (o) { this.o.set(o); this.addr.set(null); } else this.close.emit(); }
  private async do(p: Promise<any>, say: string) { this.busy.set(true); const ok = await this.ui.run(p.then(() => true), say); this.busy.set(false); if (ok) this.changed.emit(); await this.load(); }
  set(o: Row, s: string) { return this.do(this.api.patch('/r/orders/' + o['id'], { status: s }), 'Saved.'); }
  toCall(o: Row) { return this.do(this.api.post(`/orders/${o['id']}/call`), 'We call ' + (o['customer_name'] || 'the customer') + ' now.'); }
  move(o: Row, a: Row) { return this.do(this.api.patch('/r/orders/' + o['id'], { address: a['address'], city: a['city'] }), 'Saved.'); }
  note(o: Row, v: string) { if (v !== o['note']) this.do(this.api.patch('/r/orders/' + o['id'], { note: v }), 'Saved.'); }
  sent(o: Row, d: string) { return this.do(this.api.post(`/orders/${o['id']}/delivery`, { state: d }), 'Saved.'); }
}

@Component({
  selector: 'sy-orders', imports: [...KIT, ...CHARTS, Order], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Orders</h1><p>New orders are judged and called by themselves. The customer presses a key to confirm, cancel or talk to someone.</p></div></div>
        @if (rep(); as r) { @let t = r['totals'];
          <div class="top"><section class="panel sum"><sy-ring [value]="pct(t.confirmed, t.confirmed + t.cancelled)" label="confirmed" color="var(--s1)" /><div><b class="num">{{ t.confirmed_amount | money }}</b><span>confirmed</span><b class="num low">{{ t.cancelled_amount | money }}</b><span>cancelled before shipping</span></div></section>
            <section class="panel pad"><sy-chart [rows]="r['series']" [series]="ser" label="Orders by day" [height]="150" /></section>
            <section class="panel wait">@for (w of waits; track w[0]) { <button [class.on]="status() === w[0]" (click)="status.set(status() === w[0] ? '' : w[0])"><b class="num">{{ t[w[1]] ?? 0 }}</b><span>{{ w[2] }}</span></button> }</section></div> }
        <sy-table res="orders" [custom]="true" (opened)="open.set($event)" live="order" [extra]="status() ? { status: status() } : {}" start="-created_at">
          @if (edit) { <button tools class="btn" (click)="test.set(true)"><sy-icon name="phone" [size]="16" />Try it on my phone</button> }
          <ng-template #actions let-o>@if (edit && o.status === 'review') { <button class="btn small main" (click)="open.set(o)">Decide</button> } @else if (edit && ['no_answer','failed','cancelled','change_requested','agent'].includes(o.status)) { <button class="btn small" (click)="retry(o)">Call again</button> }</ng-template></sy-table>
    </div>
    @if (open(); as o) { <sy-order [id]="o['id']" (close)="open.set(null)" (changed)="t()?.load()" (listen)="call.set($event)" /> }
    @if (call(); as c) { <sy-call-detail [id]="c" [close]="shut" /> }
    @if (test()) { <sy-drawer [mid]="true" [width]="440" title="Try it on my phone" (close)="test.set(false)"><div class="stack"><p class="muted">We call you as if you had ordered in a shop. Press the keys and see what happens to the order.</p><label class="field"><span>Your phone number</span><input class="in" type="tel" [(ngModel)]="phone"></label><div><span class="label">Call script</span><sy-pick ref="robocall_templates" placeholder="Standard script" label="Call script" [(value)]="script" /></div></div><ng-container foot><button class="btn main" [disabled]="!phone" (click)="go()">Call me</button></ng-container></sy-drawer> }`,
  styles: `.top{display:grid;grid-template-columns:320px 1fr 170px;gap:16px;margin-bottom:16px}.sum{display:flex;gap:20px;align-items:center;padding:18px}.sum b{display:block;font-size:22px;font-weight:640;line-height:1.2}.sum .low{margin-top:8px;font-size:17px}.sum span{color:var(--ink-2);font-size:13px}.wait{display:grid}.wait button{text-align:left;padding:10px 16px;border-bottom:1px solid var(--line)}.wait button:last-child{border:0}.wait button:hover{background:var(--sunk)}.wait button.on{background:var(--accent-soft)}.wait b{font-size:20px;font-weight:640;margin-right:7px}.wait span{color:var(--ink-2);font-size:13px}@media(max-width:1100px){.top{grid-template-columns:1fr}}`,
})
export class Orders {
  private api = inject(Api); private ui = inject(Ui); pct = pct; edit = this.api.can('orders.edit'); t = viewChild(Table);
  openId = input<string>(undefined, { alias: 'open' });
  status = signal(''); rep = signal<Row | null>(null); open = signal<Row | null>(null); call = signal<number | null>(null); test = signal(false); phone = ''; script: number | null = null; shut = () => this.call.set(null);
  waits = [['review', 'review', 'wait for a decision'], ['agent', 'people', 'need a person'], ['no_answer', 'no_answer', 'did not answer'], ['pending', 'open', 'still to call']];
  ser = [{ key: 'confirmed', label: 'Confirmed', color: 'var(--s1)' }, { key: 'cancelled', label: 'Cancelled', color: 'var(--s4)' }, { key: 'other', label: 'Not decided', color: 'var(--line)' }];
  constructor() { effect(() => { const id = this.openId(); if (id) this.open.set({ id: +id }); }); if (this.api.can('reports.view')) this.api.get('/reports/orders?range=30d').then((r) => this.rep.set(r)).catch(() => 0); }
  async retry(o: Row) { await this.ui.run(this.api.post(`/orders/${o['id']}/retry`), 'We call ' + o['customer_name'] + ' again.'); this.t()?.load(); }
  async go() { if (await this.ui.run(this.api.post('/orders/test', { phone: this.phone, script_id: this.script ?? 0 }).then(() => true), 'Your phone rings in a moment.')) { this.test.set(false); this.t()?.load(); } }
}
