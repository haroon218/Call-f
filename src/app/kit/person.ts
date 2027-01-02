import { VideoStart } from './videokit';
import { WebWho } from './webwho';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row, day, money, span, tone, words } from '../core/util';
import { Drawer, Player } from './basic';
import { CallSteps } from './callsteps';
import { Web } from './web';
import { Consent } from './consent';
import { CouponBox } from './coupon';
import { Meeting, Slots } from './meeting';
import { PointsBox } from './pointsbox';
import { QuoteBox } from './quotebox';
import { PaperBox } from './paperbox';
import { BillBox } from './billbox';
import { RewardBox } from './rewardbox';
import { Record_ } from './record';
import { NewTicket } from './newticket';
import { SmsWrite } from './smswrite';
import { Write } from './write';

/** One call with its path, recordings, notes and score. */
@Component({
  selector: 'sy-call-detail', imports: [NewTicket, WebWho, CallSteps, Drawer, Icon, Player, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sy-drawer [title]="'Call ' + id()" [width]="620" (close)="close()()">
      @if (d(); as d) { @let c = d['call'];
        <div class="stack">
          <div class="row"><span class="face"><sy-icon [name]="c.direction === 'inbound' ? 'in' : 'outgoing'" [size]="16" /></span><div class="grow"><b>@if (c.contact_id) { <a [routerLink]="['/contacts', c.contact_id]" (click)="close()()">{{ c.contact }}</a> } @else { {{ c.contact || ((c.direction === 'inbound' ? c.from_number : c.to_number) | nr) }} }</b><small>{{ c.from_number | nr }} {{ c.via === 'web' ? 'over the website' : 'to ' + c.to_number + (c.via === 'whatsapp' ? ', on WhatsApp' : '') }}</small></div><span [class]="'tag ' + (c.result | tone)">{{ c.result | words }}</span></div>
          <dl><div><dt>Started</dt><dd>{{ c.started_at | when }}</dd></div><div><dt>Waited</dt><dd>{{ c.wait_seconds | span }}</dd></div><div><dt>Talked</dt><dd>{{ c.talk_seconds | span }}</dd></div><div><dt>On hold</dt><dd>{{ c.hold_seconds | span }}</dd></div><div><dt>Agent</dt><dd>{{ c.agent || 'Nobody' }}</dd></div><div><dt>Queue</dt><dd>{{ c.queue || 'None' }}</dd></div><div><dt>Outcome</dt><dd>{{ c.disposition || 'Not set' }}</dd></div><div><dt>Hung up by</dt><dd>{{ c.hangup_by | words }}</dd></div></dl>
          @for (r of d['recordings']; track r.id) { <div class="panel rec"><span class="faint">{{ r.kind === 'voicemail' ? 'Voicemail' : r.kind === 'address' ? 'The address' : 'Recording' }}</span><sy-player [path]="'/recordings/' + r.id + '/audio'" [gaps]="r['gaps'] ?? []" [seconds]="r.seconds" [file]="'call-' + id() + '-' + r.id + '.wav'" />@if (api.can('recordings.delete')) { <button class="btn small quiet keep" [attr.aria-pressed]="!!r.keep" [title]="r.keep ? 'This recording is never deleted by the rules for old recordings' : 'Do not delete this recording when it gets old'" (click)="keep(r)"><sy-icon [name]="r.keep ? 'check' : 'bookmark'" [size]="14" />{{ r.keep ? 'Kept for ever' : 'Keep for ever' }}</button> }</div> }
          @if (c.rating) { <p class="row"><b class="num big" [class.low]="c.rating * 2 <= c.rating_of">{{ c.rating }} of {{ c.rating_of }}</b><span class="muted">The caller rated this call.</span></p> }
          @if (d['web']; as w) { <sy-web-who [w]="w" [call]="id()" [contact]="c.contact_id" (linked)="load(id())" /> }
          @if (c.notes) { <p class="note">{{ c.notes }}</p> }
          @if (c.summary) { <section class="panel pad sumup"><div class="row"><h2 class="grow">Summary</h2>@if (c.mood && c.mood !== 'neutral') { <span [class]="'tag ' + (c.mood | tone)">{{ c.mood | words }} customer</span> }</div><p>{{ c.summary }}</p></section> }
          @if (d['reviews'].length) { <section class="panel"><header><h2>Quality score</h2></header>@for (r of d['reviews']; track r.id) { <div class="pad row"><b class="num big" [class.low]="r.score < r.target">{{ r.score | money }}%</b><span class="muted">{{ r.form }}{{ r.reviewer ? ', ' + r.reviewer : ', from the AI' }}</span></div> }</section> }
          <sy-call-steps [events]="d['events']" [log]="d['cel']" />
        </div>
      } @else { <div class="skeleton" style="height:300px"></div> }
      <ng-container foot>@if (d(); as d) { @if (api.can('tickets.edit')) { <button class="btn" (click)="ticket.set(true)"><sy-icon name="ticket" [size]="16" />Ticket</button> }<a class="btn" [routerLink]="['/calls', id()]" (click)="close()()"><sy-icon name="file" [size]="16" />Open the call</a>@if (desk.usesPhone()) { <button class="btn main" (click)="desk.again(d['call']); close()()"><sy-icon name="phone" [size]="16" />Call back</button> } }</ng-container>
    </sy-drawer>
    @if (ticket() && d(); as d) { <sy-new-ticket [contact]="d['call'].contact_id ? { id: d['call'].contact_id, name: d['call'].contact } : null" [from]="{ call_id: id() }" (close)="ticket.set(false)" (made)="close()(); router.navigate(['/tickets', $event])" /> }`,
  styles: `small{display:block;color:var(--ink-2)}dl{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}dt{font-size:12.5px;color:var(--ink-3)}dd{font-weight:560}.rec{padding:8px 14px}.keep{margin:0 0 2px -8px}.sumup h2{font-size:15px}.sumup p{margin-top:6px;line-height:1.5}.big{font-size:20px}.low{color:var(--bad)}@media(max-width:600px){dl{grid-template-columns:1fr 1fr}}`,
})
export class CallDetail {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui);
  id = input.required<number>(); close = input.required<() => void>(); ticket = signal(false); router = inject(Router);
  d = signal<Row | null>(null);
  constructor() { effect(() => { const id = this.id(); untracked(() => this.load(id)); }); }
  async keep(r: Row) { if (await this.ui.run(this.api.post(`/recordings/${r['id']}/keep`, { keep: !r['keep'] }).then(() => true), r['keep'] ? 'The normal rules count again.' : 'This recording stays.')) this.load(this.id()); }
  async load(id: number) { try { this.d.set(await this.api.get('/calls/' + id)); } catch (e) { this.ui.err(e); this.close()(); } }
}

/** Own fields and other extra values of a record, ready to read. */
export function ownFacts(api: Api, res: string, c: Row): string[][] {
  const own = api.own(res), v = { ...(c['custom'] ?? {}) }, say = (x: any) => (x === true ? 'Yes' : x === false ? 'No' : Array.isArray(x) ? x.join(', ') : typeof x === 'object' && x ? JSON.stringify(x) : String(x ?? ''));
  const l = own.map((f) => { const k = f.name.slice(7), x = v[k]; delete v[k]; return [f.label, x == null ? '' : f.kind === 'date' ? day(x) : f.kind === 'num' ? money(x) : say(x)]; });
  return [...l, ...Object.entries(v).map(([k, x]) => [words(k), say(x)])];
}

const ICON: Row = { call: 'phone', note: 'edit', ticket: 'ticket', deal: 'columns', task: 'check', order: 'bag', message: 'chat', email: 'mail', sms: 'chat', meeting: 'calendar', survey: 'star', event: 'calendar', reward: 'coins', quote: 'file', document: 'clipboard', invoice: 'file', callback: 'callback', chat_order: 'bag', payment: 'card', parcel: 'truck', case: 'alert', return: 'undo', form: 'form', lead: 'target', purchase: 'bag', campaign: 'send', coupon: 'tag', review: 'star', consent: 'shield', video: 'video', fax: 'printer' };
const KINDS: Row = { fax: 'Faxes', video: 'Video', sms: 'Texts', chat_order: 'Chat orders', lead: 'From ads', campaign: 'Marketing', consent: 'Consent', reward: 'Rewards', purchase: 'Website purchases', case: 'Delivery problems' };

/** Everything about one contact. Used on the contact page and beside a live call. */
@Component({
  selector: 'sy-person', imports: [VideoStart, Drawer, Icon, Meeting, RouterLink, FormsModule, Record_, CallDetail, Slots, SmsWrite, Write, NewTicket, CouponBox, Consent, QuoteBox, PaperBox, BillBox, PointsBox, RewardBox, Web, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (d(); as d) { @let c = d['contact'];
      <div class="panel top" [class.slim]="compact()">
        <span class="face big">{{ c.name | initials }}</span>
        <div class="grow"><h1>@if (compact()) { <a [routerLink]="['/contacts', c.id]">{{ c.name }}</a> } @else { {{ c.name }} }</h1><p class="muted">@if (c.org_id && api.has('organizations')) { {{ c.job_title }}{{ c.job_title ? ', ' : '' }}<a [routerLink]="['/companies', c.org_id]">{{ c.organization }}</a>{{ c.city ? ', ' + c.city : '' }} } @else { {{ sub(c) || 'No company or city yet' }} }</p>
          <div class="row wrap chips"><select class="in st" aria-label="Stage" [ngModel]="c.status" (ngModelChange)="patch({ status: $event })" [disabled]="!edit">@for (s of stages; track s) { <option [value]="s">{{ s | words }}</option> }</select><span class="tag accent">{{ c.score }} {{ c.score === 1 ? "point" : "points" }}</span>@for (t of c.tags; track t) { <span class="tag">{{ t }}</span> }@for (o of others(); track o['url']) { @if (o['url']) { <a class="tag" [href]="o['url']" target="_blank" rel="noopener noreferrer">Open in {{ o['name'] }}</a> } @else { <span class="tag">In {{ o['name'] }}</span> } }</div></div>
        <div class="acts">@if (desk.usesPhone() && c.phone) { <button class="btn main" (click)="desk.dial(c.phone)"><sy-icon name="phone" [size]="16" />Call</button> }@if (writes && c.email) { <button class="btn" (click)="write.set(true)"><sy-icon name="mail" [size]="16" />Email</button> }@if (texts && c.phone) { <button class="btn" (click)="sms.set(true)"><sy-icon name="chat" [size]="16" />Text</button> }<sy-video-start [contact]="c.id" [name]="c.name" [phone]="c.phone || ''" [email]="c.email || ''" (done)="load()" />@if (faxes && c.fax) { <a class="btn" routerLink="/new-fax" [queryParams]="{ contact: c.id }"><sy-icon name="printer" [size]="16" />Fax</a> }@if (edit) { <button class="btn" (click)="form.set({ res: 'contacts', id: c.id })"><sy-icon name="edit" [size]="16" />Edit</button> }<ng-content /></div>
      </div>
      <div class="cols">
        <section class="panel">
          <header><h2>History</h2><div class="seg">@for (t of kinds(); track t) { <button [class.on]="kind() === t" (click)="show(t)">{{ kindName(t) }}</button> }</div></header>
          @if (edit) { <form class="add" (ngSubmit)="note()"><textarea class="in" rows="2" name="n" placeholder="Write a note" aria-label="Write a note" [ngModel]="text()" (ngModelChange)="text.set($event)"></textarea>@if (text().trim()) { <button class="btn main small">Add note</button> }</form> }
          <ul>@for (i of items(); track i['type'] + i['id']) {
            <li [class.go]="open(i)" (click)="open(i) && go(i)"><span class="ic" [attr.data-t]="i['type']"><sy-icon [name]="icon[i['type']]" [size]="15" /></span><div class="grow"><p><b>{{ head(i) }}</b>@if (state(i); as s) { <span [class]="'tag ' + tone(s)">{{ s | words }}</span> }</p>@if (i['text'] && i['type'] !== 'meeting' && i['type'] !== 'event' && i['type'] !== 'deal' && i['type'] !== 'order' && i['type'] !== 'task' && i['type'] !== 'ticket') { <p class="tx" [class.cl]="i['type'] === 'email'">{{ i['text'] }}</p> }<small>{{ i['type'] === 'meeting' ? (i['at'] | when) : (i['at'] | ago) }}@if (i['by']) {, {{ i['by'] }}}</small></div></li>
          } @empty { <li class="faint">Nothing yet. Calls, messages and orders appear here by themselves.</li> }</ul>
          @if (more()) { <p class="mo"><button class="btn small" [disabled]="busy()" (click)="next()">Show older entries</button></p> }
        </section>
        <aside class="stack">
          <section class="panel pad"><h2>Details</h2><dl>@for (f of facts(c); track f[0]) { <dt>{{ f[0] }}</dt><dd>{{ f[1] }}</dd> }</dl></section>
          <sy-points-box [contact]="c.id" [stamp]="stamp()" />
          <sy-reward-box [contact]="c.id" [stamp]="stamp()" />
          <sy-consent [id]="c.id" (changed)="load()" />
          <sy-coupon-box [contact]="c.id" />
          @if (crm) { <sy-quote-box [contact]="c.id" /><sy-paper-box [contact]="c.id" /><sy-bill-box [contact]="c.id" /> }
          <sy-web [contact]="c.id" />
          @if (edit) { <section class="panel pad"><h2>Add next step</h2><div class="next"><button class="btn small" (click)="form.set({ res: 'tasks', pre: { contact_id: c.id, title: 'Call ' + c.name, kind: 'call' } })"><sy-icon name="check" [size]="15" />Task</button>@if (crm) { <button class="btn small" (click)="meet(c)"><sy-icon name="calendar" [size]="15" />Meeting</button><button class="btn small" (click)="slots.set(true)"><sy-icon name="clock" [size]="15" />Free time</button> }@if (api.can('deals.edit')) { <button class="btn small" (click)="form.set({ res: 'deals', pre: { contact_id: c.id, title: c.name, ...(c.org_id ? { org_id: c.org_id, org_id_label: c.organization } : {}) } })"><sy-icon name="columns" [size]="15" />Deal</button><a class="btn small" routerLink="/quotes/new" [queryParams]="{ contact: c.id }"><sy-icon name="file" [size]="15" />Quote</a> }@if (api.can('tickets.edit')) { <button class="btn small" (click)="ticket.set(true)"><sy-icon name="ticket" [size]="15" />Ticket</button> }</div></section> }
        </aside>
      </div>
      @if (ticket()) { <sy-new-ticket [contact]="c" [from]="from()" (close)="ticket.set(false)" (made)="load()" /> }@if (form(); as f) { <sy-record [res]="f['res']" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" (close)="form.set(null)" (saved)="$event['deleted'] && f['res'] === 'contacts' ? router.navigateByUrl('/contacts') : load()" /> }
      @if (write()) { <sy-write [to]="c" (close)="write.set(false); $event && load()" /> }@if (sms()) { <sy-sms-write [contact]="c.id" [name]="c.name" (close)="sms.set(false)" (sent)="load()" /> }@if (slots()) { <sy-slots [contact]="c.id" (close)="slots.set(false)" (booked)="load()" /> }@if (meeting(); as k) { <sy-meeting [id]="k" (close)="meeting.set(null)" (changed)="load()" /> }
      @if (mail(); as m) { <sy-drawer [title]="m['subject']" [width]="620" (close)="mail.set(null)"><div class="stack"><p class="muted">{{ m['by'] || 'Sent by itself' }} to {{ m['to_email'] }}{{ m['cc']?.length ? ', copy to ' + m['cc'].join(', ') : '' }}, {{ (m['sent_at'] || m['next_attempt_at'] || m['created_at']) | when }}</p>@if (m['error']) { <p class="note bad">{{ m['error'] }}</p> }<pre class="panel pad">{{ m['body'] }}</pre>@if (m['files']?.length) { <div class="row wrap">@for (f of m['files']; track $index) { <span class="tag"><sy-icon name="clip" [size]="12" />{{ f }}</span> }</div> }</div><ng-container foot>@if (m['status'] === 'pending' && !m['attempts'] && edit) { <button class="btn danger" (click)="unsend(m)">Do not send it</button> }<button class="btn" (click)="mail.set(null)">Close</button></ng-container></sy-drawer> }
      @if (callId(); as k) { <sy-call-detail [id]="k" [close]="shut" /> }
    } @else { <div class="skeleton" style="height:110px"></div> }`,
  styles: `.seg{overflow-x:auto;max-width:100%;scrollbar-width:none}.seg button{flex:none}.top.slim{flex-wrap:wrap}.top.slim .acts{flex-basis:100%}.top.slim .acts .btn{flex:1 0 auto}.top.slim .st{width:auto;min-width:110px}
    li p.cl{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.55}[data-t=meeting]{background:var(--accent-soft);color:var(--accent)}[data-t=sms]{background:var(--free-bg);color:var(--free)}[data-t=email]{background:var(--busy-bg);color:var(--busy)}
    :host{display:grid;gap:14px}.top{display:flex;gap:16px;padding:18px;align-items:flex-start;flex-wrap:wrap}.big{width:54px;height:54px;font-size:18px}h1{font-size:21px}h1 a{color:inherit}.chips{margin-top:9px;gap:6px}.st{width:auto;height:28px;padding:0 6px;font-size:13px;font-weight:560}.acts{display:flex;gap:7px;flex-wrap:wrap}
    .cols{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:14px;align-items:start}ul{padding:6px 16px}li{display:flex;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li.go{cursor:pointer}li.go:hover b{color:var(--accent)}li p{display:flex;gap:8px;align-items:center;flex-wrap:wrap}b{font-weight:580}.tx{white-space:pre-wrap;color:var(--ink-2);overflow-wrap:anywhere}small{color:var(--ink-3);font-size:12.500px}
    .ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);color:var(--ink-2);flex:none}[data-t=call]{background:var(--busy-bg);color:var(--busy)}[data-t=order]{background:var(--ring-bg);color:var(--ring)}[data-t=message]{background:var(--free-bg);color:var(--free)}[data-t=deal]{background:var(--accent-soft);color:var(--accent)}[data-t=ticket]{background:var(--wrap-bg);color:var(--wrap)}[data-t=quote],[data-t=payment]{background:var(--accent-soft);color:var(--accent)}[data-t=chat_order],[data-t=purchase]{background:var(--ring-bg);color:var(--ring)}.mo{padding:0 16px 14px}
    .add{padding:14px 16px 4px;display:grid;gap:8px;justify-items:end}.add textarea{min-height:44px}dl{display:grid;gap:1px;margin-top:8px}dt{color:var(--ink-3);font-size:12.500px;margin-top:7px}dd{overflow-wrap:anywhere}.next{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}header{flex-wrap:wrap}@container (max-width:680px){.cols{grid-template-columns:1fr}}@media(max-width:900px){.cols{grid-template-columns:1fr}}@media(max-width:600px){.top>.grow{flex:1 1 200px}.acts{flex:1 0 100%}.acts .btn{flex:1 0 auto}}`,
})
export class Person {
  api = inject(Api); desk = inject(Desk); router = inject(Router); private ui = inject(Ui);
  id = input.required<number>(); compact = input(false); /** The chat or the call that is going on now. */ from = input<Row | null>(null);
  stamp = signal(0); others = signal<Row[]>([]); d = signal<Row | null>(null); kind = signal(''); text = signal(''); form = signal<Row | null>(null); ticket = signal(false); callId = signal<number | null>(null);
  crm = !!this.api.def('meetings'); writes = this.api.can('contacts.edit') && !!this.api.def('email_texts'); write = signal(false); texts = this.api.can('contacts.edit') && this.api.mod('outreach'); faxes = this.api.can('fax.send') && this.api.has('fax_lines'); sms = signal(false); mail = signal<Row | null>(null); slots = signal(false); meeting = signal<number | null>(null); day = day;
  meet(c: Row) { const t = Math.ceil((Date.now() + 36e5) / 18e5) * 18e5; this.form.set({ res: 'meetings', pre: { title: c['name'], contact_id: c['id'], contact_id_label: c['name'], user_id: this.api.me()?.['id'], starts_at: new Date(t).toISOString(), ends_at: new Date(t + 18e5).toISOString() } }); }
  async unsend(m: Row) { if (await this.ui.run(this.api.del('/email/' + m['id']).then(() => true), 'It will not be sent.')) { this.mail.set(null); this.load(); } }
  icon = ICON; tone = tone; edit = this.api.can('contacts.edit'); stages = ['new', 'contacted', 'qualified', 'customer', 'lost'];
  private count = computed<Row>(() => Object.fromEntries((this.d()?.['kinds'] ?? []).map((k: Row) => [k['type'], k['n']]))); busy = signal(false);
  kinds = computed(() => ['', ...Object.keys(this.count())]); kindName = (t: string) => KINDS[t] ?? (t ? words(t + 's') : 'All');
  items = computed<Row[]>(() => this.d()?.['items'] ?? []);
  more = computed(() => this.items().length < (this.kind() ? (this.count()[this.kind()] ?? 0) : Object.values(this.count()).reduce((a, b) => a + b, 0)));
  show(t: string) { this.kind.set(t); this.load(); }
  async next() { const id = this.id(), k = this.kind(); this.busy.set(true); try { const l = (await this.api.get(`/contacts/${id}/timeline?kind=${k}&skip=${this.items().length}`)).items as Row[]; if (id === this.id() && k === this.kind()) this.d.update((d) => { const have = new Set(d!['items'].map((i: Row) => i['type'] + i['id'])); return { ...d, items: [...d!['items'], ...l.filter((i) => !have.has(i['type'] + i['id']))] }; }); } catch (e) { this.ui.err(e); } this.busy.set(false); }
  shut = () => this.callId.set(null);
  constructor() {
    const live = inject(Live), ref = inject(DestroyRef);
    effect(() => { this.id(); untracked(() => { this.d.set(null); this.kind.set(''); this.load(); this.others.set([]); this.api.get('/crm-of/contacts/' + this.id()).then((l) => this.others.set(l)).catch(() => 0); }); });
    live.on('call_end', () => setTimeout(() => this.load(), 800), ref); live.on('inbox', () => this.load(), ref); live.on('sms', () => this.count()['sms'] && this.load(), ref); live.soon(['quotes', 'papers', 'bills', 'payments', 'parcels', 'parcel_cases', 'returns', 'orders', 'chat_orders', 'tickets', 'deals'], () => this.d() && !this.busy() && this.load(), ref, 1500);
  }
  async load() { const id = this.id(), k = this.kind(); try { const d = await this.api.get(`/contacts/${id}/timeline?kind=${k}`); if (id === this.id() && k === this.kind()) { this.d.set(d); this.stamp.update((n) => n + 1); } } catch (e) { this.ui.err(e); if (!this.compact()) this.router.navigateByUrl('/contacts'); } }
  sub = (c: Row) => [c['job_title'], c['organization'], c['city']].filter(Boolean).join(', ');
  facts(c: Row): string[][] { return [['Phone', c['phone']], ['Second phone', c['alt_phone']], ['Email', c['email']], ['Address', c['address']], ['Owner', c['owner_id_label']], ['Came from', c['source'] === 'crm' ? 'Another CRM' : words(c['source'])], ...ownFacts(this.api, 'contacts', c)].filter((f) => f[1]) as string[][]; }
  head(i: Row) { switch (i['type']) { case 'call': return words(i['a']) + ' call' + (i['n'] ? ', ' + span(i['n']) : ''); case 'note': return 'Note'; case 'message': return (i['a'] === 'in' ? 'Message on ' : 'Sent on ') + words(i['b']); case 'email': return i['b']; case 'sms': return i['a'] === 'in' ? 'Text from the customer' : 'Text sent'; case 'deal': case 'order': return i['text'] + ', ' + money(i['n'], i['b']); case 'purchase': case 'payment': case 'chat_order': return i['head'] + (+i['n'] ? ', ' + money(i['n'], i['b']) : ''); case 'consent': return i['head'].charAt(0).toUpperCase() + i['head'].slice(1); default: return i['head'] || i['text']; } }
  state(i: Row) { return ({ email: i['a'] === 'pending' ? 'sending' : i['a'] === 'in' ? 'received' : i['a'], sms: i['a'] === 'in' ? '' : i['b'] === 'pending' ? 'sending' : i['b'], meeting: i['b'], call: i['b'], ticket: i['a'], deal: i['a'], task: i['b'], order: i['a'], survey: i['a'], event: i['a'], quote: i['a'], document: ({ done: 'signed by everybody', cancelled: 'withdrawn' } as Row)[i['a']] ?? i['a'], invoice: i['a'].replace('_', ' '), callback: i['a'], chat_order: i['a'], payment: i['a'], parcel: i['a'], case: ({ ask: 'waits for an answer', answered: 'answered', sent: 'the courier knows' } as Row)[i['a']] ?? i['a'], return: ({ asked: 'waits for a decision', approved: 'to be sent', sent: 'on its way back', done: 'finished' } as Row)[i['a']] ?? i['a'], campaign: i['a'], coupon: i['a'] } as Row)[i['type']]; }
  open = (i: Row) => !!i['path'] || ['call', 'ticket', 'deal', 'task', 'message', 'email', 'meeting', 'survey', 'event'].includes(i['type']) && (i['type'] !== 'event' || this.api.has('mkt_events')) && (i['type'] !== 'survey' || this.api.has('survey_answers'));
  async go(i: Row) { if (i['path']) this.router.navigateByUrl(i['path']); else if (i['type'] === 'email') this.mail.set((await this.ui.run(this.api.get('/email/' + i['id']))) ?? null); else if (i['type'] === 'meeting') this.meeting.set(i['id']); else if (i['type'] === 'call') this.callId.set(i['id']); else if (i['type'] === 'message') this.router.navigate(['/inbox'], { queryParams: { open: i['n'] } }); else if (i['type'] === 'event') this.router.navigate(['/events', i['id']]); else if (i['type'] === 'survey') this.router.navigate(['/survey-answers'], { queryParams: { open: i['id'] } }); else if (i['type'] === 'ticket') this.router.navigate(['/tickets', i['id']]); else this.form.set({ res: i['type'] + 's', id: i['id'] }); }
  async patch(b: Row) { await this.ui.run(this.api.patch('/r/contacts/' + this.id(), b)); this.load(); }
  async note() { const t = this.text().trim(); if (!t) return; if (await this.ui.run(this.api.post('/r/notes', { contact_id: this.id(), body: t }).then(() => true))) { this.text.set(''); this.load(); } }
}
