import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** Messages of callers: what they want in one line, all they said, and who took care of it. */
@Component({
  selector: 'sy-voicemail', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Voicemail</h1><p>Messages that callers left {{ api.can('recordings.listen') ? 'for the team' : 'for you and your queues' }}.</p></div>@if (setup) { <a class="btn" routerLink="/voicemail-settings"><sy-icon name="gear" [size]="15" />Settings</a> }</div>
    @if (setup && d() && !d()!['counts'].writes) { <p class="note row wrap"><span class="grow">Messages can also be written out, with what the caller wants in one line.</span><a class="btn small" routerLink="/voicemail-settings">Switch it on</a></p> }
    <div class="fbar"><div class="seg fit">@for (s of states; track s[0]) { <button type="button" [class.on]="show() === s[0]" (click)="set(s[0])">{{ s[1] }}@if (d()?.['counts'][s[2]]; as n) { <span class="num cnt" [class.hot]="s[0] === 'urgent'">{{ n }}</span> }</button> }</div><label class="find"><sy-icon name="search" [size]="16" /><input class="in" type="search" aria-label="Search messages" placeholder="Words, name or number" #q (input)="type(q.value)"></label></div>
    @if (d(); as d) { @for (v of d['rows']; track v.id) { <article class="panel" [class.new]="!v.heard_at && !v.done_at" [class.hot]="v.urgent && !v.done_at" [class.done]="v.done_at">
        <div class="who"><span class="face">{{ v.name || v.from_number | initials }}</span><div class="tx"><b class="cut">@if (v.contact_id && people) { <a [routerLink]="'/contacts/' + v.contact_id">{{ v.name || v.from_number }}</a> } @else { {{ v.name || v.from_number || 'Unknown number' }} }</b><small>{{ v.created_at | ago }}{{ v.queue ? ', for ' + v.queue : v.extension ? ', for extension ' + v.extension : '' }}</small></div></div>
        <div class="say"><div class="row wrap tags">@if (v.urgent) { <span class="tag bad">Urgent</span> }@if (v.wants) { <span class="tag" dir="auto">{{ v.wants }}</span> }@if (!v.heard_at && !v.done_at) { <span class="tag wrapup">New</span> }@if (v.done_at) { <span class="tag">Done{{ v.done_by ? ' by ' + v.done_by : '' }}</span> }</div>
          @if (v.gist) { <p class="gist" dir="auto">{{ v.gist }}</p> }
          @if (v.words) { <p class="words" dir="auto" [class.short]="!all().has(v.id) && v.gist">{{ v.words }}</p>@if (v.gist && v.words.length > 200) { <button type="button" class="link" (click)="more(v.id)">{{ all().has(v.id) ? 'Show less' : 'Show all' }}</button> } }
          @else if (v.text_state === 'waiting') { <p class="faint">The text is on its way.</p> }@else if (v.text_state === 'failed') { <p class="faint">It could not be written out. {{ v.text_error }}</p> }@else if (v.text_state === 'done') { <p class="faint">Nobody spoke.</p> }
          @if (v.call_back) { <p class="wants" dir="auto"><b>Call back:</b> {{ v.call_back }}</p> }
          <sy-player [path]="'/recordings/' + v.id + '/audio'" [seconds]="v.seconds" /></div>
        <div class="acts">@if (desk.usesPhone() && (num(v.call_back) || v.from_number)) { <button class="btn small main" (click)="desk.dial(num(v.call_back) || v.from_number)"><sy-icon name="phone" [size]="14" />Call back</button>} <button class="btn small" [class.main]="!v.done_at && !desk.usesPhone()" (click)="done(v)">{{ v.done_at ? 'Open it again' : 'Done' }}</button>@if (!v.words && d['counts'].writes && v.text_state !== 'waiting' && v.text_state !== 'done') { <button class="btn small" (click)="write(v)">Write it out</button> }<button class="btn small" (click)="open.set(v.call_id)">Details</button></div></article> }
      @empty { <div class="panel empty"><h3>{{ word || show() === 'done' ? 'No message like this' : show() === 'urgent' ? 'Nothing urgent' : 'No open message' }}</h3><p>When nobody takes a call, the caller can leave a message. It is kept here.</p></div> }
      @if (d['total'] > d['rows'].length) { <button class="btn mid" (click)="size = size + 30; load()">Show more ({{ d['total'] - d['rows'].length }})</button> } } @else { <div class="skeleton" style="height:260px"></div> }</div>
    @if (open(); as o) { <sy-call-detail [id]="o" [close]="shut" /> }`,
  styles: `.fbar{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:14px}.fbar .seg{max-width:100%;overflow-x:auto}.fbar .seg button{flex:none}.find{position:relative;flex:1 1 200px;max-width:320px}.find sy-icon{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--ink-3)}.find .in{padding-left:34px;width:100%}.cnt{margin-left:7px;color:var(--ink-3)}.cnt.hot{color:var(--bad);font-weight:650}.note{margin:0 0 14px}
    article{display:grid;grid-template-columns:230px minmax(0,1fr) 150px;gap:22px;padding:18px 20px;margin-bottom:12px;align-items:start;border-inline-start:3px solid transparent}article.new{border-inline-start-color:var(--accent)}article.hot{border-inline-start-color:var(--bad)}.done .gist,.done .words,.done .wants{color:var(--ink-2)}.who{display:flex;gap:12px;align-items:center;min-width:0}.tx{min-width:0}.tx b{display:block;font-weight:600}.tx a{color:inherit}.tx a:hover{color:var(--accent)}small{color:var(--ink-3);font-size:12.5px}.say{display:grid;gap:8px;min-width:0}.say p{margin:0}.tags:empty{display:none}.tags{gap:6px}.gist{font-size:16px;font-weight:600;line-height:1.45}.wants{font-size:14px;color:var(--ink)}.wants b{font-weight:600;color:var(--ink-2)}.words{font-size:14px;line-height:1.6;color:var(--ink-2);white-space:pre-wrap;overflow-wrap:anywhere}.words.short{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.link{border:0;background:none;color:var(--accent);font:inherit;font-size:13px;font-weight:600;padding:0;cursor:pointer;justify-self:start}.acts{display:grid;gap:7px}.acts small{text-align:center}.mid{display:flex;margin:14px auto 0}
    @media(max-width:900px){article{grid-template-columns:minmax(0,1fr);gap:14px}.acts{display:flex;flex-wrap:wrap;align-items:center}}`,
})
export class Voicemail {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui); setup = this.api.can('settings.edit'); people = this.api.can('contacts.view') && this.api.mod('crm'); d = signal<Row | null>(null); open = signal<number | null>(null); show = signal('open'); all = signal(new Set<number>()); word = ''; size = 30; private t: any; private no = 0; shut = () => { this.open.set(null); this.load(); };
  states: [string, string, string][] = [['open', 'Open', 'open'], ['urgent', 'Urgent', 'urgent'], ['done', 'Done', ''], ['', 'All', '']];
  constructor() { this.load(); let w: any; const ref = inject(DestroyRef); inject(Live).on('voicemail', () => { clearTimeout(w); w = setTimeout(() => this.load(), 400); }, ref); ref.onDestroy(() => clearTimeout(w)); }
  async load() { const n = ++this.no; try { const d = await this.api.get('/desk/voicemails?' + new URLSearchParams({ show: this.show(), q: this.word, size: String(this.size) })); if (n === this.no) this.d.set(d); } catch (e) { this.ui.err(e); } }
  set(s: string) { this.show.set(s); this.size = 30; this.load(); } type(v: string) { clearTimeout(this.t); this.t = setTimeout(() => { this.word = v.trim(); this.load(); }, 250); }
  num = (t: string) => (/^[+\d][\d\s()./-]{6,}$/.test(t ?? '') ? t : '');
  more(id: number) { this.all.update((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; }); }
  async done(v: Row) { if ((await this.ui.run(this.api.post('/desk/voicemails/' + v['id'], { done: !v['done_at'] }))) !== undefined) this.load(); }
  async write(v: Row) { if ((await this.ui.run(this.api.post('/desk/voicemails/' + v['id'], { write: true }), 'The text comes in a moment.')) !== undefined) this.load(); }
}

/** Text of messages, and who hears them. */
@Component({
  selector: 'sy-voicemail-settings', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Voicemail settings</h1><p>What happens with a message that a caller leaves.</p></div><button class="btn main" [disabled]="busy() || !s()" (click)="save()">Save</button></div>
    @if (err()) { <p class="note bad" role="alert">{{ err() }}</p> }
    @if (s(); as s) { <div class="form"><section class="panel pad"><h2>As text</h2>@if (problem()) { <p class="note warn row wrap"><span class="grow">{{ problem() }}</span>@if (ai) { <a class="btn small" routerLink="/ai/voice">Voice settings</a> }</p> }
        <div class="sws"><span id="v-on">Write every message out<small>The text stands on the voicemail page, in the call, and in the email about it.</small></span><button type="button" class="sw" role="switch" [attr.aria-checked]="s['enabled']" aria-labelledby="v-on" (click)="put({ enabled: !s['enabled'] })"><i></i></button></div>
        @if (s['enabled']) { <div class="sws"><span id="v-sum">Say in one line what the caller wants<small>Also what to do next, and the number to call back when they name another one.</small></span><button type="button" class="sw" role="switch" [attr.aria-checked]="s['sum_up']" aria-labelledby="v-sum" (click)="put({ sum_up: !s['sum_up'] })"><i></i></button></div>
          @if (s['sum_up']) { <label class="field"><span>Language of this line</span><input class="in lang" maxlength="40" list="v-langs" [ngModel]="s['language']" (ngModelChange)="put({ language: $event })" placeholder="English"><datalist id="v-langs"><option>English</option><option>Urdu</option><option>Arabic</option><option>Hindi</option><option>Spanish</option><option>French</option></datalist><small class="help">Whatever language the caller speaks.</small></label>
            <label class="field"><span>What counts as urgent</span><textarea class="in" rows="3" maxlength="1000" [ngModel]="s['urgent']" (ngModelChange)="put({ urgent: $event })" placeholder="A delivery for today is missing. Somebody is stuck in the shop. A customer wants to cancel a contract."></textarea><small class="help">Urgent messages stand out, and the email about them says so. Empty: the AI judges by itself.</small></label> }
          <div class="sws"><span id="v-hide">Hide card and account numbers<small>Long numbers are replaced in the text. The sound stays as it is.</small></span><button type="button" class="sw" role="switch" [attr.aria-checked]="s['hide_numbers']" aria-labelledby="v-hide" (click)="put({ hide_numbers: !s['hide_numbers'] })"><i></i></button></div> }</section>
      <section class="panel pad"><h2>Who hears them</h2><div class="sws"><span id="v-q">Everybody who works in a queue hears the messages for this queue<small>Otherwise only people who may hear all recordings.</small></span><button type="button" class="sw" role="switch" [attr.aria-checked]="s['queue_people']" aria-labelledby="v-q" (click)="put({ queue_people: !s['queue_people'] })"><i></i></button></div><p class="faint">A message for an extension always goes to its owner.</p></section></div> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: '.form{display:grid;gap:16px;max-width:760px}section{display:grid;gap:17px}h2{font-size:15px;margin:0}section p{margin:0}.sws{display:flex;gap:18px;justify-content:space-between;align-items:center;font-size:14px}.sws small{display:block;color:var(--ink-3);font-size:12.5px;margin-top:2px}.lang{max-width:260px}.help{margin:0}',
})
export class VoicemailSettings {
  private api = inject(Api); private ui = inject(Ui); ai = this.api.can('ai.edit') && this.api.mod('ai'); s = signal<Row | null>(null); problem = signal(''); err = signal(''); busy = signal(false);
  constructor() { this.api.get('/voicemail-setup').then((r) => { this.problem.set(r.problem); this.s.set(r.setup); }).catch(this.ui.err); }
  put(v: Row) { this.err.set(''); this.s.update((s) => s && { ...s, ...v }); }
  async save() { this.busy.set(true); this.err.set(''); try { this.s.set((await this.api.put('/voicemail-setup', this.s())).setup); this.ui.say('Saved.'); } catch (e) { this.err.set((e as Error).message); } finally { this.busy.set(false); } }
}
