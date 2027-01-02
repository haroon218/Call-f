import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Api } from '../core/api';
import { COUPONVALUES, REWARDVALUES } from '../kit/coupon';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Phone } from './chatrules';

export type Way = 'email' | 'sms' | 'push' | 'telegram' | 'call';
export const WAYS: Record<Way, { title: string; about: string; path: string; one: string; icon: string; empty: string }> = {
  email: { title: 'Email campaigns', about: 'Send news and offers to a customer group, and see who opened them and who bought.', path: '/email-campaigns', one: 'Email', icon: 'mail', empty: 'Write an email, choose a customer group, and send it now or later.' },
  sms: { title: 'SMS campaigns', about: 'Short texts to many customers. Answers come back to you, and STOP works by itself.', path: '/sms-campaigns', one: 'SMS', icon: 'chat', empty: 'Write a text, choose a customer group, and send it now or later.' },
  push: { title: 'Notification campaigns', about: 'Short messages on the phone or computer of everybody who allowed them on your website, also visitors without a name.', path: '/push-campaigns', one: 'Notification', icon: 'bell', empty: 'Write a title and a line of text. It appears on the screen even when your website is closed.' },
  telegram: { title: 'Telegram campaigns', about: 'Messages in the chat with your bot, with a picture and a button. Everybody who started the bot can get them, also without a phone number.', path: '/telegram-campaigns', one: 'Telegram', icon: 'telegram', empty: 'Write a message, add a picture or a button, and send it now or later. Answers land in your Inbox.' },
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
  private rewards = inject(Api).has('reward_members');
  dates = input(false); coupon = input(false); to = input.required<HTMLInputElement | HTMLTextAreaElement>(); list = computed(() => [...(this.coupon() ? COUPONVALUES : []), ...(this.dates() ? DATEVALUES : []), ...VALUES, ...(this.coupon() && this.rewards ? REWARDVALUES : [])]);
  put(k: string) { const e = this.to(), a = e.selectionStart ?? e.value.length, b = e.selectionEnd ?? a, t = `{{${k}}}`; e.value = e.value.slice(0, a) + t + e.value.slice(b); e.focus(); e.setSelectionRange(a + t.length, a + t.length); e.dispatchEvent(new Event('input', { bubbles: true })); }
}

/** How a notification looks on a phone and on a computer. Each system draws it in its own way. */
@Component({
  selector: 'sy-push-look', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="scr"><small>{{ time }}</small><article><header><i>{{ mark() }}</i><span>{{ company }}</span><em>now</em></header><div class="b"><div><b>{{ title() || 'Your title' }}</b><p>{{ text() }}</p></div></div>@if (content()['image']; as src) { <img [src]="src" alt=""> }</article>
      @if (two()) { <article><header><i>{{ mark() }}</i><span>Second version</span></header><div class="b"><div><b>{{ d()?.['title_b'] }}</b><p>{{ d()?.['text_b'] }}</p></div></div></article> }</div><p>Phones show about 45 letters of the title and 110 of the text. iPhones and Safari show no picture.</p>`,
  styles: ':host{display:grid;gap:9px;width:100%}.scr{border-radius:14px;padding:26px 14px 90px;background:linear-gradient(165deg,#24335c,#475a8d 60%,#7d8db8);display:grid;gap:10px;box-shadow:var(--shadow)}.scr>small{color:#fff;font-size:38px;font-weight:300;text-align:center;margin-bottom:14px;font-variant-numeric:tabular-nums}article{background:rgb(255 255 255/.94);color:#141c30;border-radius:13px;padding:11px 13px;display:grid;gap:6px;min-width:0}header{display:flex;gap:7px;align-items:center;font-size:12px;color:#4b5670}header i{width:18px;height:18px;border-radius:5px;background:#1f4fd1;color:#fff;display:grid;place-items:center;font:600 11px system-ui}header span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}em{font-style:normal}.b b{font-size:14px;font-weight:620;display:block;overflow-wrap:anywhere}.b p{font-size:13.5px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}img{width:100%;max-height:150px;object-fit:cover;border-radius:8px}:host>p{font-size:12.5px;color:var(--ink-3)}',
})
export class PushLook {
  private api = inject(Api); d = input<Row | null>(null); content = input.required<Row>(); company = this.api.company()?.name ?? 'Your company'; time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  mark = () => this.company.slice(0, 1).toUpperCase(); title = computed(() => this.d()?.['title'] ?? this.content()['subject']); text = computed(() => this.d()?.['text'] ?? this.content()['text']); two = computed(() => !!(this.content()['subject_b'] || this.content()['text_b']));
}

/** What the customer sees: the real email from the server, the text on a phone, or the way of the call. */
@Component({
  selector: 'sy-out-look', imports: [...KIT, Phone, PushLook], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@switch (way()) {
    @case ('email') { <div class="mail"><div class="hd"><b class="cut">{{ d()?.['subject'] || 'No subject yet' }}</b><small class="cut">{{ content()['preview'] || 'to Ayesha Khan' }}</small></div>@if (page(); as p) { <div class="fr" [class.wide]="wide()"><iframe title="Preview of the email" sandbox="" [srcdoc]="p"></iframe></div> } @else { <p class="faint none">The email appears here while you write.</p> }</div><div class="as"><div class="seg"><button type="button" [class.on]="!wide()" (click)="wide.set(false)">Phone</button><button type="button" [class.on]="wide()" (click)="wide.set(true)">Computer</button></div>@if (people) { <sy-pick ref="contacts" label="See it as" placeholder="See it as a contact" [value]="who() || null" (chosen)="who.set($event?.['id'] ?? 0)" /> }</div> }
    @case ('sms') { <sy-phone [answer]="d()?.['text'] || 'Your text appears here.'" /><p class="faint cnt">@if (d(); as d) { {{ d['parts'] }} {{ d['parts'] === 1 ? 'part' : 'parts' }} for each person. A text of more than 160 letters, or 70 with other alphabets, costs more parts. }</p> }
    @case ('telegram') { <sy-phone [answer]="d()?.['text'] || (content()['image'] ? '' : 'Your message appears here.')" [image]="content()['image'] ?? ''" [link]="d()?.['button'] ?? ''" />@if (d()?.['text_b']) { <span class="label">Second text</span><sy-phone [answer]="d()!['text_b']" [image]="content()['image'] ?? ''" [link]="d()?.['button'] ?? ''" /> } }
    @case ('push') { <sy-push-look [d]="d()" [content]="content()" /> }
    @case ('call') { <ol class="way"><li><sy-icon name="phone" [size]="15" /><div><b>The phone rings</b><small>{{ content()['caller_id'] ? 'from ' + content()['caller_id'] : 'from your usual number' }}</small></div></li>
      @if (content()['flow_id']) { <li><sy-icon name="flow" [size]="15" /><div><b>A call flow takes over</b><small>{{ content()['flow_label'] }}</small></div></li> } @else {
        <li><sy-icon name="volume" [size]="15" /><div><b>{{ content()['audio_id'] ? 'Your recording' : 'It says' }}</b><small>{{ content()['audio_id'] ? content()['audio_label'] : said() || 'Nothing yet' }}</small></div></li>
        @for (k of content()['keys'] ?? []; track $index) { <li class="k"><kbd>{{ k.key }}</kbd><div><b>{{ k.label || act(k.action) }}</b><small>{{ does(k) }}</small></div></li> } }
      <li><sy-icon name="record" [size]="15" /><div><b>A machine answers</b><small>{{ content()['machine'] === 'hang' ? 'Hang up, and try again later' : content()['machine'] === 'message' ? 'Leave: ' + (content()['machine_text'] || 'nothing yet') : 'Say the same as to a person' }}</small></div></li>
      <li><sy-icon name="missed" [size]="15" /><div><b>Nobody answers</b><small>{{ (content()['attempts'] || 1) > 1 ? 'Try ' + content()['attempts'] + ' times, ' + (content()['retry_minutes'] || 60) + ' minutes apart' : 'That was the only try' }}</small></div></li></ol> } }`,
  styles: `:host{display:grid;gap:10px;justify-items:center}.mail{width:100%;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--surface);box-shadow:var(--shadow)}.hd{padding:12px 15px;border-bottom:1px solid var(--line)}.hd b,.hd small{display:block}.hd small{color:var(--ink-3)}iframe{border:0;width:100%;height:560px;display:block;background:#f3f5f9}.fr{overflow:hidden;height:560px}.fr.wide iframe{width:166.7%;height:166.7%;transform:scale(.6);transform-origin:0 0}.as{display:flex;gap:9px;width:100%;align-items:center}.as sy-pick{flex:1;min-width:0}.none{padding:60px 20px;text-align:center}.cnt{font-size:12.5px;max-width:270px;text-align:center}
    .way{list-style:none;margin:0;padding:6px 16px;border:1px solid var(--line);border-radius:12px;background:var(--surface);width:100%}.way li{display:grid;grid-template-columns:26px 1fr;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);align-items:start}.way li:last-child{border:0}.way b{display:block;font-size:13.5px}.way small{color:var(--ink-2);white-space:pre-wrap;overflow-wrap:anywhere}.way sy-icon{color:var(--accent);margin-top:2px}.k{margin-left:18px}kbd{width:24px;height:24px;border-radius:6px;border:1px solid var(--edge);display:grid;place-items:center;font:600 13px inherit;background:var(--ground)}`,
})
export class OutLook {
  private api = inject(Api); private safe = inject(DomSanitizer); way = input.required<Way>(); content = input.required<Row>(); coupon = input<number | null | undefined>(null); d = signal<Row | null>(null); wide = signal(false); who = signal(0); people = this.api.can('contacts.view'); private t: any; private n = 0;
  page = computed(() => (this.d()?.['html'] ? this.safe.bypassSecurityTrustHtml(this.d()!['html']) : null));
  said = computed(() => (this.content()['text'] ?? '').replace(/\{\{\s*first_name\s*\}\}/g, 'Ayesha').replace(/\{\{\s*name\s*\}\}/g, 'Ayesha Khan')); act = (a: string) => ACTS.find((x) => x[0] === a)?.[1] ?? a;
  does = (k: Row) => ({ yes: 'Saved as a yes', no: 'Saved as a no', agent: 'Goes into the queue ' + (this.content()['queue_label'] ?? ''), sms: 'Gets: ' + (k['text'] || 'nothing yet'), repeat: 'It starts again', stop: 'Onto the do-not-call list' } as Row)[k['action']] + (k['tag'] ? ', gets the tag ' + k['tag'] : '');
  constructor() { effect((off) => { const way = this.way(), content = this.content(), coupon_id = this.coupon() || null, contact_id = this.who(); untracked(() => { clearTimeout(this.t); if (way === 'call') return; const n = ++this.n; this.t = setTimeout(() => this.api.post('/outreach-preview', { channel: way, content: clean(content), coupon_id, contact_id }).then((r) => n === this.n && this.d.set(r), () => 0), 250); }); off(() => clearTimeout(this.t)); }); }
}
/** Without names that are only for the page, and without parts of an email that were left empty. */
export const clean = (c: Row): Row => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === 'blocks' && Array.isArray(v) ? v.filter((b: Row) => ['line', 'coupon', 'products'].includes(b['type']) || b['survey'] || b['event'] || b['text']?.trim() || b['url']?.trim() || b['cols']?.some((c: Row) => Object.values(c).some((x) => x))) : v] as [string, any]).filter(([k, v]) => !k.endsWith('_label') && v !== null && v !== undefined));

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
