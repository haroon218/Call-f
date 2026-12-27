import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Row, money, pct } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';

const FROM: Row = { page: 'On the page', person: 'Added by your team', door: 'At the door', api: 'By API' };
/** The report about events. */
@Component({
  selector: 'sy-event-report', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="tiles">@for (x of tiles(); track x[0]) { <div class="panel"><span>{{ x[0] }}</span><b class="num">{{ x[1] }}</b><small>{{ x[2] }}</small></div> }</div>
    <section class="panel"><header><h2>Registrations by day</h2></header><div class="pad"><sy-chart [rows]="d()['series']" [series]="series" label="Registrations by day" [height]="230" /></div></section>
    <section class="panel"><header><h2>Events</h2><p class="faint sub">Those that took place or got registrations in this time.</p></header>@if (d()['rows'].length) { <div class="grid-table"><table><thead><tr><th>Event</th><th>When</th><th class="r">Registered</th><th class="r">With a place</th><th class="r">Were there</th><th class="r">Share</th><th class="r">Cancelled</th><th class="r">Paid</th></tr></thead><tbody>@for (r of d()['rows']; track r.id) { <tr><td><a [routerLink]="'/events/' + r.id">{{ r.name }}</a></td><td class="nw">{{ r.starts_at | when }}</td><td class="r num">{{ r.registered | money }}</td><td class="r num">{{ r.coming | money }}{{ r.seats ? ' of ' + r.seats : '' }}</td><td class="r num">{{ r.over ? (r.came | money) : '–' }}</td><td class="r num"><b>{{ r.over && r.came ? pct(r.came, r.coming) + '%' : '–' }}</b></td><td class="r num">{{ r.cancelled | money }}</td><td class="r num nw">{{ r.amount ? (r.amount | money: d()['totals'].currency) : '–' }}</td></tr> }</tbody></table></div> } @else { <p class="pad faint">No event in this time.</p> }</section>
    <div class="g"><section class="panel"><header><h2>How early people register</h2></header><div class="pad">@if (d()['ahead'].length) { <sy-hbars [rows]="d()['ahead']" /> } @else { <p class="faint">Nobody registered in this time.</p> }</div></section><section class="panel"><header><h2>How they came on the list</h2></header><div class="pad">@if (ways().length) { <sy-hbars [rows]="ways()" /> } @else { <p class="faint">Nobody registered in this time.</p> }</div></section></div>`,
  styles: ':host{display:grid;gap:16px}header .sub{margin:0 0 0 auto;font-size:13px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px}.tiles .panel{padding:14px 16px;display:grid;gap:2px;align-content:start}.tiles span{color:var(--ink-2);font-size:13px}.tiles b{font-size:25px;font-weight:640;letter-spacing:-.02em}small{color:var(--ink-3);font-size:12.5px}.r{text-align:right}.nw{white-space:nowrap}.g{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}@media(max-width:900px){.g{grid-template-columns:minmax(0,1fr)}}',
})
export class EventReport {
  d = input.required<Row>(); pct = pct; series = [{ key: 'registered', label: 'Registered', color: 'var(--s1)' }, { key: 'cancelled', label: 'Cancelled later', color: 'var(--ring)' }]; ways = computed(() => this.d()['sources'].map((x: Row) => ({ ...x, name: FROM[x['name']] })));
  tiles = computed(() => { const t = this.d()['totals']; return [['Events', money(t.events), 'took place in this time'], ['Registered', money(t.registered), money(t.cancelled) + ' cancelled'], ['Were there', t.expected ? pct(t.came, t.expected) + '%' : '–', t.expected ? `${money(t.came)} of ${money(t.expected)} with a place` : 'no event is over yet'], ['New contacts', money(t.fresh), 'met you at an event first'], ['Paid', money(t.amount, t.currency), 'for places']]; });
}
