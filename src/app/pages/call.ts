import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChildren } from '@angular/core';
import { Location } from '@angular/common';
import { Api, ApiError } from '../core/api';
import { Desk } from '../core/desk';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, clock, pct, words } from '../core/util';
import { KIT, Player } from '../kit';
import { CallSteps } from '../kit/callsteps';
import { Scores } from '../kit/scores';

const LETTER = /[\p{L}\p{N}]/u;
/** Splits a text so that the words that somebody looks for can be marked. */
export function marked(text: string, find: string[]): { t: string; on: boolean }[] {
  const l = find.map((x) => x.trim()).filter(Boolean).sort((a, b) => b.length - a.length); if (!l.length) return [{ t: text, on: false }];
  const re = new RegExp('(' + l.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'giu'), out: { t: string; on: boolean }[] = []; let at = 0;
  for (const m of text.matchAll(re)) { const i = m.index!, e = i + m[0].length; if (LETTER.test(text[i - 1] ?? '') || LETTER.test(text[e] ?? '')) continue; if (i > at) out.push({ t: text.slice(at, i), on: false }); out.push({ t: m[0], on: true }); at = e; }
  if (at < text.length) out.push({ t: text.slice(at), on: false }); return out;
}
export const RESULT: Record<string, string> = { solved: 'Solved', open: 'Something is still open', unsolved: 'Not solved', none: 'No real conversation' };
const MOOD: Record<string, [string, string]> = { happy: ['Happy customer', 'free'], neutral: ['Neutral customer', ''], unhappy: ['Unhappy customer', 'bad'] };
export const mood = (m: string) => MOOD[m] ?? ['', ''];

/** One call on its own page: the sound, the words, the note, the scores. */
@Component({
  selector: 'sy-call-page', imports: [...KIT, CallSteps, Scores], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">
    @if (d(); as d) { @let c = d['call']; @let x = t();
      <div class="head"><div><button class="back" (click)="loc.back()"><sy-icon name="left" [size]="15" />Back</button><h1>@if (c.contact_id && api.can('contacts.view')) { <a [routerLink]="['/contacts', c.contact_id]">{{ c.contact }}</a> } @else { {{ c.contact || other(c) }} }</h1>
        <p>{{ c.direction | words }} call, {{ c.started_at | when }}{{ c.agent ? ', with ' + c.agent : '' }}{{ c.queue ? ', queue ' + c.queue : '' }}</p></div>
        <div class="row wrap">@if (x?.state === 'done' && hear) { <button class="btn" (click)="ask()"><sy-icon name="refresh" [size]="16" />Write it down again</button> }@if (x && x.state !== 'hearing' && x.state !== 'reading' && api.can('recordings.delete')) { <button class="btn quiet danger" (click)="drop()"><sy-icon name="trash" [size]="16" />Delete the text</button> }@if (desk.usesPhone()) { <button class="btn main" (click)="desk.again(c)"><sy-icon name="phone" [size]="16" />Call back</button> }</div></div>
      <div class="tags">@if (x?.mood) { <span [class]="'tag ' + mood(x.mood)[1]">{{ mood(x.mood)[0] }}</span> }@if (x?.topic) { <a class="tag" [routerLink]="search ? '/call-search' : null" [queryParams]="{ topic: x.topic }">{{ x.topic | words }}</a> }@if (x?.result) { <span class="tag">{{ result[x.result] }}</span> }<span [class]="'tag ' + (c.result | tone)">{{ c.result | words }}</span>@if (c.disposition) { <span class="tag">{{ c.disposition }}</span> }@for (g of c.tags; track g) { <span class="tag accent">{{ g }}</span> }</div>
      <div class="cols"><div class="stack">
        @if (recs().length || lines().length) { <section class="panel">
          @for (r of recs(); track r['id']; let n = $index) { <div class="rec">@if (recs().length > 1) { <span class="faint">Part {{ n + 1 }}</span> }<sy-player [path]="'/recordings/' + r['id'] + '/audio'" [seconds]="r['seconds']" [file]="'call-' + id() + '-' + r['id'] + '.wav'" />@if (api.can('recordings.delete')) { <button class="btn small quiet" [attr.aria-pressed]="!!r['keep']" [title]="r['keep'] ? 'This recording is never deleted by the rules for old recordings' : 'Do not delete this recording when it gets old'" (click)="keep(r)"><sy-icon [name]="r['keep'] ? 'check' : 'bookmark'" [size]="14" />{{ r['keep'] ? 'Kept' : 'Keep' }}</button> }</div> }
          @if (blocks().length) { <div class="lanes" role="group" aria-label="Who talked when">@for (w of sides(); track w[0]) { <div class="lane"><span>{{ w[1] }}</span><div class="bed">@for (b of blocks(); track b.id) { @if (b.side === w[0]) { <button type="button" [class]="'b ' + w[0]" [class.now]="b.id === now()" [style.left.%]="b.x" [style.width.%]="b.w" [title]="b.tip" [attr.aria-label]="b.tip" tabindex="-1" (click)="play(b.id)"></button> } }@if (head() !== null) { <i class="hand" [style.left.%]="head()"></i> }</div><b class="num">{{ w[2] }}%</b></div> }</div> }
          @if (x?.state === 'done' && x.seconds) { <dl class="facts"><div><dt>Length</dt><dd class="num">{{ x.seconds | clock }}</dd></div><div><dt>Silence</dt><dd class="num">{{ x.quiet_ms / 1000 | clock }}</dd></div><div><dt>Longest silence</dt><dd class="num">{{ x.longest_ms / 1000 | clock }}</dd></div>@if (x.sided) { <div><dt>Agent interrupted</dt><dd class="num">{{ x.cuts }} {{ x.cuts === 1 ? 'time' : 'times' }}</dd></div> }</dl> }
        </section> }
        <section class="panel said"><header><h2>What was said</h2>@if (lines().length > 5) { <label class="find"><sy-icon name="search" [size]="15" /><input class="in" type="search" placeholder="Find in this call" aria-label="Find in this call" [ngModel]="find()" (ngModelChange)="find.set($event)"></label>@if (find().trim()) { <span class="faint num">{{ found() }}</span> } }</header>
          @if (lines().length) { <ol>@for (l of lines(); track l['id']; let i = $index) { @let same = i > 0 && lines()[i - 1]['who'] === l['who'] && lines()[i - 1]['user_id'] === l['user_id'];
            <li [class]="l['who']" [class.on]="l['id'] === now()" [class.seek]="l['id'] === lit()" [class.dim]="find().trim() && !has(l)" [attr.data-line]="l['id']"><button type="button" class="num t" (click)="play(l['id'])" [disabled]="!plays(l)" [attr.aria-label]="'Play from ' + clock(at(l))">{{ at(l) | clock }}</button><div>@if (!same) { <b>{{ name(l) }}</b> }<p dir="auto">@for (m of parts(l); track $index) {<span [class.mk]="m.on">{{ m.t }}</span>}</p></div></li> }</ol> }
          @else if (shut()) { <p class="pad faint">Your company does not show the text of calls to agents.</p> }
          @else if (!x) { <div class="empty"><h3>Not written down</h3><p>{{ recs().length ? 'The AI can listen to the recording and write down what was said, with a short note and a score.' : 'This call has no recording.' }}</p>@if (recs().length && hear) { <button class="btn main" (click)="ask()" [disabled]="busy()">Write it down</button> }</div> }
          @else if (x.state === 'failed' || x.error) { <div class="empty"><h3>{{ x.code === 'none' ? 'Nothing was said' : 'Not written down yet' }}</h3><p>{{ x.error }}{{ x.state === 'waiting' ? ' It is tried again by itself.' : '' }}</p>@if (hear) { <button class="btn" (click)="ask()" [disabled]="busy()">Try again</button> }</div> }
          @else if (x.state === 'done') { <p class="pad faint">Nobody said anything that could be understood.</p> }
          @else { <div class="empty"><h3>{{ x.state === 'reading' ? 'The AI writes the note' : 'The AI listens to the call' }}</h3><p>This page changes by itself when it is ready.</p><i class="run"></i></div> }</section>
      </div>
      <aside class="stack">
        @if (x?.summary) { <section class="panel pad note1"><h2>Summary</h2><p>{{ x.summary }}</p>@if (x.reason) { <h3>Why they talked</h3><p>{{ x.reason }}</p> }
          @if (x.next_steps?.length) { <h3>Next steps</h3><ul>@for (s of x.next_steps; track $index) { <li><div class="grow">{{ s.text }}<small>{{ s.who === 'customer' ? 'The customer' : 'We' }}</small></div>@if (s.who !== 'customer' && tasks) { <button class="btn small" (click)="task.set(s.text)"><sy-icon name="check" [size]="14" />Task</button> }</li> }</ul> }</section> }
        @if (x && (x.good || x.better)) { <section class="panel pad note1"><h2>For the agent</h2>@if (x.good) { <h3>Good</h3><p>{{ x.good }}</p> }@if (x.better) { <h3>Next time</h3><p>{{ x.better }}</p> }</section> }
        @if (hits().length) { <section class="panel"><header><h2>Words</h2></header><ul class="hits">@for (h of hits(); track h['word_id']) { <li><div class="grow"><b>{{ h['name'] }}</b><small>{{ h['mode'] === 'missing' ? 'Not said in this call' : h['n'] === 1 ? 'Said once' : 'Said ' + h['n'] + ' times' }}</small></div>@if (h['line_id']) { <button class="btn small" (click)="show(h['line_id'])">Show</button> }</li> }</ul></section> }
        @if (api.has('qa_reviews') || d['reviews'].length) { <section class="panel"><header><h2>Quality score</h2></header><sy-scores [call]="+id()" [reviews]="d['reviews']" [linked]="!!lines().length" (changed)="load()" (line)="show($event)" /></section> }
        <section class="panel pad"><h2>Details</h2><dl class="det"><dt>From</dt><dd class="num">{{ c.from_number }}</dd><dt>To</dt><dd class="num">{{ c.to_number }}</dd><dt>Waited</dt><dd>{{ c.wait_seconds | span }}</dd><dt>Talked</dt><dd>{{ c.talk_seconds | span }}</dd>@if (c.hold_seconds) { <dt>On hold</dt><dd>{{ c.hold_seconds | span }}</dd> }<dt>Hung up by</dt><dd>{{ c.hangup_by | words }}</dd>@if (c.campaign) { <dt>Campaign</dt><dd>{{ c.campaign }}</dd> }</dl>@if (c.notes) { <p class="note">{{ c.notes }}</p> }</section>
        <sy-call-steps [events]="d['events']" [log]="d['cel']" />
      </aside></div>
      @if (task(); as s) { <sy-record res="tasks" [preset]="{ title: s, contact_id: c.contact_id, contact_id_label: c.contact, kind: 'todo' }" (close)="task.set('')" (saved)="task.set(''); ui.say('Task added.')" /> }
    } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.back{display:inline-flex;align-items:center;gap:4px;color:var(--ink-3);font-size:13px;margin-bottom:6px}.back:hover{color:var(--accent)}h1 a{color:inherit}.tags{display:flex;gap:6px;flex-wrap:wrap;margin:-6px 0 16px}a.tag{color:inherit}.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}.stack{gap:16px}
    .rec{padding:8px 16px;border-bottom:1px solid var(--line);display:flex;gap:12px;align-items:center}.rec sy-player{flex:1;min-width:0}.lanes{padding:14px 16px;display:grid;gap:8px}.lane{display:grid;grid-template-columns:84px minmax(0,1fr) 42px;gap:12px;align-items:center;font-size:12.5px}.lane span{color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lane>b{text-align:right;font-weight:600}.bed{position:relative;height:20px;border-radius:4px;background:var(--sunk);overflow:hidden}.b{position:absolute;top:3px;bottom:3px;min-width:3px;border-radius:2px;padding:0;background:var(--s1);opacity:.8}.b.customer{background:var(--s4)}.b.now,.b:hover{opacity:1;top:0;bottom:0}.hand{position:absolute;top:0;bottom:0;width:2px;background:var(--ink);pointer-events:none}
    .facts{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--line)}.facts div{padding:11px 16px}.facts div+div{border-left:1px solid var(--line)}dt{font-size:12.5px;color:var(--ink-3)}.facts dd{font-weight:600;font-size:15px}
    .said header{gap:10px}.find{position:relative;margin-left:auto;width:210px}.find sy-icon{position:absolute;left:10px;top:10px;color:var(--ink-3)}.find .in{padding-left:32px;height:34px}ol{list-style:none;margin:0;padding:6px 0 12px;max-height:68vh;overflow-y:auto;overscroll-behavior:contain;scroll-behavior:smooth}ol li{display:grid;grid-template-columns:58px minmax(0,1fr);gap:10px;padding:5px 18px 5px 12px;border-left:3px solid transparent}ol li>div{border-left:2px solid var(--s4);padding-left:12px}ol li.agent>div,ol li.ai>div{border-color:var(--s1)}ol li.unknown>div{border-color:var(--line)}ol b{display:block;font-size:12.5px;font-weight:600;color:var(--ink-2);margin-bottom:1px}ol p{line-height:1.5;overflow-wrap:anywhere}ol li.on{background:var(--accent-soft);border-left-color:var(--accent)}ol li.seek{background:var(--ring-bg)}ol li.dim{opacity:.42}.t{color:var(--ink-3);font-size:12.5px;text-align:right;align-self:start;padding-top:2px}.t:not(:disabled):hover{color:var(--accent)}.mk{background:var(--ring-bg);color:var(--ring);border-radius:3px;padding:0 2px;font-weight:560}
    .note1 h2,.pad h2{font-size:15px;margin-bottom:6px}.note1 h3{font-size:12.5px;color:var(--ink-3);font-weight:560;margin:12px 0 2px}.note1 p{line-height:1.5}ul{list-style:none;margin:0;padding:0}.note1 li{display:flex;gap:10px;align-items:center;padding:7px 0;border-top:1px solid var(--line)}.note1 li:first-child{border:0}small{display:block;color:var(--ink-3);font-size:12.5px}.hits li{display:flex;gap:10px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--line)}.hits li:last-child{border:0}.hits b{font-weight:580}.det{display:grid;grid-template-columns:96px 1fr;gap:6px 10px}.det dd{overflow-wrap:anywhere}.note{margin-top:12px}
    .run{display:block;width:180px;height:4px;border-radius:2px;margin:14px auto 0;background:linear-gradient(90deg,var(--line) 30%,var(--accent) 50%,var(--line) 70%);background-size:200% 100%;animation:run 1.4s linear infinite}@keyframes run{from{background-position:200% 0}to{background-position:0 0}}@media(prefers-reduced-motion:reduce){.run{animation:none}}
    @media(max-width:1080px){.cols{grid-template-columns:minmax(0,1fr)}}@media(max-width:600px){.facts{grid-template-columns:1fr 1fr}.facts div+div:nth-child(3){border-left:0}.facts div:nth-child(n+3){border-top:1px solid var(--line)}.lane{grid-template-columns:62px minmax(0,1fr) 38px;gap:8px}.said header{flex-wrap:wrap}.find{width:100%;margin:0}ol{max-height:none}ol li{grid-template-columns:44px minmax(0,1fr);padding-right:12px}}`,
})
export class CallPage {
  api = inject(Api); desk = inject(Desk); ui = inject(Ui); loc = inject(Location); private el = inject(ElementRef<HTMLElement>);
  id = input.required<string>(); line = input<string>(); q = input<string>();
  d = signal<Row | null>(null); w = signal<Row | null>(null); shut = signal(false); busy = signal(false); find = signal(''); lit = signal(0); task = signal('');
  clock = clock; mood = mood; result = RESULT; hear = this.api.can('recordings.listen') && this.api.can('calls.view'); tasks = this.api.editable('tasks'); search = (this.api.me()?.['menu'] ?? []).some((m: Row) => m['key'] === 'call_search');
  players = viewChildren(Player);
  t = computed<any>(() => this.w()?.['text'] ?? null); lines = computed<Row[]>(() => this.w()?.['lines'] ?? []); hits = computed<Row[]>(() => this.w()?.['hits'] ?? []); recs = computed<Row[]>(() => this.d()?.['recordings'] ?? []);
  private start = computed(() => { const s = this.recs().map((r) => r['started_at']).filter(Boolean).map((x: string) => Date.parse(x)), l = this.lines()[0]; if (l) s.push(Date.parse(l['at']) - l['at_ms']); return Math.min(...s); });
  private end = computed(() => Math.max(this.start() + 1000, ...this.lines().map((l) => Date.parse(l['at']) + l['ms']), ...this.recs().filter((r) => r['started_at']).map((r) => Date.parse(r['started_at']) + r['seconds'] * 1000)));
  blocks = computed(() => { const a = this.start(), n = this.end() - a; return this.lines().map((l) => ({ id: l['id'] as number, side: l['who'] === 'customer' ? 'customer' : l['who'] === 'unknown' ? 'other' : 'agent', x: ((Date.parse(l['at']) - a) / n) * 100, w: (l['ms'] / n) * 100, tip: `${clock(this.at(l))} ${this.name(l)}: ${l['body'].slice(0, 90)}` })); });
  sides = computed<[string, string, number][]>(() => { const l = this.lines(), n = (f: (w: string) => boolean) => l.filter((x) => f(x['who'])).reduce((s, x) => s + x['ms'], 0), c = n((w) => w === 'customer'), a = n((w) => w === 'agent' || w === 'ai'), o = n((w) => w === 'unknown'), all = c + a + o; return ([['customer', 'Customer', pct(c, all)], ['agent', l.some((x) => x['who'] === 'ai') && !l.some((x) => x['who'] === 'agent') ? 'AI' : 'Agent', pct(a, all)], ['other', 'Not known', pct(o, all)]] as [string, string, number][]).filter((x) => x[0] !== 'other' || o); });
  /** What is heard now. */
  private pos = computed(() => { const p = this.players(), i = p.findIndex((x) => x.playing()) >= 0 ? p.findIndex((x) => x.playing()) : p.findIndex((x) => x.at() > 0); return i < 0 || !this.recs()[i] ? null : { rec: this.recs()[i], ms: p[i].at() * 1000 }; });
  now = computed(() => { const p = this.pos(); if (!p) return 0; let id = 0; for (const l of this.lines()) if (l['recording_id'] === p.rec['id'] && l['at_ms'] <= p.ms + 250) id = l['id']; return id; });
  head = computed(() => { const p = this.pos(); if (!p || !p.rec['started_at']) return null; return ((Date.parse(p.rec['started_at']) + p.ms - this.start()) / (this.end() - this.start())) * 100; });
  private look = computed(() => this.find().trim() ? [this.find().trim()] : [...(this.q() ? this.q()!.replace(/["\-]/g, ' ').split(/\s+/) : []), ...this.hits().filter((h) => h['mode'] !== 'missing').flatMap((h) => h['words'])]);
  has = (l: Row) => l['body'].toLowerCase().includes(this.find().trim().toLowerCase()); found = computed(() => this.lines().filter(this.has).length);
  parts = (l: Row) => this.find().trim() ? this.pieces(l['body']) : marked(l['body'], this.look());
  private pieces(s: string) { const f = this.find().trim().toLowerCase(), out: { t: string; on: boolean }[] = [], low = s.toLowerCase(); let a = 0, i = 0; while ((i = low.indexOf(f, a)) >= 0) { if (i > a) out.push({ t: s.slice(a, i), on: false }); out.push({ t: s.slice(i, i + f.length), on: true }); a = i + f.length; } if (a < s.length) out.push({ t: s.slice(a), on: false }); return out; }
  other = (c: Row) => (c['direction'] === 'outbound' ? c['to_number'] : c['from_number']); at = (l: Row) => (Date.parse(l['at']) - this.start()) / 1000; plays = (l: Row) => this.recs().some((r) => r['id'] === l['recording_id']);
  name = (l: Row) => (l['who'] === 'customer' ? this.d()?.['call']['contact'] || 'Customer' : l['who'] === 'ai' ? 'AI' : l['who'] === 'agent' ? l['name'] || 'Agent' : 'Somebody');
  constructor() {
    const ref = inject(DestroyRef); inject(Live).on('call_text', (e) => { if (+e['call_id'] === +this.id()) this.load(); }, ref);
    effect(() => { this.id(); untracked(() => { this.d.set(null); this.w.set(null); this.load().then(() => this.line() && setTimeout(() => this.show(+this.line()!), 60)); }); });
    effect(() => { const n = this.now(); if (n) untracked(() => this.players().some((p) => p.playing()) && this.scroll(n)); });
  }
  async load() {
    const n = this.id(); try { const [d, w] = await Promise.all([this.api.get('/calls/' + n), this.api.get(`/calls/${n}/text`).catch((e) => { this.shut.set(e instanceof ApiError && e.status === 403); return null; })]); if (n !== this.id()) return; this.d.set(d); this.w.set(w); }
    catch (e) { this.ui.err(e); this.loc.back(); }
  }
  private scroll(id: number) { const li = this.el.nativeElement.querySelector(`[data-line="${id}"]`) as HTMLElement | null, box = li?.parentElement; if (!li || !box) return; if (box.scrollHeight > box.clientHeight + 4) box.scrollTop = li.offsetTop - box.offsetTop - box.clientHeight / 3; else li.scrollIntoView({ block: 'nearest' }); }
  show(id: number) { this.lit.set(id); this.scroll(id); setTimeout(() => this.lit() === id && this.lit.set(0), 2600); }
  play(id: number) { const l = this.lines().find((x) => x['id'] === id)!, i = this.recs().findIndex((r) => r['id'] === l['recording_id']); if (i < 0) return this.show(id); this.players().forEach((p, n) => n !== i && p.stop()); this.players()[i].from(l['at_ms'] / 1000 - 0.15); }
  async keep(r: Row) { if (await this.ui.run(this.api.post(`/recordings/${r['id']}/keep`, { keep: !r['keep'] }).then(() => true), r['keep'] ? 'The normal rules count again.' : 'This recording stays.')) this.load(); }
  async ask() { this.busy.set(true); if (await this.ui.run(this.api.post(`/calls/${this.id()}/text`).then(() => true), 'The AI starts now.')) await this.load(); this.busy.set(false); }
  async drop() { if (!(await this.ui.confirm('Delete the text of this call?', 'The words, the note and the marks are deleted. The recording and the scores stay.', 'Delete'))) return; if (await this.ui.run(this.api.del(`/calls/${this.id()}/text`).then(() => true), 'Text deleted.')) this.load(); }
}
