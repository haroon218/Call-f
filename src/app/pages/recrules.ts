import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { clock, Row } from '../core/util';
import { KIT } from '../kit';
import { Period, Span, spanQuery } from './reportkit';

/** When recordings are silent, and who may stop them. */
@Component({
  selector: 'sy-rec-rules', imports: KIT, changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="page"><div class="head"><div><h1>Recording rules</h1><p>Card details must never be in a recording. During a pause the recording is silent, and nobody else can listen.</p></div><a class="btn" routerLink="/recording-pauses"><sy-icon name="pause" [size]="16" />Pauses so far</a></div>
    @if (r; as r) { <form (ngSubmit)="save()"><div class="cols"><div class="stack">
      <section class="panel pad"><h2>For your agents</h2>
        <label class="opt"><button type="button" class="sw" role="switch" [attr.aria-checked]="r['pause']" aria-label="Agents can pause a recording" [disabled]="!edit" (click)="r['pause'] = !r['pause']"><i></i></button><span><b>Agents can pause a recording</b><small>With a button in the call, or with *9 on a desk phone. *9 again lets it go on.</small></span></label>
        <label class="field how"><span>It goes on by itself after (seconds)</span><input class="in" type="number" min="15" max="900" name="m" [disabled]="!edit || !r['pause']" [(ngModel)]="r['max_seconds']"><small class="help">So nobody forgets it. An agent can ask for more time as often as needed.</small></label>
        <label class="opt"><button type="button" class="sw" role="switch" [attr.aria-checked]="r['stop']" aria-label="Agents can stop a recording for good" [disabled]="!edit" (click)="r['stop'] = !r['stop']"><i></i></button><span><b>Agents can stop a recording for good</b><small>Turn this off when your company has to record whole calls. Supervisors still can.</small></span></label></section>
      <section class="panel pad"><h2>By itself</h2><p class="muted">For agents who work in your shop or other software with the Switchyard dialer in it.</p>
        <label class="opt"><button type="button" class="sw" role="switch" [attr.aria-checked]="r['card_fields']" aria-label="Pause in card fields" [disabled]="!edit || !r['pause']" (click)="r['card_fields'] = !r['card_fields']"><i></i></button><span><b>While the agent types into a card field</b><small>Also in the fields of payment services such as Stripe. It goes on a few seconds after they leave the field.</small></span></label>
        <label class="field"><span>On these pages, one per line</span><textarea class="in num" rows="4" name="p" [disabled]="!edit || !r['pause']" [(ngModel)]="pages" placeholder="/checkout/payment&#10;pay.example.com/*"></textarea><small class="help">A part of the address is enough. * stands for anything.</small></label></section>
      <section class="panel pad"><h2>People who listen in</h2><label class="opt"><button type="button" class="sw" role="switch" [attr.aria-checked]="r['quiet']" aria-label="They hear nothing during a pause" [disabled]="!edit" (click)="r['quiet'] = !r['quiet']"><i></i></button><span><b>They hear nothing during a pause</b><small>Somebody who already talks in the call stays in it.</small></span></label></section>
      @if (edit) { <div class="row"><button class="btn main" [disabled]="busy()">Save</button>@if (err()) { <p class="err" role="alert">{{ err() }}</p> }</div> }</div>
      <aside class="panel pad side"><h2>Three ways to stay safe</h2><ol><li><b>Better no card on the phone.</b> Send a payment link in the chat, by SMS or by email. The customer types the card alone.</li><li><b>Pause.</b> When the customer has to say the number, the recording is silent.</li><li><b>Take out what slipped through.</b> When calls are written down, card numbers can be removed from the text and silenced in the recording.@if (texts) { <a routerLink="/written-calls">Open Written calls</a> }</li></ol></aside></div></form> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.cols{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}.stack{gap:16px}section{display:grid;gap:16px}h2{font-size:15.5px}.opt{display:flex;gap:13px;align-items:flex-start;cursor:pointer}.opt .sw{margin-top:2px;flex:none}.opt b{display:block;font-weight:560}small{color:var(--ink-2);font-size:13px;display:block}.how{margin-left:53px}.how .in{width:130px}.side ol{display:grid;gap:14px;padding-left:18px;margin:12px 0 0;color:var(--ink-2);font-size:14px}.side b{display:block;color:var(--ink)}.side a{display:block;margin-top:5px;font-weight:550}@media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}}@media(max-width:560px){.how{margin-left:0}}`,
})
export class RecordingRules {
  private api = inject(Api); private ui = inject(Ui); r_ = signal<Row | null>(null); get r() { return this.r_(); } pages = ''; busy = signal(false); err = signal(''); edit = this.api.can('telephony.edit'); texts = (this.api.me()?.['menu'] ?? []).some((m: Row) => m['key'] === 'call_text');
  constructor() { this.api.get('/recording-rules').then((r) => this.take(r)).catch(this.ui.err); }
  private take(r: Row) { this.r_.set(r); this.pages = r['pages'].join('\n'); this.busy.set(false); }
  async save() { this.busy.set(true); this.err.set(''); try { this.take(await this.api.put('/recording-rules', { ...this.r, max_seconds: +this.r!['max_seconds'] || 0, pages: this.pages.split('\n') })); this.ui.say('Saved. It counts from the next pause.'); } catch (e: any) { this.err.set(e.message); this.busy.set(false); } }
}

const HOW: Record<string, string> = { button: 'Button', keys: 'Desk phone (*9)', page: 'Card field or page', api: 'Other software' };
const END: Record<string, string> = { person: 'The agent', page: 'Left the field or page', limit: 'Time was up', call: 'The call ended', api: 'Other software', stop: 'Recording was stopped' };

/** Every pause, for whoever has to prove that card details are not stored. */
@Component({
  selector: 'sy-rec-pauses', imports: [...KIT, Period], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Recording pauses</h1><p>Each time a recording was silent, who asked for it, and how it ended.</p></div><div class="row wrap"><sy-period [(span)]="span" /><select class="in" style="width:auto" aria-label="How" [ngModel]="how()" (ngModelChange)="how.set($event)"><option value="">Every way</option>@for (h of hows; track h[0]) { <option [value]="h[0]">{{ h[1] }}</option> }</select></div></div>
    @if (d(); as d) { @let t = d['totals'];
      <section class="kpis"><div><b class="num">{{ t.pauses | money }}</b><span>Pauses</span></div><div><b class="num">{{ t.calls | money }}</b><span>Calls with a pause</span></div><div><b class="num">{{ clock(t.seconds) }}</b><span>Average length</span></div><div><b class="num">{{ t.pages | money }}</b><span>Started by themselves</span></div><button type="button" [class.on]="limit()" [attr.aria-pressed]="limit()" (click)="limit.set(!limit())"><b class="num">{{ t.limits | money }}</b><span>Time was up. Listen to these</span></button></section>
      <section class="panel">@if (d['rows'].length) { <div class="grid-table"><table><thead><tr><th>Time</th><th>Agent</th><th>Customer</th><th>Queue</th><th>Asked for by</th><th class="r">Silent for</th><th>Went on because</th></tr></thead><tbody>@for (r of d['rows']; track r.id) { <tr class="go" [routerLink]="['/calls', r.call_id]"><td>{{ r.started_at | when }}</td><td>{{ r.agent || '' }}</td><td><b>{{ r.contact || r.phone }}</b></td><td>{{ r.queue || '' }}</td><td>{{ HOW[r.how] }}</td><td class="r num">{{ r.ended_at ? clock(r.seconds) : 'Now' }}</td><td>@if (r.ended_by === 'limit') { <span class="tag ring">{{ END[r.ended_by] }}</span> } @else { {{ END[r.ended_by] || '' }} }</td></tr> }</tbody></table></div> }
        @else { <div class="empty"><h3>No pauses</h3><p>{{ limit() || how() ? 'Nothing matches your choice.' : 'When an agent presses “Pause for card details” in a call, it is listed here.' }}</p></div> }</section> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.kpis{margin-bottom:16px}.kpis button{text-align:left;font:inherit;cursor:pointer}.kpis .on{outline:2px solid var(--accent);outline-offset:-2px}`,
})
export class RecordingPauses {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); span = signal<Span>({ period: '30d', from: '', to: '' }); how = signal(''); limit = signal(false); hows = Object.entries(HOW); HOW = HOW; END = END; clock = clock;
  constructor() { effect(() => { const q = `${spanQuery(this.span())}&how=${this.how()}${this.limit() ? '&limit=1' : ''}`; untracked(() => this.api.get('/recording-pauses?' + q).then((d) => this.d.set(d)).catch(this.ui.err)); }); }
}
