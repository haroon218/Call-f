import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, when } from '../core/util';
import { KIT } from '../kit';

const LOOK: Record<string, [string, string, string]> = { ok: ['Good', 'free', 'check'], warn: ['Look at it', 'ring', 'info'], bad: ['Missing', 'bad', 'x'], '': ['Not checked', '', 'clock'] };

/** Do receivers trust emails of our domains? What is missing, ready to copy. */
@Component({
  selector: 'sy-mail-domains', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Sending domains</h1><p>Gmail, Outlook and Yahoo look at these records before they trust an email. Without them, your emails land in the spam folder or are refused.</p></div></div>
    @if (d(); as d) {
      @if (d['platform_from']) { <p class="note" style="margin-bottom:16px">Your emails go out as <b>{{ d['platform_from'] }}</b> over the server of the platform. Its domain is looked after there. <a routerLink="/mail-server">Add your own mail server</a> to send from your own domain.</p> }
      @for (x of d['domains']; track x.id) { <section class="panel dom"><header><div class="grow"><h2>{{ x.domain }}</h2><small>{{ x.senders.join(', ') }}</small></div><span [class]="'tag ' + look[x.state][1]">{{ x.state === 'ok' ? 'Ready' : x.state === 'warn' ? 'Almost ready' : x.state === 'bad' ? 'Not ready' : 'Not checked' }}</span><button class="btn small" [disabled]="busy() === x.id" (click)="check(x)"><sy-icon name="refresh" [size]="14" />{{ busy() === x.id ? 'Checking' : 'Check now' }}</button></header>
        @if (x.problem) { <p class="note warn in-">{{ x.problem }}</p> }
        <ul>@for (f of x.findings; track f.key) { <li><span [class]="'dot ' + f.state"><sy-icon [name]="look[f.state][2]" [size]="13" /></span><div class="grow"><div class="row"><b>{{ f.name }}</b><span class="faint">{{ what[f.key] }}</span></div><p>{{ f.text }}</p>
            @if (f.value) { <dl><dt>Type</dt><dd>{{ f.type }}</dd><dt>Name</dt><dd><code>{{ f.host }}</code><button class="btn icon quiet" [attr.aria-label]="'Copy the name of ' + f.name" (click)="ui.copy(f.host)"><sy-icon name="copy" [size]="14" /></button></dd><dt>Value</dt><dd><code>{{ f.value }}</code><button class="btn icon quiet" [attr.aria-label]="'Copy the value of ' + f.name" (click)="ui.copy(f.value)"><sy-icon name="copy" [size]="14" /></button></dd></dl> }
            @if (f.now && f.state !== 'ok') { <p class="faint now">Now there: <code>{{ f.now }}</code></p> }
            @if (f.key === 'dkim' && can) { <div class="how"><span class="faint">Who signs</span><div class="seg"><button type="button" [class.on]="!x.sign" (click)="put(x, { sign: false })">Our mail service</button><button type="button" [class.on]="x.sign" (click)="put(x, { sign: true })">This system</button></div>@if (!x.sign) { <input class="in" #s aria-label="Name of the signature" placeholder="Name (selector), for example s1" [value]="x.service_selector"><button class="btn small" (click)="put(x, { service_selector: s.value })">Save</button> }</div> }</div></li> }</ul>
        <footer class="faint">{{ x.checked_at ? 'Checked ' + day(x.checked_at) + '. We look every day by ourselves.' : 'Not checked yet.' }}</footer></section> }
      @empty { @if (!d['platform_from']) { <div class="panel empty"><sy-icon name="mail" [size]="32" /><h3>No sender yet</h3><p>Add a mail server first. Then we check the domain of its address.</p><a class="btn main" [routerLink]="platform() ? '/platform/mail-server' : '/mail-server'">Mail server</a></div> } }
      @if (d['domains'].length) { <section class="panel pad"><h2>Where do I enter this?</h2><p class="faint">At the company where you bought the domain, on the page “DNS”. Add a new record, choose the type TXT, and copy name and value from here. It can take some minutes, sometimes some hours, until everybody sees it.</p></section> }
    } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.dom{margin-bottom:16px}header small{color:var(--ink-3)}ul{list-style:none;margin:0;padding:0}li{display:flex;gap:14px;padding:15px 18px;border-top:1px solid var(--line)}li p{margin-top:3px;color:var(--ink-2)}.dot{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent)}.dot.bad{background:var(--bad-soft,#fdeaea);color:var(--bad)}.dot.warn{background:var(--warn-soft,#fff3dc);color:var(--warn)}dl{display:grid;grid-template-columns:60px minmax(0,1fr);gap:7px 12px;margin-top:10px;padding:11px 14px;border:1px solid var(--line);border-radius:7px;background:var(--surface-2,transparent);align-items:start}dt{color:var(--ink-3);padding-top:4px}dd{display:flex;gap:6px;align-items:flex-start;min-width:0}code{overflow-wrap:anywhere;padding-top:4px;font-size:12.5px}dd code{flex:1}.now{font-size:13px}.how{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px}.how .in{width:250px}footer{padding:11px 18px;border-top:1px solid var(--line);font-size:13px}.in-{margin:0 18px 14px}h2{font-size:15px}section.pad{display:grid;gap:6px}`,
})
export class MailDomains {
  private api = inject(Api); ui = inject(Ui); platform = input(false); can = this.api.can('settings.edit') || !!this.api.me()?.['super']; d = signal<Row | null>(null); busy = signal(0); look = LOOK; day = when;
  what: Row = { spf: 'Who may send for this domain', dkim: 'The signature under every email', dmarc: 'What happens to forged emails', mx: 'Where answers go', free: '' };
  private base = computed(() => (this.platform() ? '/platform/mail' : '/mail') + '/domains');
  constructor() { queueMicrotask(() => this.api.get(this.base()).then((d) => this.d.set(d)).catch(this.ui.err)); }
  private keep(x: Row) { this.d.update((d) => ({ ...d!, domains: d!['domains'].map((o: Row) => (o['id'] === x['id'] ? x : o)) })); }
  async check(x: Row) { this.busy.set(x['id']); const r = await this.ui.run(this.api.post(`${this.base()}/${x['id']}/check`, {})); this.busy.set(0); if (r) this.keep(r); }
  async put(x: Row, v: Row) { const r = await this.ui.run(this.api.put(`${this.base()}/${x['id']}`, { sign: x['sign'], service_selector: x['service_selector'], ...v }), 'service_selector' in v ? 'Saved.' : undefined); if (r) this.keep(r); }
}

/** Addresses that get nothing: they do not exist, or the person called us spam. */
@Component({
  selector: 'sy-mail-blocked', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Blocked addresses</h1><p>Emails to these addresses came back, or the person marked one as spam. Sending to them again harms your name with every receiver, so we do not.</p></div></div>
    <sy-table res="mail_blocked" live="mail_blocked" start="-blocked_at" /></div>`,
})
export class MailBlocked {}

/** The limits that protect customers from too many messages, and the sender from a bad name. */
@Component({
  selector: 'sy-sending-rules', imports: KIT, changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="page"><div class="head"><div><h1>Sending rules</h1><p>They count for every campaign, broadcast, message series and robo call together.</p></div>@if (d() && can) { <button class="btn main" [disabled]="busy()" (click)="save()">Save</button> }</div>
    @if (d(); as r) { <div class="tiles"><div class="panel"><span>Most messages to one person</span><b class="num">{{ r['most'] | money }}</b><small>in the last {{ r['cap_days'] }} days</small></div><div class="panel"><span>Reached the limit</span><b class="num">{{ r['full_now'] | money }}</b><small>{{ r['cap_n'] ? 'they rest for now' : 'no limit is set' }}</small></div>@if (mails) { <div class="panel"><span>Never open</span><b class="num">{{ r['asleep'] | money }}</b><small>{{ r['sleep_after'] ? 'left out of email campaigns' : 'the rule is off' }}</small></div><div class="panel"><span>Blocked addresses</span><b class="num">{{ r['blocked'] | money }}</b><small><a routerLink="/blocked-addresses">See who</a></small></div> }</div>
      <fieldset [disabled]="!can"><section class="panel pad"><h2>Not too much for one person</h2><p class="faint">Email, SMS, WhatsApp and robo calls count together. Reminders, answers and order messages do not count, they always go out.</p>
        <label class="row chk"><input type="checkbox" name="cap" [ngModel]="r['cap_n'] > 0" (ngModelChange)="r['cap_n'] = $event ? 3 : 0"><b>Limit the messages for each person</b></label>
        @if (r['cap_n'] > 0) { <div class="row line"><span>At most</span><input class="in num" type="number" min="1" max="1000" aria-label="Messages" name="n" [(ngModel)]="r['cap_n']"><span>messages in</span><input class="in num" type="number" min="1" max="90" aria-label="Days" name="days" [(ngModel)]="r['cap_days']"><span>days</span></div><p class="help">A campaign leaves out who reached the limit. A message series waits and goes on later. A campaign with important news can ignore the limit.</p> }</section>
      @if (mails) { <section class="panel pad"><h2>People who never open</h2><p class="faint">Receivers see that nobody opens your emails and put the next ones into the spam folder, for everybody.</p>
        <label class="row chk"><input type="checkbox" name="sl" [ngModel]="r['sleep_after'] > 0" (ngModelChange)="r['sleep_after'] = $event ? 8 : 0"><b>Leave out people who open nothing</b></label>
        @if (r['sleep_after'] > 0) { <div class="row line"><span>After</span><input class="in num" type="number" min="1" max="100" aria-label="Unopened emails" name="s" [(ngModel)]="r['sleep_after']"><span>emails in a row that they did not open</span></div><p class="help">To ask them once whether they are still interested, make a customer group with “Opened an email, not in the last … days” and send a campaign that ignores the limit.</p> }</section>
      <section class="panel pad"><h2>Stop before it does harm</h2><p class="faint">An email campaign pauses by itself and tells you why. Gmail asks for fewer than 0.3% spam reports.</p>
        <div class="row line"><span>When more than</span><input class="in num" type="number" min="0" max="100" step="0.1" aria-label="Returned emails in percent" name="b" [(ngModel)]="r['stop_returned']"><span>% of the addresses do not exist</span></div><div class="row line"><span>When more than</span><input class="in num" type="number" min="0" max="100" step="0.05" aria-label="Spam reports in percent" name="sp" [(ngModel)]="r['stop_spam']"><span>% of the people mark it as spam</span></div>
        <div class="row line"><span>Block an address after</span><input class="in num" type="number" min="1" max="20" aria-label="Full mailbox" name="so" [(ngModel)]="r['soft_tries']"><span>emails that came back for a passing reason, like a full mailbox</span></div></section>
      @if (r['room']; as m) { @if (m['limit']) { <section class="panel pad"><h2>Today</h2><p>{{ m['name'] }} may send <b class="num">{{ m['limit'] | money }}</b> campaign emails in 24 hours, <b class="num">{{ m['used'] | money }}</b> went out.@if (m['warm']) { It starts slowly: tomorrow it is {{ m['next'] | money }}. }</p><p class="help">Change this at the <a routerLink="/mail-server">mail server</a>.</p></section> } } }</fieldset>
    } @else { <div class="skeleton" style="height:360px"></div> }</div>`,
  styles: `.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:16px}.tiles .panel{padding:14px 18px;display:grid;gap:2px}.tiles span{color:var(--ink-2)}.tiles b{font-size:25px;font-weight:640}.tiles small{color:var(--ink-3)}fieldset{border:0;padding:0;margin:0;display:grid;gap:16px;max-width:860px}section{display:grid;gap:11px}h2{font-size:15px}.line{flex-wrap:wrap;gap:10px}.line .in{width:92px}.chk{font-size:14px}`,
})
export class SendingRules {
  private api = inject(Api); private ui = inject(Ui); can = this.api.can('outreach.edit') || this.api.can('meta.edit'); mails = this.api.has('outreach'); d = signal<Row | null>(null); busy = signal(false);
  constructor() { this.load(); }
  load() { this.api.get('/sending-rules').then((d) => this.d.set(d)).catch(this.ui.err); }
  async save() { const r = this.d()!; this.busy.set(true); if (await this.ui.run(this.api.put('/sending-rules', Object.fromEntries(['cap_n', 'cap_days', 'sleep_after', 'stop_returned', 'stop_spam', 'soft_tries'].map((k) => [k, +r[k]]))).then(() => true), 'Saved.')) this.load(); this.busy.set(false); }
}
