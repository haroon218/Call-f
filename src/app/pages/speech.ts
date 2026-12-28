import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, clock, moment, parts, pct, words } from '../core/util';
import { KIT } from '../kit';
import { Many } from '../kit/many';
import { Scores } from '../kit/scores';
import { RESULT, marked, mood } from './call';

/** Finds calls by the words that were said in them. */
@Component({
  selector: 'sy-call-search', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Search in calls</h1><p>Find a call by what was said. Put a sentence in quotes to find it word for word.</p></div></div>
    <section class="panel look"><form class="big" (ngSubmit)="put('q', text)"><sy-icon name="search" [size]="19" /><input class="in" type="search" name="q" placeholder="For example: refund, or “cancel my order”" aria-label="Words" [(ngModel)]="text" (search)="put('q', text)"><select class="in" aria-label="Who said it" [ngModel]="f()['side'] ?? ''" name="s" (ngModelChange)="put('side', $event)"><option value="">Anybody said it</option><option value="customer">The customer said it</option><option value="agent">We said it</option></select><button class="btn main">Search</button></form>
      <div class="row wrap flt">
        <select class="in" aria-label="Time" [ngModel]="days()" (ngModelChange)="days.set($event); page.set(1)"><option [ngValue]="0">Any time</option><option [ngValue]="1">Today</option><option [ngValue]="7">Last 7 days</option><option [ngValue]="30">Last 30 days</option><option [ngValue]="90">Last 90 days</option></select>
        <select class="in" aria-label="Mood" [ngModel]="f()['mood'] ?? ''" (ngModelChange)="put('mood', $event)"><option value="">Any mood</option><option value="unhappy">Unhappy customer</option><option value="neutral">Neutral</option><option value="happy">Happy customer</option></select>
        <select class="in" aria-label="Result" [ngModel]="f()['result'] ?? ''" (ngModelChange)="put('result', $event)"><option value="">Any result</option>@for (r of results; track r[0]) { <option [value]="r[0]">{{ r[1] }}</option> }</select>
        @if (groups().length) { <select class="in" aria-label="Words" [ngModel]="+(f()['word'] ?? 0)" (ngModelChange)="put('word', $event || '')"><option [ngValue]="0">Any words</option>@for (g of groups(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }</select> }
        <sy-pick class="p" ref="users" placeholder="Agent" label="Agent" [value]="f()['agent'] ? +f()['agent'] : null" (valueChange)="put('agent', $event)" /><sy-pick class="p" ref="queues" placeholder="Queue" label="Queue" (valueChange)="put('queue', $event)" />
        @if (f()['topic']) { <button type="button" class="tag accent" (click)="put('topic', '')">{{ f()['topic'] | words }}<sy-icon name="x" [size]="13" /></button> }@if (any()) { <button type="button" class="btn small quiet" (click)="clear()">Clear</button> }</div></section>
    @if (rows(); as rs) { <p class="n">{{ total() | money }} {{ total() === 1 ? 'call' : 'calls' }}{{ any() ? ' found' : ' written down' }}</p>
      <ul>@for (c of rs; track c['id']) { <li class="panel" [attr.data-call]="c['id']"><a [routerLink]="['/calls', c['id']]" [queryParams]="{ q: f()['q'] || null, line: c['lines']?.[0]?.id ?? null }"><div class="row top"><sy-icon [name]="c['direction'] === 'inbound' ? 'in' : 'outgoing'" [size]="16" /><b>{{ c['contact'] || (c['direction'] === 'outbound' ? c['to_number'] : c['from_number']) }}</b><span class="muted">{{ c['agent'] ? 'with ' + c['agent'] : '' }}</span><span class="grow"></span>@if (mood(c['mood'])[1]) { <span [class]="'tag ' + mood(c['mood'])[1]">{{ mood(c['mood'])[0] }}</span> }@for (w of c['words']; track w.name) { <span class="tag ring">{{ w.mode === 'missing' ? 'Not said: ' : '' }}{{ w.name }}</span> }@if (c['score'] !== null) { <span class="tag num">Score {{ c['score'] | money }}%</span> }</div>
          @if (c['summary']) { <p>{{ c['summary'] }}</p> }
          @for (l of c['lines']; track l.id) { <blockquote [class.cu]="l.who === 'customer'"><small class="num">{{ clock(l.at_ms / 1000) }}</small><span dir="auto">@for (m of parts(l.body); track $index) {<span [class.mk]="m.on">{{ m.t }}</span>}</span></blockquote> }
          <small>{{ c['started_at'] | when }}, {{ c['seconds'] | clock }}{{ c['topic'] ? ', ' + c['topic'] : '' }}{{ c['queue'] ? ', queue ' + c['queue'] : '' }}</small></a></li> }
        @empty { <li class="panel"><div class="empty"><h3>{{ any() ? 'Nothing found' : 'No call is written down yet' }}</h3><p>{{ any() ? 'Try other words, or take away a filter.' : 'Turn it on, and the AI writes down what is said in each call.' }}</p>@if (!any() && setup) { <a class="btn main" routerLink="/written-calls">Written calls</a> }</div></li> }</ul>
      @if (total() > 25) { <footer><span class="faint">{{ (page() - 1) * 25 + 1 }} to {{ min(page() * 25, total()) }} of {{ total() | money }}</span><button class="btn small" [disabled]="page() === 1" (click)="page.set(page() - 1)">Newer</button><button class="btn small" [disabled]="page() * 25 >= total()" (click)="page.set(page() + 1)">Older</button></footer> }
    } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.look{padding:14px 16px;display:grid;gap:12px}.big{display:flex;gap:10px;align-items:center;position:relative}.big sy-icon{position:absolute;left:13px;color:var(--ink-3)}.big input{padding-left:42px;height:44px;font-size:15.5px;flex:1;min-width:0}.big select{width:200px;height:44px}.big .btn{height:44px}.flt .in{width:auto}.p{width:150px}.n{margin:16px 2px 10px;color:var(--ink-2);font-size:13px}ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}li a{display:grid;gap:7px;padding:14px 16px;color:inherit}li a:hover{background:var(--raised)}li a:hover .top b{color:var(--accent)}.top{flex-wrap:wrap;gap:8px}.top sy-icon{color:var(--ink-3)}.top b{font-weight:600}p{line-height:1.5}small{color:var(--ink-3);font-size:12.5px}blockquote{margin:0;display:flex;gap:10px;padding:5px 12px;border-left:3px solid var(--s1);background:var(--sunk);border-radius:0 5px 5px 0;line-height:1.5}blockquote.cu{border-color:var(--s4)}blockquote small{padding-top:2px}.mk{background:var(--ring-bg);color:var(--ring);border-radius:3px;padding:0 2px;font-weight:560}footer{display:flex;gap:8px;align-items:center;justify-content:flex-end;padding:14px 2px}
    @media(max-width:700px){.big{flex-wrap:wrap}.big input{flex:1 0 100%}.big sy-icon{top:13px}.big select{flex:1;width:auto}}`,
})
export class CallSearch {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router);
  q = input<string>(); topic = input<string>(); word = input<string>(); agent = input<string>(); moodIn = input<string>(undefined, { alias: 'mood' }); resultIn = input<string>(undefined, { alias: 'result' });
  f = signal<Row>({}); days = signal(0); page = signal(1); rows = signal<Row[] | null>(null); total = signal(0); groups = signal<Row[]>([]); text = ''; private n = 0;
  clock = clock; mood = mood; min = Math.min; results = Object.entries(RESULT); setup = (this.api.me()?.['menu'] ?? []).some((m: Row) => m['key'] === 'call_text');
  any = computed(() => Object.values(this.f()).some(Boolean) || !!this.days());
  parts = (s: string) => { const q: string = this.f()['q'] ?? ''; return marked(s, [...[...q.matchAll(/["“”]([^"“”]+)["“”]/g)].map((m) => m[1]), ...q.replace(/["“”]/g, ' ').split(/\s+/).filter((w) => w && w[0] !== '-' && w.toLowerCase() !== 'or')]); };
  constructor() {
    this.api.get('/r/call_words?size=100').then((r) => this.groups.set(r.rows), () => 0);
    effect(() => { const f: Row = { q: this.q(), topic: this.topic(), word: this.word(), agent: this.agent(), mood: this.moodIn(), result: this.resultIn() }; untracked(() => { this.text = f['q'] ?? ''; this.f.set(Object.fromEntries(Object.entries(f).filter((x) => x[1]))); }); });
    effect(() => { const f = this.f(), d = this.days(), p = this.page(); untracked(() => this.load(f, d, p)); });
  }
  put(k: string, v: any) { this.page.set(1); this.f.update((f) => { const x = { ...f, [k]: v }; if (!v) delete x[k]; return x; }); }
  clear() { this.text = ''; this.days.set(0); this.page.set(1); if (this.router.url.includes('?')) this.router.navigate(['/call-search']); else this.f.set({}); }
  async load(f: Row, d: number, p: number) {
    const n = ++this.n, u = new URLSearchParams({ page: String(p) }); for (const [k, v] of Object.entries(f)) u.set(k, String(v).replace(/[“”]/g, '"'));
    if (d) { const t = parts(Date.now()).key; u.set('from', new Date(+moment(t, 0) - (d - 1) * 864e5).toISOString()); }
    const r = await this.api.get('/call-texts?' + u).catch(this.ui.err); if (n === this.n) { this.rows.set(r?.rows ?? []); this.total.set(r?.total ?? 0); }
  }
}

/** Which calls are written down, and what the AI does with them. */
@Component({
  selector: 'sy-written-calls', imports: [...KIT, Many], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Written calls</h1><p>The AI listens to recorded calls, writes down what was said, and sums it up for your team.</p></div>@if (s()) { <button class="btn main" (click)="save()" [disabled]="busy()">Save</button> }</div>
    @if (s(); as s) { <div class="cols"><div class="stack">
      <section class="panel pad top"><span class="face" [class.off]="!s['enabled']"><sy-icon name="ear" [size]="20" /></span><div class="grow"><b>{{ s['enabled'] ? 'Calls are written down' : 'Calls are not written down' }}</b><p>{{ problem() || (s['enabled'] ? 'A few moments after each call, its text is on the page of the call.' : 'Turn it on, and choose below which calls you want.') }}</p></div><label class="turn"><input type="checkbox" [checked]="s['enabled']" [disabled]="!!problem() && !s['enabled']" (change)="put('enabled', !s['enabled'])"><span>{{ s['enabled'] ? 'On' : 'Off' }}</span></label></section>
      <section class="panel pad"><h2>Which calls</h2><div class="row wrap">@for (d of dirs; track d[0]) { <label class="chip" [class.on]="s['directions'].includes(d[0])"><input type="checkbox" class="sr" [checked]="s['directions'].includes(d[0])" (change)="flip(d[0])">{{ d[1] }}</label> }</div>
        <div><span class="label">Only from these queues</span><sy-many ref="queues" [value]="s['queues']" (valueChange)="put('queues', $event ?? [])" /><p class="help">Leave it empty for all calls, also those without a queue.</p></div>
        <div class="two"><label class="field"><span>Share of the calls (%)</span><input class="in" type="number" min="1" max="100" [ngModel]="s['share']" (ngModelChange)="put('share', $event)"></label><label class="field"><span>At least this long (seconds)</span><input class="in" type="number" min="0" max="3600" [ngModel]="s['min_seconds']" (ngModelChange)="put('min_seconds', $event)"></label></div><p class="help">Only recorded calls can be written down. Calls that the AI answers are always kept as text, without a charge for listening.</p></section>
      <section class="panel pad"><h2>What the AI does</h2>
        @for (o of does; track o[0]) { <label class="opt"><input type="checkbox" [checked]="s[o[0]]" (change)="put(o[0], !s[o[0]])"><span><b>{{ o[1] }}</b><small>{{ o[2] }}</small></span></label> }
        <div class="two"><label class="field"><span>Language of the notes</span><input class="in" maxlength="40" placeholder="The language of the call" [ngModel]="s['language']" (ngModelChange)="put('language', $event)"></label></div>
        <label class="field"><span>What the AI should know about you</span><textarea class="in" rows="4" maxlength="3000" placeholder="Your products, names and short forms, so that the notes are right" [ngModel]="s['about']" (ngModelChange)="put('about', $event)"></textarea></label></section>
      <section class="panel pad"><h2>Privacy</h2>
        @for (o of privacy; track o[0]) { <label class="opt"><input type="checkbox" [disabled]="o[0] === 'silence_numbers' && !s['hide_numbers']" [checked]="s[o[0]] && (o[0] !== 'silence_numbers' || s['hide_numbers'])" (change)="put(o[0], !s[o[0]])"><span><b>{{ o[1] }}</b><small>{{ o[2] }}</small></span></label> }
        <div class="two"><label class="field"><span>Delete the text after (days)</span><input class="in" type="number" min="0" max="3650" [ngModel]="s['keep_days']" (ngModelChange)="put('keep_days', $event)"></label></div><p class="help">0 keeps it as long as the call. Tell your callers that calls are recorded and checked: the sentence for that is in the settings.</p></section>
    </div><aside class="stack">
      <section class="panel pad side"><h2>What it costs</h2>@if (price()) { <p class="num big">{{ price() | money: cur() }}</p><p class="muted">for each started minute of a call. The note and the score are charged like every other answer of the AI.</p> } @else { <p class="muted">Listening is not charged at the moment. The note and the score are charged like every other answer of the AI.</p> }</section>
      <section class="panel pad side"><h2>Then</h2><a routerLink="/call-search"><sy-icon name="search" [size]="16" />Search in calls</a><a routerLink="/call-words"><sy-icon name="tag" [size]="16" />Choose words that mark a call</a><a routerLink="/scorecards"><sy-icon name="list" [size]="16" />Let the AI score calls</a><a routerLink="/reports/speech"><sy-icon name="chart" [size]="16" />Conversation report</a></section></aside></div>
    } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}.stack{gap:16px}section.pad{display:grid;gap:14px}h2{font-size:15.5px}.top{display:flex!important;align-items:center;gap:14px!important}.top p{color:var(--ink-2);margin-top:2px}.face{width:42px;height:42px;border-radius:9px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent);flex:none}.face.off{background:var(--sunk);color:var(--ink-3)}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.help{color:var(--ink-3);font-size:12.5px;margin-top:4px}.opt{display:flex;gap:11px;align-items:flex-start;cursor:pointer}.opt input{margin-top:3px}.opt b{font-weight:560;display:block}small{color:var(--ink-2);font-size:13px}.chip{display:inline-flex;align-items:center;height:32px;padding:0 13px;border-radius:6px;border:1px solid var(--edge);background:var(--surface);cursor:pointer;font-size:13.5px}.chip.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent);font-weight:560}.chip:focus-within{outline:2px solid var(--accent);outline-offset:1px}.turn{display:flex;gap:8px;align-items:center;font-weight:560}.big{font-size:24px;font-weight:640}.side{gap:8px!important}.side a{display:flex;gap:9px;align-items:center;padding:7px 0}
    @media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}}@media(max-width:560px){.two{grid-template-columns:1fr}.top{flex-wrap:wrap}}`,
})
export class WrittenCalls {
  private api = inject(Api); private ui = inject(Ui); s = signal<Row | null>(null); problem = signal(''); price = signal(0); cur = signal(''); busy = signal(false);
  dirs = [['inbound', 'Calls that come in'], ['outbound', 'Calls that you make'], ['internal', 'Calls between colleagues']];
  does = [['sum_up', 'Write a note', 'What the customer wanted, what was agreed, the next steps, the topic and the mood. It is in the history of the contact too.'], ['coach', 'Give the agent a tip', 'One thing that went well, and one for next time.'], ['score', 'Score the call', 'With each scorecard that the AI may use. People can correct a score, and agents can say why it is wrong.']];
  privacy = [['agents_see', 'Agents see their own calls', 'They can read and hear the calls that they had, and see their scores.'], ['hide_numbers', 'Hide card and account numbers', 'Long numbers are taken out before anything is saved or read by the AI. Phone numbers and order numbers stay.'], ['silence_numbers', 'Silence them in the recording too', 'The sentence with the card number becomes silent for good, also for administrators. It needs the option above.']];
  constructor() { this.load(); }
  private async load() { const r = await this.ui.run(this.api.get('/call-text-setup')); if (r) { this.s.set(r['setup']); this.problem.set(r['problem']); this.price.set(r['price']); this.cur.set(r['currency']); } }
  put(k: string, v: any) { this.s.update((s) => ({ ...s!, [k]: v })); }
  flip(d: string) { const l: string[] = this.s()!['directions']; this.put('directions', l.includes(d) ? l.filter((x) => x !== d) : [...l, d]); }
  async save() { this.busy.set(true); await this.ui.run(this.api.put('/call-text-setup', this.s()!).then(() => true), 'Saved.'); this.busy.set(false); }
}

/** What an agent sees about the own calls. */
@Component({
  selector: 'sy-my-scores', imports: [...KIT, Scores], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>My scores</h1><p>How your calls went, and what helps you most next time. You can say so when a score is wrong.</p></div></div>
    @if (d(); as d) { @let t = d['totals']; @if (d['rows'].length || d['tips'].length) {
      <div class="tiles"><div class="panel"><span>Average, last 30 days</span><b class="num">{{ t.month === null ? '–' : round(t.month) + '%' }}</b><small>{{ t.month !== null && t.before !== null ? (t.month >= t.before ? round(t.month - t.before) + ' points better than before' : round(t.before - t.month) + ' points less than before') : 'of all scored calls' }}</small></div><div class="panel"><span>Calls that reach the goal</span><b class="num">{{ pct(t.good, t.n) }}%</b><small>{{ t.good }} of {{ t.n }} calls in 60 days</small></div>@if (d['questions'].length) { <div class="panel"><span>Best at</span><b class="txt">{{ d['questions'].at(-1).name }}</b><small>{{ d['questions'].at(-1).n }}% of the points</small></div><div class="panel"><span>Practise this</span><b class="txt">{{ d['questions'][0].name }}</b><small>{{ d['questions'][0].n }}% of the points</small></div> }</div>
      <div class="cols"><section class="panel"><header><h2>Scored calls</h2></header><ul>@for (r of d['rows']; track r.id) { <li [attr.data-score]="r.id"><button type="button" class="go" (click)="open.set(open() === r.id ? 0 : r.id)" [attr.aria-expanded]="open() === r.id"><b class="num sc" [class.low]="r.score < r.target">{{ round(r.score) }}%</b><span class="grow"><b>{{ r.contact }}</b><small>{{ r.topic ? (r.topic | words) + ', ' : '' }}{{ r.started_at | when }}</small></span>@if (r.state === 'disputed') { <span class="tag ring">Being checked</span> } @else if (r.answer) { <span class="tag accent">Answered</span> }<sy-icon [name]="open() === r.id ? 'up' : 'down'" [size]="16" /></button>
          @if (open() === r.id) { <div class="in2"><sy-scores [call]="r.call_id" [reviews]="[{ ...r, agent_id: me }]" (changed)="load()" /><a class="btn small" [routerLink]="['/calls', r.call_id]">Read and hear the call</a></div> }</li> } @empty { <li class="pad faint">None of your calls has a score yet.</li> }</ul></section>
        <aside class="stack">@if (d['questions'].length) { <section class="panel"><header><h2>By question</h2></header><ul class="qs">@for (q of d['questions']; track q.name) { <li><div class="row"><span class="grow">{{ q.name }}</span><b class="num">{{ q.n }}%</b></div><i class="track"><i [style.width.%]="q.n"></i></i></li> }</ul></section> }
          @if (d['tips'].length) { <section class="panel"><header><h2>Tips from your last calls</h2></header>@for (x of d['tips']; track x.call_id) { <a class="tip" [routerLink]="['/calls', x.call_id]">@if (x.good) { <p><b>Good</b>{{ x.good }}</p> }@if (x.better) { <p><b>Next time</b>{{ x.better }}</p> }<small>{{ x.started_at | when }}</small></a> }</section> }</aside></div>
    } @else { <section class="panel"><div class="empty"><h3>No scores yet</h3><p>When somebody scores one of your calls, you see the points and the comment here.</p></div></section> } } @else { <div class="skeleton" style="height:380px"></div> }</div>`,
  styles: `.qs{padding:8px 16px}.qs li{padding:8px 0;border:0;font-size:13.5px}.qs b{font-weight:600}.track{display:block;height:5px;border-radius:3px;background:var(--sunk);margin-top:5px;overflow:hidden}.track i{display:block;height:100%;background:var(--accent);border-radius:3px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:16px}.tiles div{padding:15px 16px;display:grid;gap:3px;align-content:start}.tiles span,small{color:var(--ink-2);font-size:13px}.tiles b{font-size:26px;font-weight:640;letter-spacing:-.02em}.tiles .txt{font-size:16px;letter-spacing:0;line-height:1.35}.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}.stack{gap:16px}ul{list-style:none;margin:0;padding:0}li{border-bottom:1px solid var(--line)}li:last-child{border:0}.go{display:flex;gap:14px;align-items:center;width:100%;padding:11px 16px;text-align:left}.go:hover{background:var(--raised)}.go b{font-weight:580}.go small{display:block}.sc{width:48px;font-size:16px}.low{color:var(--bad)}.in2{background:var(--sunk);border-top:1px solid var(--line);padding-bottom:14px}.in2 .btn{margin:0 16px}.tip{display:grid;gap:5px;padding:12px 16px;color:inherit;border-bottom:1px solid var(--line)}.tip:last-child{border:0}.tip:hover{background:var(--raised)}.tip p{line-height:1.45;font-size:13.5px}.tip b{display:block;font-size:12.5px;color:var(--ink-3);font-weight:560}
    @media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}}`,
})
export class MyScores {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); open = signal(0); pct = pct; round = Math.round; me = this.api.me()?.['id']; words = words;
  constructor() { this.load(); }
  async load() { const r = await this.api.get('/my-scores').catch(this.ui.err); if (r) this.d.set(r); }
}

/** Scores of all agents. The first look goes to those that need a person. */
@Component({
  selector: 'sy-quality', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Quality scores</h1><p>Every scored call. Check what the AI gave, answer agents, and open a call to hear why.</p></div></div>
    <div class="row wrap" style="margin-bottom:14px" role="group" aria-label="Which scores">@for (m of marks; track m[0]) { <button type="button" class="chip" [class.on]="is() === m[0]" [attr.aria-pressed]="is() === m[0]" (click)="is.set(m[0])">{{ m[1] }}@if (n()[m[0]]; as k) { <b class="num">{{ k | money }}</b> }</button> }</div>
    <sy-table res="qa_reviews" [extra]="{ is: is() }" [noAdd]="true" [custom]="true" (opened)="router.navigate(['/calls', $event['call_id']])" live="changed" /></div>`,
  styles: `.chip{display:inline-flex;gap:8px;align-items:center;height:32px;padding:0 13px;border-radius:6px;border:1px solid var(--edge);background:var(--surface);font-size:13.5px}.chip b{font-weight:600;color:var(--ink-3)}.chip.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent);font-weight:560}.chip.on b{color:inherit}`,
})
export class Quality {
  private api = inject(Api); desk = inject(Desk); router = inject(Router); is = signal(''); n = signal<Row>({});
  marks = [['', 'All'], ['check', 'Not checked yet'], ['disputed', 'Agent does not agree'], ['low', 'Below the goal'], ['failed', 'Failed'], ['changed', 'Changed by a person']];
  constructor() { for (const m of this.marks) if (m[0]) this.api.get(`/r/qa_reviews?size=1&f.is=${m[0]}`).then((r) => this.n.update((n) => ({ ...n, [m[0]]: r.total })), () => 0); }
}
