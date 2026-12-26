import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Api } from '../core/api';
import { COUPONVALUES } from '../kit/coupon';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Phone } from './chatrules';

export type Way = 'email' | 'sms' | 'call';
export const WAYS: Record<Way, { title: string; about: string; path: string; one: string; icon: string; empty: string }> = {
  email: { title: 'Email campaigns', about: 'Send news and offers to a customer group, and see who opened them and who bought.', path: '/email-campaigns', one: 'Email', icon: 'mail', empty: 'Write an email, choose a customer group, and send it now or later.' },
  sms: { title: 'SMS campaigns', about: 'Short texts to many customers. Answers come back to you, and STOP works by itself.', path: '/sms-campaigns', one: 'SMS', icon: 'chat', empty: 'Write a text, choose a customer group, and send it now or later.' },
  call: { title: 'Robo calls', about: 'The system calls, says your message, and does what the pressed key means.', path: '/robo-calls', one: 'Robo call', icon: 'phone', empty: 'Write what the call says, and what each key does.' },
};
export const KINDS: Record<string, string> = { campaign: 'Campaign', reminder: 'Reminder', demand: 'On demand' };
export const STATE: Record<string, [string, string]> = { draft: ['Draft', ''], scheduled: ['Planned', 'wrapup'], running: ['Running', 'accent'], paused: ['Paused', 'ring'], finished: ['Finished', ''] };
/** The dates of a customer that a reminder can follow. */
export const DATES: [string, string][] = [['meeting', 'A meeting with your team'], ['booking', 'A booking from the chat or the phone'], ['payment', 'A payment that is still open'], ['quote', 'The last day of a quote'], ['deal', 'The day a deal should close'], ['joined', 'The day somebody became a contact']];
/** What a reminder says when it starts. */
export const ACTS: [string, string][] = [['yes', 'Yes, agrees'], ['no', 'No, does not want it'], ['agent', 'Talk to an agent'], ['sms', 'Send them a text'], ['repeat', 'Hear it again'], ['stop', 'Never call again']];
export const VALUES: [string, string][] = [['first_name', 'First name'], ['name', 'Full name'], ['company', 'Your company'], ['city', 'City'], ['organization', 'Their company'], ['choice_link', 'Link to the choice page']];
export const DATEVALUES: [string, string][] = [['title', 'What it is about'], ['date', 'Date'], ['time', 'Time'], ['amount', 'Amount'], ['link', 'Link']];

/** Puts a value like {{first_name}} into the text at the cursor. */
@Component({
  selector: 'sy-put', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span>Insert</span>@for (v of list(); track v[0]) { <button type="button" (mousedown)="$event.preventDefault()" (click)="put(v[0])">{{ v[1] }}</button> }`,
  styles: ':host{display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:12.5px;color:var(--ink-3)}button{border:1px solid var(--line);border-radius:6px;padding:2px 8px;color:var(--ink-2);background:var(--surface)}button:hover{border-color:var(--accent);color:var(--accent)}',
})
export class Put {
  dates = input(false); coupon = input(false); to = input.required<HTMLInputElement | HTMLTextAreaElement>(); list = computed(() => [...(this.coupon() ? COUPONVALUES : []), ...(this.dates() ? DATEVALUES : []), ...VALUES]);
  put(k: string) { const e = this.to(), a = e.selectionStart ?? e.value.length, b = e.selectionEnd ?? a, t = `{{${k}}}`; e.value = e.value.slice(0, a) + t + e.value.slice(b); e.focus(); e.setSelectionRange(a + t.length, a + t.length); e.dispatchEvent(new Event('input', { bubbles: true })); }
}

const PARTS: [string, string, string][] = [['heading', 'Heading', 'edit'], ['text', 'Text', 'list'], ['button', 'Button', 'link'], ['image', 'Picture', 'image'], ['line', 'Line', 'minus']];
@Component({
  selector: 'sy-mail-parts', imports: [...KIT, Put], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol>@for (b of value(); track $index; let i = $index) { <li><div class="hd"><b>{{ name(b['type']) }}</b><span class="grow"></span><button type="button" class="icon" [attr.aria-label]="'Move part ' + (i + 1) + ' up'" [disabled]="!i" (click)="move(i, -1)"><sy-icon name="undo" [size]="14" style="rotate:90deg" /></button><button type="button" class="icon" [attr.aria-label]="'Remove part ' + (i + 1)" (click)="drop(i)"><sy-icon name="x" [size]="15" /></button></div>
      @switch (b['type']) { @case ('heading') { <input class="in" #h [attr.aria-label]="'Heading ' + (i + 1)" placeholder="What is it about?" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"> }
        @case ('text') { <textarea class="in" #t rows="5" [attr.aria-label]="'Text ' + (i + 1)" placeholder="Write here. An empty line starts a new paragraph." [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"></textarea><sy-put [to]="t" [dates]="dates()" [coupon]="coupon()" /> }
        @case ('button') { <div class="two"><input class="in" [attr.aria-label]="'Words on button ' + (i + 1)" placeholder="See the offer" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"><input class="in" type="url" [attr.aria-label]="'Address of button ' + (i + 1)" placeholder="https://" [ngModel]="b['url']" (ngModelChange)="set(i, { url: $event })"></div> }
        @case ('image') { <div class="two"><input class="in" type="url" [attr.aria-label]="'Address of picture ' + (i + 1)" placeholder="https://…/picture.jpg" [ngModel]="b['url']" (ngModelChange)="set(i, { url: $event })"><input class="in" [attr.aria-label]="'What picture ' + (i + 1) + ' shows'" placeholder="What it shows" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"></div> } }</li> }</ol>
    <div class="add"><span>Add</span>@for (p of parts; track p[0]) { <button type="button" class="btn small" (click)="add(p[0])"><sy-icon [name]="p[2]" [size]="14" />{{ p[1] }}</button> }</div>`,
  styles: 'ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}li{border:1px solid var(--line);border-radius:10px;padding:8px 12px 12px;display:grid;gap:8px;background:var(--surface)}.hd{display:flex;align-items:center;gap:2px;font-size:12.5px;color:var(--ink-2)}.hd .icon:disabled{opacity:.3}.two{display:grid;grid-template-columns:1fr 1.3fr;gap:8px}.add{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-top:10px;color:var(--ink-3);font-size:13px}@media(max-width:600px){.two{grid-template-columns:1fr}}',
})
export class MailParts {
  value = model<Row[]>([]); dates = input(false); coupon = input(false); parts = PARTS; name = (t: string) => PARTS.find((p) => p[0] === t)?.[1] ?? t;
  set(i: number, v: Row) { this.value.update((l) => l.map((b, n) => (n === i ? { ...b, ...v } : b))); }
  drop(i: number) { this.value.update((l) => l.filter((_, n) => n !== i)); }
  move(i: number, d: number) { this.value.update((l) => { const c = [...l]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c; }); }
  add(type: string) { this.value.update((l) => [...l, { type, text: '', url: '' }]); }
}

/** What the customer sees: the real email from the server, the text on a phone, or the way of the call. */
@Component({
  selector: 'sy-out-look', imports: [...KIT, Phone], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@switch (way()) {
    @case ('email') { <div class="mail"><div class="hd"><b class="cut">{{ d()?.['subject'] || 'No subject yet' }}</b><small class="cut">{{ content()['preview'] || 'to Ayesha Khan' }}</small></div>@if (page(); as p) { <iframe title="Preview of the email" sandbox="" [srcdoc]="p"></iframe> } @else { <p class="faint none">The email appears here while you write.</p> }</div> }
    @case ('sms') { <sy-phone [answer]="d()?.['text'] || 'Your text appears here.'" /><p class="faint cnt">@if (d(); as d) { {{ d['parts'] }} {{ d['parts'] === 1 ? 'part' : 'parts' }} for each person. A text of more than 160 letters, or 70 with other alphabets, costs more parts. }</p> }
    @case ('call') { <ol class="way"><li><sy-icon name="phone" [size]="15" /><div><b>The phone rings</b><small>{{ content()['caller_id'] ? 'from ' + content()['caller_id'] : 'from your usual number' }}</small></div></li>
      @if (content()['flow_id']) { <li><sy-icon name="flow" [size]="15" /><div><b>A call flow takes over</b><small>{{ content()['flow_label'] }}</small></div></li> } @else {
        <li><sy-icon name="volume" [size]="15" /><div><b>{{ content()['audio_id'] ? 'Your recording' : 'It says' }}</b><small>{{ content()['audio_id'] ? content()['audio_label'] : said() || 'Nothing yet' }}</small></div></li>
        @for (k of content()['keys'] ?? []; track $index) { <li class="k"><kbd>{{ k.key }}</kbd><div><b>{{ k.label || act(k.action) }}</b><small>{{ does(k) }}</small></div></li> } }
      <li><sy-icon name="record" [size]="15" /><div><b>A machine answers</b><small>{{ content()['machine'] === 'hang' ? 'Hang up, and try again later' : content()['machine'] === 'message' ? 'Leave: ' + (content()['machine_text'] || 'nothing yet') : 'Say the same as to a person' }}</small></div></li>
      <li><sy-icon name="missed" [size]="15" /><div><b>Nobody answers</b><small>{{ (content()['attempts'] || 1) > 1 ? 'Try ' + content()['attempts'] + ' times, ' + (content()['retry_minutes'] || 60) + ' minutes apart' : 'That was the only try' }}</small></div></li></ol> } }`,
  styles: `:host{display:grid;gap:10px;justify-items:center}.mail{width:100%;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--surface);box-shadow:var(--shadow)}.hd{padding:12px 15px;border-bottom:1px solid var(--line)}.hd b,.hd small{display:block}.hd small{color:var(--ink-3)}iframe{border:0;width:100%;height:560px;display:block;background:#f3f5f9}.none{padding:60px 20px;text-align:center}.cnt{font-size:12.5px;max-width:270px;text-align:center}
    .way{list-style:none;margin:0;padding:6px 16px;border:1px solid var(--line);border-radius:12px;background:var(--surface);width:100%}.way li{display:grid;grid-template-columns:26px 1fr;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);align-items:start}.way li:last-child{border:0}.way b{display:block;font-size:13.5px}.way small{color:var(--ink-2);white-space:pre-wrap;overflow-wrap:anywhere}.way sy-icon{color:var(--accent);margin-top:2px}.k{margin-left:18px}kbd{width:24px;height:24px;border-radius:6px;border:1px solid var(--edge);display:grid;place-items:center;font:600 13px inherit;background:var(--ground)}`,
})
export class OutLook {
  private api = inject(Api); private safe = inject(DomSanitizer); way = input.required<Way>(); content = input.required<Row>(); coupon = input<number | null | undefined>(null); d = signal<Row | null>(null); private t: any; private n = 0;
  page = computed(() => (this.d()?.['html'] ? this.safe.bypassSecurityTrustHtml(this.d()!['html']) : null));
  said = computed(() => (this.content()['text'] ?? '').replace(/\{\{\s*first_name\s*\}\}/g, 'Ayesha').replace(/\{\{\s*name\s*\}\}/g, 'Ayesha Khan')); act = (a: string) => ACTS.find((x) => x[0] === a)?.[1] ?? a;
  does = (k: Row) => ({ yes: 'Saved as a yes', no: 'Saved as a no', agent: 'Goes into the queue ' + (this.content()['queue_label'] ?? ''), sms: 'Gets: ' + (k['text'] || 'nothing yet'), repeat: 'It starts again', stop: 'Onto the do-not-call list' } as Row)[k['action']] + (k['tag'] ? ', gets the tag ' + k['tag'] : '');
  constructor() { effect((off) => { const way = this.way(), content = this.content(), coupon_id = this.coupon() ?? 0; untracked(() => { clearTimeout(this.t); if (way === 'call') return; const n = ++this.n; this.t = setTimeout(() => this.api.post('/outreach-preview', { channel: way, content: clean(content), coupon_id }).then((r) => n === this.n && this.d.set(r), () => 0), 250); }); off(() => clearTimeout(this.t)); }); }
}
/** Without the names that only the screen needs. */
/** Without names that are only for the page, and without parts of an email that were left empty. */
export const clean = (c: Row): Row => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === 'blocks' && Array.isArray(v) ? v.filter((b: Row) => b['type'] === 'line' || b['text']?.trim() || b['url']?.trim()) : v] as [string, any]).filter(([k, v]) => !k.endsWith('_label') && v !== null && v !== undefined));

/** What each key of a robo call does. */
@Component({
  selector: 'sy-robo-keys', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (k of value(); track $index; let i = $index) { <div class="k"><div class="hd"><select class="in key" [attr.aria-label]="'Key ' + (i + 1)" [ngModel]="k['key']" (ngModelChange)="set(i, { key: $event })">@for (x of free(k['key']); track x) { <option>{{ x }}</option> }</select><select class="in" [attr.aria-label]="'What key ' + k['key'] + ' does'" [ngModel]="k['action']" (ngModelChange)="set(i, { action: $event })">@for (a of acts; track a[0]) { <option [value]="a[0]">{{ a[1] }}</option> }</select><input class="in" [attr.aria-label]="'Name of key ' + k['key'] + ' in the report'" placeholder="Name in the report" [ngModel]="k['label']" (ngModelChange)="set(i, { label: $event })"><button type="button" class="icon" [attr.aria-label]="'Remove key ' + k['key']" (click)="drop(i)"><sy-icon name="x" [size]="15" /></button></div>
      @if (k['action'] === 'sms') { <textarea class="in" rows="2" [attr.aria-label]="'Text that key ' + k['key'] + ' sends'" placeholder="The text that is sent" [ngModel]="k['text']" (ngModelChange)="set(i, { text: $event })"></textarea> }
      @if (k['action'] !== 'repeat') { <div class="two"><input class="in" [attr.aria-label]="'What the call says after key ' + k['key']" placeholder="Says after it, or leave empty for the usual words" [ngModel]="k['say']" (ngModelChange)="set(i, { say: $event })"><input class="in" [attr.aria-label]="'Tag of key ' + k['key']" placeholder="Tag for the contact" [ngModel]="k['tag']" (ngModelChange)="set(i, { tag: $event })"></div> }</div> }
    <button type="button" class="btn small" [disabled]="value().length > 11" (click)="add()"><sy-icon name="plus" [size]="14" />Add a key</button>`,
  styles: ':host{display:grid;gap:10px;justify-items:start}.k{border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:8px;width:100%;background:var(--surface)}.hd{display:grid;grid-template-columns:66px 1.1fr 1fr 34px;gap:8px}.two{display:grid;grid-template-columns:2fr 1fr;gap:8px}@media(max-width:600px){.hd{grid-template-columns:60px 1fr 34px}.hd input{grid-column:1/-1;grid-row:2}.two{grid-template-columns:1fr}}',
})
export class RoboKeys {
  value = model<Row[]>([]); private queues = inject(Api).has('queues'); acts = ACTS.filter((a) => a[0] !== 'agent' || this.queues); free = (own: string) => [...'1234567890*#'].filter((x) => x === own || !this.value().some((k) => k['key'] === x));
  set(i: number, v: Row) { this.value.update((l) => l.map((k, n) => (n === i ? { ...k, ...v } : k))); }
  drop(i: number) { this.value.update((l) => l.filter((_, n) => n !== i)); }
  add() { this.value.update((l) => [...l, { key: this.free('')[0], action: l.length ? 'no' : 'yes', label: '' }]); }
}
