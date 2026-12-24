import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, pct } from '../core/util';
import { KIT, Table } from '../kit';
import { CHARTS } from '../kit/charts';

@Component({
  selector: 'sy-orders', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Orders</h1><p>New orders are called by themselves. The customer presses a key to confirm, cancel or talk to someone.</p></div></div>
        @if (rep(); as r) { @let t = r['totals'];
          <div class="top"><section class="panel sum"><sy-ring [value]="pct(t.confirmed, t.confirmed + t.cancelled)" label="confirmed" color="var(--s1)" /><div><b class="num">{{ t.confirmed_amount | money }}</b><span>confirmed</span><b class="num low">{{ t.cancelled_amount | money }}</b><span>cancelled before shipping</span></div></section>
            <section class="panel pad"><sy-chart [rows]="r['series']" [series]="ser" label="Orders by day" [height]="150" /></section>
            <section class="panel wait"><button (click)="status.set(status() === 'agent' ? '' : 'agent')"><b class="num">{{ t.people }}</b><span>need a person</span></button><button (click)="status.set(status() === 'no_answer' ? '' : 'no_answer')"><b class="num">{{ t.no_answer }}</b><span>did not answer</span></button><button (click)="status.set(status() === 'pending' ? '' : 'pending')"><b class="num">{{ t.open }}</b><span>still to call</span></button></section></div> }
        <sy-table res="orders" [custom]="true" (opened)="open.set($event)" live="order" [extra]="status() ? { status: status() } : {}" start="-created_at">
          @if (edit) { <button tools class="btn" (click)="test.set(true)"><sy-icon name="phone" [size]="16" />Try it on my phone</button> }
          <ng-template #actions let-o>@if (edit && ['no_answer','failed','cancelled','change_requested','agent'].includes(o.status)) { <button class="btn small" (click)="retry(o)">Call again</button> }</ng-template></sy-table>
    </div>
    @if (open(); as o) { <sy-drawer [title]="'Order ' + o['number']" [width]="520" (close)="open.set(null)"><div class="stack">
      <div class="row"><div class="grow"><h2>{{ o['customer_name'] }}</h2><sy-tel [n]="o['phone']" [who]="o['customer_name']" /></div><b class="num big">{{ o['amount'] | money: o['currency'] }}</b></div>
      <section class="panel"><ul>@for (i of o['items'] ?? []; track $index) { <li><span class="grow">{{ i.name }}</span><span class="num">{{ i.qty }}</span></li> } @empty { <li class="faint">No items were sent.</li> }</ul></section>
      @if (o['address']) { <p><span class="label">Address</span>{{ o['address'] }}</p> }
      <div><span class="label">Status</span><select class="in" aria-label="Status" [ngModel]="o['status']" (ngModelChange)="set(o, $event)" [disabled]="!edit">@for (s of def('status'); track s) { <option [value]="s">{{ s | words }}</option> }</select><p class="help">Confirm and cancel are also written to the shop.</p></div>
      @if (o['status'] === 'pending' && o['hold']) { <p class="note warn">{{ held[o['hold']] || 'This order is waiting.' }}</p> }
      <p class="muted">Received {{ o['created_at'] | when }}, called {{ o['attempts'] }} times{{ o['decided_at'] ? ', decided ' : '' }}{{ o['decided_at'] | when }}.</p>
      @if (o['last_call_id']) { <button class="btn" (click)="call.set(o['last_call_id'])"><sy-icon name="history" [size]="16" />Listen to the last call</button> }</div></sy-drawer> }
    @if (call(); as c) { <sy-call-detail [id]="c" [close]="shut" /> }
    @if (test()) { <sy-drawer [mid]="true" [width]="440" title="Try it on my phone" (close)="test.set(false)"><div class="stack"><p class="muted">We call you as if you had ordered in a shop. Press the keys and see what happens to the order.</p><label class="field"><span>Your phone number</span><input class="in" type="tel" [(ngModel)]="phone"></label><div><span class="label">Call script</span><sy-pick ref="robocall_templates" placeholder="Standard script" label="Call script" [(value)]="script" /></div></div><ng-container foot><button class="btn main" [disabled]="!phone" (click)="go()">Call me</button></ng-container></sy-drawer> }`,
  styles: `.top{display:grid;grid-template-columns:320px 1fr 170px;gap:16px;margin-bottom:16px}.sum{display:flex;gap:20px;align-items:center;padding:18px}.sum b{display:block;font-size:22px;font-weight:640;line-height:1.2}.sum .low{margin-top:8px;font-size:17px}.sum span{color:var(--ink-2);font-size:13px}.wait{display:grid}.wait button{text-align:left;padding:10px 16px;border-bottom:1px solid var(--line)}.wait button:last-child{border:0}.wait button:hover{background:var(--sunk)}.wait b{font-size:20px;font-weight:640;margin-right:7px}.wait span{color:var(--ink-2);font-size:13px}.big{font-size:20px}li{display:flex;gap:12px;padding:9px 14px;border-bottom:1px solid var(--line)}li:last-child{border:0}@media(max-width:1100px){.top{grid-template-columns:1fr}}`,
})
export class Orders {
  held: Row = { balance: 'Waiting: the balance is used up. The call goes out when it is filled up.', price: 'Waiting: there is no price for this destination yet.', barred: 'Not called: your provider does not allow calls to this destination.' };
  private api = inject(Api); private ui = inject(Ui); pct = pct; edit = this.api.can('orders.edit'); t = viewChild(Table);
  openId = input<string>(undefined, { alias: 'open' });
  status = signal(''); rep = signal<Row | null>(null); open = signal<Row | null>(null); call = signal<number | null>(null); test = signal(false); phone = ''; script: number | null = null; shut = () => this.call.set(null);
  ser = [{ key: 'confirmed', label: 'Confirmed', color: 'var(--s1)' }, { key: 'cancelled', label: 'Cancelled', color: 'var(--s4)' }, { key: 'other', label: 'Not decided', color: 'var(--line)' }];
  def = (n: string) => this.api.def('orders')!.fields.find((f) => f.name === n)!.enum!;
  constructor() { if (this.api.can('reports.view')) this.api.get('/reports/orders?range=30d').then((r) => this.rep.set(r)).catch(() => 0); }
  ngOnInit() { if (this.openId()) this.api.get('/r/orders/' + this.openId()).then((o) => this.open.set(o)).catch(this.ui.err); }
  async set(o: Row, s: string) { if (await this.ui.run(this.api.patch('/r/orders/' + o['id'], { status: s }).then(() => true), 'Saved.')) { this.open.set({ ...o, status: s }); this.t()?.load(); } }
  async retry(o: Row) { await this.ui.run(this.api.post(`/orders/${o['id']}/retry`), 'We call ' + o['customer_name'] + ' again.'); this.t()?.load(); }
  async go() { if (await this.ui.run(this.api.post('/orders/test', { phone: this.phone, script_id: this.script ?? 0 }).then(() => true), 'Your phone rings in a moment.')) { this.test.set(false); this.t()?.load(); } }
}
