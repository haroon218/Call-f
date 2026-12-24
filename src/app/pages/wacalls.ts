import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const DEST: [string, string, string][] = [['queue', 'A queue', 'queues'], ['flow', 'A call flow', 'flows'], ['group', 'A ring group', 'ring_groups'], ['extension', 'One person', 'extensions'], ['ai', 'A phone agent of the AI', 'phone_agents']];
const NEW: Row = { enabled: true, dest_type: 'queue', dest_id: null, max_channels: 10, show_button: true, countries: [], schedule_id: null, ask_back: true, voicemail: false, voicemail_text: 'STANDARD', voicemail_lang: 'en', voicemail_secs: 25, missed_text: '', permission_template_id: null, per_minute: 0, currency: '' };

/** Which WhatsApp numbers can be called, and where those calls ring. */
@Component({
  selector: 'sy-wa-calls', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Call numbers</h1><p>Customers press the call button in WhatsApp, and your agents answer in the same queues as normal phone calls.</p></div></div>
    @if (d(); as d) { @if (!d['ready']) { <p class="note warn">{{ d['why'] }}</p> }
      <div class="cards">@for (a of d['rows']; track a['id']) { @let l = a['line']; <article class="panel pad">
        <header><span class="face"><sy-icon name="whatsapp" [size]="20" /></span><div class="grow"><h2 class="cut">{{ a['name'] }}</h2><p class="num">{{ a['phone'] || 'Not checked yet' }}</p></div><span [class]="'tag ' + tone(l)">{{ say(l) }}</span></header>
        @if (l?.problem) { <p class="note bad">{{ l.problem }}</p> }@if (l?.enabled && l.meta?.limits?.length) { <p class="note warn">Meta limits the calls of this number at the moment.@if (l.meta.limits[0].until) { Until {{ l.meta.limits[0].until | when }}. }</p> }
        @if (l?.enabled) { <dl><div><dt>Rings at</dt><dd>{{ where(l) }}</dd></div><div><dt>Hours</dt><dd>{{ hours(l) }}</dd></div><div><dt>Call button</dt><dd>{{ l.show_button ? (l.countries.length ? 'Only in ' + l.countries.join(', ') : 'Everybody sees it') : 'Hidden' }}</dd></div><div><dt>Calls</dt><dd class="num">{{ a['calls'] | money }} in 7 days{{ a['live'] ? ', ' + a['live'] + ' now' : '' }}</dd></div></dl> }
        @else { <p class="muted">{{ l ? 'Calls are switched off. The call button is not shown to customers.' : 'Customers cannot call this number in WhatsApp yet.' }}</p> }
        <footer>@if (l?.enabled) { <button class="btn small quiet" [disabled]="busy()" (click)="check(a)"><sy-icon name="refresh" [size]="15" />Check at Meta</button>@if (l.synced_at) { <small>{{ l.synced_at | ago }}</small> } }<span class="grow"></span><button class="btn small" [class.main]="!l?.enabled" [disabled]="!d['ready'] || !a['connected']" (click)="open(a)">{{ l?.enabled ? 'Change' : 'Switch calls on' }}</button></footer></article> }
      @empty { <div class="panel empty wide"><sy-icon name="whatsapp" [size]="32" /><h3>No WhatsApp number yet</h3><p>Connect one first. Then you can take calls on it.</p><a class="btn main" routerLink="/accounts">Connect a number</a></div> }</div>
      <section class="panel pad how"><h2>How it works</h2><ol><li><b>They call you.</b> Free for you and for the customer. The chat of the customer opens for the agent who answers.</li><li><b>You call them.</b> The customer must allow it first. Ask in the chat with one press. Meta charges these calls by the minute.</li><li><b>Nobody answers.</b> The chat becomes unread, and the customer can get a message from you.</li></ol></section> }</div>
    @if (f(); as f) { <sy-drawer [title]="'Calls to ' + (at()!['phone'] || at()!['name'])" [width]="600" (close)="f_.set(null)"><div class="stack">
      <label class="row chk"><input type="checkbox" [checked]="f['enabled']" (change)="put('enabled', !f['enabled'])"><span><b>Take calls on this number</b><small>Customers can press the call button in WhatsApp.</small></span></label>
      <section class="stack"><h3>Where they ring</h3><div class="two"><label class="field"><span>Send calls to</span><select class="in" [ngModel]="f['dest_type']" (ngModelChange)="turn($event)">@for (x of dests; track x[0]) { <option [value]="x[0]">{{ x[1] }}</option> }</select></label>
        <div class="field"><span>Which one</span>@for (k of [kind(f)[2]]; track k) { <sy-pick [ref]="k" label="Send calls to" placeholder="Choose" [value]="f['dest_id']" (valueChange)="put('dest_id', $event)" /> }</div></div>
        <label class="field half"><span>Calls at the same time</span><input class="in" type="number" min="1" max="1000" [ngModel]="f['max_channels']" (ngModelChange)="put('max_channels', $event)"><small class="help">More callers hear that you are busy.</small></label></section>
      <section class="stack"><h3>When and where customers see the button</h3><div class="field"><span>Hours</span><sy-pick ref="schedules" label="Hours" placeholder="Day and night" [value]="f['schedule_id']" (valueChange)="put('schedule_id', $event)" /><small class="help">WhatsApp then tells customers when you are open.</small></div>
        <label class="row chk"><input type="checkbox" [checked]="f['show_button']" (change)="put('show_button', !f['show_button'])"><span><b>Show the call button in the chat and in your profile</b><small>When it is hidden, customers can still call with a button or link that you send.</small></span></label>
        @if (f['show_button']) { <div class="field"><span>Only in these countries</span><sy-words [value]="f['countries']" (valueChange)="put('countries', up($event))" placeholder="PK" /><small class="help">Codes of two letters. Leave it empty for all countries.</small></div> }</section>
      <section class="stack"><h3>When nobody answers</h3><label class="field"><span>Message to the customer</span><textarea class="in" rows="2" maxlength="1000" [ngModel]="f['missed_text']" (ngModelChange)="put('missed_text', $event)" placeholder="Sorry we missed your call. How can we help you?"></textarea><small class="help">It costs nothing, because the call opened the chat for 24 hours. Leave it empty to send nothing.</small></label>
        <label class="row chk"><input type="checkbox" [checked]="f['voicemail']" (change)="put('voicemail', !f['voicemail'])"><span><b>WhatsApp asks for a voice message</b><small>The customer hears a short text and can leave a voice message in the chat.</small></span></label>
        @if (f['voicemail']) { <div class="three"><label class="field"><span>What they hear</span><select class="in" [ngModel]="f['voicemail_text']" (ngModelChange)="put('voicemail_text', $event)"><option value="STANDARD">Leave a message</option><option value="BUSY">All are busy</option><option value="REGRET">Sorry, leave a message</option></select></label><label class="field"><span>Language</span><input class="in" maxlength="6" [ngModel]="f['voicemail_lang']" (ngModelChange)="put('voicemail_lang', $event.trim())"></label><label class="field"><span>After (seconds)</span><input class="in" type="number" min="0" max="30" [ngModel]="f['voicemail_secs']" (ngModelChange)="put('voicemail_secs', $event)"></label></div> }</section>
      <section class="stack"><h3>When you call customers</h3><label class="row chk"><input type="checkbox" [checked]="f['ask_back']" (change)="put('ask_back', !f['ask_back'])"><span><b>Ask callers if you may call back</b><small>WhatsApp asks them after a call. You then need no other permission.</small></span></label>
        <label class="field"><span>Template that asks for permission</span><select class="in" [ngModel]="f['permission_template_id']" (ngModelChange)="put('permission_template_id', $event)"><option [ngValue]="null">None</option>@for (t of tpls(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}, {{ t['language'] }}{{ t['status'] === 'APPROVED' ? '' : ', not approved yet' }}</option> }</select><small class="help">Needed when the customer did not write in the last 24 hours. Make one under <a routerLink="/templates">WhatsApp templates</a> with the button “Ask permission to call”.</small></label>
        <div class="two"><label class="field"><span>Price of one minute</span><input class="in" type="number" min="0" step="0.001" [ngModel]="f['per_minute']" (ngModelChange)="put('per_minute', $event)"></label><label class="field"><span>Currency</span><input class="in" maxlength="3" placeholder="USD" [ngModel]="f['currency']" (ngModelChange)="put('currency', $event.toUpperCase())"></label></div><p class="help">From the price list of Meta for your country. The call report uses it.</p></section></div>
      <ng-container foot>@if (err()) { <p class="err grow">{{ err() }}</p> } @else { <span class="grow"></span> }<button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn main" [disabled]="busy()" (click)="save()">Save</button></ng-container></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(430px,1fr));gap:16px}.wide{grid-column:1/-1}article{display:grid;gap:14px;align-content:start}article header{padding:0;border:0;min-height:0}header,footer{display:flex;gap:11px;align-items:center}footer{margin-top:auto}h2{font-size:16px}header p,small{color:var(--ink-3)}dl{display:grid;grid-template-columns:1fr 1fr;gap:12px 18px;border-top:1px solid var(--line);padding-top:13px}dt{font-size:12.5px;color:var(--ink-3)}dd{font-weight:560}.note{margin-bottom:14px}article .note{margin:0}.how{margin-top:18px}.how ol{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 26px;list-style:none;padding:0;margin-top:10px;color:var(--ink-2)}.how b{display:block;color:var(--ink);font-weight:600}
    h3{font-size:14.5px}section.stack{border-top:1px solid var(--line);padding-top:16px;gap:13px}.chk{align-items:flex-start;gap:11px;cursor:pointer}.chk input{margin-top:4px}.chk b{font-weight:580;display:block}.chk small{display:block}.two{display:grid;grid-template-columns:1fr 1fr;gap:13px}.three{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:13px}.half{max-width:50%}@media(max-width:800px){.cards,.how ol,.two,.three{grid-template-columns:1fr}.half{max-width:none}}`,
})
export class WaCalls {
  private api = inject(Api); private ui = inject(Ui); dests = DEST; d = signal<Row | null>(null); names = signal<Row>({}); f_ = signal<Row | null>(null); f = this.f_.asReadonly(); at = signal<Row | null>(null); busy = signal(false); err = signal('');
  constructor() { this.load(); inject(Live).on('changed', (e) => e.res === 'wa_lines' && this.load(), inject(DestroyRef)); }
  async load() { const d = await this.api.get('/wa-calls').catch(this.ui.err); if (!d) return; this.d.set(d); const refs = new Set<string>(d.rows.filter((a: Row) => a['line']).flatMap((a: Row) => [a['line'].dest_type && this.kind(a['line'])[2], a['line'].schedule_id && 'schedules']).filter(Boolean)); for (const r of refs) this.api.get(`/lookup/${r}?q=`).then((l: Row[]) => this.names.update((n) => ({ ...n, [r]: Object.fromEntries(l.map((x) => [x['id'], x['label'] ?? x['name']])) }))).catch(() => 0); }
  kind = (l: Row) => DEST.find((x) => x[0] === l['dest_type']) ?? DEST[0];
  where = (l: Row) => this.names()[this.kind(l)[2]]?.[l['dest_id']] ?? this.kind(l)[1];
  hours = (l: Row) => (l['schedule_id'] ? this.names()['schedules']?.[l['schedule_id']] ?? 'Your opening hours' : 'Day and night');
  tone = (l?: Row) => (!l?.['enabled'] ? '' : l['state'] === 'on' ? 'accent' : 'bad'); say = (l?: Row) => (!l?.['enabled'] ? 'No calls' : l['state'] === 'on' ? 'Takes calls' : 'Not working');
  up = (l: string[]) => l.map((x) => x.trim().toUpperCase()); tpls = () => (this.d()?.['templates'] ?? []).filter((t: Row) => t['account_id'] === this.at()?.['id']);
  open(a: Row) { this.err.set(''); this.at.set(a); const l = a['line']; this.f_.set(Object.fromEntries(Object.keys(NEW).map((k) => [k, l ? l[k] ?? NEW[k] : NEW[k]]))); if (l && !l.enabled) this.put('enabled', true); }
  put(k: string, v: any) { this.err.set(''); this.f_.update((f) => ({ ...f!, [k]: v })); } turn(t: string) { this.err.set(''); this.f_.update((f) => ({ ...f!, dest_type: t, dest_id: null })); }
  async save() { this.busy.set(true); this.err.set(''); try { await this.api.put('/wa-calls/' + this.at()!['id'], this.f()); this.ui.say(this.f()!['enabled'] ? 'Saved. Customers can call this number now.' : 'Calls are switched off.'); this.f_.set(null); } catch (e: any) { this.err.set(e.message); } this.busy.set(false); this.load(); }
  async check(a: Row) { this.busy.set(true); await this.ui.run(this.api.post(`/wa-calls/${a['id']}/check`).then(() => true), 'Everything is right at Meta.'); this.busy.set(false); this.load(); }
}

/** Which customers let you call them. */
@Component({
  selector: 'sy-wa-permits', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Call permissions</h1><p>Which customers let you call them on WhatsApp. They answer in the chat, and can change their mind.</p></div></div>
    <sy-table res="wa_permissions" start="-updated_at" [custom]="true" (opened)="open($event)"><ng-template #actions let-r><span class="faint cut">{{ r['name'] }}</span></ng-template></sy-table></div>`,
})
export class WaPermits { private router = inject(Router); private ui = inject(Ui); open(r: Row) { if (r['conversation_id']) this.router.navigate(['/inbox'], { queryParams: { open: r['conversation_id'] } }); else this.ui.say('This chat no longer exists.', 'info'); } }

const ANSWER: Record<string, [string, string]> = { none: ['Not asked yet', ''], asked: ['Asked, no answer yet', 'ring'], temporary: ['Allowed for some days', 'accent'], permanent: ['Always allowed', 'accent'], refused: ['Does not want calls', 'bad'] };

/** Calls the person of a chat on WhatsApp, or asks if you may. */
@Component({
  selector: 'sy-wa-call', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button class="btn small" [disabled]="busy() || desk.dialing()" (click)="press()" title="Call on WhatsApp"><sy-icon name="phone" [size]="15" />Call</button>
    @if (s(); as s) { <sy-drawer [mid]="true" [width]="460" title="Call on WhatsApp" (close)="s_.set(null)"><div class="stack">@let p = s['permission'];
      <div class="st"><span [class]="'tag ' + ans[p.status][1]">{{ ans[p.status][0] }}</span>@if (p.until) { <small>until {{ p.until | when }}</small> } @else if (p.status === 'asked' && p.asked_at) { <small>{{ p.asked_at | ago }}</small> }</div>
      @if (s['why']) { <p class="note warn">{{ s['why'] }}</p> }
      @else if (p.can_call) { <p>{{ name() }} allows your calls.{{ p.unanswered ? ' They did not answer the last ' + (p.unanswered === 1 ? 'call' : p.unanswered + ' calls') + '. After 4 in a row WhatsApp takes the permission away.' : '' }}</p>@if (!s['phone']) { <p class="note">You have no phone here. Ask your administrator for an extension.</p> } }
      @else if (p.can_ask) { <p>{{ name() }} must allow your call first. They see a question with the answers “Allow” and “Don't allow”.</p>
        @if (s['open']) { <label class="field"><span>Your message</span><textarea class="in" rows="3" maxlength="1000" [(ngModel)]="text"></textarea></label> } @else if (s['template']) { <p class="note">They last wrote more than 24 hours ago, so your approved template is sent.</p> } @else { <p class="note warn">They last wrote more than 24 hours ago. Then a template must ask. Choose one under Call numbers.</p> } }
      @else { <p>{{ p.status === 'refused' ? 'They said no. ' : '' }}WhatsApp does not allow another question or call today.</p> }
      @if (s['open'] && !p.can_call) { <p class="help">You can also send a call button. Then {{ name() }} calls you, and nobody needs a permission.</p> }</div>
      <ng-container foot><span class="grow"></span>@if (s['open'] && !p.can_call) { <button class="btn" [disabled]="busy()" (click)="button()">Send call button</button> }@if (p.can_call && !s['why']) { <button class="btn main" [disabled]="!s['phone'] || desk.dialing()" (click)="call()"><sy-icon name="phone" [size]="16" />Call now</button> } @else if (p.can_ask) { <button class="btn main" [disabled]="busy() || (!s['open'] && !s['template'])" (click)="ask()">Ask for permission</button> }</ng-container></sy-drawer> }`,
  styles: '.st{display:flex;gap:9px;align-items:center}small{color:var(--ink-3)}',
})
export class WaCall {
  private api = inject(Api); private ui = inject(Ui); desk = inject(Desk); conv = input.required<number>(); name = input('This person'); done = output<void>(); ans = ANSWER; s_ = signal<Row | null>(null); s = this.s_.asReadonly(); busy = signal(false); text = '';
  constructor() { effect(() => { this.conv(); untracked(() => this.s_.set(null)); }); }
  async press() { this.busy.set(true); const s = await this.ui.run(this.api.get(`/wa-chat/${this.conv()}/call`)); this.busy.set(false); if (!s) return; if (!s['on']) { this.ui.say('Calls are not switched on for this WhatsApp number.', 'error'); return; } this.text = 'We would like to call you on WhatsApp. May we?'; if (s['permission'].can_call && !s['why'] && s['phone'] && !s['permission'].unanswered) this.call(); else this.s_.set(s); }
  async call() { this.s_.set(null); await this.desk.chat(this.conv()); }
  private async send(p: Promise<any>, ok: string) { this.busy.set(true); if (await this.ui.run(p.then(() => true), ok)) { this.s_.set(null); this.done.emit(); } this.busy.set(false); }
  ask() { this.send(this.api.post(`/wa-chat/${this.conv()}/call/ask`, { text: this.text }), 'Asked. You see the answer in the chat.'); }
  button() { this.send(this.api.post(`/inbox/${this.conv()}/messages`, { text: 'Press the button to call us. It is free.', call_text: 'Call now' }), 'The call button is sent.'); }
}
