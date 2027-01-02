import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api, ApiError } from '../core/api';
import { Ui } from '../core/ui';
import { Row, words } from '../core/util';
import { KIT } from '../kit';
import { MailWays, mailBack } from '../kit/mailways';

const hours = (n: number) => (!n ? '–' : n < 1 ? Math.round(n * 60) + ' min' : n % 24 === 0 && n >= 48 ? n / 24 + ' days' : +n.toFixed(2) + (n === 1 ? ' hour' : ' hours'));
const mins = (n: number) => (n < 120 ? n + ' min' : Math.round(n / 6) / 10 + ' hours');
const BY: Row = { person: 'written by your team', email: 'emails', page: 'the support page', chat: 'chats', call: 'phone calls', flow: 'call flows', ai: 'the AI', automation: 'automations', api: 'other systems' };

/** Lines that are checked from top to bottom, and the buttons that move them. */
class Ordered {
  protected api = inject(Api); ui = inject(Ui); rows = signal<Row[] | null>(null); form = signal<Row | null>(null);
  constructor(protected res: string) { this.load(); }
  async load() { this.rows.set((await this.ui.run(this.api.get('/r/' + this.res + '?size=200')))?.rows ?? []); }
  async swap(i: number, by: number) { const o = [...this.rows()!]; [o[i], o[i + by]] = [o[i + by], o[i]]; await this.ui.run(Promise.all(o.map((x, n) => (x['position'] === n ? 0 : this.api.patch('/r/' + this.res + '/' + x['id'], { position: n }))))); this.load(); }
}
const CARD = `.no{width:24px;height:24px;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:600;font-size:13px}.off .way{opacity:.55}.way{display:flex;gap:18px;padding:14px 16px;flex-wrap:wrap}.way>div{flex:1 1 230px}.way b{font-weight:580}small{color:var(--ink-3);font-size:12.5px;display:block;margin-bottom:4px}.way p{overflow-wrap:anywhere}`;

/** How fast customers get an answer, and what happens when they do not. */
@Component({
  selector: 'sy-answer-times', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Answer times</h1><p>What you promise to customers. The first line that fits a ticket counts, and it says what happens before and after the time is over.</p></div><button class="btn main" (click)="add()"><sy-icon name="plus" [size]="16" />Add answer times</button></div>
    @if (rows(); as l) { <div class="stack">@for (r of l; track r['id']; let i = $index, last = $last) { <section class="panel" [class.off]="!r['enabled']"><header><span class="no num">{{ i + 1 }}</span><h2>{{ r['name'] }}</h2>@if (!r['enabled']) { <span class="tag">Off</span> }<button class="icon" [attr.aria-label]="'Move ' + r['name'] + ' up'" [disabled]="!i" (click)="swap(i, -1)"><sy-icon name="up" [size]="16" /></button><button class="icon" [attr.aria-label]="'Move ' + r['name'] + ' down'" [disabled]="last" (click)="swap(i, 1)"><sy-icon name="down" [size]="16" /></button><button class="btn small" (click)="form.set({ id: r['id'] })">Edit</button></header>
        <div class="way"><div style="flex-grow:2"><table><thead><tr><th>Priority</th><th>First answer</th><th>Next answer</th><th>Solution</th></tr></thead><tbody>@for (t of r['times']; track $index) { <tr><td><b>{{ t.priority ? (t.priority | words) : 'All others' }}</b></td><td class="num">{{ hours(t.first) }}</td><td class="num">{{ hours(t.next) }}</td><td class="num">{{ hours(t.solve) }}</td></tr> }</tbody></table></div>
          <div><small>Which tickets</small><p>{{ r['conds'].length ? 'Those that meet ' + r['conds'].length + (r['conds'].length === 1 ? ' condition' : ' conditions') : 'All' }}</p><small style="margin-top:10px">The clock runs</small><p>{{ r['schedule_id_label'] ? 'In the hours of ' + r['schedule_id_label'] : 'Day and night' }}</p></div>
          <div><small>What happens</small>@for (s of r['steps']; track $index) { <p>{{ step(s) }}</p> } @empty { <p class="faint">Nobody is told.</p> }</div></div></section> }
      @empty { <section class="panel empty"><h3>No answer times yet</h3><p>Say how fast customers get an answer. The list then shows what is due next, and somebody is told before it is too late.</p><button class="btn main" (click)="add()">Add answer times</button></section> }</div> } @else { <div class="skeleton" style="height:220px"></div> }</div>
    @if (form(); as f) { <sy-record res="ticket_targets" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" [hide]="['position']" [width]="720" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: CARD + 'table{max-width:560px}th{text-align:left;color:var(--ink-3);font-weight:500;font-size:12.5px;padding:0 12px 5px 0}td{padding:5px 12px 5px 0;border-top:1px solid var(--line)}',
})
export class AnswerTimes extends Ordered {
  hours = hours; constructor() { super('ticket_targets'); }
  step = (s: Row) => `${s['at'] === 'before' ? mins(s['minutes']) + ' before' : s['minutes'] ? mins(s['minutes']) + ' too late' : 'When it is late'}: ${({ tell_person: 'tell the person', tell_team: 'tell the team', tell_lead: 'tell the lead of the team', tell_user: 'tell somebody', give_user: 'give it to somebody', give_lead: 'give it to the lead of the team', raise: 'raise the priority' } as Row)[s['do']]}`;
  add() { this.form.set({ pre: { position: this.rows()?.length ?? 0, name: this.rows()?.length ? '' : 'Everybody', times: [{ priority: 'urgent', first: 1, next: 2, solve: 8 }, { priority: '', first: 8, next: 8, solve: 48 }], steps: [{ at: 'before', minutes: 30, do: 'tell_person', user_id: null }, { at: 'late', minutes: 0, do: 'tell_lead', user_id: null }] } }); }
}

/** What happens to a new ticket. */
@Component({
  selector: 'sy-ticket-rules', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Ticket rules</h1><p>Each new ticket goes through these rules from top to bottom. A later rule can change what an earlier one said. What a person chose by hand stays.</p></div><button class="btn main" (click)="form.set({ pre: { position: rows()?.length ?? 0 } })"><sy-icon name="plus" [size]="16" />Add rule</button></div>
    @if (rows(); as l) { <div class="stack">@for (r of l; track r['id']; let i = $index, last = $last) { <section class="panel" [class.off]="!r['enabled']"><header><span class="no num">{{ i + 1 }}</span><h2>{{ r['name'] }}</h2>@if (!r['enabled']) { <span class="tag">Off</span> }<button class="icon" [attr.aria-label]="'Move ' + r['name'] + ' up'" [disabled]="!i" (click)="swap(i, -1)"><sy-icon name="up" [size]="16" /></button><button class="icon" [attr.aria-label]="'Move ' + r['name'] + ' down'" [disabled]="last" (click)="swap(i, 1)"><sy-icon name="down" [size]="16" /></button><button class="btn small" (click)="form.set({ id: r['id'] })">Edit</button></header>
        <div class="way"><div><small>When</small>@for (w of when(r); track w) { <p>{{ w }}</p> }</div><div><small>Then</small>@for (w of then(r); track w[0]) { <p>{{ w[0] }} <b>{{ w[1] }}</b></p> } @empty { <p class="faint">Nothing yet.</p> }@if (r['last']) { <p class="muted">No other rule after this one</p> }</div></div></section> }
      @empty { <section class="panel empty"><h3>No rule yet</h3><p>For example: a ticket with the word “invoice” goes to the team for billing, and customers with the tag “vip” are always urgent.</p><button class="btn main" (click)="form.set({ pre: {} })">Add rule</button></section> }</div> } @else { <div class="skeleton" style="height:220px"></div> }</div>
    @if (form(); as f) { <sy-record res="ticket_rules" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" [hide]="['position']" [width]="620" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: CARD,
})
export class TicketRules extends Ordered {
  constructor() { super('ticket_rules'); }
  when = (r: Row) => { const l = [r['sources'].length ? 'It came from ' + r['sources'].map((s: string) => BY[s]).join(' or ') : '', r['words'].length ? 'It says ' + r['words'].map((w: string) => '“' + w + '”').join(' or ') : '', r['conds'].length ? `It meets ${r['conds'].length} more ${r['conds'].length === 1 ? 'condition' : 'conditions'}` : ''].filter(Boolean); return l.length ? l : ['Every new ticket']; };
  then = (r: Row) => [['Category', r['kind_id_label']], ['Team', r['team_id_label']], ['Person', r['assignee_id_label']], ['Priority', r['priority'] && words(r['priority'])], ['Tags', r['tags'].join(', ')]].filter((x) => x[1]) as string[][];
}

/** Who works on tickets. */
@Component({
  selector: 'sy-ticket-teams', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Support teams</h1><p>Who takes care of which tickets, and how new ones are shared out.</p></div><button class="btn main" (click)="form.set({})"><sy-icon name="plus" [size]="16" />Add team</button></div>
    @if (rows(); as l) { <div class="g">@for (t of l; track t['id']) { <section class="panel"><header><h2>{{ t['name'] }}</h2><button class="btn small" (click)="form.set({ id: t['id'] })">Edit</button></header><div class="pad stack"><div class="two"><div><b class="num">{{ t['open'] }}</b><small>not solved yet</small></div><div [class.hot]="t['nobody']"><b class="num">{{ t['nobody'] }}</b><small>nobody has them</small></div></div>
          <p class="muted">{{ how[t['how']] }}{{ t['how'] !== 'none' && t['present'] ? ', only who has the panel open' : '' }}{{ t['how'] !== 'none' && t['max_open'] ? ', at most ' + t['max_open'] + ' for each person' : '' }}.</p><div class="row wrap" style="gap:6px">@for (n of t['names']; track n) { <span class="tag" [class.accent]="n === t['lead_id_label']">{{ n }}{{ n === t['lead_id_label'] ? ', lead' : '' }}</span> }@if (t['lead_id_label'] && !t['names'].includes(t['lead_id_label'])) { <span class="tag accent">{{ t['lead_id_label'] }}, lead</span> }</div></div></section> }
      @empty { <section class="panel empty"><h3>No team yet</h3><p>Without a team, every new ticket waits until somebody takes it.</p><button class="btn main" (click)="form.set({})">Add team</button></section> }</div> } @else { <div class="skeleton" style="height:220px"></div> }</div>
    @if (form(); as f) { <sy-record res="ticket_teams" [id]="f['id'] ?? null" [width]="560" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}.g .empty{grid-column:1/-1}.two{display:grid;grid-template-columns:1fr 1fr}.two b{font-size:24px;font-weight:640;display:block;line-height:1.2}.hot b{color:var(--ring)}small{color:var(--ink-3)}@media(max-width:420px){.g{grid-template-columns:1fr}}',
})
export class TicketTeams extends Ordered { constructor() { super('ticket_teams'); } how: Row = { none: 'New tickets wait until somebody takes them', turns: 'New tickets go to one person after the other', free: 'New tickets go to the person with the fewest' }; }

/** The addresses that customers write to. */
@Component({
  selector: 'sy-ticket-boxes', imports: [...KIT, MailWays], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Support mailboxes</h1><p>Emails to these addresses become tickets, and the answers go back to the customer from there.</p></div><button class="btn main" (click)="form.set({})"><sy-icon name="plus" [size]="16" />Add mailbox</button></div><sy-mail-ways for="box" />
    @if (rows(); as l) { <div class="g">@for (b of l; track b['id']) { <section class="panel"><header><h2>{{ b['name'] }}</h2>@if (!b['enabled']) { <span class="tag">Off</span> } @else if (b['last_error']) { <span class="tag bad">Problem</span> } @else if (b['how'] === 'imap' && !b['looked_at']) { <span class="tag ring">Connecting</span> } @else { <span class="tag free">Ready</span> }</header>
          <div class="pad stack"><div><b class="cut ad">{{ b['address'] }}</b><p class="muted">{{ b['how'] === 'imap' ? (b['way'] ? 'Connected with ' + b['way'] : 'Read from ' + b['host']) : 'Your mail service forwards the emails' }}</p></div>@if (b['last_error'] && b['enabled']) { <p class="note bad">{{ b['last_error'] }}</p> }
            @if (b['how'] === 'forward') { <div><span class="label">Let your mail service send every email here</span><div class="copy"><code>{{ hook(b) }}</code><button class="btn small" (click)="ui.copy(hook(b))">Copy</button></div><p class="help">As a webhook with the whole email (MIME), for example from Mailgun, Postmark or SendGrid.</p></div> }
            <p class="muted"><b class="num">{{ b['month'] }}</b> {{ b['month'] === 1 ? 'ticket' : 'tickets' }} in 30 days{{ b['last_mail_at'] ? ', the last email' : '' }} {{ b['last_mail_at'] | ago }}</p></div>
          <footer>@if (b['how'] === 'imap') { <button class="btn small" [disabled]="busy() === b['id']" (click)="test(b)">{{ busy() === b['id'] ? 'Testing' : 'Test it' }}</button> }<span class="grow"></span><button class="btn small" (click)="form.set({ id: b['id'] })">Edit</button></footer></section> }
      @empty { <section class="panel empty"><h3>No mailbox yet</h3><p>Connect the address that your customers write to, for example help&#64;your-company.com. From then on every new email is a ticket. Old emails stay where they are.</p><button class="btn main" (click)="form.set({})">Add mailbox</button></section> }</div> } @else { <div class="skeleton" style="height:220px"></div> }</div>
    @if (form(); as f) { <sy-record res="ticket_boxes" [id]="f['id'] ?? null" [width]="560" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px}.g .empty{grid-column:1/-1}.ad{display:block;font-size:16px;font-weight:600}footer{display:flex;gap:8px;padding:10px 14px;border-top:1px solid var(--line)}@media(max-width:420px){.g{grid-template-columns:1fr}}',
})
export class TicketBoxes extends Ordered {
  busy = signal(0); hook = (b: Row) => location.origin + '/hooks/mail/' + b['token']; constructor() { super('ticket_boxes'); mailBack(this.ui, '/support-mailboxes'); }
  async test(b: Row) { this.busy.set(b['id']); await this.ui.run(this.api.post(`/ticket-boxes/${b['id']}/test`), 'The mailbox answers. New emails become tickets.'); this.busy.set(0); this.load(); }
}

/** One set of choices for all tickets of the company. The page and the settings are two sidebar entries over the same record. */
class Setup {
  api = inject(Api); ui = inject(Ui); v = signal<Row | null>(null); std = signal<Row>({}); boxes = signal<Row[]>([]); bad = signal<ApiError | null>(null); busy = signal(false); dirty = signal(false);
  constructor() { this.api.get('/ticket-setup').then((r) => { this.v.set(r.setup); this.std.set(r.standard); }, this.ui.err); this.api.get('/r/ticket_boxes?size=200').then((r) => this.boxes.set(r.rows), () => 0); }
  put(k: string, x: any) { this.v.update((v) => ({ ...v!, [k]: x })); this.dirty.set(true); if (this.bad()?.field === k) this.bad.set(null); }
  async save() { this.busy.set(true); try { this.v.set(await this.api.put('/ticket-setup', this.v()!)); this.dirty.set(false); this.bad.set(null); this.ui.say('Saved.'); } catch (e) { if (e instanceof ApiError) this.bad.set(e); else this.ui.err(e); } this.busy.set(false); }
}

@Component({
  selector: 'sy-ticket-setup', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Ticket settings</h1><p>Which emails customers get, and what happens after an answer.</p></div><button class="btn main" [disabled]="!dirty() || busy()" (click)="save()">Save</button></div>
    @if (v(); as v) { @if (bad(); as b) { <p class="note bad" role="alert" style="margin-bottom:14px">{{ b.message }}</p> } <div class="g">
      <section class="panel pad stack"><h2>Answers</h2><label class="field"><span>Who writes to the customer</span><select class="in" [ngModel]="v['sender']" (ngModelChange)="put('sender', $event)"><option value="person">The person who answers, with the company behind the name</option><option value="company">Only the company</option></select></label>
        <label class="field"><span>Tickets without a mailbox of their own answer from</span><select class="in" [ngModel]="v['box_id']" (ngModelChange)="put('box_id', $event)"><option [ngValue]="null">The first mailbox</option>@for (b of boxes(); track b['id']) { <option [ngValue]="b['id']">{{ b['address'] }}</option> }</select></label>
        <label class="field"><span>After an answer the ticket</span><select class="in" [ngModel]="v['after_answer']" (ngModelChange)="put('after_answer', $event)"><option value="waiting">waits for the customer</option><option value="open">stays open</option><option value="resolved">is solved</option></select><p class="help">Whoever writes the answer can choose something else.</p></label>
        <label class="row"><input type="checkbox" [ngModel]="v['above']" (ngModelChange)="put('above', $event)"><span>Put a line above our emails that asks customers to answer above it</span></label>
        <label class="field"><span>Before the number</span><input class="in short" maxlength="8" [ngModel]="v['prefix']" (ngModelChange)="put('prefix', $event)"><p class="help">Tickets are called {{ v['prefix'] }}118. Letters, # and - are allowed.</p></label></section>
      <section class="panel pad stack"><h2>When a ticket is new</h2><label class="row"><input type="checkbox" [ngModel]="v['confirm']" (ngModelChange)="put('confirm', $event)"><span>Tell the customer at once that their message arrived</span></label>
        @if (v['confirm']) { <label class="field"><span>Text</span><textarea class="in" rows="6" [placeholder]="std()['confirm_text']" [ngModel]="v['confirm_text']" (ngModelChange)="put('confirm_text', $event)"></textarea><p class="help">Empty: the text that you see in grey. You can use {{ fills }}.</p></label> }</section>
      <section class="panel pad stack"><h2>When it is solved</h2><label class="row"><input type="checkbox" [ngModel]="v['solved']" (ngModelChange)="put('solved', $event)"><span>Tell the customer</span></label>
        @if (v['solved']) { <label class="field"><span>Text</span><textarea class="in" rows="5" [placeholder]="std()['solved_text']" [ngModel]="v['solved_text']" (ngModelChange)="put('solved_text', $event)"></textarea></label> }
        <label class="row"><input type="checkbox" [ngModel]="v['rate']" (ngModelChange)="put('rate', $event)"><span>Ask how we did, from 1 to 5</span></label>@if (v['rate']) { <label class="field"><span>Question</span><input class="in" maxlength="300" [placeholder]="std()['rate_text']" [ngModel]="v['rate_text']" (ngModelChange)="put('rate_text', $event)"></label> }
        <label class="field"><span>An answer opens the ticket again for</span><div class="row"><input class="in short" type="number" min="0" max="365" [ngModel]="v['reopen_days']" (ngModelChange)="put('reopen_days', +$event)"><span>days</span></div><p class="help">Later answers become a new ticket that follows the old one.</p></label></section>
      <section class="panel pad stack"><h2>When a customer does not answer</h2><label class="field"><span>Remind them after</span><div class="row"><input class="in short" type="number" min="0" max="365" [ngModel]="v['remind_days']" (ngModelChange)="put('remind_days', +$event)"><span>days (0: never)</span></div></label>
        @if (v['remind_days']) { <label class="field"><span>Reminder</span><textarea class="in" rows="5" [placeholder]="std()['remind_text']" [ngModel]="v['remind_text']" (ngModelChange)="put('remind_text', $event)"></textarea></label> }
        <label class="field"><span>End the ticket after</span><div class="row"><input class="in short" type="number" min="0" max="365" [ngModel]="v['close_days']" (ngModelChange)="put('close_days', +$event)"><span>days (0: never)</span></div></label></section>
      <section class="panel pad stack"><h2>Time spent</h2><label class="row"><input type="checkbox" [ngModel]="v['time_on']" (ngModelChange)="put('time_on', $event)"><span>People write down how long they worked on a ticket</span></label>
        @if (v['time_on']) { <label class="row"><input type="checkbox" [ngModel]="v['time_need']" (ngModelChange)="put('time_need', $event)"><span>A ticket can only be solved when some time is written down</span></label>
          <label class="row"><input type="checkbox" [ngModel]="v['time_bill']" (ngModelChange)="put('time_bill', $event)"><span>Customers pay for the time, unless somebody says otherwise</span></label>
          <label class="field"><span>Price of one hour</span><input class="in short" type="number" min="0" step="0.01" [ngModel]="v['hour_price']" (ngModelChange)="put('hour_price', +$event)"><p class="help">Used when you make an invoice from the time of a ticket.</p></label> }</section></div> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: '.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px;align-items:start}.short{width:110px}textarea{line-height:1.5}',
})
export class TicketSetup extends Setup { fills = '{{first_name}}, {{number}}, {{subject}} and {{company}}'; }

@Component({
  selector: 'sy-ticket-page', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Support page</h1><p>A page on which customers write to you, without an account. Each message becomes a ticket, and they can follow it with their own link.</p></div><button class="btn main" [disabled]="!dirty() || busy()" (click)="save()">Save</button></div>
    @if (v(); as v) { @if (bad(); as b) { <p class="note bad" role="alert" style="margin-bottom:14px">{{ b.message }}</p> } <div class="g"><section class="panel pad stack"><h2>What it says</h2>
        <label class="row"><input type="checkbox" [ngModel]="v['page']" (ngModelChange)="put('page', $event)"><span>The page is open for customers</span></label>
        <label class="field"><span>Title</span><input class="in" maxlength="200" placeholder="Contact our support" [ngModel]="v['page_title']" (ngModelChange)="put('page_title', $event)"></label>
        <label class="field"><span>Words above the form</span><textarea class="in" rows="3" [ngModel]="v['page_intro']" (ngModelChange)="put('page_intro', $event)"></textarea></label>
        <label class="field"><span>Words after sending</span><textarea class="in" rows="3" placeholder="We answer by email. You can also come back to this page." [ngModel]="v['page_thanks']" (ngModelChange)="put('page_thanks', $event)"></textarea></label>
        <label class="row"><input type="checkbox" [ngModel]="v['page_phone']" (ngModelChange)="put('page_phone', $event)"><span>Ask for a phone number</span></label><label class="row"><input type="checkbox" [ngModel]="v['page_files']" (ngModelChange)="put('page_files', $event)"><span>Customers can add files</span></label>
        <p class="help">The page shows the <a routerLink="/ticket-categories">categories</a> that customers may choose.</p></section>
      <section class="panel pad stack"><h2>Your link</h2>@if (v['page'] && !dirty()) { <div class="copy"><code>{{ url(v) }}</code><button class="btn small" (click)="ui.copy(url(v))">Copy</button><a class="btn small" [href]="url(v)" target="_blank" rel="noopener">Open</a></div><h3>Put it on your website</h3><p class="muted">Paste this where the form should appear.</p><pre>{{ frame(v) }}</pre><div><button class="btn small" (click)="ui.copy(frame(v))"><sy-icon name="copy" [size]="15" />Copy the code</button></div> } @else { <p class="muted">{{ v['page'] ? 'Save first, then your link appears here.' : 'Open the page for customers, then your link appears here.' }}</p> }</section></div> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: '.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px;align-items:start}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--sunk);padding:12px;border-radius:8px;font-size:13px;margin:0}',
})
export class TicketPage extends Setup { url = (v: Row) => location.origin + '/support/' + v['page_code']; frame = (v: Row) => `<iframe src="${this.url(v)}" title="Support" style="width:100%;height:900px;border:0"></iframe>`; }
