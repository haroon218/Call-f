import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Look, REPKIT, repFile } from './reportkit';

/** Ask your data: a question in plain words, and the answer with its charts. */
@Component({
  selector: 'sy-ask', imports: [...KIT, ...REPKIT], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Ask your data</h1><p>Write a question in your own words. The AI counts in your records and shows you how it did.</p></div>
      <div class="row wrap">@if (build) { <a class="btn" routerLink="/data-words"><sy-icon name="tag" [size]="16" />Words of your company</a> }@if (id()) { <a class="btn main" routerLink="/ask"><sy-icon name="plus" [size]="16" />New question</a> }</div></div>
    @if (home(); as h) { <div class="cols"><main>
      @if (!h['ready']) { <p class="note warn">{{ h['why'] }}@if (h['code'] === 'ai_key' || h['code'] === 'ai_module') { You can still <a routerLink="/own-reports/new">build a report yourself</a>. }</p> }
      @if (!id()) { <form class="first" (submit)="$event.preventDefault(); send()"><textarea class="in" #box rows="2" aria-label="Your question" maxlength="1000" placeholder="Which city refused the most orders last month?" [value]="q()" (input)="q.set(box.value)" (keydown)="key($event)" [disabled]="!h['ready']"></textarea><button class="btn main" [disabled]="!ok()">Ask</button></form>
        @if (h['ideas'].length) { <h2 class="t">Good questions to start with</h2><div class="ideas">@for (i of h['ideas']; track i) { <button type="button" [disabled]="!h['ready'] || busy()" (click)="q.set(i); send()"><span>{{ i }}</span><sy-icon name="right" [size]="16" /></button> }</div> } }
      @else if (rows(); as l) { <ol class="talk" aria-live="polite">@for (r of l; track r['id']) { <li>
          <p class="me">{{ r['question'] }}</p>
          @if (r['state'] === 'busy') { <p class="wait"><i></i><i></i><i></i>Looking into your records…</p> }
          @else if (r['state'] === 'failed') { <p class="note warn">{{ r['error'] }} <button type="button" class="lnk" (click)="q.set(r['question']); send()">Ask again</button></p> }
          @else { @if (r['answer']) { <p class="say">{{ r['answer'] }}</p> }
            @for (x of r['reports']; track $index; let i = $index) { <section class="panel"><header><h3 class="cut" [title]="x['name']">{{ x['name'] }}</h3><span class="grow"></span>
                @if (build) { <button class="btn small" (click)="keep(x)"><sy-icon name="plus" [size]="15" />Keep as a report</button><button class="icon" [attr.aria-label]="'Change ' + x['name']" title="Change it in the report builder" (click)="change(x)"><sy-icon name="edit" [size]="16" /></button><button class="icon" [attr.aria-label]="x['name'] + ' as an Excel file'" title="Excel file" (click)="file(x)"><sy-icon name="download" [size]="16" /></button> }</header>
              <div class="pad"><sy-rep-view [out]="x['out']" [height]="240" [title]="x['name']" (look)="look.set({ look: $event, def: fixed(x) })" /></div>
              <details><summary>How this was counted</summary><ul>@for (w of x['how']; track $index) { <li>{{ w }}</li> }</ul></details></section> }
            <div class="row mark">@if (r['good'] === null) { <span class="faint">Did this help?</span><button class="btn small" (click)="mark(r, true)">Yes</button><button class="btn small" (click)="wrong.set(r); remark.set('')">No</button> } @else { <span class="faint">{{ r['good'] ? 'You said that this helped.' : 'You said that this did not help.' }}</span> }<button class="icon" aria-label="Copy the answer" title="Copy the answer" (click)="ui.copy(r['answer'])"><sy-icon name="copy" [size]="15" /></button><small class="faint">{{ r['created_at'] | when }}</small></div> }</li> }</ol>
        <form class="next" (submit)="$event.preventDefault(); send()"><textarea class="in" #box rows="1" aria-label="Your next question" maxlength="1000" placeholder="Ask further, for example: and by city?" [value]="q()" (input)="q.set(box.value)" (keydown)="key($event)" [disabled]="!h['ready'] || working()"></textarea><button class="btn main" [disabled]="!ok() || working()">Ask</button></form> }
      @else { <div class="skeleton" style="height:320px"></div> }</main>
      <aside class="panel"><header><h2>Your questions</h2></header>@if (h['rows'].length) { <ul>@for (r of h['rows']; track r['id']) { <li [class.on]="'' + r['id'] === id()"><a [routerLink]="'/ask/' + r['id']"><span>{{ r['title'] }}</span><small>{{ r['updated_at'] | ago }}{{ r['n'] > 1 ? ', ' + r['n'] + ' questions' : '' }}</small></a><button class="icon" [attr.aria-label]="'Delete ' + r['title']" title="Delete" (click)="drop(r)"><sy-icon name="trash" [size]="15" /></button></li> }</ul> } @else { <p class="pad faint">Only you see what you ask here.</p> }
        <p class="pad faint foot">Only you see your questions. They are deleted after {{ h['days'] }} days.</p></aside></div>
      @if (!id() && wishes().length) { <section class="panel miss"><header><h2>Answers that did not help</h2></header><p class="pad faint">Often a word is missing that only your company uses. Explain it under <a routerLink="/data-words">Words of your company</a>.</p><ul>@for (w of wishes(); track w['id']) { <li><b>{{ w['question'] }}</b>@if (w['remark']) { <span>{{ w['remark'] }}</span> }<small class="faint">{{ w['name'] }}, {{ w['created_at'] | ago }}</small></li> }</ul></section> } }
    @else { <div class="skeleton" style="height:420px"></div> }</div>
    @if (look(); as l) { <sy-rep-look [look]="l.look" [def]="l.def" (close)="look.set(null)" /> }
    @if (saving(); as x) { <sy-rep-share title="Keep as a report" [start]="{ name: x['name'] }" [busy]="busy()" (close)="saving.set(null)" (saved)="save($event)" /> }
    @if (wrong(); as r) { <sy-drawer title="What was wrong?" [mid]="true" [width]="460" (close)="wrong.set(null)"><label class="field"><span class="label">What did you mean?</span><textarea class="in" rows="3" maxlength="500" placeholder="For example: I meant only parcels to Karachi." [value]="remark()" #w (input)="remark.set(w.value)"></textarea></label><p class="help">{{ build ? 'You find it again on this page.' : 'The people who build reports see it, with your name.' }}</p><div foot class="row"><button class="btn" (click)="wrong.set(null)">Cancel</button><button class="btn main" (click)="mark(r, false)">Send</button></div></sy-drawer> }`,
  styles: `.cols{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:18px;align-items:start}main{min-width:0;display:grid;gap:16px}.first{display:grid;gap:10px;justify-items:end;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px}.first textarea{font-size:17px;border:0;box-shadow:none;outline:0;resize:none;padding:4px;min-height:58px}.first:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.t{font-size:14px;color:var(--ink-2);font-weight:580}.ideas{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:9px}.ideas button{display:flex;gap:10px;align-items:center;justify-content:space-between;text-align:left;padding:13px 14px;border:1px solid var(--line);border-radius:10px;background:var(--surface);line-height:1.4}.ideas button:not(:disabled):hover{border-color:var(--accent)}.ideas sy-icon{color:var(--ink-3);flex:none}
    .talk{display:grid;gap:26px;list-style:none;padding:0}.talk>li{display:grid;gap:12px;min-width:0}.me{justify-self:end;max-width:min(560px,90%);background:var(--accent-soft);border-radius:12px 12px 3px 12px;padding:10px 14px;overflow-wrap:anywhere}.say{font-size:16px;line-height:1.55;max-width:74ch;white-space:pre-line;overflow-wrap:anywhere}.panel header h3{font-size:15px;font-weight:600;min-width:0}details{border-top:1px solid var(--line);padding:9px 16px;font-size:13.500px;color:var(--ink-2)}summary{cursor:pointer}details ul{padding:8px 0 4px 16px;display:grid;gap:3px}.mark{gap:8px;flex-wrap:wrap}.mark small{margin-left:auto}
    .wait{display:flex;align-items:center;gap:5px;color:var(--ink-2)}.wait i{width:7px;height:7px;border-radius:50%;background:var(--accent);animation:b 1.1s infinite}.wait i:nth-child(2){animation-delay:.15s}.wait i:nth-child(3){animation-delay:.3s;margin-right:6px}@keyframes b{0%,60%,100%{opacity:.25}30%{opacity:1}}@media(prefers-reduced-motion:reduce){.wait i{animation:none}}
    .next{display:flex;gap:10px;position:sticky;bottom:0;background:var(--ground);padding:10px 0 14px;align-items:flex-end}.next textarea{flex:1;min-height:42px;resize:none}aside{position:sticky;top:12px}aside ul{list-style:none;padding:6px;max-height:min(60vh,560px);overflow:auto;display:grid;gap:1px}aside li{display:flex;align-items:center;border-radius:8px;padding-right:4px}aside li:hover{background:var(--sunk)}aside li.on{background:var(--accent-soft)}aside li a{flex:1;min-width:0;padding:8px 9px;color:inherit;display:grid;gap:1px}aside li a span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:14px;line-height:1.35}aside li small{color:var(--ink-3)}aside li .icon{opacity:0}aside li:hover .icon,aside li .icon:focus-visible{opacity:1}.foot{border-top:1px solid var(--line);font-size:13px}
    .miss{margin-top:18px}.miss ul{list-style:none;padding:0 16px 12px;display:grid}.miss li{display:grid;gap:2px;padding:9px 0;border-top:1px solid var(--line)}@media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}aside{position:static}aside li .icon{opacity:1}}`,
})
export class Ask {
  private api = inject(Api); private router = inject(Router); ui = inject(Ui); id = input(''); asked = input('', { alias: 'q' }); build = this.api.can('reports.build');
  home = signal<Row | null>(null); rows = signal<Row[] | null>(null); q = signal(''); busy = signal(false); wishes = signal<Row[]>([]); look = signal<{ look: Look; def: any } | null>(null); saving = signal<Row | null>(null); wrong = signal<Row | null>(null); remark = signal('');
  box = viewChild<ElementRef<HTMLTextAreaElement>>('box'); ok = computed(() => !!this.home()?.['ready'] && !this.busy() && this.q().trim().length > 2); working = computed(() => !!this.rows()?.some((r) => r['state'] === 'busy'));
  constructor() {
    const gone = inject(DestroyRef); this.load();
    effect(() => { const q = this.asked(), ready = this.home()?.['ready']; untracked(() => { if (q && ready && !this.id() && !this.busy()) { this.q.set(q); this.send(); } }); });
    if (this.build) this.api.get('/ask-wishes').then((r) => this.wishes.set(r.rows), () => 0);
    effect(() => { this.id(); untracked(() => { this.rows.set(null); this.open(); }); });
    inject(Live).on('changed', (e: Row) => { if (e['res'] === 'asks' && '' + e['id'] === this.id()) { this.open(); this.load(); } }, gone);
    const t = setInterval(() => this.working() && this.open(), 5000); gone.onDestroy(() => clearInterval(t));
  }
  async load() { const h = await this.api.get('/asks').catch(this.ui.err); if (h) this.home.set(h); }
  async open() { const id = this.id(); if (!id) return; const r = await this.api.get('/asks/' + id).catch((e) => { this.ui.err(e); this.router.navigateByUrl('/ask'); }); if (!r || id !== this.id()) return; const more = r.rows.length !== this.rows()?.length || this.working(); this.rows.set(r.rows); if (more) setTimeout(() => document.querySelector('.talk>li:last-child')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); }
  key(e: KeyboardEvent) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.send(); } }
  async send() {
    if (!this.ok() || this.working()) return; const q = this.q().trim(), id = this.id(); this.busy.set(true); const r = await this.ui.run(this.api.post('/asks' + (id ? '/' + id : ''), { question: q })); this.busy.set(false); if (!r) return;
    this.q.set(''); if (id) { await this.open(); } else this.router.navigateByUrl('/ask/' + r.id, { replaceUrl: location.search.includes('q=') }); this.load();
  }
  async drop(r: Row) { if (await this.ui.confirm('Delete this question?', r['title'], 'Delete') && await this.ui.run(this.api.del('/asks/' + r['id']).then(() => true))) { if ('' + r['id'] === this.id()) this.router.navigateByUrl('/ask'); this.load(); } }
  async mark(r: Row, good: boolean) { const remark = good ? '' : this.remark(); if (await this.ui.run(this.api.post('/ask-answers/' + r['id'], { good, remark }).then(() => true), 'Thank you.')) { this.wrong.set(null); this.rows.update((l) => l!.map((x) => (x['id'] === r['id'] ? { ...x, good, remark } : x))); } }
  /** The records behind a number, of the days that the answer looked at. */
  fixed(x: Row) { const o = x['out'], d = (t: string, less = 0) => new Date(Date.parse(t) - less).toLocaleDateString('en-CA', { timeZone: this.api.company()?.['timezone'] || undefined }); return o.all ? x['def'] : { ...x['def'], period: 'custom', from: d(o.from), to: d(o.to, 1000) }; }
  keep(x: Row) { this.saving.set(x); } change(x: Row) { this.router.navigate(['/own-reports/new'], { state: { def: x['def'], name: x['name'] } }); } file(x: Row) { repFile(this.api, this.ui, { def: this.fixed(x), name: x['name'], as: 'xlsx' }, x['name']); }
  async save(v: Row) { this.busy.set(true); const r = await this.ui.run(this.api.post('/own-reports', { ...v, def: this.saving()!['def'] }), 'The report is under Own reports. You can put it on a dashboard or send it by email.'); this.busy.set(false); if (r) this.saving.set(null); }
}
