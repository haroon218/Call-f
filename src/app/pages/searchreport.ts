import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Row, money } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';
import { SeoNone, land, rate, short } from './searchkit';

/** The report about Google search. */
@Component({
  selector: 'sy-search-report', imports: [...KIT, ...CHARTS, SeoNone], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (!d()['totals'].shown) { <sy-seo-none /> }<div class="tiles">@for (x of tiles(); track x[0]) { <div class="panel"><span>{{ x[0] }}</span><b class="num">{{ x[1] }}</b><small>{{ x[2] }}</small></div> }</div>
    <section class="panel"><header><h2>Clicks by day</h2></header><div class="pad"><sy-chart [rows]="d()['series']" [series]="series" label="Clicks by day" [height]="230" mode="line" /></div></section>
    @for (x of tables; track x[0]) { <section class="panel"><header><h2>{{ x[1] }}</h2></header>@if (d()[x[0]]?.length) { <div class="grid-table"><table><thead><tr><th>{{ x[2] }}</th><th class="r">Clicks</th><th class="r">Shown</th><th class="r">Clicked</th><th class="r">Average place</th></tr></thead><tbody>@for (r of d()[x[0]]; track r.name) { <tr><td class="nm">{{ x[0] === 'rows' ? short(r.name, d()['totals'].url) : x[0] === 'countries' ? land(r.name) : r.name }}</td><td class="r num"><b>{{ r.clicks | money }}</b></td><td class="r num">{{ r.shown | money }}</td><td class="r num">{{ rate(r) }}</td><td class="r num">{{ r.place ?? '–' }}</td></tr> }</tbody></table></div> } @else { <p class="pad faint">Nothing in this time.</p> }</section> }`,
  styles: ':host{display:grid;gap:16px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px}.tiles .panel{padding:14px 16px;display:grid;gap:2px;align-content:start}.tiles span{color:var(--ink-2);font-size:13px}.tiles b{font-size:25px;font-weight:640;letter-spacing:-.02em}small{color:var(--ink-3);font-size:12.5px}.r{text-align:right}.nm{max-width:560px}',
})
export class SearchReport {
  d = input.required<Row>(); short = short; land = land; rate = rate; series = [{ key: 'clicks', label: 'Clicks', color: 'var(--s1)' }]; tables: [string, string, string][] = [['words', 'Words', 'Word'], ['rows', 'Pages', 'Page'], ['countries', 'Countries', 'Country']];
  tiles = computed(() => { const t = this.d()['totals']; return [['Clicks', money(t.clicks), 'from Google'], ['Shown', money(t.shown), 'times in the results'], ['Click when they see you', rate(t), 'of all times shown'], ['Average place', t.place ?? '–', '1 is the top'], ['In answers of Google’s AI', money(t.ai ?? 0), 'times shown']]; });
}
