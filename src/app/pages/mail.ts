import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, when } from '../core/util';
import { KIT } from '../kit';
import { MailWays, mailBack } from '../kit/mailways';
import { Table } from '../kit/table';

/** Common mail services, so that nobody has to look up the name of a server. */
const KNOWN: [string, Row][] = [['Google Workspace or Gmail', { host: 'smtp.gmail.com', port: 587, security: 'starttls' }], ['Microsoft 365', { host: 'smtp.office365.com', port: 587, security: 'starttls' }], ['Zoho Mail', { host: 'smtp.zoho.com', port: 465, security: 'tls' }], ['Another service', { host: '', port: 587, security: 'starttls' }]];

/** The mail servers of a company, or of the platform. */
@Component({
  selector: 'sy-mail-servers', imports: [...KIT, MailWays], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Mail server</h1><p>{{ platform() ? 'Sends invitations and new passwords, and emails of companies that have no server of their own.' : 'Sends voicemail, missed calls, reminders and your automations by email.' }}</p></div><button class="btn main" (click)="pick.set(true)"><sy-icon name="plus" [size]="16" />Add mail server</button></div>
    @if (rows(); as l) {
      @if (st(); as s) {
        @if (platform()) { <section class="panel pad rule"><label class="row"><input type="checkbox" [(ngModel)]="s['shared']"><span><b>Companies without a mail server may use this one</b><small>The sender name is the company, the address is yours. Invitations and new passwords always go out.</small></span></label><label class="row"><span>Emails per company and day</span><input class="in num" type="number" min="1" [disabled]="!s['shared']" [(ngModel)]="s['day_limit']"></label><button class="btn" (click)="rules(s)">Save</button></section> }
        @else if (!s['own']) { <p class="note" [class.bad]="!s['shared']">@if (s['shared']) { Your emails go out as <b>{{ s['platform_from'] }}</b> over the server of the platform, {{ s['used'] }} of {{ s['day_limit'] }} today. Add your own server to send from your own address. } @else { No emails go out yet. Add a mail server. }</p> }
        @if (s['stuck']) { <p class="note bad">{{ s['stuck'] }} {{ s['stuck'] === 1 ? 'email waits' : 'emails wait' }} for another try. <a [routerLink]="platform() ? '/platform/sent-emails' : '/sent-emails'">See why</a></p> }
      }
      <div class="cards">@for (a of l; track a['id']) { <article class="panel pad" [class.off]="!a['enabled']"><div class="row"><span class="ic"><sy-icon name="mail" /></span><div class="grow"><h2>{{ a['name'] }}</h2><small>{{ a['from_email'] }}</small></div>@if (!a['enabled']) { <span class="tag">Off</span> } @else if (a['last_error']) { <span class="tag bad">Problem</span> } @else if (a['checked_at']) { <span class="tag free">Works</span> } @else { <span class="tag ring">Not tested</span> }</div>
        <dl><div><dt>Server</dt><dd>{{ a['host'] }}:{{ a['port'] }}</dd></div><div><dt>Encryption</dt><dd>{{ enc[a['security']] }}</dd></div><div><dt>Sign-in</dt><dd>{{ a['way'] ? 'With ' + a['way'] : a['username'] || 'None' }}</dd></div>@if (a['main']) { <div><dt>Used for</dt><dd>{{ split() ? 'Everything except campaigns' : 'Everything' }}</dd></div> }@if (a['for_campaigns']) { <div><dt>Used for</dt><dd>Email campaigns</dd></div> }@if (a['warm']) { <div><dt>Start</dt><dd>Slowly, more each day</dd></div> } @else if (a['day_limit']) { <div><dt>Campaigns</dt><dd>{{ a['day_limit'] | money }} a day</dd></div> }</dl>
        @if (a['last_error']) { <p class="note bad">{{ a['last_error'] }}</p> }
        <div class="row"><button class="btn small" (click)="to = me; test.set(a)"><sy-icon name="send" [size]="14" />Send a test</button><button class="btn small quiet" (click)="back(a)">Returned emails</button><button class="btn small quiet" (click)="form.set({ id: a['id'], preset: {} })">Settings</button></div></article> }
        @empty { <div class="panel empty wide"><sy-icon name="mail" [size]="32" /><h3>No mail server yet</h3><p>{{ platform() ? 'Until there is one, new people get a password that you hand over yourself.' : 'You need the server name, a sign-in name and a password from your email service.' }}</p></div> }</div>
    } @else { <div class="skeleton" style="height:200px"></div> }</div>
    @if (pick()) { <sy-drawer [mid]="true" title="Who runs your email?" [width]="440" (close)="pick.set(false)"><div class="stack">@for (k of known; track k[0]) { <button class="btn big" (click)="pick.set(false); form.set({ id: null, preset: k[1] })">{{ k[0] }}</button> }@if (!platform()) { <sy-mail-ways for="server" /> }</div></sy-drawer> }
    @if (form(); as f) { <sy-record [res]="res()" [id]="f.id" [preset]="f.preset" (close)="form.set(null)" (saved)="load()" /> }
    @if (ret(); as b) { <sy-drawer title="Returned emails" [width]="520" (close)="ret.set(null)"><div class="stack"><p>Some addresses do not exist, and some people mark an email as spam. When this system hears about it, it blocks the address and your reports are right. Addresses that the mail server refuses at once are blocked in any case.</p>
        <section class="stack"><h3>From your email service</h3><p class="help">Amazon SES, SendGrid, Mailgun, Postmark, Brevo, Mailjet, SparkPost, Resend: enter this address there under “Webhooks”, for returned emails (bounces) and spam reports (complaints).</p><div class="row"><input class="in grow" readonly aria-label="Address for reports" [value]="b['url']"><button class="btn" (click)="ui.copy(b['url'])"><sy-icon name="copy" [size]="14" />Copy</button></div><p class="help">{{ b['hook_at'] ? 'Last report: ' + day(b['hook_at']) : 'No report has arrived yet.' }}</p></section>
        <section class="stack"><h3>From a mailbox</h3><p class="help">Without such a service, returned emails arrive in the mailbox of the sender address. Enter its IMAP server under Settings and we read the reports. Everything else in the mailbox is left alone.</p>@if (b['back_error']) { <p class="note bad">{{ b['back_error'] }}</p> } @else { <p class="help">{{ !b['mailbox'] ? 'No mailbox is set.' : b['back_at'] ? 'Last report: ' + day(b['back_at']) : 'We read this mailbox. No report has arrived yet.' }}</p> }</section></div>
        <ng-container foot><button class="btn" (click)="form.set({ id: b['id'], preset: {} }); ret.set(null)">Settings</button><button class="btn main" (click)="ret.set(null)">Close</button></ng-container></sy-drawer> }
    @if (test(); as a) { <sy-drawer [mid]="true" title="Send a test email" [width]="440" (close)="test.set(null)"><form id="tm" class="stack" (ngSubmit)="send(a)"><label class="field"><span>To</span><input class="in" type="email" name="to" required [(ngModel)]="to"></label><p class="help">Look into the spam folder too, if it does not arrive.</p></form><ng-container foot><button class="btn main" form="tm" [disabled]="busy()">{{ busy() ? 'Sending' : 'Send' }}</button></ng-container></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:16px;margin-top:16px}.wide{grid-column:1/-1}article{display:grid;gap:14px;align-content:start}.off{opacity:.65}small{display:block;color:var(--ink-3)}.ic{width:38px;height:38px;border-radius:7px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent)}dl{display:grid;gap:7px}dl div{display:flex;justify-content:space-between;gap:16px}dt{color:var(--ink-2)}dd{font-weight:560;overflow-wrap:anywhere}article>.row:last-child{margin-top:auto}.rule{display:flex;gap:18px 32px;align-items:center;flex-wrap:wrap}.rule label:first-child{flex:1 1 380px;align-items:flex-start}.rule .num{width:100px}.big{height:46px;justify-content:flex-start}.note+.note{margin-top:10px}.note.bad{overflow-wrap:anywhere}.note.bad::first-letter{text-transform:uppercase}@media(max-width:480px){.cards{grid-template-columns:1fr}}`,
})
export class MailServers {
  api = inject(Api); ui = inject(Ui); day = when; ret = signal<Row | null>(null); split = computed(() => this.rows()?.some((a) => a['for_campaigns'] && a['enabled'])); platform = input(false); res = computed(() => (this.platform() ? 'platform_mail_accounts' : 'mail_accounts')); base = computed(() => (this.platform() ? '/platform/mail' : '/mail'));
  known = KNOWN; enc: Row = { starttls: 'STARTTLS', tls: 'TLS', none: 'None' }; rows = signal<Row[] | null>(null); st = signal<Row | null>(null); pick = signal(false); form = signal<{ id: number | null; preset: Row } | null>(null); test = signal<Row | null>(null); busy = signal(false); me: string = this.api.me()?.['email'] ?? ''; to = '';
  constructor() { queueMicrotask(() => { this.load(); if (!this.platform()) mailBack(this.ui, '/mail-server'); }); }
  async load() { try { const [r, s] = await Promise.all([this.api.get(`/r/${this.res()}?size=100`), this.api.get(this.platform() ? '/platform/mail' : '/mail/state')]); this.st.set(s); this.rows.set(r.rows); } catch (e) { this.ui.err(e); } }
  async back(a: Row) { const r = await this.ui.run(this.api.get(`${this.base()}/accounts/${a['id']}/returns`)); if (r) this.ret.set(r); }
  async rules(s: Row) { await this.ui.run(this.api.put('/platform/mail', { shared: s['shared'], day_limit: +s['day_limit'] }).then(() => true), 'Saved.'); }
  async send(a: Row) { this.busy.set(true); const r = await this.ui.run(this.api.post(`${this.base()}/accounts/${a['id']}/test`, { to: this.to })); this.busy.set(false); if (!r) return; this.test.set(null); if (!r.problem) this.ui.say(`Sent to ${r.to}.`); else this.ui.say('The test did not work. The reason is shown at the server.', 'error'); this.load(); }
}

const KIND: Row = { invite: 'Invitation', reset: 'New password', voicemail: 'Voicemail', missed: 'Missed call', task: 'Reminder', automation: 'Automation' };

/** Every email that went out, or did not. */
@Component({
  selector: 'sy-sent-emails', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Sent emails</h1><p>What went out in the last 180 days, and what did not arrive at the mail server.</p></div></div>
    <sy-table [res]="res()" start="-created_at" [custom]="true" (opened)="open($event)" /></div>
    @if (one(); as m) { <sy-drawer [title]="m['subject']" [width]="560" (close)="one.set(null)"><div class="stack">
      <dl><dt>To</dt><dd>{{ m['to_email'] }}</dd><dt>Kind</dt><dd>{{ kind[m['kind']] || (m['kind'] | words) }}</dd><dt>Written</dt><dd>{{ day(m['created_at']) }}</dd><dt>Status</dt><dd><span [class]="'tag ' + (m['status'] === 'sent' ? 'free' : m['status'] === 'failed' ? 'bad' : 'ring')">{{ m['status'] === 'sent' ? 'Sent' : m['status'] === 'failed' ? 'Not sent' : m['attempts'] ? 'Waits for another try' : 'On its way' }}</span></dd>@if (m['sent_at']) { <dt>Sent</dt><dd>{{ day(m['sent_at']) }}</dd> }<dt>Tries</dt><dd>{{ m['attempts'] }}</dd></dl>
      @if (m['error']) { <p class="note bad">{{ m['error'] }}</p> }
      @if (m['body']) { <div class="mail">{{ m['body'] }}</div> } @else if (platform()) { <p class="help">Only the company can read the text of its emails.</p> }</div>
      <ng-container foot>@if (m['status'] !== 'sent') { <button class="btn main" (click)="again(m)">Try again now</button> }<button class="btn" (click)="one.set(null)">Close</button></ng-container></sy-drawer> }`,
  styles: 'dl{display:grid;grid-template-columns:auto 1fr;gap:8px 20px}dt{color:var(--ink-3)}dd{overflow-wrap:anywhere}.mail{white-space:pre-wrap;border:1px solid var(--line);border-radius:7px;padding:16px 18px;line-height:1.55;overflow-wrap:anywhere}',
})
export class SentEmails {
  private api = inject(Api); private ui = inject(Ui); private table = viewChild(Table); platform = input(false); res = computed(() => (this.platform() ? 'platform_emails' : 'emails')); one = signal<Row | null>(null); kind = KIND; day = when;
  async open(r: Row) { try { this.one.set(await this.api.get(`/r/${this.res()}/${r['id']}`)); } catch (e) { this.ui.err(e); } }
  async again(m: Row) { if (await this.ui.run(this.api.post(`${this.platform() ? '/platform/mail' : '/mail'}/${m['id']}/again`).then(() => true), 'It goes out now.')) { this.one.set(null); setTimeout(() => this.table()?.load(), 1200); } }
}
