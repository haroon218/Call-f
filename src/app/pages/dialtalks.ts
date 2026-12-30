import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, money, pct, span } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';

const ENDS: Row = { person: 'Passed to a person', left: 'Hung up', fail: 'The AI did not work' };

/** What people told the AI in a campaign: the answers in numbers, and the last talks. */
@Component({
  selector: 'sy-talks', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let s = t()['totals']; <section class="panel"><header><h2>What people said</h2><span class="faint">{{ s.spoke | money }} {{ s.spoke === 1 ? 'talk' : 'talks' }}{{ s.spoke ? ', ' + span(s.seconds) + ' on average' : '' }}{{ s.person ? ', ' + s.person + ' passed to a person' : '' }}{{ s.price ? ', ' + amt(s.price) + ' ' + (s.currency || '') : '' }}</span>@if (t()['rows'].length) { <button class="btn small" (click)="file()"><sy-icon name="download" [size]="15" />File</button> }</header>
    @if (t()['questions'].length) { <div class="qs">@for (q of t()['questions']; track q.name) { <div><h3>{{ q.name }}</h3>
      @if (q.rows?.length) { <sy-hbars [rows]="q.rows" /> } @else if (q.sum?.n) { <p><b class="num">{{ amt(q.sum.avg) }}</b> on average</p><small>{{ amt(q.sum.min) }} to {{ amt(q.sum.max) }}, {{ q.sum.n | money }} {{ q.sum.n === 1 ? 'answer' : 'answers' }}</small> } @else if (q.n) { <p><b class="num">{{ q.n | money }}</b> {{ q.n === 1 ? 'answer' : 'answers' }}</p><small>Read them below or in the file.</small> } @else { <p class="faint">No answers yet.</p> }</div> }</div> }
    <ul>@for (r of t()['rows'].slice(0, all() ? 50 : 8); track r.id) { <li [class.off]="!r.result"><div class="grow"><div class="row wrap"><b>{{ r.name || r.phone || 'Unknown' }}</b>@if (r.result) { <span [class]="'tag ' + (tones[r.kind] ?? '')">{{ r.result }}</span> } @else { <span class="tag">{{ ends[r.outcome] ?? 'No result' }}</span> }@if (r.outcome === 'person' && r.result) { <span class="tag">Passed to a person</span> }</div>
        @if (r.note) { <p>{{ r.note }}</p> }@if (list(r.replies); as l) { @if (l.length) { <dl>@for (x of l; track x[0]) { <div><dt>{{ x[0] }}</dt><dd>{{ x[1] }}</dd></div> }</dl> } }</div>
        <div class="end"><small>{{ r.started_at | ago }}, {{ span(r.seconds) }}</small><a class="btn small quiet" [routerLink]="'/calls/' + r.call_id">Open the call</a></div></li> } @empty { <li class="faint">Nobody has talked with the AI yet. Try it with a test call first.</li> }</ul>
    @if (t()['rows'].length > 8 && !all()) { <button class="btn small quiet more" (click)="all.set(true)">Show {{ t()['rows'].length - 8 }} more</button> }</section>`,
  styles: `header .faint{margin-left:auto;font-size:13px}.qs{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px 26px;padding:16px;border-bottom:1px solid var(--line)}h3{font-size:13.5px;font-weight:600;margin-bottom:8px}.qs p b{font-size:21px;font-weight:600}small{color:var(--ink-3)}
    ul{padding:2px 16px}li{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--line);align-items:flex-start}li:last-child{border:0}li p{color:var(--ink-2);font-size:13.5px;margin-top:3px;overflow-wrap:anywhere}.row{gap:8px}dl{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:6px;font-size:13px}dl div{display:flex;gap:6px}dt{color:var(--ink-3)}dd{font-weight:560;overflow-wrap:anywhere}.end{display:grid;justify-items:end;gap:4px;flex:none}.more{margin:0 16px 12px}
    @media(max-width:700px){header{flex-wrap:wrap}header .faint{margin-left:0;width:100%;order:3}li{display:grid}.end{justify-items:start;grid-auto-flow:column;align-items:center;gap:10px}}`,
})
export class Talks {
  private api = inject(Api); private ui = inject(Ui); t = input.required<Row>(); id = input.required<number>(); all = signal(false); span = span; pct = pct; ends = ENDS; tones: Row = { success: 'accent', failure: 'bad', dnc: 'bad', callback: 'ring' };
  amt = (n: number) => money(n >= 100 ? Math.round(n) : Math.round(n * 100) / 100);
  list = (r: Row | null) => Object.entries(r ?? {}).map(([k, v]) => [k, v === true ? 'Yes' : v === false ? 'No' : String(v)]);
  async file() { try { await this.api.save(`/campaigns/${this.id()}/talks.csv`, 'answers.csv'); } catch (e) { this.ui.err(e); } }
}

/** The report about campaigns in which the AI talks. */
@Component({
  selector: 'sy-aicamp-report', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="tiles">@for (x of tiles(); track x[0]) { <div class="panel"><span>{{ x[0] }}</span><b class="num">{{ x[1] }}</b><small>{{ x[2] }}</small></div> }</div>
    <div class="g"><section class="panel"><header><h2>Talks by day</h2></header><div class="pad"><sy-chart [rows]="d()['series']" [series]="series" label="Calls of the AI by day" [height]="230" /></div></section><section class="panel"><header><h2>What came out</h2></header><div class="pad">@if (d()['results'].length) { <sy-hbars [rows]="d()['results']" label="Outcomes of talks" /> } @else { <p class="faint">No outcome in this time.</p> }</div></section></div>
    <section class="panel"><header><h2>Campaigns</h2></header><div class="grid-table"><table><thead><tr><th>Campaign</th><th class="r">Calls</th><th class="r">Talks</th><th class="r">Successes</th><th class="r">To a person</th><th class="r">Call again</th><th class="r">Usual length</th><th class="r">Paid</th><th class="r">For one success</th><th class="r">Still to call</th></tr></thead><tbody>@for (r of d()['rows']; track r.id) { <tr class="go" [routerLink]="'/campaigns/' + r.id"><td><b>{{ r.name }}</b><small>{{ r.agent || 'No agent' }}</small></td><td class="r num">{{ r.dialled | money }}</td><td class="r num">{{ r.talks | money }}</td><td class="r num">{{ r.wins | money }}</td><td class="r num">{{ r.person | money }}</td><td class="r num">{{ r.later | money }}</td><td class="r num">{{ span(r.seconds) }}</td><td class="r num">{{ r.price | money }}</td><td class="r num">{{ r.wins && r.price ? (r.price / r.wins | money) : '' }}</td><td class="r num">{{ r.left | money }}</td></tr> } @empty { <tr><td colspan="10" class="faint">The AI did not talk with anybody in this time.</td></tr> }</tbody></table></div></section>
    <section class="panel"><header><h2>Best hour for a talk</h2></header><div class="pad"><sy-chart [rows]="hours()" [series]="one" label="Share of answered calls that became a talk, by hour" unit="%" [height]="190" /></div></section>`,
  styles: ':host{display:grid;gap:16px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px}.tiles .panel{padding:14px 16px;display:grid;gap:2px;align-content:start}.tiles span{color:var(--ink-2);font-size:13px}.tiles b{font-size:25px;font-weight:640;letter-spacing:-.02em}small{color:var(--ink-3);font-size:12.5px}td small{display:block}.r{text-align:right}.g{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:16px;align-items:start}.go{cursor:pointer}@media(max-width:900px){.g{grid-template-columns:minmax(0,1fr)}}',
})
export class AiCampReport {
  d = input.required<Row>(); span = span; series = [{ key: 'talks', label: 'Talks', color: 'var(--s1)' }, { key: 'quiet', label: 'Not a word', color: 'var(--s2)' }]; one = [{ key: 'share', label: 'Became a talk', color: 'var(--s1)' }];
  hours = computed(() => this.d()['hours'].map((x: Row) => ({ t: String(x['hour']).padStart(2, '0') + ':00', share: pct(x['people'], x['tries']) })));
  tiles = computed(() => { const t = this.d()['totals']; return [['Calls', money(t.dialled), money(t.calls) + ' picked up'], ['Talks', money(t.talks), t.calls ? pct(t.talks, t.calls) + '% of the answered calls' : 'no call yet'], ['Successes', money(t.wins), t.talks ? pct(t.wins, t.talks) + '% of the talks' : ''], ['Passed to a person', money(t.person), t.talks ? pct(t.person, t.talks) + '% of the talks' : ''], ['Usual length', t.talks ? span(t.seconds) : '–', 'of a talk'], ['Paid', t.price ? money(t.price) + ' ' + t.currency : '0', t.wins && t.price ? money(t.price / t.wins) + ' for each success' : 'for the AI']]; });
}
