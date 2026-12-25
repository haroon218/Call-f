import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, money, pct } from '../core/util';
import { Cond, KIT } from '../kit';
import { SAYS } from '../kit/record';
import { OrderTry, condText } from './orderkit';

/** Lines about orders that are kept as records, with what they did in the last 30 days. */
class Lines {
  protected api = inject(Api); ui = inject(Ui); edit = this.api.can('orders.edit'); rows = signal<Row[] | null>(null); form = signal<Row | null>(null); state = signal<Row | null>(null); stores = signal<Row[]>([]); trying = signal(false); pct = pct;
  constructor(protected res: string) { this.load(); this.api.get('/r/stores?size=200').then((r) => this.stores.set(r.rows)).catch(() => 0); }
  async load() { const [l, s] = await Promise.all([this.ui.run(this.api.get('/r/' + this.res + '?size=200')), this.api.get('/order-paths/state').catch(() => null)]); this.rows.set(l?.rows ?? []); this.state.set(s); }
  say = (c: Cond) => condText(this.api, c, this.stores());
  async flip(r: Row) { await this.ui.run(this.api.patch(`/r/${this.res}/${r['id']}`, { active: !r['active'] })); this.load(); }
}
const CARD = `.off .way{opacity:.55}.way{display:flex;gap:20px;padding:14px 16px;flex-wrap:wrap}.way>div{flex:1 1 220px}small{color:var(--ink-3);font-size:12.5px;display:block;margin-bottom:4px}.way p{overflow-wrap:anywhere;margin-bottom:3px}`;

/** What makes an order risky. */
@Component({
  selector: 'sy-risk-signs', imports: [...KIT, OrderTry], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Risk signs</h1><p>Each sign that applies to a new order gives points. All points together are the risk of the order, from 0 to 100.</p></div><div class="row wrap"><button class="btn" (click)="trying.set(true)"><sy-icon name="play" [size]="16" />Try it</button>@if (edit) { <button class="btn main" (click)="form.set({ position: rows()?.length ?? 0 })"><sy-icon name="plus" [size]="16" />Add sign</button> }</div></div>
    @if (state(); as s) { <section class="panel scale"><div class="line" role="img" [attr.aria-label]="'Medium from ' + s['risk_mid'] + ' points, high from ' + s['risk_high'] + ' points'"><i [style.flex]="s['risk_mid']" style="background:var(--free)"></i><i [style.flex]="s['risk_high'] - s['risk_mid']" style="background:var(--ring)"></i><i [style.flex]="101 - s['risk_high']" style="background:var(--bad)"></i></div>
        <div class="words"><span [style.flex]="s['risk_mid']"><b>Low</b> below {{ s['risk_mid'] }}</span><span [style.flex]="s['risk_high'] - s['risk_mid']"><b>Medium</b> from {{ s['risk_mid'] }}</span><span [style.flex]="101 - s['risk_high']"><b>High</b> from {{ s['risk_high'] }}</span></div><p class="muted">What happens at which risk is decided by your <a routerLink="/order-paths">order paths</a>. The limits are in the <a routerLink="/order-settings">order settings</a>.</p></section> }
    @if (rows(); as l) { @if (l.length) { <section class="panel"><div class="grid-table"><table><thead><tr><th>Sign</th><th>When</th><th class="r">Points</th><th class="r">Orders in 90 days</th><th>Of those, came back</th><th>Counts</th><th></th></tr></thead><tbody>
        @for (r of l; track r['id']) { @let u = use(r); <tr [class.dim]="!r['active']"><td><b>{{ r['name'] }}</b></td><td class="wr">@for (c of r['conds']; track $index) { <span>{{ say(c) }}</span> } @empty { <span class="faint">Every order</span> }</td><td class="r num pts" [class.good]="r['points'] < 0">{{ r['points'] > 0 ? '+' : r['points'] < 0 ? '−' : '' }}{{ abs(r['points']) }}</td><td class="r num">{{ u?.n ?? 0 }}</td>
          <td>@if (u && u.delivered + u.returned) { <div class="meter"><i><b [style.width.%]="pct(u.returned, u.delivered + u.returned)" style="background:var(--s4)"></b></i><span class="num">{{ pct(u.returned, u.delivered + u.returned) }}%</span></div> } @else { <span class="faint">Not known yet</span> }</td>
          <td><button class="sw" role="switch" [attr.aria-label]="r['name'] + ' counts'" [attr.aria-checked]="r['active']" [disabled]="!edit" (click)="flip(r)"><i></i></button></td><td class="r">@if (edit) { <button class="btn small" (click)="form.set({ id: r['id'] })">Edit</button> }</td></tr> }</tbody></table></div><p class="foot">A sign is useful when more of its parcels come back than usual{{ usual() === null ? '' : ', which is ' + usual() + '% for all orders here' }}.</p></section> }
      @else { <section class="panel empty"><h3>No signs yet</h3><p>Start with the usual ones: parcels that came back before, an address that is not complete, the same order twice, and more. You can change all of them.</p>@if (edit) { <button class="btn main" (click)="usualOnes()">Add the usual signs</button> }</section> } } @else { <div class="skeleton" style="height:320px"></div> }</div>
    @if (form(); as f) { <sy-record res="risk_signs" [id]="f['id'] ?? null" [preset]="f" [hide]="['position']" [width]="780" (close)="form.set(null)" (saved)="load()" /> }
    @if (trying()) { <sy-order-try (close)="trying.set(false)" /> }`,
  styles: `.scale{padding:18px 20px;margin-bottom:16px}.line,.words{display:flex;gap:2px}.line i{height:10px;border-radius:3px}.words{margin:7px 0 12px;font-size:13px;color:var(--ink-2)}.words b{font-weight:600;color:var(--ink)}td b{font-weight:580}.wr{white-space:normal;min-width:230px}.wr span{display:block}.wr span+span::before{content:'and '}.pts{font-weight:620}.good{color:var(--free)}.dim td:not(:nth-last-child(-n+2)){opacity:.5}.meter{display:flex;gap:9px;align-items:center}.meter i{width:80px;height:8px;border-radius:4px;background:var(--sunk);overflow:hidden}.meter b{display:block;height:100%}.foot{padding:11px 16px;border-top:1px solid var(--line);color:var(--ink-3);font-size:13px}@media(max-width:560px){.words{font-size:12px}}`,
})
export class RiskSigns extends Lines {
  abs = Math.abs; constructor() { super('risk_signs'); }
  use = (r: Row) => this.state()?.['signs'].find((x: Row) => x['name'] === r['name']);
  usual = computed(() => { const l: Row[] = this.state()?.['paths'] ?? [], a = l.reduce((n, x) => n + x['returned'], 0), b = l.reduce((n, x) => n + x['delivered'], a); return b ? pct(a, b) : null; });
  async usualOnes() { if (await this.ui.run(this.api.post('/risk-signs/usual').then(() => true), 'Added.')) this.load(); }
}

/** What happens to which order. */
@Component({
  selector: 'sy-order-paths', imports: [...KIT, OrderTry], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Order paths</h1><p>Each new order goes through these lines from top to bottom, and the first one that fits decides. Orders that fit no line are called with the script of their shop.</p></div><div class="row wrap"><button class="btn" (click)="trying.set(true)"><sy-icon name="play" [size]="16" />Try it</button>@if (edit) { <button class="btn main" (click)="add('new')"><sy-icon name="plus" [size]="16" />Add path</button> }</div></div>
    @if (rows()) { @for (g of groups(); track g.key) { <h2 class="g">{{ g.title }}</h2><p class="muted gp">{{ g.about }}</p><div class="stack">
        @for (r of g.rows; track r['id']; let i = $index, last = $last) { @let u = use(r); <section class="panel" [class.off]="!r['active']"><header><span class="no num">{{ i + 1 }}</span><h2>{{ r['name'] }}</h2><span [class]="'tag ' + tones[r['act']]">{{ acts[r['act']] }}</span>@if (!r['active']) { <span class="tag">Off</span> }<span class="grow"></span>@if (edit) { <button class="icon" [attr.aria-label]="'Move ' + r['name'] + ' up'" [disabled]="!i" (click)="swap(g.rows, i, -1)"><sy-icon name="up" [size]="16" /></button><button class="icon" [attr.aria-label]="'Move ' + r['name'] + ' down'" [disabled]="last" (click)="swap(g.rows, i, 1)"><sy-icon name="down" [size]="16" /></button><button class="btn small" (click)="form.set({ id: r['id'] })">Edit</button> }</header>
          <div class="way"><div><small>Which orders</small>@for (c of r['conds']; track $index) { <p>{{ say(c) }}</p> } @empty { <p>All that are left</p> }</div>
            <div><small>What happens</small>@for (w of then(r); track w) { <p>{{ w }}</p> }</div>
            <div><small>Last 30 days</small>@if (u) { <p><b class="num">{{ u.n | money }}</b> {{ u.n === 1 ? 'order' : 'orders' }}</p>@if (g.key === 'new') { <p>{{ pct(u.confirmed, u.n) }}% confirmed, {{ pct(u.cancelled, u.n) }}% cancelled</p>@if (u.delivered + u.returned) { <p [class.hot]="pct(u.returned, u.delivered + u.returned) >= 25">{{ pct(u.returned, u.delivered + u.returned) }}% of the parcels came back</p> } } @else { <p>{{ pct(u.confirmed, u.n) }}% want it again</p> } } @else { <p class="faint">No order took this path</p> }</div></div></section> }
        @empty { <section class="panel empty"><h3>{{ g.none[0] }}</h3><p>{{ g.none[1] }}</p>@if (edit) { <button class="btn main" (click)="add(g.key)">Add path</button> }</section> }</div> } } @else { <div class="skeleton" style="height:320px"></div> }</div>
    @if (form(); as f) { <sy-record res="order_paths" [id]="f['id'] ?? null" [preset]="f" [hide]="['position']" [width]="780" (close)="form.set(null)" (saved)="load()" /> }
    @if (trying()) { <sy-order-try (close)="trying.set(false)" /> }`,
  styles: CARD + `.no{width:24px;height:24px;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:600;font-size:13px}.g{font-size:16px;margin-top:6px}.stack+.g{margin-top:28px}.gp{margin:3px 0 12px}.way b{font-weight:600}.hot{color:var(--bad)}header h2{min-width:0}@media(max-width:600px){header{flex-wrap:wrap}header h2{flex:1 0 65%}header .grow{display:none}header .tag{order:9}}`,
})
export class OrderPaths extends Lines {
  acts = SAYS['order_paths.act']; tones: Row = { call: 'accent', confirm: 'free', review: 'ring', cancel: 'bad' }; constructor() { super('order_paths'); }
  use = (r: Row) => this.state()?.['paths'].find((x: Row) => x['id'] === r['id'] && x['n']);
  groups = computed(() => [{ key: 'new', title: 'New orders', about: 'When an order comes in from a shop, a file or the API.', none: ['No path yet', 'Every order is called. With paths, good customers are confirmed at once, and risky orders are checked by a person.'] }, { key: 'undelivered', title: 'Parcels that could not be handed over', about: 'When your courier says that nobody was there. A call asks the customer if the parcel should come again.', none: ['Nobody is called', 'Add a path to ask the customer before the parcel goes back.'] }].map((g) => ({ ...g, rows: this.rows()!.filter((r) => r['occasion'] === g.key) })));
  then(r: Row): string[] {
    if (r['act'] === 'confirm') return ['It is confirmed at once, and the shop hears it'].concat(r['pay_now'] ? [this.pay(r)] : []); if (r['act'] === 'cancel') return ['It is cancelled, also in the shop']; if (r['act'] === 'review') return ['It waits under Orders until somebody decides'];
    return ['Script: ' + (r['script_id_label'] ?? 'the one of the shop')].concat(r['occasion'] === 'new' ? [r['ask_address'] === 'always' ? 'Asks for the address' : r['ask_address'] === 'bad' ? 'Asks for the address if something is missing' : '', r['offers'] ? 'Makes an offer after the confirmation' : '', r['pay_now'] ? this.pay(r) : ''].filter(Boolean) : []);
  }
  private pay = (r: Row) => 'Can pay now on the order page' + (r['pay_off'] ? `, with ${money(r['pay_off'])}% off` : '');
  add(occasion: string) { const l = this.rows() ?? []; this.form.set({ occasion, position: Math.max(0, ...l.map((x) => x['position'])) + 1, ...(occasion === 'undelivered' ? { name: 'Parcel could not be handed over' } : {}) }); }
  async swap(l: Row[], i: number, by: number) { const o = [...l]; [o[i], o[i + by]] = [o[i + by], o[i]]; const at = l.map((x) => x['position']).sort((a, b) => a - b); for (let n = 1; n < at.length; n++) if (at[n] <= at[n - 1]) at[n] = at[n - 1] + 1; await this.ui.run(Promise.all(o.map((x, n) => (x['position'] === at[n] ? 0 : this.api.patch('/r/order_paths/' + x['id'], { position: at[n] }))))); this.load(); }
}

/** One more thing that the call can sell. */
@Component({
  selector: 'sy-order-offers', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Extra offers</h1><p>After a customer confirms, the call can offer one more thing. One key adds it to the order, also in the shop. The first offer that fits is made.</p></div>@if (edit) { <button class="btn main" (click)="add()"><sy-icon name="plus" [size]="16" />Add offer</button> }</div>
    @if (rows(); as l) { <div class="stack">@for (r of l; track r['id']) { @let x = r['result']; <section class="panel" [class.off]="!r['active']"><header><h2>{{ r['name'] }}</h2><span class="grow"></span><button class="sw" role="switch" [attr.aria-label]="r['name'] + ' is on'" [attr.aria-checked]="r['active']" [disabled]="!edit" (click)="flip(r)"><i></i></button>@if (edit) { <button class="btn small" (click)="form.set({ id: r['id'] })">Edit</button> }</header>
        <div class="way"><div><small>Which orders</small>@for (c of r['conds']; track $index) { <p>{{ say(c) }}</p> } @empty { <p>All confirmed orders</p> }</div><div style="flex-grow:2"><small>The customer hears</small><p class="said">{{ heard(r) }}</p></div><div><small>Adds to the order</small><p><b>{{ r['item'] }}</b></p><p class="num">{{ r['price'] | money }}{{ r['sku'] ? ', SKU ' + r['sku'] : '' }}</p></div></div>
        <div class="res"><div><b class="num">{{ x.said | money }}</b><span>offered in 30 days</span></div><div><b class="num">{{ x.taken | money }}</b><span>taken, {{ pct(x.taken, x.said) }}%</span></div><div><b class="num">{{ x.amount | money }}</b><span>more sales</span></div></div></section> }
      @empty { <section class="panel empty"><h3>No offer yet</h3><p>For example: with a sofa, offer a cushion cover for a lower price. The customer presses 1, and it is in the order.</p>@if (edit) { <button class="btn main" (click)="add()">Add offer</button> }</section> }</div> } @else { <div class="skeleton" style="height:240px"></div> }</div>
    @if (form(); as f) { <sy-record res="order_offers" [id]="f['id'] ?? null" [preset]="f" [hide]="['position']" [width]="780" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: CARD + `.way b{font-weight:600}.said{padding:9px 13px;border-radius:8px;background:var(--sunk);line-height:1.5}.res{display:flex;gap:34px;padding:12px 16px;border-top:1px solid var(--line);flex-wrap:wrap}.res b{font-size:18px;font-weight:640;margin-right:7px}.res span{color:var(--ink-2);font-size:13px}`,
})
export class OrderOffers extends Lines {
  constructor() { super('order_offers'); }
  heard = (r: Row) => (r['text'] as string).replace(/\{\{\s*offer_price\s*\}\}/g, money(r['price'])).replace(/\{\{\s*offer_item\s*\}\}/g, r['item']).replace(/\{\{\s*currency\s*\}\}/g, this.stores()[0]?.['currency'] || 'PKR').replace(/\{\{\s*customer_name\s*\}\}/g, 'Rabia Sheikh');
  add() { this.form.set({ position: this.rows()?.length ?? 0, text: 'One more thing. Add {{offer_item}} for only {{offer_price}} {{currency}}. Press 1 to add it, or 2 for no.' }); }
}
