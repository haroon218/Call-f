import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, day, when } from '../core/util';
import { Drawer } from './basic';

export const WAYNAME: Row = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp', push: 'Notifications', telegram: 'Telegram', topic: 'Topic', pause: 'Break' };
const SAID: Row = { page: 'on the choice page', link: 'with the link in an email', form: 'in a form', confirm: 'by confirming the address', customer: 'by a message', browser: 'in the browser', team: 'to your team', import: 'before the import', api: 'to another system', spam: 'by marking an email as spam', meta: 'in WhatsApp', merge: 'joined with another contact', before: 'before the record began', system: 'by the system' };

/** What one person agreed to, topic by topic, with the record of it. */
@Component({
  selector: 'sy-consent', imports: [Drawer, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { <section class="panel pad"><h2>Messages they get</h2>
      <ul>@for (w of d['ways']; track w.way) { @if (w.has) { <li><div><b>{{ names[w.way] }}</b><small>{{ state(w) }}</small></div>@if (edit) { @if (w.on) { <button class="btn small quiet" [attr.aria-label]="'Stop ' + names[w.way]" (click)="stop(w)">Stop</button> } @else { <button class="btn small quiet" [attr.aria-label]="'Allow ' + names[w.way]" (click)="ask.set({ way: w.way, name: names[w.way] }); from = ''">Allow</button> } }</li> } }
        @for (t of d['topics']; track t.id) { <li><div><b>{{ t.name }}</b><small>{{ t.on ? (t.said ? 'Chose it' : 'Gets it, not asked') : t.said ? 'Does not want it' : 'Has not chosen it' }}</small></div>@if (edit) { <button class="btn small quiet" [attr.aria-label]="(t.on ? 'Stop ' : 'Allow ') + t.name" (click)="topic(t)">{{ t.on ? 'Stop' : 'Allow' }}</button> }</li> }</ul>
      @if (d['paused_until']) { <p class="note">Wants a break until {{ day(d['paused_until']) }}.@if (edit) { <button class="lnk" (click)="put({ pause_days: 0 })">End it</button> }</p> }
      <p class="foot">@if (d['link']) { <button class="lnk" (click)="ui.copy(d['link'])">Copy link to their page</button> }@if (bot && !tg(d)) { <button class="lnk" title="Whoever starts your bot with this link joins this contact" (click)="invite()">Copy Telegram invitation</button> }@if (d['record'].length) { <button class="lnk" (click)="log.set(true)">Record ({{ d['record'].length }})</button> }</p></section>
    @if (ask(); as a) { <sy-drawer [mid]="true" [width]="440" [title]="'Allow ' + a['name']" (close)="ask.set(null)"><label class="field"><span>Where did this person agree?</span><input class="in" [(ngModel)]="from" placeholder="On the phone today"><small class="help">In many countries you must be able to prove it.</small></label><ng-container foot><button class="btn main" [disabled]="!from.trim()" (click)="yes(a)">Allow</button></ng-container></sy-drawer> }
    @if (log()) { <sy-drawer title="Record of yes and no" [width]="560" (close)="log.set(false)"><ol>@for (r of d['record']; track $index) { <li><span [class]="'tag ' + (r.yes ? 'accent' : 'bad')">{{ r.yes ? 'Yes' : 'No' }}</span><div><b>{{ r.way === 'topic' ? r.topic : names[r.way] }}</b><p>{{ when(r.at) }}, {{ r.by ? 'written by ' + r.by : 'said ' + (said[r.source] ?? r.source) }}{{ r.detail ? ': ' + r.detail : '' }}</p>@if (r.words) { <p class="faint">Shown: “{{ r.words }}”</p> }@if (r.ip) { <p class="faint">Internet address {{ r.ip }}</p> }</div></li> }</ol></sy-drawer> } }`,
  styles: `ul,ol{list-style:none;margin:8px 0 0;padding:0}ul li{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)}ul li>div{min-width:0}b{font-weight:580;display:block}small{color:var(--ink-3);font-size:12.5px;display:block}ol li{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);align-items:flex-start}ol p{font-size:13px;color:var(--ink-2)}.foot{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:13px}.lnk{color:var(--accent);font-weight:560;text-align:left}.note{margin-top:10px;font-size:13px}.note .lnk{margin-left:6px}`,
})
export class Consent {
  private api = inject(Api); ui = inject(Ui); id = input.required<number>(); changed = output<void>(); d = signal<Row | null>(null); ask = signal<Row | null>(null); log = signal(false); from = ''; names = WAYNAME; said = SAID; when = when; day = day;
  edit = ['contacts.edit', 'inbox.reply', 'outreach.edit', 'meta.edit'].some((p) => this.api.can(p));
  constructor() { effect(() => { this.id(); untracked(() => { this.d.set(null); this.load(); }); }); }
  bot = this.api.has('telegram_bots'); tg = (d: Row) => d['ways'].some((w: Row) => w['way'] === 'telegram' && w['has']);
  async invite() { const r = await this.ui.run(this.api.get(`/contacts/${this.id()}/telegram`)); if (r) r['url'] ? this.ui.copy(r['url']) : this.ui.say('Connect a Telegram bot first.', 'error'); }
  load() { const id = this.id(); this.api.get(`/contacts/${id}/consent`).then((d) => id === this.id() && this.d.set(d)).catch(() => 0); }
  state(w: Row) { if (w['way'] === 'telegram') return w['on'] ? 'Started our bot' : 'Stopped'; if (w['way'] === 'push') return w['on'] ? 'Allowed in the browser' : 'Stopped'; return w['waiting'] ? 'Waits for the confirmation' : w['on'] ? (w['said'] && w['since'] ? 'Yes, since ' + day(w['since']) : 'Not asked, gets campaigns') : w['said'] ? 'No, since ' + day(w['since']) : 'Not asked, gets no campaigns'; }
  async put(b: Row) { if (await this.ui.run(this.api.put(`/contacts/${this.id()}/consent`, b).then(() => true), 'Saved.')) { this.ask.set(null); this.load(); this.changed.emit(); } }
  async stop(w: Row) { if (await this.ui.confirm(`Stop ${this.names[w['way']]}?`, 'This person gets no more campaigns this way. Answers from your team still arrive.', 'Stop')) this.put({ way: w['way'], on: false }); }
  topic(t: Row) { if (t['on']) this.put({ topic_id: t['id'], on: false }); else { this.from = ''; this.ask.set({ topic_id: t['id'], name: t['name'] }); } }
  yes(a: Row) { this.put({ way: a['way'], topic_id: a['topic_id'], on: true, from: this.from }); }
}
