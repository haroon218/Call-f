import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, side } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';
import { NumOrder } from './numbershop';

const STATE: Row = { open: ['Waits for your provider', 'ring'], answered: ['Waits for you', 'accent'], solved: ['Solved', ''] };
const DESK: Row = { open: ['Waits for us', 'ring'], answered: ['Waits for them', 'accent'], solved: ['Solved', ''] };
const TIMES: [number, string][] = [[1, 'One hour'], [4, '4 hours'], [24, 'One day'], [72, '3 days'], [168, 'One week'], [720, '30 days']];
const WHY: Row = { allowed: 'With permission', emergency: 'Emergency, without asking', always: 'Allowed at any time', free: 'Rule of the provider', new: 'Setting the account up' };
const level = (l: string) => (l === 'look' ? 'Look only' : 'Look and change');
const size = (b: number) => (b < 1 << 20 ? Math.max(1, Math.ceil(b / 1024)) + ' KB' : (b / (1 << 20)).toFixed(1) + ' MB');
const hours = (h: number) => TIMES.find((t) => t[0] === h)?.[1] ?? (h % 24 ? h + ' hours' : h / 24 + ' days');
const length = (s: number | null) => (s == null ? '–' : s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min' : s < 172800 ? (s / 3600).toFixed(1).replace('.0', '') + ' h' : (s / 86400).toFixed(1).replace('.0', '') + ' days');

/** The words of one conversation, and the box to answer in. */
@Component({
  selector: 'sy-help-talk', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol class="talk">@for (m of d()['messages']; track m.id) { <li [class.theirs]="m.provider !== desk()" [attr.data-message]="m.id"><header><span class="face">{{ m.name | initials }}</span><b>{{ m.name }}</b><span class="faint">{{ m.provider ? (desk() ? 'Platform' : 'Your provider') : desk() ? d()['company'] : '' }}</span><time class="faint">{{ m.at | when }}</time></header>
      @if (m.text) { <p>{{ m.text }}</p> }@if (m.files.length) { <div class="files">@for (f of m.files; track f.id) { <button type="button" (click)="get(f)"><sy-icon name="file" [size]="15" /><span>{{ f.name }}</span><small>{{ size(f.size) }}</small></button> }</div> }</li> }</ol>
    <form class="say" (ngSubmit)="send(false)"><textarea class="in" rows="4" name="t" maxlength="10000" [attr.aria-label]="desk() ? 'Answer' : 'Your message'" [placeholder]="desk() ? 'Write an answer' : d()['status'] === 'solved' ? 'Still not solved? Write here and it opens again.' : 'Write a message'" [ngModel]="text()" (ngModelChange)="text.set($event)" (keydown.control.enter)="send(false)"></textarea>
      @if (files().length) { <div class="files">@for (f of files(); track f['id']) { <button type="button" (click)="drop(f)" [attr.aria-label]="'Remove ' + f['name']"><span>{{ f['name'] }}</span><sy-icon name="x" [size]="14" /></button> }</div> }
      <div class="row"><label class="btn" [class.off]="busy()"><sy-icon name="clip" [size]="15" />Add files<input type="file" multiple hidden (change)="add($any($event.target))"></label><span class="grow"></span>
        @if (desk()) { <button type="button" class="btn" [disabled]="busy() || !ready()" (click)="send(true)">Send and mark as solved</button> }<button class="btn main" [disabled]="busy() || !ready()">Send</button></div></form>`,
  styles: `:host{display:block}.talk{list-style:none;margin:0;padding:0}.talk li{padding:16px 18px;border-bottom:1px solid var(--line)}.talk li.theirs{background:color-mix(in oklab,var(--surface),var(--accent) 4%)}.talk header{display:flex;gap:9px;align-items:center;flex-wrap:wrap}.talk time{margin-left:auto;font-size:13px}.talk p{white-space:pre-wrap;overflow-wrap:anywhere;margin:9px 0 0;max-width:72ch}
    .face{width:28px;height:28px;border-radius:50%;background:var(--sunk);color:var(--ink-2);display:grid;place-items:center;font-size:11.5px;font-weight:620}.theirs .face{background:var(--accent);color:#fff}.files{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.files button{display:flex;gap:7px;align-items:center;border:1px solid var(--line);border-radius:6px;padding:6px 10px;background:var(--surface);max-width:100%;font-size:13.5px}.files button:hover{border-color:var(--accent)}.files span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.files small{color:var(--ink-3)}
    .say{padding:16px 18px;display:grid;gap:11px}.say .files{margin:0}textarea{resize:vertical;height:auto}.off{opacity:.5;pointer-events:none}`,
})
export class HelpTalk {
  private api = inject(Api); private ui = inject(Ui); d = input.required<Row>(); desk = input(false); sent = output<void>(); size = size;
  text = signal(''); files = signal<Row[]>([]); busy = signal(false); ready = computed(() => !!this.text().trim() || this.files().length > 0);
  get(f: Row) { this.ui.run(this.api.save(`/${this.desk() ? 'platform/help-files' : 'provider-help/files'}/${f['id']}`, f['name'])); }
  async add(i: HTMLInputElement) { const r = await this.up(i); if (r) this.files.update((l) => [...l, ...r]); }
  private async up(i: HTMLInputElement): Promise<Row[] | null> { const l = Array.from(i.files ?? []); i.value = ''; if (!l.length) return null; const f = new FormData(); for (const x of l) f.append('file', x); this.busy.set(true); const r = await this.ui.run(this.api.post(this.desk() ? side() + `/companies/${this.d()['company_id']}/help-files` : '/provider-help/files', f)); this.busy.set(false); return r ? r.files : null; }
  drop(f: Row) { this.files.update((l) => l.filter((x) => x !== f)); }
  async send(solved: boolean) {
    if (!this.ready() || this.busy()) return; this.busy.set(true);
    if (await this.ui.run(this.api.post(`${this.desk() ? side() + '/help' : '/provider-help'}/${this.d()['id']}/messages`, { text: this.text(), files: this.files().map((f) => f['id']), solved }), solved ? 'Sent, and marked as solved.' : 'Sent.')) { this.text.set(''); this.files.set([]); this.sent.emit(); }
    this.busy.set(false);
  }
}

/** What the company asked its provider. */
@Component({
  selector: 'sy-provider-help', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Help from your provider</h1><p>{{ d()?.['intro'] || 'Ask the people who run this system. Every answer stays here, and you also get it by email.' }}</p></div>@if (d()?.['help_on'] && !api.acting()) { <button class="btn main" (click)="ask()"><sy-icon name="plus" [size]="16" />Ask for help</button> }</div>
    @if (d(); as d) { @if (!d['help_on']) { <p class="note off">Your provider does not take requests here at the moment.</p> }
      <section class="panel">@if (d['rows'].length) { <div class="grid-table"><table><thead><tr><th>Request</th><th>Topic</th>@if (d['all']) { <th>Asked by</th> }<th>Last change</th><th>State</th></tr></thead><tbody>@for (r of d['rows']; track r.id) { <tr class="go" tabindex="0" (click)="open(r.id)" (keydown.enter)="open(r.id)"><td class="what"><b [class.fresh]="r.fresh">{{ r.subject }}</b><small>{{ r.last }}</small></td><td>{{ r.topic || '–' }}</td>@if (d['all']) { <td>{{ r.user_id ? r.name : 'Your provider' }}</td> }<td>{{ r.changed_at | ago }}</td><td>@if (r.urgent && r.status !== 'solved') { <span class="tag bad">Urgent</span> } <span class="tag" [class]="'tag ' + STATE[r.status][1]">{{ STATE[r.status][0] }}</span></td></tr> }</tbody></table></div> }
        @else { <div class="empty"><sy-icon name="help" [size]="24" /><h3>Nothing asked yet</h3><p>Something does not work, or you want to know how to do it? Write to your provider. You can add screenshots and files.</p></div> }</section>
    } @else { <div class="skeleton" style="height:320px"></div> }</div>
  @if (f(); as f) { <sy-drawer title="Ask for help" [width]="560" (close)="f_.set(null)"><form id="ph" class="stack" (ngSubmit)="send()">
      @if (d()?.['topics']?.length) { <div><span class="label">What is it about?</span><div class="topics" role="radiogroup" aria-label="Topic">@for (t of d()!['topics']; track t) { <button type="button" role="radio" [attr.aria-checked]="f['topic'] === t" [class.on]="f['topic'] === t" (click)="put({ topic: f['topic'] === t ? '' : t })">{{ t }}</button> }</div></div> }
      <label class="field"><span>In a few words</span><input class="in" name="s" required maxlength="150" placeholder="Calls end after 30 seconds" [ngModel]="f['subject']" (ngModelChange)="put({ subject: $event })"></label>
      <label class="field"><span>What happens, and what should happen?</span><textarea class="in" name="t" rows="7" required maxlength="10000" [ngModel]="f['text']" (ngModelChange)="put({ text: $event })"></textarea></label>
      <label class="field"><span>Page it happens on</span><select class="in" name="p" [ngModel]="f['page']" (ngModelChange)="put({ page: $event })"><option value="">No particular page</option>@for (m of pages(); track m.path) { <option [value]="m.path">{{ m.group }}: {{ m.label }}</option> }</select></label>
      <div><label class="btn" [class.off]="busy()"><sy-icon name="clip" [size]="15" />Add screenshots or files<input type="file" multiple hidden (change)="add($any($event.target))"></label>@for (x of f['files']; track x.id) { <div class="file"><span class="grow">{{ x.name }}</span><small class="faint">{{ size(x.size) }}</small><button type="button" class="icon" [attr.aria-label]="'Remove ' + x.name" (click)="put({ files: f['files'].filter(not(x)) })"><sy-icon name="x" [size]="15" /></button></div> }</div>
      <label class="row"><input type="checkbox" name="u" [ngModel]="f['urgent']" (ngModelChange)="put({ urgent: $event })"><span>Urgent: we cannot work</span></label></form>
    <ng-container foot><button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn main" form="ph" [disabled]="busy()">Send</button></ng-container></sy-drawer> }`,
  styles: `.what{min-width:260px}.what b{font-weight:560}.what b.fresh::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent);margin-right:8px}.what small{display:block;color:var(--ink-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:460px}.off{margin-bottom:14px}.topics{display:flex;flex-wrap:wrap;gap:8px}.topics button{border:1px solid var(--line);border-radius:6px;padding:7px 12px;font-size:13.5px}.topics .on{border-color:var(--accent);background:var(--accent-soft);font-weight:560}.file{display:flex;gap:9px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)}.file:first-of-type{margin-top:8px}textarea{height:auto}label.off{opacity:.5;pointer-events:none}`,
})
export class ProviderHelp {
  api = inject(Api); private ui = inject(Ui); private router = inject(Router); STATE = STATE; size = size; not = (x: Row) => (y: Row) => y !== x;
  d = signal<Row | null>(null); f_ = signal<Row | null>(null); f = this.f_; busy = signal(false); pages = computed(() => (this.api.me()?.['menu'] ?? []) as Row[]);
  constructor() { this.load(); inject(Live).soon(['provider_help'], () => this.load(), inject(DestroyRef), 400); }
  async load() { const d = await this.ui.run(this.api.get('/provider-help')); if (d) this.d.set(d); }
  open(id: number) { this.router.navigate(['/provider-help', id]); }
  ask() { this.f_.set({ topic: '', subject: '', text: '', page: '', urgent: false, files: [] }); } put(v: Row) { this.f_.update((f) => f && { ...f, ...v }); }
  async add(i: HTMLInputElement) { const l = Array.from(i.files ?? []); i.value = ''; if (!l.length) return; const f = new FormData(); for (const x of l) f.append('file', x); this.busy.set(true); const r = await this.ui.run(this.api.post('/provider-help/files', f)); if (r) this.put({ files: [...this.f_()!['files'], ...r.files] }); this.busy.set(false); }
  async send() { const f = this.f_()!; this.busy.set(true); const r = await this.ui.run(this.api.post('/provider-help', { ...f, files: f['files'].map((x: Row) => x['id']) }), 'Your provider has it now. The answer comes here and by email.'); this.busy.set(false); if (r) { this.f_.set(null); this.open(r.id); } }
}

/** One request, as the company sees it. */
@Component({
  selector: 'sy-provider-request', imports: [...KIT, HelpTalk], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (d(); as d) { <div class="head"><div><a class="back" routerLink="/provider-help"><sy-icon name="left" [size]="15" />Help from your provider</a><h1>{{ d['subject'] }}</h1><p>{{ d['user_id'] ? d['name'] + ' asked' : 'Your provider wrote' }} {{ d['created_at'] | when }}{{ d['topic'] ? ', about: ' + d['topic'] : '' }}</p></div>@if (d['status'] !== 'solved' && !api.acting()) { <button class="btn" (click)="act('solved', 'Marked as solved.')"><sy-icon name="check" [size]="16" />It is solved</button> }</div>
      <div class="cols"><section class="panel"><sy-help-talk [d]="d" (sent)="load()" /></section>
        <aside class="stack"><section class="panel pad stack"><span><span class="tag" [class]="'tag ' + STATE[d['status']][1]">{{ STATE[d['status']][0] }}</span>@if (d['urgent']) { <span class="tag bad urgent">Urgent</span> }</span>
            @if (d['page']) { <p class="faint">Page: <a [routerLink]="d['page']">{{ title(d['page']) }}</a></p> }
            @if (d['status'] === 'solved') { <div><span class="label">Was this good help?</span><div class="row"><button class="btn small" [class.main]="d['happy'] === true" (click)="happy(true)">Yes</button><button class="btn small" [class.main]="d['happy'] === false" (click)="happy(false)">No</button></div></div> }</section>
          @if (d['rule'] === 'ask' && api.can('provider.access') && !api.acting()) { <section class="panel pad"><h2>Do they need to see it?</h2><p class="faint">Your provider cannot look into your account by itself. You decide, for how long, and you can end it at any time.</p><a class="btn" routerLink="/provider-access"><sy-icon name="key" [size]="15" />Access for your provider</a></section> }</aside></div>
    } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.back{display:inline-flex;gap:4px;align-items:center;margin-bottom:4px;font-weight:550}.cols{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start}.urgent{margin-left:7px}aside h2{font-size:15px;margin:0 0 6px}aside .btn{margin-top:4px}@media(max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}}`,
})
export class ProviderRequest {
  api = inject(Api); private ui = inject(Ui); private router = inject(Router); STATE = STATE; id = input.required<string>(); d = signal<Row | null>(null);
  constructor() { effect(() => { this.id(); untracked(() => { this.d.set(null); this.load(); }); }); inject(Live).soon(['provider_help'], () => this.load(), inject(DestroyRef), 400); }
  async load() { try { this.d.set(await this.api.get('/provider-help/' + this.id())); } catch (e) { this.ui.err(e); this.router.navigateByUrl('/provider-help'); } }
  title = (p: string) => ((this.api.me()?.['menu'] ?? []) as Row[]).find((m) => m['path'] === p)?.['label'] ?? p;
  async act(what: string, say: string) { if (await this.ui.run(this.api.post(`/provider-help/${this.id()}/${what}`), say)) this.load(); }
  async happy(v: boolean) { if (await this.ui.run(this.api.post(`/provider-help/${this.id()}/happy`, { happy: v }), 'Thank you.')) this.load(); }
}

/** What was allowed before, and who was inside. Both sides read the same. */
@Component({
  selector: 'sy-entry-log', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="panel"><header><h2>Visits</h2><span class="faint">Who was inside, and how many changes they made</span></header>
      @if (d()['visits'].length) { <div class="grid-table"><table><thead><tr><th>Who</th><th>From</th><th>Until</th><th>Right</th><th class="r">Changes</th></tr></thead><tbody>@for (v of d()['visits']; track v.id) { <tr [attr.data-visit]="v.id"><td><b>{{ v.name }}</b><small>{{ WHY[v.why] }}</small></td><td>{{ v.at | when }}</td><td>@if (v.here) { <span class="tag accent">Inside now</span> } @else { {{ v.last_at | when }} }</td><td>{{ level(v.level) }}</td><td class="r num">@if (v.changes && log()) { <a routerLink="/audit">{{ v.changes }}</a> } @else { {{ v.changes }} }</td></tr> }</tbody></table></div> } @else { <p class="pad faint">Nobody of the provider was inside yet.</p> }</section>
    <section class="panel"><header><h2>Questions and permissions</h2></header>@if (d()['rows'].length) { <ul>@for (a of d()['rows']; track a.id) { <li [attr.data-access]="a.id"><div class="grow"><b>{{ head(a) }}</b><p>{{ a.reason }}</p>@if (a.answer) { <p><span class="faint">Answer:</span> {{ a.answer }}</p> }<small>{{ a.at | when }}{{ a.decided_name ? ', decided by ' + a.decided_name : '' }}{{ a.ended_name ? ', ended by ' + a.ended_name : '' }}{{ a.until && (a.state === 'live' || a.state === 'over') ? ', until ' + (a.until | when) : '' }}</small></div><span class="tag" [class]="'tag ' + S[a.state][1]">{{ S[a.state][0] }}</span></li> }</ul> } @else { <p class="pad faint">Nothing was asked yet.</p> }</section>`,
  styles: `:host{display:grid;gap:16px}td small,li small{display:block;color:var(--ink-3)}.r{text-align:right}ul{list-style:none;margin:0;padding:0}li{display:flex;gap:14px;align-items:flex-start;padding:12px 16px;border-bottom:1px solid var(--line)}li:last-child{border:0}li p{margin:3px 0;overflow-wrap:anywhere}header .faint{font-size:13px}`,
})
export class EntryLog {
  d = input.required<Row>(); log = input(false); WHY = WHY; level = level; S: Row = { asked: ['Waits', 'ring'], live: ['Open now', 'accent'], refused: ['Refused', 'bad'], withdrawn: ['Taken back', ''], over: ['Over', ''] };
  head = (a: Row) => (a['emergency'] ? a['asked_name'] + ' came in without asking' : a['asked_name'] ? a['asked_name'] + (a['state'] === 'live' || a['state'] === 'over' ? ' was let in for ' : ' asked for ') + hours(a['hours']).toLowerCase() : a['decided_name'] + ' opened it for ' + hours(a['hours']).toLowerCase()) + ', ' + level(a['level']).toLowerCase();
}

/** The door of the company: only it decides who of the provider comes in. */
@Component({
  selector: 'sy-provider-access', imports: [...KIT, EntryLog], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Access for your provider</h1><p>The people who run this system see your data only when you let them in.</p></div>@if (d() && d()!['rule'] === 'ask' && d()!['entry'] === 'ask' && !live() && !asked() && !api.acting()) { <button class="btn main" (click)="ask(null)"><sy-icon name="key" [size]="16" />Let them in</button> }</div>
    @if (d(); as d) {
      @if (d['rule'] === 'free') { <p class="note warn big">Your provider has decided that its administrators can open every account at any time. Each visit is written down here.</p> }
      @else if (asked()) { @let a = asked()!; <section class="panel pad ask"><sy-icon name="key" [size]="22" /><div class="grow"><h2>{{ a['asked_name'] }} asks to come in</h2><p>{{ a['reason'] }}</p><p class="faint">For {{ hours(a['hours']).toLowerCase() }}. They want to {{ a['level'] === 'look' ? 'look, and change nothing' : 'look and make changes' }}.{{ a['request'] ? ' About: ' + a['request'] + '.' : '' }}</p></div>@if (!api.acting()) { <div class="row"><button class="btn" (click)="no(a)">Refuse</button><button class="btn main" (click)="ask(a)">Let them in</button></div> }</section> }
      @if (live(); as a) { <section class="panel pad ask on"><sy-icon name="eye" [size]="22" /><div class="grow"><h2>Your provider can come in until {{ a['until'] | when }}</h2><p>{{ a['emergency'] ? a['asked_name'] + ' came in without asking: ' + a['reason'] : level(a['level']) + ', allowed by ' + a['decided_name'] }}</p></div>@if (!api.acting()) { <button class="btn danger" (click)="end(a)">End it now</button> }</section> }
      @if (d['rule'] !== 'free') { <section class="panel pad rule"><div class="grow"><h2>{{ d['entry'] === 'always' ? 'Your provider may come in at any time' : 'Your provider has to ask each time' }}</h2><p class="faint">{{ d['entry'] === 'always' ? 'Good while they set things up for you. Every visit is written down below.' : 'You choose for how long, and whether looking is enough.' }}</p></div><button type="button" class="sw" role="switch" aria-label="Your provider may come in at any time" [attr.aria-checked]="d['entry'] === 'always'" [disabled]="!!api.acting()" (click)="rule()"><i></i></button></section> }
      <sy-entry-log [d]="d" [log]="api.can('audit.view')" />
    } @else { <div class="skeleton" style="height:320px"></div> }</div>
  @if (f(); as f) { <sy-drawer [mid]="true" [width]="500" title="Let your provider in" (close)="f_.set(null)"><form id="pa" class="stack" (ngSubmit)="allow()">
      <div><span class="label">What may they do?</span><div class="two" role="radiogroup" aria-label="What may they do?">@for (l of levels; track l[0]) { <button type="button" role="radio" [attr.aria-checked]="f['level'] === l[0]" [class.on]="f['level'] === l[0]" (click)="put({ level: l[0] })"><b>{{ l[1] }}</b><small>{{ l[2] }}</small></button> }</div></div>
      <label class="field"><span>For how long?</span><select class="in" name="h" [ngModel]="f['hours']" (ngModelChange)="put({ hours: $event })">@for (t of times(f['hours']); track t[0]) { <option [ngValue]="t[0]">{{ t[1] }}</option> }</select></label>
      <label class="field"><span>{{ f['id'] ? 'A word to them' : 'What should they do?' }}</span><textarea class="in" rows="3" name="r" maxlength="1000" [ngModel]="f['words']" (ngModelChange)="put({ words: $event })"></textarea></label><p class="note">You can end it at any time, and you see each visit and how much was changed.</p></form>
    <ng-container foot><button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn main" form="pa" [disabled]="busy()">Let them in</button></ng-container></sy-drawer> }`,
  styles: `.ask,.rule{display:flex;gap:16px;align-items:center;margin-bottom:16px}.ask{border-left:3px solid var(--ring)}.ask.on{border-left-color:var(--accent)}.ask>sy-icon{color:var(--accent)}h2{font-size:16px;margin:0}.ask p,.rule p{margin:3px 0 0;overflow-wrap:anywhere}.big{margin-bottom:16px}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.two button{border:1px solid var(--line);border-radius:6px;padding:11px 13px;text-align:left}.two .on{border-color:var(--accent);outline:1px solid var(--accent)}.two b{font-weight:580}.two small{display:block;color:var(--ink-3);margin-top:2px}textarea{height:auto}@media(max-width:700px){.ask{flex-wrap:wrap}}`,
})
export class ProviderAccess {
  api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); f_ = signal<Row | null>(null); f = this.f_; busy = signal(false); hours = hours; level = level;
  levels = [['look', 'Look only', 'They see what you see, but every change is refused.'], ['change', 'Look and change', 'They can also fix it for you.']];
  live = computed(() => (this.d()?.['rows'] ?? []).find((a: Row) => a['state'] === 'live')); asked = computed(() => (this.d()?.['rows'] ?? []).find((a: Row) => a['state'] === 'asked'));
  times = (h: number) => (TIMES.some((t) => t[0] === h) ? TIMES : [...TIMES, [h, hours(h)] as [number, string]].sort((a, b) => a[0] - b[0]));
  constructor() { this.load(); const ref = inject(DestroyRef); inject(Live).soon(['provider_access'], () => this.load(), ref, 300); const t = setInterval(() => this.live() && this.load(), 30000); ref.onDestroy(() => clearInterval(t)); }
  async load() { const d = await this.ui.run(this.api.get('/provider-access')); if (d) this.d.set(d); }
  ask(a: Row | null) { this.f_.set({ id: a?.['id'] ?? 0, level: a?.['level'] ?? 'look', hours: a?.['hours'] ?? 4, words: '' }); } put(v: Row) { this.f_.update((f) => f && { ...f, ...v }); }
  async allow() { const f = this.f_()!; this.busy.set(true); if (await this.ui.run(this.api.post(f['id'] ? `/provider-access/${f['id']}/allow` : '/provider-access', { level: f['level'], hours: f['hours'], [f['id'] ? 'answer' : 'reason']: f['words'] }), 'Your provider can come in now.')) { this.f_.set(null); this.load(); } this.busy.set(false); }
  async no(a: Row) { if ((await this.ui.confirm('Refuse this?', `${a['asked_name']} stays outside. They can still help you here in writing.`, 'Refuse')) && (await this.ui.run(this.api.post(`/provider-access/${a['id']}/refuse`), 'They stay outside.'))) this.load(); }
  async end(a: Row) { if (await this.ui.run(this.api.post(`/provider-access/${a['id']}/end`), 'The door is closed.')) this.load(); }
  async rule() { const on = this.d()!['entry'] === 'always'; if (!on && !(await this.ui.confirm('May your provider come in at any time?', 'Its administrators can then see and change everything in your account without asking. Each visit is written down.', 'Yes, at any time'))) return; if (await this.ui.run(this.api.put('/provider-access', { entry: on ? 'ask' : 'always' }), on ? 'They have to ask again.' : 'Your provider may come in.')) this.load(); }
}

/** The way into a company, seen from the platform: open, ask, or in an emergency without asking. */
@Component({
  selector: 'sy-entry', imports: [...KIT, EntryLog], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { <section class="panel pad box"><h2>{{ open() ? 'You can go in' : 'Closed to us' }}</h2><p class="faint">{{ text() }}</p>
      @if (asked(); as a) { <p class="note">{{ a['asked_name'] }} asked {{ a['at'] | ago }}: {{ a['reason'] }}</p> }
      <div class="btns">@if (open()) { <button class="btn main" (click)="go()">Open the company</button> }@if (d['why'] === 'allowed' || d['why'] === 'emergency') { <button class="btn" (click)="act('end', 'Access has ended.')">End it</button> }
        @if (asked()) { <button class="btn" (click)="act('withdraw', 'The question is taken back.')">Take the question back</button> } @else if (!open() || d['why'] === 'allowed') { <button class="btn" [class.main]="!open()" (click)="ask('ask')">{{ open() ? 'Ask for more' : 'Ask for access' }}</button> }
        @if (!open() && d['emergency']) { <button class="btn quiet danger" (click)="ask('emergency')">Emergency</button> }@if (d['rows'].length || d['visits'].length) { <button class="btn quiet" (click)="log.set(true)">History</button> }</div></section> }
    @if (log()) { <sy-drawer [width]="760" title="Visits and permissions" (close)="log.set(false)"><sy-entry-log [d]="d()!" /><ng-container foot><button class="btn main" (click)="log.set(false)">Close</button></ng-container></sy-drawer> }
    @if (f(); as f) { <sy-drawer [mid]="true" [width]="500" [title]="f['do'] === 'ask' ? 'Ask for access' : 'Go in without asking'" (close)="f_.set(null)"><form id="en" class="stack" (ngSubmit)="send()">
        @if (f['do'] === 'ask') { <div class="two" role="radiogroup" aria-label="What do you need?">@for (l of [['look', 'Look only', 'Enough to find the cause'], ['change', 'Look and change', 'To fix it for them']]; track l[0]) { <button type="button" role="radio" [attr.aria-checked]="f['level'] === l[0]" [class.on]="f['level'] === l[0]" (click)="put({ level: l[0] })"><b>{{ l[1] }}</b><small>{{ l[2] }}</small></button> }</div>
          <label class="field"><span>For how long?</span><select class="in" name="h" [ngModel]="f['hours']" (ngModelChange)="put({ hours: $event })">@for (t of TIMES; track t[0]) { <option [ngValue]="t[0]">{{ t[1] }}</option> }</select></label> }
        @else { <p class="note warn">Only when waiting would do harm. The company is told at once, reads your reason, and can end it. It lasts one hour.</p> }
        <label class="field"><span>Why?</span><textarea class="in" rows="4" name="r" required maxlength="1000" placeholder="The company reads this" [ngModel]="f['reason']" (ngModelChange)="put({ reason: $event })"></textarea></label>
        @if (f['do'] === 'emergency') { <label class="field"><span>Your password</span><input class="in" type="password" name="p" autocomplete="current-password" [ngModel]="f['password']" (ngModelChange)="put({ password: $event })"></label> }
        @else if (d()!['deciders'].length) { <p class="faint">{{ d()!['deciders'].length === 1 ? 'This person decides' : 'One of them decides' }}: {{ names() }}.</p> }</form>
      <ng-container foot><button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn" [class.main]="f['do'] === 'ask'" [class.danger]="f['do'] !== 'ask'" form="en" [disabled]="busy()">{{ f['do'] === 'ask' ? 'Ask' : 'Go in now' }}</button></ng-container></sy-drawer> }`,
  styles: `.box{display:grid;gap:10px}h2{font-size:15px;margin:0}.box p{margin:0;overflow-wrap:anywhere}.btns{display:flex;flex-wrap:wrap;gap:8px}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.two button{border:1px solid var(--line);border-radius:6px;padding:11px 13px;text-align:left}.two .on{border-color:var(--accent);outline:1px solid var(--accent)}.two b{font-weight:580}.two small{display:block;color:var(--ink-3);margin-top:2px}textarea{height:auto}`,
})
export class Entry {
  private api = inject(Api); private ui = inject(Ui); company = input.required<number>(); request = input(0); TIMES = TIMES; d = signal<Row | null>(null); f_ = signal<Row | null>(null); f = this.f_; log = signal(false); busy = signal(false);
  open = computed(() => !!this.d()?.['why']); asked = computed(() => (this.d()?.['rows'] ?? []).find((a: Row) => a['state'] === 'asked')); names = computed(() => this.d()!['deciders'].map((x: Row) => x['name']).join(', '));
  text = computed(() => { const d = this.d()!, t = d['until'] ? new Date(d['until']).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''; return { allowed: `${level(d['level'])}, until ${t}.`, emergency: `In an emergency, until ${t}. The company knows.`, always: 'This company lets us in at any time.', free: 'By the rule of the platform, without asking.', new: 'Nobody of the company has signed in yet. Set it up for them; after the first sign-in we have to ask.' }[d['why'] as string] ?? 'The company has to allow it before we see its data.'; });
  constructor() { effect(() => { this.company(); untracked(() => { this.d.set(null); this.load(); }); }); const t = setInterval(() => !document.hidden && this.load(), 20000); inject(DestroyRef).onDestroy(() => clearInterval(t)); }
  async load() { const c = this.company(), d = await this.api.get(side() + `/companies/${c}/entry`).catch(() => null); if (d && c === this.company()) this.d.set(d); }
  go() { this.ui.run(this.api.open(this.company())); } put(v: Row) { this.f_.update((f) => f && { ...f, ...v }); }
  ask(what: string) { this.f_.set({ do: what, level: 'look', hours: 24, reason: '', password: '' }); }
  async send() { const f = this.f_()!; this.busy.set(true); if (await this.ui.run(this.api.post(side() + `/companies/${this.company()}/entry/${f['do']}`, { level: f['level'], hours: f['hours'], reason: f['reason'], password: f['password'], request_id: this.request() }), f['do'] === 'ask' ? 'The company was asked.' : 'You can go in for one hour. The company was told.')) { this.f_.set(null); this.load(); } this.busy.set(false); }
  async act(what: string, say: string) { if (await this.ui.run(this.api.post(side() + `/companies/${this.company()}/entry/${what}`), say)) this.load(); }
}

/** The desk of the platform: what the companies ask. */
@Component({
  selector: 'sy-p-help', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Help requests</h1><p>What the companies ask you. The ones that wait the longest come first.</p></div><button class="btn main" (click)="f_.set({ company_id: 0, subject: '', text: '' })"><sy-icon name="edit" [size]="16" />Write to a company</button></div>
    @if (d(); as d) { <section class="kpis">@for (k of KPI; track k[0]) { <button type="button" [attr.aria-pressed]="status() === k[0]" [class.on]="status() === k[0]" (click)="status.set(status() === k[0] ? '' : k[0])"><b>{{ d[k[0]] }}</b><span>{{ k[1] }}</span></button> }<button type="button" [attr.aria-pressed]="mine()" [class.on]="mine()" (click)="mine.set(!mine())"><b>{{ d['mine'] }}</b><span>Mine, waiting</span></button></section>
      <section class="panel"><header><input class="in find" type="search" placeholder="Find words or a company" aria-label="Find" [ngModel]="q()" (ngModelChange)="q.set($event)"></header>
        @if (d['rows'].length) { <div class="grid-table"><table><thead><tr><th>Company</th><th>Request</th><th>Topic</th><th>Who has it</th><th>Last change</th><th>State</th></tr></thead><tbody>@for (r of d['rows']; track r.id) { <tr class="go" tabindex="0" (click)="open(r.id)" (keydown.enter)="open(r.id)"><td><b>{{ r.company }}</b><small>{{ r.name }}</small></td><td class="what"><b>{{ r.subject }}</b><small>{{ r.last }}</small></td><td>{{ r.topic || '–' }}</td><td>{{ r.person || 'Nobody yet' }}</td><td>{{ r.changed_at | ago }}</td><td>@if (r.urgent && r.status !== 'solved') { <span class="tag bad">Urgent</span> } <span [class]="'tag ' + STATE[r.status][1]">{{ STATE[r.status][0] }}</span></td></tr> }</tbody></table></div> }
        @else { <div class="empty"><sy-icon name="check" [size]="24" /><h3>Nothing here</h3><p>No request fits. When a company asks for help, it shows here and you get a message.</p></div> }</section>
    } @else { <div class="skeleton" style="height:360px"></div> }</div>
  @if (f(); as f) { <sy-drawer title="Write to a company" [width]="540" (close)="f_.set(null)"><form id="wc" class="stack" (ngSubmit)="send()"><div class="field"><span>Company</span><sy-pick ref="companies" label="Company" placeholder="Choose a company" [value]="f['company_id'] || null" (chosen)="put({ company_id: $event?.['id'] ?? 0 })" /></div>
      <label class="field"><span>Subject</span><input class="in" name="s" required maxlength="150" [ngModel]="f['subject']" (ngModelChange)="put({ subject: $event })"></label><label class="field"><span>Message</span><textarea class="in" rows="8" name="t" required maxlength="10000" [ngModel]="f['text']" (ngModelChange)="put({ text: $event })"></textarea></label></form>
    <ng-container foot><button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn main" form="wc" [disabled]="busy()">Send</button></ng-container></sy-drawer> }`,
  styles: `.kpis button{text-align:left}.kpis .on{box-shadow:inset 0 -3px var(--accent)}td small{display:block;color:var(--ink-3)}.what{min-width:260px}.what b{font-weight:560}.what small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:420px}.find{max-width:320px}textarea{height:auto}`,
})
export class PHelp {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); STATE = DESK; KPI = [['open', 'Wait for us'], ['answered', 'Wait for them'], ['solved', 'Solved']];
  d = signal<Row | null>(null); status = signal(''); mine = signal(false); q = signal(''); f_ = signal<Row | null>(null); f = this.f_; busy = signal(false); private t: any;
  constructor() { effect(() => { this.status(); this.mine(); this.q(); clearTimeout(this.t); this.t = setTimeout(() => this.load(), this.d() === null ? 0 : 250); }); const e = setInterval(() => !document.hidden && this.load(), 20000); inject(DestroyRef).onDestroy(() => { clearInterval(e); clearTimeout(this.t); }); }
  async load() { const d = await this.api.get(side() + `/help?status=${this.status()}&mine=${this.mine() ? 1 : ''}&q=${encodeURIComponent(this.q())}`).catch(this.ui.err); if (d) this.d.set(d); }
  open(id: number) { this.router.navigate([side() + '/help-requests', id]); } put(v: Row) { this.f_.update((f) => f && { ...f, ...v }); }
  async send() { this.busy.set(true); const r = await this.ui.run(this.api.post(side() + '/help', this.f_()), 'Sent. They get it in the panel and by email.'); this.busy.set(false); if (r) { this.f_.set(null); this.open(r.id); } }
}

/** One request at the desk of the platform. */
@Component({
  selector: 'sy-p-request', imports: [...KIT, HelpTalk, Entry, NumOrder], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (d(); as d) { <div class="head"><div><a class="back" [routerLink]="base + '/help-requests'"><sy-icon name="left" [size]="15" />Help requests</a><h1>{{ d['subject'] }}</h1><p>{{ d['company'] }}, {{ d['name'] }}, {{ d['created_at'] | when }}</p></div>@if (d['status'] === 'solved') { <button class="btn" (click)="act('again', 'Open again.')">Open again</button> } @else { <button class="btn" (click)="act('solved', 'Marked as solved.')"><sy-icon name="check" [size]="16" />Mark as solved</button> }</div>
      <div class="cols"><section class="panel"><sy-help-talk [d]="d" [desk]="true" (sent)="load()" /></section>
        <aside class="stack"><section class="panel pad stack"><span><span [class]="'tag ' + STATE[d['status']][1]">{{ STATE[d['status']][0] }}</span>@if (d['happy'] !== null) { <span class="tag second" [class.bad]="!d['happy']">{{ d['happy'] ? 'They were happy' : 'They were not happy' }}</span> }</span>
            <dl><dt>Company</dt><dd><a [routerLink]="[base + '/companies', d['company_id']]">{{ d['company'] }}</a></dd>@if (d['plan']) { <dt>Plan</dt><dd>{{ d['plan'] }}</dd> }<dt>Topic</dt><dd>{{ d['topic'] || 'None' }}</dd>@if (d['page']) { <dt>Page</dt><dd class="mono">{{ d['page'] }}</dd> }@if (d['email']) { <dt>Email</dt><dd class="cut">{{ d['email'] }}</dd> }</dl>
            <label class="field"><span>Who has it</span><select class="in" [ngModel]="d['assigned_to'] ?? 0" (ngModelChange)="set({ assigned_to: $event })"><option [ngValue]="0">Nobody yet</option>@for (p of people(); track p['id']) { <option [ngValue]="p['id']">{{ p['name'] }}</option> }</select></label>
            <label class="row"><input type="checkbox" [ngModel]="d['urgent']" (ngModelChange)="set({ urgent: $event })"><span>Urgent</span></label></section>
          @if (base === '/platform') { <sy-num-order [request]="d['id']" (done)="load()" /> }
          <sy-entry [company]="d['company_id']" [request]="d['id']" />
          <section class="panel pad stack"><h2>Notes for the team</h2><p class="faint">The company never sees them.</p>@for (n of d['notes']; track n.id) { <div class="nt"><small>{{ n.name }}, {{ n.at | when }}</small><p>{{ n.text }}</p></div> }
            <form class="stack" (ngSubmit)="add()"><textarea class="in" rows="2" name="n" maxlength="10000" aria-label="Note" placeholder="Write a note" [ngModel]="note()" (ngModelChange)="note.set($event)"></textarea><button class="btn small" [disabled]="!note().trim()">Keep the note</button></form></section></aside></div>
    } @else { <div class="skeleton" style="height:360px"></div> }</div>`,
  styles: `.back{display:inline-flex;gap:4px;align-items:center;margin-bottom:4px;font-weight:550}.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}.second{margin-left:7px}dl{display:grid;grid-template-columns:80px minmax(0,1fr);gap:7px 10px;margin:0}dt{color:var(--ink-3)}dd{margin:0;overflow-wrap:anywhere}h2{font-size:15px;margin:0}aside p{margin:0}.nt{border-left:2px solid var(--ring);padding-left:10px}.nt small{color:var(--ink-3)}.nt p{white-space:pre-wrap;overflow-wrap:anywhere}textarea{height:auto}form .btn{justify-self:start}@media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}}`,
})
export class PRequest {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); STATE = DESK; id = input.required<string>(); d = signal<Row | null>(null); people = signal<Row[]>([]); note = signal('');
  base = side(); constructor() { effect(() => { this.id(); untracked(() => { this.d.set(null); this.load(); }); }); this.api.get(side() + '/help?status=none').then((r) => this.people.set(r.people)).catch(() => 0); const e = setInterval(() => !document.hidden && this.load(), 15000); inject(DestroyRef).onDestroy(() => clearInterval(e)); }
  async load() { try { this.d.set(await this.api.get(side() + '/help/' + this.id())); dispatchEvent(new Event('sy-todo')); } catch (e) { if (this.d()) return; this.ui.err(e); this.router.navigateByUrl(side() + '/help-requests'); } }
  async act(what: string, say: string) { if (await this.ui.run(this.api.post(side() + `/help/${this.id()}/${what}`), say)) this.load(); }
  async set(v: Row) { await this.ui.run(this.api.patch(side() + '/help/' + this.id(), v), 'Saved.'); this.load(); }
  async add() { if (await this.ui.run(this.api.post(side() + `/help/${this.id()}/notes`, { text: this.note() }))) { this.note.set(''); this.load(); } }
}

/** How companies reach the platform, and how the platform reaches into a company. */
@Component({
  selector: 'sy-p-help-setup', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Help settings</h1><p>How companies ask you, and when your team may open their accounts.</p></div></div>
    @if (f(); as f) { <form class="cols" (ngSubmit)="save()"><section class="panel pad stack"><h2>Requests</h2><div class="line"><div class="grow"><b>Companies can ask for help in the panel</b><small>They get a page for it under Settings.</small></div><button type="button" class="sw" role="switch" aria-label="Companies can ask for help in the panel" [attr.aria-checked]="f['help_on']" (click)="put({ help_on: !f['help_on'] })"><i></i></button></div>
          <label class="field"><span>Email of your help team</span><input class="in" type="email" name="e" placeholder="Every administrator gets their own email" [ngModel]="f['email']" (ngModelChange)="put({ email: $event })"></label>
          <label class="field"><span>Words above the page of the companies</span><textarea class="in" rows="3" name="i" maxlength="1000" placeholder="When you answer, and what to do when it is urgent" [ngModel]="f['intro']" (ngModelChange)="put({ intro: $event })"></textarea></label>
          <div class="field"><span>Topics to choose from</span><sy-words [value]="f['topics']" (valueChange)="put({ topics: $event })" /></div></section>
        <section class="panel pad stack"><h2>Opening the account of a company</h2>@for (o of RULES; track o[0]) { <button type="button" class="opt" role="radio" [attr.aria-checked]="f['entry'] === o[0]" [class.on]="f['entry'] === o[0]" (click)="put({ entry: o[0] })"><b>{{ o[1] }}</b><small>{{ o[2] }}</small></button> }
          @if (f['entry'] === 'ask') { <div class="line"><div class="grow"><b>Emergency entry</b><small>With the own password and a reason, for one hour. The company is told at once.</small></div><button type="button" class="sw" role="switch" aria-label="Emergency entry" [attr.aria-checked]="f['emergency']" (click)="put({ emergency: !f['emergency'] })"><i></i></button></div> }
          <p class="note">Either way, each company sees who was inside, when, and how much was changed.</p></section>
        <div class="foot"><button class="btn main" [disabled]="busy()">Save</button></div></form> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}h2{font-size:16px;margin:0}.line{display:flex;gap:14px;align-items:center}.line b,.opt b{font-weight:570}small{display:block;color:var(--ink-3);margin-top:2px}.opt{border:1px solid var(--line);border-radius:6px;padding:12px 14px;text-align:left}.opt.on{border-color:var(--accent);outline:1px solid var(--accent)}.foot{grid-column:1/-1}textarea{height:auto}@media(max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}}`,
})
export class PHelpSetup {
  private api = inject(Api); private ui = inject(Ui); f = signal<Row | null>(null); busy = signal(false);
  RULES = [['ask', 'Only with the permission of the company', 'Your team asks, the company chooses for how long and whether looking is enough. Until somebody of a new company has signed in, you can set it up freely.'], ['free', 'At any time', 'Your administrators open every account without asking. The companies see that this is the rule.']];
  constructor() { this.api.get('/platform/help-setup').then((d) => this.f.set(d)).catch(this.ui.err); } put(v: Row) { this.f.update((f) => f && { ...f, ...v }); }
  async save() { this.busy.set(true); const r = await this.ui.run(this.api.put('/platform/help-setup', this.f()), 'Saved.'); if (r) this.f.set(r); this.busy.set(false); }
}

/** How fast the platform helps, and who needs it the most. */
@Component({
  selector: 'sy-p-help-report', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Help report</h1><p>How much the companies ask, how fast they get an answer, and who needs you the most.</p></div><select class="in" aria-label="Time" [ngModel]="days()" (ngModelChange)="days.set($event)">@for (x of [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']]; track x[0]) { <option [ngValue]="x[0]">{{ x[1] }}</option> }</select></div>
    @if (d(); as d) { <section class="kpis"><div><b>{{ d['n'] }}</b><span>Requests</span></div><div><b>{{ length(d['answer']) }}</b><span>Usual time to the first answer</span></div><div><b>{{ length(d['done']) }}</b><span>Usual time until solved</span></div><div><b>{{ d['happy'] + d['unhappy'] ? Math.round((d['happy'] / (d['happy'] + d['unhappy'])) * 100) + '%' : '–' }}</b><span>Were happy{{ d['happy'] + d['unhappy'] ? ' (' + (d['happy'] + d['unhappy']) + ' said so)' : '' }}</span></div><div><b>{{ d['visits'] }}</b><span>Visits in accounts{{ d['emergencies'] ? ', ' + d['emergencies'] + (d['emergencies'] === 1 ? ' emergency' : ' emergencies') : '' }}</span></div></section>
      <section class="panel"><header><h2>Requests by day</h2></header><div class="pad"><sy-chart [rows]="d['days']" x="day" mode="line" [series]="series" label="Help requests by day" [height]="220" /></div></section>
      <div class="g">@for (t of TABLES; track t[0]) { <section class="panel"><header><h2>{{ t[1] }}</h2></header>@if (d[t[0]].length) { <div class="grid-table"><table><thead><tr><th>{{ t[2] }}</th><th class="r">Requests</th><th class="r">Waiting</th><th class="r">First answer</th><th class="r">Solved in</th></tr></thead><tbody>@for (r of d[t[0]]; track r.name) { <tr><td><b>{{ r.name }}</b></td><td class="r num">{{ r.n }}</td><td class="r num">{{ r.open }}</td><td class="r num">{{ length(r.answer) }}</td><td class="r num">{{ length(r.done) }}</td></tr> }</tbody></table></div> } @else { <p class="pad faint">Nothing in this time.</p> }</section> }</div>
    } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.head select{width:170px}.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(460px,100%),1fr));gap:16px;margin-top:16px}.r{text-align:right}td b{font-weight:560}`,
})
export class PHelpReport {
  private api = inject(Api); private ui = inject(Ui); days = signal(30); d = signal<Row | null>(null); length = length; Math = Math; series = [{ key: 'n', label: 'Asked', color: 'var(--s1)' }, { key: 'solved', label: 'Solved', color: 'var(--s2)' }]; TABLES = [['companies', 'By company', 'Company'], ['topics', 'By topic', 'Topic'], ['people', 'By person', 'Person']];
  constructor() { effect(() => { const n = this.days(); this.api.get('/platform/help-report?days=' + n).then((d) => n === this.days() && this.d.set(d)).catch(this.ui.err); }); }
}
