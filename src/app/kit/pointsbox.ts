import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Row, day, money } from '../core/util';
import { LEVELS, WORTHS, sentence } from './segrules';

export const levelName = (k: string) => LEVELS.find((l) => l[0] === k)?.[1] ?? 'Cold';
export const worthName = (k: string) => WORTHS.find((l) => l[0] === k)?.[1] ?? k;
/** A rule for points in words. */
export const ruleText = (r: Row, acts: Row) => (r['kind'] === 'who' ? (r['rules'] ?? []).map(sentence).join(r['match'] === 'any' ? ' or ' : ', ') : (acts[r['act']] ?? r['act']) + (r['detail'] ? ': ' + r['detail'] : ''));

/** How interested one person is and why, and what they are worth as a customer. */
@Component({
  selector: 'sy-points-box', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @if (d['points']; as p) { @if (p.rules || p.total) { <section class="panel pad"><h2>Points</h2>
      <div class="top"><b class="num">{{ p.total }}</b><span class="tag" [attr.data-l]="p.level">{{ level(p.level) }}</span><small>since {{ day(p.level_at) }}</small></div>
      <div class="bar" role="img" [attr.aria-label]="p.total + ' points, warm from ' + p.warm + ', hot from ' + p.hot"><i [style.width.%]="at(p.total, p)" [attr.data-l]="p.level"></i><u [style.left.%]="at(p.warm, p)"></u><u [style.left.%]="at(p.hot, p)"></u></div>
      <ul>@for (w of all() ? d['why'] : d['why'].slice(0, 5); track $index) { <li><span>{{ text(w, d['acts']) }}@if (w.kind === 'does') { <small>{{ w.times === 1 ? 'once' : w.times + ' times' }}, last {{ day(w.last_at) }}</small> }</span><b class="num" [class.minus]="w.points < 0">{{ w.points > 0 ? '+' : '' }}{{ w.points }}</b></li> }
        @if (p.hand) { <li><span>Given by your team or an automation</span><b class="num" [class.minus]="p.hand < 0">{{ p.hand > 0 ? '+' : '' }}{{ p.hand }}</b></li> }</ul>
      @if (d['why'].length > 5) { <button class="lnk" (click)="all.set(!all())">{{ all() ? 'Show less' : 'Show all ' + d['why'].length }}</button> }</section> } }
    @if (d['value']; as v) { <section class="panel pad"><h2>As a customer</h2>
      <div class="top"><b class="num">{{ v.currency }} {{ money(v.spent) }}</b><span class="tag" [attr.data-w]="v.stage">{{ worth(v.stage) }}</span></div>
      <dl><div><dt>Orders</dt><dd class="num">{{ v.orders }}</dd></div><div><dt>Last order</dt><dd>{{ day(v.last_at) }}</dd></div>@if (v.next_at) { <div><dt>{{ late(v.next_at) ? 'Next one was expected' : 'Next one expected' }}</dt><dd [class.minus]="late(v.next_at)">{{ day(v.next_at) }}</dd></div> }@if (v.orders > 1) { <div><dt>Usual time between orders</dt><dd>{{ v.pace }} {{ v.pace === 1 ? 'day' : 'days' }}</dd></div> }@if (v.year) { <div><dt>Next 12 months at this pace</dt><dd class="num">{{ v.currency }} {{ money(v.year) }}</dd></div> }</dl></section> } }`,
  styles: `:host{display:contents}.top{display:flex;gap:10px;align-items:center;margin:6px 0 10px;flex-wrap:wrap}.top b{font-size:22px;font-weight:640;letter-spacing:-.02em}small{color:var(--ink-3);font-size:12.5px}.bar{position:relative;height:8px;border-radius:4px;background:var(--sunk);margin-bottom:8px}.bar i{position:absolute;inset:0 auto 0 0;border-radius:4px;background:var(--away)}.bar u{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink);opacity:.55}
    ul{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;justify-content:space-between;align-items:baseline;padding:7px 0;border-bottom:1px solid var(--line);font-size:13.5px}li:last-child{border:0}li small{display:block}li b{font-weight:600}.minus{color:var(--bad)}dl{display:grid;gap:7px;margin:0}dl div{display:flex;justify-content:space-between;gap:12px;font-size:13.5px}dt{color:var(--ink-3)}dd{margin:0;text-align:right;font-weight:560}.lnk{color:var(--accent);font-weight:560;font-size:13px;margin-top:6px}
    .tag[data-l=hot]{background:var(--bad-bg);color:var(--bad)}.tag[data-l=warm]{background:var(--ring-bg);color:var(--ring)}.bar i[data-l=hot]{background:var(--bad)}.bar i[data-l=warm]{background:var(--ring)}.tag[data-w=best],.tag[data-w=loyal]{background:var(--accent-soft);color:var(--accent)}.tag[data-w=new]{background:var(--busy-bg);color:var(--busy)}.tag[data-w=at_risk]{background:var(--ring-bg);color:var(--ring)}.tag[data-w=lost]{background:var(--bad-bg);color:var(--bad)}`,
})
export class PointsBox {
  private api = inject(Api); contact = input.required<number>(); stamp = input(0); d = signal<Row | null>(null); all = signal(false); level = levelName; worth = worthName; text = ruleText; day = day; money = (n: number) => money(Math.round(n)); late = (t: string) => Date.parse(t) < Date.now();
  at = (n: number, p: Row) => Math.max(0, Math.min(100, (n / Math.max(p['hot'] * 1.4, p['total'])) * 100));
  constructor() { effect(() => { const id = this.contact(); this.stamp(); untracked(() => this.api.get(`/contacts/${id}/points`).then((d) => id === this.contact() && this.d.set(d)).catch(() => 0)); }); }
}
