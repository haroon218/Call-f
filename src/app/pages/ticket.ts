import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, numberAttribute, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Desk } from '../core/desk';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, now, span, tone, words } from '../core/util';
import { HelpLink } from '../kit/helplink';
import { Ask } from '../kit/talk';
import { KIT } from '../kit';
import { Buttons, Related } from '../kit/more';
import { TicketTime } from '../kit/tickettime';

const drafts = new Map<number, string>(); // what somebody typed stays while they look at something else
const WHAT: Row = { first: 'the first answer', next: 'the next answer', solve: 'the solution' }, WHY: Row = { turn: 'by the rule of the team', late: 'because it is late', silence: 'because the customer did not answer', answered: 'with the first answer' };

/** One ticket: everything that was written, the answer, and what is known about it. */
@Component({
  selector: 'sy-ticket', imports: [Ask, ...KIT, Buttons, HelpLink, Related, TicketTime], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><p style="margin-bottom:10px"><a routerLink="/tickets">Tickets</a></p>
    @if (d(); as d) { @let t = d['ticket'];
      <div class="head"><div><h1>{{ t.subject }}</h1><p class="row wrap"><b class="num">{{ t.ref }}</b><span [class]="'tag ' + tone(t.status)">{{ t.status | words }}</span>@if (t.late?.length) { <span class="tag bad">Late</span> }<span>Opened {{ t.created_at | when }}{{ by(t) }}</span></p></div>
        <div class="row wrap">@if (edit && !t.merged_into) { @if (t.assignee_id !== me) { <button class="btn" (click)="set({ assignee_id: me }, 'It is yours now.')">Take it</button> }<sy-video-start [ticket]="t.id" [contact]="t.contact_id" [name]="t.subject" [email]="t.email || ''" /><button class="btn" (click)="into.set(null); joining.set(true)"><sy-icon name="merge" [size]="16" />Join</button><button class="btn" (click)="form.set(true)"><sy-icon name="edit" [size]="16" />Edit</button>@if (t.status === 'resolved') { <button class="btn" (click)="set({ status: 'open' }, 'The ticket is open again.')">Open again</button> } @else { <button class="btn main" (click)="set({ status: 'resolved' }, 'Solved.')"><sy-icon name="check" [size]="16" />Solved</button> } }</div></div>
      @if (t.merged_into) { <p class="note" style="margin-bottom:14px">This ticket was joined with <a [routerLink]="['/tickets', t.merged_into]">{{ t.merged_ref }}</a>. Everything goes on there.</p> }
      @if (others().length) { <p class="note warn" style="margin-bottom:14px" role="status">{{ others() }}</p> }
      <div class="cols"><div class="stack">
        <section class="panel talk" aria-label="What was written">
          @if (first(); as f) { <article class="one"><span class="face">{{ t.made_by || t.contact_name | initials }}</span><div class="grow"><header><b>{{ t.made_by || (t.source | words) }}</b><span class="tag">Written down</span><time>{{ t.created_at | when }}</time></header><p class="tx">{{ f }}</p></div></article> }
          @for (i of lines(); track i.k + i.id) {
            @if (i.k === 'event') { <p class="ev"><span>{{ event(i) }}</span><time>{{ i.at | when }}</time></p> }
            @else { <article class="one" [class.us]="i.k === 'out'" [class.nt]="i.k === 'note'"><span class="face">{{ i.who || i.address || '?' | initials }}</span><div class="grow">
              <header><b>{{ i.who || i.address || 'Customer' }}</b>@if (i.k === 'note') { <span class="tag ring">{{ note(i) }}</span> } @else if (i.chat) { <span class="tag">{{ d['channel']?.channel | words }}</span> } @else if (i.via === 'page') { <span class="tag">Support page</span> }<time>{{ i.at | when }}</time></header>
              @if (i.mail_to || i.cc?.length) { <small>{{ i.mail_to ? 'To ' + i.mail_to : '' }}{{ i.cc?.length ? (i.mail_to ? ', copy to ' : 'Copy to ') + i.cc.join(', ') : '' }}</small> }
              <p class="tx">{{ i.body || (i.chat && i.kind !== 'text' ? words(i.kind) : '') }}</p>
              @if (i.files?.length) { <ul class="files">@for (f of i.files; track f.id) { <li><a [href]="link(f)" target="_blank" rel="noopener">@if (f.mime?.startsWith('image/')) { <img [src]="link(f)" [alt]="f.name" loading="lazy"> } @else { <sy-icon name="clip" [size]="15" /> }<span class="cut">{{ f.name }}</span></a></li> }</ul> }
              @if (i.data?.left_out?.length) { <small class="warn">Left out, because such files can be dangerous or were too large: {{ i.data.left_out.join(', ') }}</small> }
              @if (i.quoted) { <details><summary>Show the older text below it</summary><p class="tx old">{{ i.quoted }}</p></details> }
              @if (i.mail === 'failed') { <small class="fail">Not sent: {{ i.mail_error || 'the mail server refused it' }}</small> } @else if (i.k === 'out' && i.mail && i.mail !== 'sent') { <small>On its way</small> }</div></article> } }
          @if (!first() && !lines().length) { <p class="faint pad">Nothing was written yet.</p> }
        </section>
        @if (edit && !t.merged_into) { <section class="panel pen" [class.nt]="mode() === 'note'" aria-label="Write"><header><select class="in" aria-label="What to write" [ngModel]="mode()" (ngModelChange)="mode.set($event); then.set($event === 'note' ? '' : d['after'])"><option value="email">Email to the customer</option>@if (t.conversation_id && d['inbox']) { <option value="chat">Answer in the chat</option> }<option value="note">Internal note</option></select>
              @if (d['texts'].length && mode() !== 'note') { <select class="in" aria-label="Insert a ready text" (change)="use($any($event.target))"><option value="">Insert a text</option>@for (x of d['texts']; track x.id) { <option [value]="x.id">{{ x.name }}</option> }</select> }<span class="grow"></span>
              @if (d['ai'] && mode() !== 'note') { <button type="button" class="btn small" [disabled]="busy()" (click)="ai('draft')" [title]="text().trim() ? 'Makes an email from your words' : 'Writes an answer from the knowledge base'"><sy-icon name="bolt" [size]="15" />{{ thinking() === 'draft' ? 'Writing' : text().trim() ? 'Write it out' : 'Write a draft' }}</button> }</header>
          <form class="pad stack" (ngSubmit)="send()">
            @if (mode() === 'email') { @if (!d['mail']) { <p class="note warn">There is no mailbox that can send this yet. {{ admin ? 'Add a mail server first.' : 'Ask an administrator to add a mail server.' }}</p> }
              <div class="row to"><label class="faint" for="to">To</label><input id="to" class="in" type="email" name="to" [ngModel]="to()" (ngModelChange)="to.set($event)" placeholder="name@example.com">@if (!cc()) { <button type="button" class="btn small quiet" (click)="cc.set([])">Add copy</button> }</div>
              @if (cc(); as c) { <div class="row to"><span class="faint">Copy</span><sy-words class="grow" [value]="c" (valueChange)="cc.set($event)" placeholder="name@example.com, then Enter" /></div> } }
            <textarea class="in" name="text" rows="6" [attr.aria-label]="mode() === 'note' ? 'Note' : 'Answer'" [placeholder]="mode() === 'note' ? 'Only your team sees this.' : 'Write an answer'" [ngModel]="text()" (ngModelChange)="type($event)" (keydown.control.enter)="send()" (keydown.meta.enter)="send()"></textarea>
            @if (files().length) { <div class="row wrap">@for (f of files(); track f['id']) { <span class="tag"><sy-icon name="clip" [size]="12" />{{ f['name'] }}<button type="button" (click)="files.set(without(f))" [attr.aria-label]="'Remove ' + f['name']"><sy-icon name="x" [size]="12" /></button></span> }</div> }
            @if (bad()) { <p class="note bad" role="alert">{{ bad() }}</p> }
            <div class="row wrap"><button type="button" class="btn small" [disabled]="busy()" (click)="p.click()"><sy-icon name="clip" [size]="15" />Attach a file</button><input class="sr" type="file" #p aria-label="Attach a file" tabindex="-1" (change)="file(p)">@if (mode() !== 'note') { <sy-help-link (pick)="type((text().trimEnd() + '\\n\\n' + $event).trim())" /> }<span class="grow"></span>
              <label class="row"><span class="faint">Then</span><select class="in then" name="st" [ngModel]="then()" (ngModelChange)="then.set($event)">@if (mode() === 'note') { <option value="">leave it as it is</option> }<option value="waiting">wait for the customer</option><option value="open">keep it open</option><option value="hold">put it on hold</option><option value="resolved">it is solved</option></select></label>
              <button class="btn main" [disabled]="busy() || (!text().trim() && !files().length)"><sy-icon [name]="mode() === 'note' ? 'check' : 'send'" [size]="16" />{{ mode() === 'note' ? 'Save note' : 'Send' }}</button></div></form></section> }
        @if (!t.merged_into) { <sy-ask res="tickets" [id]="t.id" [box]="true" /><sy-related res="tickets" [id]="t.id" /> }
      </div>
      <aside class="stack">
        <section class="panel pad"><h2>Times</h2><dl class="times">@for (x of times(); track x[0]) { <dt>{{ x[0] }}</dt><dd [class.bad]="x[2] === 'bad'" [class.hot]="x[2] === 'hot'">{{ x[1] }}</dd> }</dl>@if (t.target) { <p class="faint sm">Answer times: {{ t.target }}</p> }</section>
        <sy-ticket-time [id]="t.id" [time]="d['time']" [edit]="edit && !t.merged_into" [contact]="t.contact_id" (changed)="load()" />
        <section class="panel pad stack"><h2>Details</h2><div class="row wrap"><sy-buttons res="tickets" [ids]="[t.id]" [small]="true" (done)="load()" />@if (helps) { <a class="btn small" routerLink="/help-articles/new" [state]="{ article: { ticket_id: t.id, name: t.subject } }"><sy-icon name="help" [size]="15" />Make a help article</a> }</div>
          <label class="field"><span>Status</span><select class="in" [disabled]="!edit" [ngModel]="t.status" (ngModelChange)="set({ status: $event })">@for (s of ['open', 'waiting', 'hold', 'resolved']; track s) { <option [value]="s">{{ says[s] }}</option> }</select></label>
          <label class="field"><span>Priority</span><select class="in" [disabled]="!edit" [ngModel]="t.priority" (ngModelChange)="set({ priority: $event })">@for (s of ['low', 'normal', 'high', 'urgent']; track s) { <option [value]="s">{{ s | words }}</option> }</select></label>
          @for (x of picks; track x[0]) { <div><label class="label" [attr.for]="'t-' + x[0]">{{ x[1] }}</label><sy-pick [ref]="x[2]" [id]="'t-' + x[0]" [disabled]="!edit" [placeholder]="x[3]" [value]="t[x[0]]" [text]="t[x[0] + '_label'] ?? ''" (chosen)="give(x[0], $event)" /></div> }
          <div><span class="label">Tags</span><sy-words [value]="t.tags" [disabled]="!edit" (valueChange)="set({ tags: $event })" placeholder="Add a tag" /></div>
          @if (own().length) { <dl>@for (f of own(); track f[0]) { <dt>{{ f[0] }}</dt><dd>{{ f[1] }}</dd> }</dl> }</section>
        <section class="panel pad"><h2>Customer</h2>@if (t.contact_id) { <p class="who"><a [routerLink]="['/contacts', t.contact_id]">{{ t.contact_name }}</a></p>@if (t.organization) { <p class="muted">{{ t.organization }}</p> } }<p class="muted wrapany">{{ t.email || t.contact_email }}</p>@if (t.contact_phone) { <p><sy-tel [n]="t.contact_phone" [who]="t.contact_name" /></p> }
          @if (d['call']; as c) { <p class="row" style="margin-top:8px"><sy-icon name="phone" [size]="15" /><span class="grow">Call {{ c.started_at | when }}, {{ c.talk_seconds | span }}{{ c.agent ? ', ' + c.agent : '' }}</span></p>@if (c.may) { <a class="btn small" [routerLink]="['/calls', c.id]">Open the call</a> } }
          <div class="row wrap" style="margin-top:8px">@if (t.conversation_id && d['inbox']) { <a class="btn small" routerLink="/inbox" [queryParams]="{ open: t.conversation_id }"><sy-icon name="chat" [size]="15" />Open the chat</a> }<button class="btn small quiet" (click)="ui.copy(d['page'])" title="The customer sees this ticket there and can answer"><sy-icon name="link" [size]="15" />Copy the customer's link</button></div>
          @if (t.rating) { <div class="rate"><b>Rated {{ t.rating }} of 5</b><span class="stars" aria-hidden="true">@for (n of [1, 2, 3, 4, 5]; track n) { <i [class.on]="n <= t.rating"></i> }</span>@if (t.rating_text) { <p class="tx">{{ t.rating_text }}</p> }</div> }</section>
        @if (d['ai']) { <section class="panel pad"><div class="row"><h2 class="grow">Summary</h2><button class="btn small" [disabled]="busy()" (click)="ai('summary')"><sy-icon name="bolt" [size]="15" />{{ thinking() === 'summary' ? 'Reading' : sum() ? 'Again' : 'Summarise' }}</button></div>@if (sum()) { <p class="tx" style="margin-top:8px">{{ sum() }}</p> } @else { <p class="faint sm">For a colleague who takes over.</p> }</section> }
        @if (!t.merged_into) { <sy-shares res="tickets" [id]="t.id" /> }
        @if (d['others'].length || t.follows) { <section class="panel pad"><h2>Other tickets of this customer</h2><ul class="more">@for (o of d['others']; track o.id) { <li><a [routerLink]="['/tickets', o.id]">{{ o.ref }} {{ o.subject }}</a><small>{{ o.status | words }}, {{ o.created_at | ago }}{{ o.id === t.follows ? ', this one follows it' : '' }}</small></li> }</ul></section> }
      </aside></div>
      @if (form()) { <sy-record res="tickets" [id]="t.id" (close)="form.set(false)" (saved)="$event['deleted'] ? router.navigateByUrl('/tickets') : load()" /> }
      @if (joining()) { <sy-drawer title="Join with another ticket" [mid]="true" [width]="480" (close)="joining.set(false)"><p class="muted" style="margin-bottom:12px">Everything that was written moves into the other ticket, and this one ends. It cannot be undone.</p>
        @if (d['others'].length) { <div class="stack" style="gap:8px;margin-bottom:14px">@for (o of d['others'].slice(0, 5); track o.id) { <label class="row"><input type="radio" name="into" [checked]="into() === o.id" (change)="into.set(o.id)"><span class="cut">{{ o.ref }} {{ o.subject }}</span></label> }</div> }
        <label class="label" for="jn">Another one</label><sy-pick ref="tickets" [id]="'jn'" placeholder="Search by number or subject" (chosen)="into.set($event?.['id'] ?? null)" />
        <ng-container foot><button class="btn" (click)="joining.set(false)">Cancel</button><button class="btn main" [disabled]="!into() || into() === t.id || busy()" (click)="join()">Join them</button></ng-container></sy-drawer> }
    } @else { <div class="skeleton" style="height:120px;margin-bottom:14px"></div><div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.head p{gap:9px;margin-top:7px}.cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}.one{display:flex;gap:12px;padding:16px;border-bottom:1px solid var(--line)}.one:last-child{border-bottom:0}.one header{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:4px}.one b{font-weight:600}time{color:var(--ink-3);font-size:12.5px;margin-left:auto;white-space:nowrap}.us .face{background:var(--accent);color:var(--accent-ink)}.one.nt{background:color-mix(in oklab,var(--surface),var(--ring-bg) 45%)}.nt .face{background:var(--ring-bg);color:var(--ring)}
    .tx{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}small{display:block;color:var(--ink-3);font-size:12.5px}small.fail,.bad{color:var(--bad)}.hot,small.warn{color:var(--ring)}.ev{display:flex;gap:12px;padding:8px 16px 8px 60px;border-bottom:1px solid var(--line);color:var(--ink-2);font-size:12.5px;background:color-mix(in oklab,var(--surface),var(--sunk) 45%)}details{margin-top:8px;font-size:13px}summary{color:var(--accent);cursor:pointer}.old{color:var(--ink-3);margin-top:6px;border-left:2px solid var(--line);padding-left:12px}
    .files{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 4px}.files a{display:flex;gap:7px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:6px 10px;max-width:220px;color:var(--ink)}.files img{width:44px;height:44px;object-fit:cover;border-radius:5px;margin:-2px 0 -2px -6px}
    .pen{position:sticky;bottom:12px;box-shadow:var(--shadow)}.pen header select{width:auto;max-width:220px;height:30px}.pen.nt textarea{background:color-mix(in oklab,var(--surface),var(--ring-bg) 45%)}.pen form{gap:10px}.to>.faint{width:38px;flex:none}.then{width:auto}.tag button{display:grid;color:inherit}textarea{min-height:108px}
    dl{display:grid;gap:1px}dt{color:var(--ink-3);font-size:12.5px;margin-top:8px}dd{overflow-wrap:anywhere;font-weight:560}.sm{font-size:12.5px;margin-top:8px}.who{margin-top:8px;font-weight:600;font-size:15px}.wrapany{overflow-wrap:anywhere}.more li{padding:8px 0;border-bottom:1px solid var(--line)}.more li:last-child{border:0;padding-bottom:0}.rate{margin-top:12px;border-top:1px solid var(--line);padding-top:12px}.stars{display:flex;gap:4px;margin:6px 0}.stars i{width:22px;height:5px;border-radius:3px;background:var(--line)}.stars .on{background:var(--accent)}
    @media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}.pen{position:static}.ev{padding-left:16px}}`,
})
export class Ticket {
  private api = inject(Api); ui = inject(Ui); desk = inject(Desk); router = inject(Router); id = input.required({ transform: numberAttribute });
  d = signal<Row | null>(null); edit = this.api.can('tickets.edit'); admin = this.api.can('settings.edit'); me = this.api.me()?.['id']; tone = tone; words = words; form = signal(false); joining = signal(false); into = signal<number | null>(null);
  mode = signal('email'); text = signal(''); to = signal(''); cc = signal<string[] | null>(null); files = signal<Row[]>([]); then = signal('waiting'); busy = signal(false); bad = signal(''); sum = signal(''); thinking = signal('');
  private here = signal<Row>({}); private beat: any; private wrote = 0; without = (f: Row) => this.files().filter((x) => x !== f);
  helps = this.api.can('help.edit');
  says: Row = { open: 'Open', waiting: 'Waiting for the customer', hold: 'On hold', resolved: 'Solved' };
  picks = [['assignee_id', 'Person', 'users', 'Nobody yet'], ['team_id', 'Team', 'ticket_teams', 'No team'], ['kind_id', 'Category', 'ticket_kinds', 'No category']];
  link = (f: Row) => '/m/' + f['token'] + '/' + encodeURIComponent(f['name']);
  lines = computed<any[]>(() => { const d = this.d(); return d ? [...d['items'].map((i: Row) => ({ ...i, k: i['kind'] })), ...d['chat'].map((m: Row) => ({ ...m, k: m['direction'], chat: true, id: 'm' + m['id'], files: m['media']?.token ? [m['media']] : [] }))].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) : []; });
  first = computed(() => { const t = this.d()?.['ticket']; return t?.body && !this.lines().some((i) => i.k === 'in' && !i.chat) ? t.body : ''; });
  own = computed(() => { const c = this.d()?.['ticket'].custom ?? {}; return this.api.own('tickets').map((f) => [f.label, c[f.name.slice(7)]]).filter((x) => x[1] !== undefined && x[1] !== null && x[1] !== '').map((x) => [x[0], Array.isArray(x[1]) ? x[1].join(', ') : x[1] === true ? 'Yes' : x[1] === false ? 'No' : String(x[1])]); });
  others = computed(() => { const l = Object.values(this.here()).filter((x: Row) => now() - x['at'] < 45000) as Row[]; const w = l.filter((x) => x['writing']).map((x) => x['name']), s = l.filter((x) => !x['writing']).map((x) => x['name']); return [w.length ? w.join(' and ') + (w.length > 1 ? ' are' : ' is') + ' writing an answer.' : '', s.length ? s.join(' and ') + (s.length > 1 ? ' look' : ' looks') + ' at this ticket too.' : ''].filter(Boolean).join(' '); });
  times = computed<string[][]>(() => {
    const t = this.d()?.['ticket']; if (!t) return []; const late = (k: string) => t.late.includes(k), l: string[][] = [], len = (a: string, b: string) => span(Math.max(0, (Date.parse(b) - Date.parse(a)) / 1000));
    const due = (x: string) => { const s = (Date.parse(x) - now()) / 1000; return [s < 0 ? 'Late by ' + span(-s) : 'Due in ' + span(s), s < 0 ? 'bad' : s < 3600 ? 'hot' : '']; };
    if (t.first_need) l.push(t.first_at ? ['First answer', 'After ' + len(t.created_at, t.first_at) + (late('first') ? ', too late' : ''), late('first') ? 'bad' : ''] : t.first_due ? ['First answer', ...due(t.first_due)] : ['First answer', 'Not given yet', '']);
    if (t.asked_at && t.status !== 'resolved') l.push(t.next_due ? ['Next answer', ...due(t.next_due)] : ['Next answer', 'The customer waits since ' + span((now() - Date.parse(t.asked_at)) / 1000), '']);
    l.push(t.status === 'resolved' ? ['Solution', 'After ' + len(t.created_at, t.resolved_at) + (late('solve') ? ', too late' : ''), late('solve') ? 'bad' : ''] : t.solve_due ? ['Solution', ...due(t.solve_due)] : ['Solution', t.target && t.status !== 'open' ? 'The clock stands still' + (late('solve') ? ', it is too late' : '') : 'Open since ' + span((now() - Date.parse(t.created_at)) / 1000), '']);
    if (t.reopened) l.push(['Opened again', t.reopened === 1 ? 'Once' : t.reopened + ' times', '']); return l;
  });
  constructor() {
    const live = inject(Live), ref = inject(DestroyRef);
    effect(() => { this.id(); untracked(() => { this.leave(); this.d.set(null); this.here.set({}); this.sum.set(''); this.files.set([]); this.cc.set(null); this.bad.set(''); this.text.set(drafts.get(this.id()) ?? ''); this.load(true); this.tell(); }); });
    live.on('ticket', (e) => e.id === this.id() && this.load(), ref); live.on('ticket_here', (e) => { if (e.id !== this.id() || e.user === this.me) return; if (!e.left && !this.here()[e.user]) setTimeout(() => this.tell()); /* whoever comes later learns at once who is here */ this.here.update((h) => { const n = { ...h }; if (e.left) delete n[e.user]; else n[e.user] = { ...e, at: Date.now() }; return n; }); }, ref);
    live.on('hello', async () => { if (this.d()) this.load(); this.here.set({}); await this.leave(); this.tell(); }, ref); // the line was away: what happened meanwhile, and who is here
    this.beat = setInterval(() => this.tell(), 20000); ref.onDestroy(() => { clearInterval(this.beat); this.leave(); });
  }
  private at = 0; private tell() { if (document.hidden) return; this.at = this.id(); this.api.post(`/tickets/${this.at}/here`, { writing: Date.now() - this.wrote < 25000 && !!this.text().trim() }).catch(() => 0); }
  private async leave() { const at = this.at; this.at = 0; if (at) await this.api.post(`/tickets/${at}/here`, { left: true }).catch(() => 0); }
  async load(fresh = false) {
    const id = this.id(); try { const d = await this.api.get('/tickets/' + id); if (id !== this.id()) return; this.d.set(d); if (fresh) this.start(d); } catch (e) { this.ui.err(e); this.router.navigateByUrl('/tickets'); }
  }
  private start(d: Row) { const t = d['ticket']; this.to.set(t.email || t.contact_email || ''); if (t.cc?.length) this.cc.set(t.cc); this.mode.set(t.conversation_id && d['inbox'] ? 'chat' : 'email'); this.then.set(d['after']); }
  by = (t: Row) => (t['source'] === 'person' ? (t['made_by'] ? ' by ' + t['made_by'] : '') : ({ email: ' by email', page: ' on the support page', chat: ' in a chat', call: ' in a call', flow: ' in a call flow', ai: ' by the AI', automation: ' by an automation', api: ' by another system' } as Row)[t['source']] ?? '');
  note = (i: Row) => ({ reply: 'Automatic reply', bounce: 'An email did not arrive' } as Row)[i['data']?.auto] ?? 'Internal note';
  event(i: Row): string {
    const x = i['data'], who = i['who'] || '', why = WHY[i['body']] ? ', ' + WHY[i['body']] : '', out: string[] = [];
    if (x.mail) return ({ confirm: 'We told the customer by email that their message arrived', solved: 'We told the customer by email that it is solved, and asked for a rating', closed: 'We told the customer by email that it is solved', remind: 'We reminded the customer by email' } as Row)[x.mail] ?? 'The customer got an email'; if (x.late) return `Late: ${WHAT[x.late]} was not given in time`; if (x.merged) return `${who} joined ${x.merged} with this ticket`; if (x.into) return `${who} joined this ticket with ${x.into}`; if (x.rating) return `The customer gave ${x.rating} of 5`; if (x.rules) return 'Sorted by the rules: ' + x.rules.join(', ');
    if (x.person) out.push(x.person[1] ? (x.person[1] === who ? 'took it' : 'gave it to ' + x.person[1]) : 'took it from ' + x.person[0]); if (x.team) out.push(x.team[1] ? 'moved it to ' + x.team[1] : 'took it out of ' + x.team[0]); if (x.status) out.push(x.status[1] === 'resolved' ? 'solved it' : x.status[0] === 'resolved' ? 'opened it again' : 'set it to ' + this.says[x.status[1]].toLowerCase());
    if (x.priority) out.push('changed the priority from ' + x.priority.join(' to ')); if (x.kind) out.push(x.kind[1] ? 'put it under ' + x.kind[1] : 'took it out of ' + x.kind[0]); if (x.subject) out.push('changed the subject from “' + x.subject[0] + '”');
    return (who || 'The system') + ' ' + out.join(', ') + why;
  }
  give(k: string, r: Row | null) { this.set({ [k]: r?.['id'] ?? null }); }
  async set(v: Row, ok = '') { await this.ui.run(this.api.patch('/r/tickets/' + this.id(), v).then(() => true), ok); this.load(); }
  type(v: string) { this.text.set(v); if (v) drafts.set(this.id(), v); else drafts.delete(this.id()); const quiet = Date.now() - this.wrote > 10000; this.wrote = Date.now(); if (quiet) this.tell(); }
  use(s: HTMLSelectElement) { const x = this.d()!['texts'].find((y: Row) => y['id'] === +s.value); s.value = ''; if (!x) return; const t = this.d()!['ticket'], n = t.contact_name || '', f: Row = { first_name: n.split(' ')[0], name: n, organization: t.organization ?? '', me: this.api.me()?.['name'] ?? '', number: t.ref, subject: t.subject, company: this.api.me()?.['company']?.name ?? '' }; this.type((this.text() ? this.text() + '\n\n' : '') + x.body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_: string, k: string) => f[k] ?? '')); }
  async file(p: HTMLInputElement) { const x = p.files?.[0]; p.value = ''; if (!x) return; const d = new FormData(); d.set('file', x); this.busy.set(true); const r = await this.ui.run(this.api.post('/tickets/files', d)); this.busy.set(false); if (r) this.files.update((l) => [...l, r]); }
  async ai(what: string) { this.busy.set(true); this.thinking.set(what); const id = this.id(), r = await this.ui.run(this.api.post(`/tickets/${id}/ai`, { do: what, text: what === 'draft' ? this.text() : '' })); if (r && id === this.id()) { if (what === 'summary') this.sum.set(r.text); else this.type(r.text); } this.busy.set(false); this.thinking.set(''); }
  async send() {
    if (this.busy() || (!this.text().trim() && !this.files().length)) return; this.busy.set(true); this.bad.set(''); const id = this.id(), m = this.mode();
    try { await this.api.post(`/tickets/${id}/reply`, { text: this.text(), note: m === 'note', via: m === 'chat' ? 'chat' : 'email', to: m === 'email' ? this.to().trim() : '', cc: m === 'email' ? this.cc() ?? [] : [], files: this.files().map((f) => f['id']), status: this.then() }); drafts.delete(id); this.wrote = 0; this.text.set(''); this.files.set([]); this.ui.say(m === 'note' ? 'Note saved.' : 'Sent.'); this.tell(); this.load(); }
    catch (e) { if (e instanceof ApiError) this.bad.set(e.message); else this.ui.err(e); } this.busy.set(false);
  }
  async join() { this.busy.set(true); const r = await this.ui.run(this.api.post(`/tickets/${this.id()}/merge`, { into: this.into() }), 'The tickets are one now.'); this.busy.set(false); if (r) { this.joining.set(false); this.router.navigate(['/tickets', r.id]); } }
}
