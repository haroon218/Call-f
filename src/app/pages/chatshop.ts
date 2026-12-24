import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** The Meta catalogue, for sending products in chats. */
@Component({
  selector: 'sy-chat-products', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Products</h1><p>Your Meta catalogue. Your team and the AI send these in chats. Change products in Commerce Manager, then load them again here.</p></div>@if (edit) { <div class="row"><a class="btn" routerLink="/whatsapp-numbers">Catalogue ID</a><button class="btn main" [disabled]="busy()" (click)="sync()"><sy-icon name="refresh" [size]="16" />Load again</button></div> }</div>
    <input class="in fi" type="search" placeholder="Search" aria-label="Search" #q (input)="find.set(q.value.toLowerCase())">
    <div class="cards">@for (p of list(); track p['id']) { <article class="panel"><div class="im">@if (p['image'] && !bad()[p['id']]) { <img [src]="p['image']" [alt]="p['name']" loading="lazy" referrerpolicy="no-referrer" (error)="fail(p['id'])"> } @else { <sy-icon name="image" [size]="26" /> }</div><div class="pad"><h2 class="cut">{{ p['name'] }}</h2><b>{{ p['price'] }}</b><p>{{ p['description'] }}</p><div class="row"><small class="grow">{{ p['retailer_id'] }}</small>@if (!p['available']) { <span class="tag">Not in stock</span> }</div></div></article> }
      @empty { @if (rows()) { <div class="panel empty wide"><sy-icon name="tag" [size]="32" /><h3>No products</h3><p>Enter the ID of your Meta catalogue under WhatsApp numbers. Then products load from there.</p></div> } }</div></div>`,
  styles: `.fi{max-width:300px;margin-bottom:14px}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}article{overflow:hidden}.im{aspect-ratio:1.5;background:var(--sunk);display:grid;place-items:center;color:var(--ink-3)}.im img{width:100%;height:100%;object-fit:cover}h2{font-size:15px}p{color:var(--ink-2);font-size:13px;margin:3px 0 8px;min-height:19px}small{color:var(--ink-3)}.wide{grid-column:1/-1}`,
})
export class ChatProducts {
  api = inject(Api); ui = inject(Ui); edit = this.api.can('meta.edit'); rows = signal<Row[] | null>(null); find = signal(''); busy = signal(false); bad = signal<Row>({}); list = computed(() => (this.rows() ?? []).filter((p) => (p['name'] + p['description'] + p['retailer_id']).toLowerCase().includes(this.find())));
  constructor() { this.load(); }
  fail(id: number) { this.bad.update((b) => ({ ...b, [id]: true })); }
  load() { this.api.get('/r/chat_products?size=500').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  async sync() { this.busy.set(true); const r = await this.api.get('/meta/numbers').catch(this.ui.err), l = (r?.rows ?? []).filter((a: Row) => a['catalog_id']); if (!l.length) this.ui.say('Enter a catalogue ID under WhatsApp numbers first.', 'error'); for (const a of l) await this.ui.run(this.api.post(`/meta/accounts/${a['id']}/catalog/sync`), 'Products are up to date.'); this.busy.set(false); this.load(); }
}

/** Carts that customers sent in WhatsApp. */
@Component({
  selector: 'sy-chat-orders', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Orders from chats</h1><p>When a customer sends the cart in WhatsApp, the order arrives here.</p></div></div>
    <div class="seg fi">@for (s of states; track s[0]) { <button [class.on]="show() === s[0]" (click)="show.set(s[0]); load()">{{ s[1] }}</button> }</div>
    @if (rows(); as l) { @if (l.length) { <div class="panel"><table class="grid-table"><thead><tr><th>Ordered</th><th>Customer</th><th>Items</th><th class="r">Amount</th><th>State</th><th></th></tr></thead><tbody>@for (o of l; track o['id']) { <tr><td>{{ o['created_at'] | when }}</td><td><b>{{ o['name'] || 'Not known' }}</b><small class="num">{{ o['phone'] ? '+' + o['phone'] : '' }}</small></td><td>@for (i of o['items']; track $index) { <span class="it">{{ i.qty }} × {{ i.name }}</span> }@if (o['note']) { <small>“{{ o['note'] }}”</small> }</td><td class="r num">{{ o['currency'] }} {{ (+o['amount']).toLocaleString() }}</td><td><select class="in" [attr.aria-label]="'State of the order of ' + o['name']" [disabled]="!edit" [ngModel]="o['status']" (ngModelChange)="set(o, $event)">@for (s of states.slice(1); track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }</select></td><td>@if (o['conversation_id']) { <a class="btn small quiet" routerLink="/inbox" [queryParams]="{ open: o['conversation_id'] }">Open chat</a> }</td></tr> }</tbody></table></div> } @else { <div class="panel empty"><sy-icon name="bag" [size]="32" /><h3>No orders here</h3><p>Send products from the inbox. Customers can put them in the cart and send it back.</p></div> } }</div>`,
  styles: '.fi{margin-bottom:14px}.r{text-align:right}td small{display:block;color:var(--ink-3)}.it{display:block}td .in{width:130px}',
})
export class ChatOrders {
  api = inject(Api); ui = inject(Ui); edit = this.api.can('inbox.reply'); rows = signal<Row[] | null>(null); show = signal(''); states = [['', 'All'], ['new', 'New'], ['accepted', 'Accepted'], ['sent', 'Sent'], ['cancelled', 'Cancelled']];
  constructor() { this.load(); inject(Live).on('changed', (e) => { if (e.res === 'chat_orders') this.load(); }, inject(DestroyRef)); }
  load() { this.api.get('/r/chat_orders?size=200' + (this.show() ? '&f.status=' + this.show() : '')).then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  async set(o: Row, status: string) { await this.ui.run(this.api.patch('/r/chat_orders/' + o['id'], { status }), 'Saved.'); this.load(); }
}
