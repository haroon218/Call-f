import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Api, ApiError } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const HOLES: [string, string][] = [['phone', 'Number of the customer, with +'], ['digits', 'The same without +'], ['name', 'Name'], ['first_name', 'First name'], ['email', 'Email'], ['organization', 'Company'], ['contact_id', 'Our contact number'], ['call_id', 'Our call number'], ['queue', 'Queue'], ['number', 'Your number'], ['order', 'Order number'], ['agent_email', 'Email of the agent']];
const HOW: Row = { button: 'With a button', ring: 'By itself when it rings', answer: 'By itself after answering' };

/** Other systems that open with the customer of the call. */
@Component({
  selector: 'sy-call-links', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Links at a call</h1><p>Your own system opens with the right customer when a call arrives, for example your ERP, the admin of your shop or a booking tool.</p></div><button class="btn main" (click)="open({})"><sy-icon name="plus" [size]="16" />Add link</button></div>
    @if (rows(); as l) { @if (l.length) { <section class="panel"><div class="grid-table"><table><thead><tr><th>Name</th><th>Address</th><th>Opens</th><th>Calls</th><th>Queues</th><th></th></tr></thead><tbody>@for (r of l; track r['id']) { <tr class="go" (click)="open(r)"><td><b>{{ r['name'] }}</b>@if (!r['enabled']) { <span class="tag" style="margin-left:8px">Off</span> }</td><td class="cut url">{{ r['url'] }}</td><td>{{ how[r['opens']] }}</td><td>{{ r['direction'] === 'both' ? 'All' : (r['direction'] | words) }}</td><td>{{ names(r) }}</td><td class="r"><button class="btn small" (click)="open(r); $event.stopPropagation()">Edit</button></td></tr> }</tbody></table></div></section>
        <p class="help" style="margin-top:12px">Agents see the links in the call and on the agent desk. A link that opens by itself uses the same window for the next call, so agents do not collect windows. The first time, the browser asks whether this page may open windows. Add only systems that you trust.</p> }
      @else { <section class="panel empty"><h3>No link yet</h3><p>Copy the address of a customer search in your system and put the number of the caller where it belongs.</p><button class="btn main" (click)="open({})">Add link</button></section> } } @else { <div class="skeleton" style="height:220px"></div> }</div>
    @if (f(); as f) { <sy-drawer [title]="f['id'] ? 'Link' : 'New link'" [width]="600" (close)="f_()"><form id="clf" class="stack" (ngSubmit)="save()">
        <label class="field"><span>Name</span><input class="in" name="n" maxlength="60" required placeholder="Open in the ERP" [ngModel]="f['name']" (ngModelChange)="put('name', $event)"><small class="help">Agents see it on the button.</small></label>
        <label class="field"><span>Address</span><textarea #u class="in" name="u" rows="3" spellcheck="false" [placeholder]="sample" [ngModel]="f['url']" (ngModelChange)="put('url', $event)" (blur)="look()"></textarea></label>
        <div><span class="label">Put in</span><div class="row wrap chips">@for (h of holes; track h[0]) { <button type="button" class="btn small" [title]="h[1]" (click)="put1(u, h[0])">{{ h[1] }}</button> }@for (h of own; track h[0]) { <button type="button" class="btn small" (click)="put1(u, h[0])">{{ h[1] }}</button> }</div><p class="help">Everything that a call flow has saved also works, for example {{ saved }}.</p></div>
        @if (seen(); as s) { <div class="note"><b>For an example customer</b><p class="wrapany num">{{ s['url'] }}</p>@if (s['empty'].length) { <small>Known only during a call: {{ s['empty'].join(', ') }}</small> }<p style="margin-top:8px"><a class="btn small" [href]="s['url']" target="_blank" rel="noopener noreferrer">Open the example</a></p></div> }
        <label class="field"><span>Opens</span><select class="in" name="o" [ngModel]="f['opens']" (ngModelChange)="put('opens', $event)"><option value="button">With a button that the agent presses</option><option value="ring">By itself when it rings</option><option value="answer">By itself after answering</option></select></label>
        <label class="field"><span>Calls</span><select class="in" name="d" [ngModel]="f['direction']" (ngModelChange)="put('direction', $event)"><option value="both">Incoming and outgoing</option><option value="inbound">Only incoming</option><option value="outbound">Only outgoing</option></select></label>
        <div><span class="label">Only for these queues</span><div class="stack" style="gap:6px">@for (q of queues(); track q['id']) { <label class="row"><input type="checkbox" [checked]="f['queues'].includes(q['id'])" (change)="flip(q['id'])"><span>{{ q['name'] }}</span></label> }</div><p class="help">None chosen: for every call.</p></div>
        <label class="row"><button type="button" class="sw" role="switch" [attr.aria-checked]="f['enabled']" aria-label="On" (click)="put('enabled', !f['enabled'])"><i></i></button><span>On</span></label>
        @if (bad()) { <p class="err" role="alert">{{ bad() }}</p> }</form>
      <ng-container foot>@if (f['id']) { <button class="btn danger" (click)="drop(f)">Delete</button><span class="grow"></span> }<button class="btn" (click)="f_()">Cancel</button><button class="btn main" form="clf" [disabled]="busy()">Save</button></ng-container></sy-drawer> }`,
  styles: '.url{max-width:380px}.chips{gap:6px}.wrapany{overflow-wrap:anywhere;margin-top:4px}small{color:var(--ink-2)}',
})
export class CallLinks {
  private api = inject(Api); private ui = inject(Ui); rows = signal<Row[] | null>(null); queues = signal<Row[]>([]); f = signal<Row | null>(null); seen = signal<Row | null>(null); bad = signal(''); busy = signal(false); how = HOW; holes = HOLES; saved = '{{customer_number}}'; sample = 'https://erp.example.com/customers?phone={{phone}}';
  own = this.api.own('contacts').map((x) => ['own.' + x.name.slice(7), x.label] as [string, string]);
  constructor() { this.load(); this.api.get('/r/queues?size=200').then((r) => this.queues.set(r.rows), () => 0); inject(Live).soon(['call_links'], () => this.load(), inject(DestroyRef)); }
  load() { this.api.get('/r/call_links?size=200').then((r) => this.rows.set(r.rows), this.ui.err); }
  names = (r: Row) => (r['queues'].length ? r['queues'].map((n: number) => this.queues().find((q) => q['id'] === n)?.['name'] ?? '').filter(Boolean).join(', ') : 'All');
  open(r: Row) { this.bad.set(''); this.seen.set(null); this.f.set({ name: '', url: '', opens: 'button', direction: 'both', queues: [], enabled: true, position: this.rows()?.length ?? 0, ...r }); if (r['id']) this.look(); }
  f_() { this.f.set(null); } put(k: string, v: any) { this.f.update((f) => ({ ...f!, [k]: v })); } flip(n: number) { const q = this.f()!['queues']; this.put('queues', q.includes(n) ? q.filter((x: number) => x !== n) : [...q, n]); }
  put1(u: HTMLTextAreaElement, k: string) { const v = this.f()!['url'], a = u.selectionStart ?? v.length, b = u.selectionEnd ?? a, t = `{{${k}}}`; this.put('url', v.slice(0, a) + t + v.slice(b)); setTimeout(() => { u.focus(); u.setSelectionRange(a + t.length, a + t.length); this.look(); }); }
  async look() { const url = this.f()?.['url'].trim(); if (!url) return this.seen.set(null); try { const s = await this.api.post('/call-links/try', { url }); if (this.f()?.['url'].trim() === url) { this.seen.set(s); this.bad.set(''); } } catch (e) { this.seen.set(null); if (e instanceof ApiError) this.bad.set(e.message); } }
  async save() { const f = this.f()!, v = Object.fromEntries(['name', 'url', 'opens', 'direction', 'queues', 'enabled', 'position'].map((k) => [k, f[k]])); this.busy.set(true); try { await (f['id'] ? this.api.patch('/r/call_links/' + f['id'], v) : this.api.post('/r/call_links', v)); this.f_(); this.ui.say('Saved.'); this.load(); } catch (e) { if (e instanceof ApiError) this.bad.set(e.message); else this.ui.err(e); } this.busy.set(false); }
  async drop(f: Row) { if (!(await this.ui.confirm('Delete “' + f['name'] + '”?', this.api.goes('call_links'), 'Delete'))) return; if ((await this.ui.run(this.api.del('/r/call_links/' + f['id']).then(() => true), 'Deleted.'))) { this.f_(); this.load(); } }
}
