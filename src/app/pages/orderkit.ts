import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, money, words } from '../core/util';
import { Cond, KIT } from '../kit';
import { SAYS } from '../kit/record';

export const LEVEL: Row = { low: ['Low risk', 'free'], medium: ['Medium risk', 'ring'], high: ['High risk', 'bad'] };
export const levelOf = (n: number, s: Row | null) => (n >= (s?.['risk_high'] ?? 60) ? 'high' : n >= (s?.['risk_mid'] ?? 30) ? 'medium' : 'low');
const OP: Row = { gt: 'at least', lt: 'at most', is: '', in: '', not: 'not', has: 'contains', hasnt: 'without', set: 'is filled in', empty: 'is empty', last: 'in the last', older: 'older than', next: 'in the next', before: 'before', after: 'after' };

/** Conditions on orders as people say them. */
export function condText(api: Api, c: Cond, stores: Row[] = [], res = 'orders'): string {
  const f = api.columns(res).find((x) => x.name === c.f); if (!f) return 'A deleted field';
  if (f.kind === 'bool') return String(c.v) === 'true' ? f.label : 'Not: ' + f.label[0].toLowerCase() + f.label.slice(1);
  if (c.o === 'set' || c.o === 'empty') return f.label + ' ' + OP[c.o];
  const one = (v: any) => (f.kind === 'ref' ? stores.find((s) => s['id'] === +v)?.['name'] ?? '…' : f.enum ? SAYS[res + '.' + f.name]?.[v] ?? words(v) : f.kind === 'num' || f.kind === 'int' ? money(+v) : String(v ?? ''));
  const v = (Array.isArray(c.v) ? c.v : [c.v]).map(one).join(' or ');
  if (f.kind === 'int' && c.o === 'lt' && +c.v === 0) return f.label + ': none';
  return f.label + (c.o === 'has' || c.o === 'hasnt' ? ' ' + OP[c.o] + ' “' + v + '”' : ': ' + (OP[c.o] ? OP[c.o] + ' ' : '') + v + (['last', 'older', 'next'].includes(c.o) ? ' days' : ''));
}

@Component({
  selector: 'sy-risk', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="row"><i role="img" [attr.aria-label]="points() + ' of 100'"><b [style.width.%]="points()" [style.background]="color()"></b></i><strong class="num">{{ points() }}</strong><span [class]="'tag ' + say()[1]">{{ say()[0] }}</span></span>`,
  styles: 'i{width:110px;height:8px;border-radius:4px;background:var(--sunk);overflow:hidden;display:block}i b{display:block;height:100%;border-radius:4px}strong{font-weight:620}',
})
export class RiskBar { points = input.required<number>(); level = input('low'); say = computed(() => LEVEL[this.level()] ?? LEVEL['low']); color = computed(() => ({ low: 'var(--free)', medium: 'var(--ring)', high: 'var(--bad)' } as Row)[this.level()]); }

/** The signs that gave points, one line for each. */
@Component({
  selector: 'sy-why', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (w of why(); track $index) { <li><span>{{ w['name'] }}</span><b class="num" [class.good]="w['points'] < 0">{{ w['points'] > 0 ? '+' : '−' }}{{ abs(w['points']) }}</b></li> } @empty { <li class="none">No sign applies.</li> }`,
  styles: ':host{display:block}li{display:flex;justify-content:space-between;gap:14px;padding:6px 0;border-bottom:1px solid var(--line);list-style:none;font-size:13.5px}li:last-child{border:0}b{font-weight:600}.good{color:var(--free)}.none{color:var(--ink-3)}',
})
export class Why { why = input.required<Row[]>(); abs = Math.abs; }

/** Judges an order that does not exist. */
@Component({
  selector: 'sy-order-try', imports: [...KIT, RiskBar, Why], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer title="Try it with an order" [width]="560" (close)="close.emit()"><form class="stack" id="try" (ngSubmit)="go()"><p class="muted">Nothing is saved and nobody is called. The phone number of a real buyer uses the history of that buyer.</p>
      <div class="two"><label class="field"><span>Phone number</span><input class="in" type="tel" name="p" required [(ngModel)]="f.phone"></label><label class="field"><span>Amount</span><input class="in" type="number" min="0" step="any" name="a" [(ngModel)]="f.amount"></label></div>
      <label class="field"><span>Address</span><input class="in" name="d" [(ngModel)]="f.address" placeholder="House 12, Street 4, Gulberg 3"></label>
      <div class="three"><label class="field"><span>City</span><input class="in" name="c" [(ngModel)]="f.city"></label><label class="field"><span>Product</span><input class="in" name="n" [(ngModel)]="f.number"></label><label class="field"><span>Pieces</span><input class="in" type="number" min="1" name="q" [(ngModel)]="f.pieces"></label></div></form>
    @if (r(); as r) { @let v = r['verdict']; @let o = r['order']; <section class="panel res" role="status"><div class="top"><sy-risk [points]="v.risk" [level]="r['level']" /></div><div class="pad"><sy-why [why]="v.why" />
        <dl><dt>Path</dt><dd>{{ v.path || 'None, the usual call' }}</dd><dt>What happens</dt><dd><b>{{ acts[v.act] }}</b></dd>@if (v.act === 'call') { <dt>Call script</dt><dd>{{ o.script || 'Standard script' }}</dd> }
          <dt>Buyer</dt><dd>{{ past(o) }}</dd>@if (v.address_lacks.length) { <dt>Address needs</dt><dd>{{ lacks(v.address_lacks) }}</dd> }@if (o.offer) { <dt>Offer</dt><dd>{{ o.offer }}</dd> }</dl></div></section> }
    <ng-container foot><button class="btn" (click)="close.emit()">Close</button><button class="btn main" form="try" [disabled]="busy() || !f.phone">{{ busy() ? 'Looking' : 'Judge it' }}</button></ng-container></sy-drawer>`,
  styles: '.two{display:grid;grid-template-columns:1.4fr 1fr;gap:12px}.three{display:grid;grid-template-columns:1fr 1.2fr 90px;gap:12px}.res{margin-top:18px}.top{padding:14px 16px;border-bottom:1px solid var(--line)}dl{display:grid;grid-template-columns:130px 1fr;gap:8px 12px;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}dt{color:var(--ink-3)}dd{margin:0}dd b{font-weight:600}',
})
export class OrderTry {
  private api = inject(Api); private ui = inject(Ui); close = output<void>(); acts = SAYS['order_paths.act']; busy = signal(false); r = signal<Row | null>(null);
  f: Row = { phone: '', amount: 3000, address: '', city: '', number: '', pieces: 1 }; lacks = lackWords; past = pastWords;
  async go() { this.busy.set(true); const r = await this.ui.run(this.api.post('/order-paths/try', { ...this.f, amount: +this.f['amount'] || 0, pieces: +this.f['pieces'] || 1 })); this.busy.set(false); if (r) this.r.set(r); }
}
export const lackWords = (l: string[]) => l.map((x) => SAYS['orders.address_lacks'][x] ?? x).join(', ');
export function pastWords(o: Row): string {
  if (o['blocked']) return 'Blocked'; if (!o['past_orders']) return 'The first order from this number';
  return [o['past_orders'] + (o['past_orders'] === 1 ? ' order before' : ' orders before'), o['past_delivered'] ? o['past_delivered'] + ' delivered' : '', o['past_returned'] ? o['past_returned'] + ' came back' : '', o['past_cancelled'] ? o['past_cancelled'] + ' cancelled' : '', o['past_unanswered'] ? o['past_unanswered'] + ' not answered' : ''].filter(Boolean).join(', ');
}
