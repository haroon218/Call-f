import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { Api, Field } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, day, money, short } from '../core/util';
import { Ask } from '../kit/talk';
import { KIT, Table } from '../kit';
import { QuoteBox } from '../kit/quotebox';
import { PaperBox } from '../kit/paperbox';
import { BillBox } from '../kit/billbox';
import { ProjectBox } from '../kit/projectkit';
import { Buttons, Related } from '../kit/more';

/** The way of one deal through the stages, and how long it stayed in each. */
import { FileBox } from '../kit/files';
@Component({
  selector: 'sy-deal-path', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (l().length) { <details><summary>Its way so far</summary><ol>@for (m of l(); track $index) { <li><i [style.background]="m['color'] ?? 'var(--line)'"></i><div><b>{{ m['now'] || 'Deleted stage' }}</b><small>{{ m['at'] | when }}@if (m['by']) {, {{ m['by'] }}}@if (m['was']) {, after {{ m['seconds'] | span }} in {{ m['was'] }}}</small></div></li> }</ol></details> }`,
  styles: 'summary{cursor:pointer;font-weight:560;font-size:13.5px}ol{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:9px}li{display:flex;gap:10px}i{width:9px;height:9px;border-radius:3px;margin-top:6px;flex:none}small{display:block;color:var(--ink-3);font-size:12.5px}b{font-weight:570}',
})
export class DealPath { private api = inject(Api); id = input.required<number>(); l = signal<Row[]>([]); constructor() { effect(() => { this.api.get(`/deals/${this.id()}/moves`).then((l) => this.l.set(l), () => 0); }); } }

@Component({
  selector: 'sy-deals', imports: [Ask, ...KIT, Buttons, DealPath, QuoteBox, PaperBox, BillBox, ProjectBox, Related, FileBox], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page wide">
      <div class="head"><div><h1>Deals<sy-sees k="deals" /></h1><p>{{ sh(openSum()) }} open in {{ openN() }} {{ openN() === 1 ? 'deal' : 'deals' }}, {{ sh(likely()) }} likely to be won.</p></div>
        <div class="row wrap">@if (view() === 'board' && pipes().length > 1) { <select class="in pipe" aria-label="Pipeline" [ngModel]="pipe()" (ngModelChange)="to($event)">@for (p of pipes(); track p['id']) { <option [ngValue]="p['id']">{{ p['name'] }}</option> }</select> }<div class="seg">@for (v of views; track v[0]) { <button [class.on]="view() === v[0]" (click)="view.set(v[0])">{{ v[1] }}</button> }</div>@if (view() === 'board' && api.me()?.['sees']?.deals !== 'own') { <div class="seg"><button [class.on]="!mine()" (click)="mine.set(false); load()">Everyone</button><button [class.on]="mine()" (click)="mine.set(true); load()">Mine</button></div>@if (stuckN() || stuck()) { <button class="btn" [class.lit]="stuck()" [attr.aria-pressed]="stuck()" (click)="stuck.set(!stuck())"><sy-icon name="clock" [size]="16" />Too long in stage ({{ stuckN() }})</button> }@if (edit) { <button class="btn main" (click)="form.set({ id: null, pre: { pipeline_id: pipe() } })"><sy-icon name="plus" [size]="16" />Add deal</button> } }</div></div>
      @switch (view()) {
        @case ('board') {
          <div class="board">@for (s of stages(); track s['id']) {
            <section [class]="s['kind']" (dragover)="over($event, s)" (dragleave)="hot.set(0)" (drop)="drop($event, s)" [class.hot]="hot() === s['id']">
              <header><i [style.background]="s['color']"></i><b>{{ s['name'] }}</b><span class="num">{{ list(s).length }}</span><em class="num">{{ sh(sum(s)) }}</em></header>
              <div class="cards">@for (d of list(s); track d['id']) {
                <article tabindex="0" [draggable]="edit" (dragstart)="drag = d; $event.dataTransfer?.setData('text', '' + d['id'])" [attr.data-id]="d['id']" (click)="form.set({ id: d['id'] })" (keydown.enter)="form.set({ id: d['id'] })" (keydown)="keys($event, d)">
                  <b>{{ d['title'] }}</b>@if (sub(d); as x) { <p class="muted cut">{{ x }}</p> }@if (d['contact_phone']) { <sy-tel class="tel" [n]="d['contact_phone']" [who]="d['contact_id_label']" /> }
                  @for (x of own; track x.name) { @if (show(x, d); as v) { <p class="x"><span>{{ x.label }}</span>{{ v }}</p> } }<footer><strong class="num">{{ d['amount'] | money: d['currency'] }}</strong>@if (s['kind'] === 'open' && days(d)) { <span class="tag" [class.ring]="d['stuck']" [title]="'In this stage for ' + days(d) + (days(d) === 1 ? ' day' : ' days')">{{ days(d) }} d</span> }@if (d['expected_close']) { <span [class.late]="s['kind'] === 'open' && late(d)" [title]="'Expected to close ' + day(d['expected_close'])">{{ day(d['expected_close']).replace(year, '') }}</span> }@if (d['owner_id_label']) { <span class="face" [title]="d['owner_id_label']">{{ d['owner_id_label'] | initials }}</span> }</footer>
                </article> } @empty { <p class="faint none">{{ edit ? 'Drop a deal here' : 'No deals' }}</p> }</div>
            </section> } @empty { @if (loaded()) { <div class="panel empty"><h3>No stages yet</h3><p>Stages are the steps a deal goes through, from first talk to won.</p></div> } }</div>
          @if (edit) { <p class="faint tip">Drag a deal to another stage. With the keyboard: select a deal, then Shift with the left or right arrow.</p> }
        }
        @case ('list') { <sy-table res="deals" start="-created_at" [custom]="true" (opened)="row.set($event); form.set({ id: $event['id'] })" (changed)="load()" /> }
      }
    </div>
    @if (form(); as f) { <sy-record res="deals" [id]="f.id" [preset]="f.pre ?? {}" (close)="form.set(null)" (saved)="load(); table()?.load()">
      @if (cur(); as d) { <div class="row wrap">@if (d['contact_id']) { <a class="btn small" [routerLink]="['/contacts', d['contact_id']]">Open {{ d['contact_id_label'] }}</a><sy-tel [n]="d['contact_phone']" [who]="d['contact_id_label']" /> }@if (d['org_id']) { <a class="btn small" [routerLink]="['/companies', d['org_id']]">Open {{ d['org_id_label'] }}</a> }</div> }
      @if (f.id) { <div class="row wrap"><sy-buttons res="deals" [ids]="[f.id]" [small]="true" (done)="load()" /><sy-video-start look="small" [deal]="f.id" /></div><sy-deal-path [id]="f.id" /><sy-quote-box [deal]="f.id" /><sy-paper-box [deal]="f.id" /><sy-bill-box [deal]="f.id" /><sy-project-box [deal]="f.id" /><sy-comm-share res="deals" [id]="f.id" /><sy-files res="deals" [id]="f.id" /><sy-shares res="deals" [id]="f.id" /><sy-ask res="deals" [id]="f.id" [box]="true" /><sy-related res="deals" [id]="f.id" /> }</sy-record> }
    @if (losing(); as l) { <sy-drawer title="Why was it lost?" [mid]="true" [width]="440" (close)="losing.set(null); load()"><form id="lost" class="stack" (ngSubmit)="lose()"><p class="muted">{{ l.d['title'] }}, {{ l.d['amount'] | money: l.d['currency'] }}</p>
      <div class="why" role="radiogroup" aria-label="Reason">@for (r of reasons(); track r['id']) { <label><input type="radio" name="r" [value]="r['id']" [ngModel]="why()" (ngModelChange)="why.set($event)"><span>{{ r['name'] }}</span></label> }</div>
      <div><label class="label" for="lnote">More about it</label><textarea class="in" id="lnote" name="n" rows="3" [(ngModel)]="note"></textarea></div></form><ng-container foot><button class="btn" (click)="losing.set(null); load()">Cancel</button><button class="btn main" form="lost" [disabled]="!why()">Mark as lost</button></ng-container></sy-drawer> }`,
  styles: `.wide{max-width:none}.board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(238px,1fr);gap:12px;overflow-x:auto;padding-bottom:8px;align-items:start}section{border-radius:8px;background:var(--sunk);padding:4px;min-height:58vh;transition:outline .1s}section.hot{outline:2px solid var(--accent)}section.won{background:var(--free-bg)}section.lost{opacity:.85}section>header{display:flex;gap:8px;align-items:center;padding:10px 10px 8px}header i{width:9px;height:9px;border-radius:3px}header span{color:var(--ink-3)}header em{font-style:normal;margin-left:auto;font-weight:600;color:var(--ink-2)}
    .cards{display:grid;gap:7px;padding:3px;max-height:66vh;overflow-y:auto}article{background:var(--surface);border-radius:10px;padding:12px;box-shadow:var(--shadow);cursor:pointer;animation:rise .15s}article:hover{outline:1px solid var(--accent)}article[draggable=true]{cursor:grab}article b{font-weight:580;display:block;line-height:1.3}article p{font-size:13px}footer{display:flex;align-items:center;gap:8px;margin-top:9px;font-size:13px;color:var(--ink-2)}footer strong,footer span{white-space:nowrap}footer strong{font-weight:620;color:var(--ink);margin-right:auto}.late{color:var(--bad);font-weight:560}.face{width:24px;height:24px;font-size:10px}.none{padding:18px 10px;text-align:center}.tip{font-size:13px;margin-top:8px}.pipe{width:auto;min-width:150px;font-weight:580}.lit{color:var(--accent);border-color:var(--accent)}.x{display:flex;gap:6px;color:var(--ink-2)}.x span{color:var(--ink-3)}.why{display:grid;gap:2px}.why label{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:8px;cursor:pointer}.why label:hover{background:var(--sunk)}footer .tag{height:19px;font-size:11.5px}`,
})
export class Deals {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui); sh = short; day = day;
  open = input<string>(); // from search
  views: [string, string][] = [['board', 'Board'], ['list', 'List']];
  view = signal('board'); mine = signal(false); stages = signal<Row[]>([]); deals = signal<Row[]>([]); loaded = signal(false); hot = signal(0); form = signal<{ id: number | null; pre?: Row } | null>(null); row = signal<Row | null>(null); table = viewChild(Table);
  pipes = signal<Row[]>([]); pipe = signal(Number(localStorage.getItem('sy.pipe')) || 0); stuck = signal(false); reasons = signal<Row[]>([]); losing = signal<{ d: Row; s: Row; position: number } | null>(null); why = signal(0); note = ''; own: Field[] = this.api.own('deals').filter((f) => f.list).slice(0, 3); edit = this.api.can('deals.edit'); drag: Row | null = null;
  cur = computed(() => [...this.deals(), ...(this.row() ? [this.row()!] : [])].find((d) => d['id'] === this.form()?.id));
  list = (s: Row) => this.deals().filter((d) => d['stage_id'] === s['id'] && (!this.stuck() || d['stuck']));
  stuckN = computed(() => this.deals().filter((d) => d['stuck']).length);
  days = (d: Row) => Math.floor((Date.now() - +new Date(d['stage_since'])) / 864e5);
  sub = (d: Row) => [d['contact_id_label'], d['org_id_label']].filter((x) => x && x !== d['title']).join(', ');
  show(f: Field, d: Row) { const v = d['custom']?.[f.name.slice(7)]; return v == null || v === '' ? '' : f.kind === 'bool' ? (v ? 'Yes' : 'No') : f.kind === 'date' ? day(v) : f.kind === 'num' ? money(v) : Array.isArray(v) ? v.join(', ') : String(v); }
  sum = (s: Row) => this.list(s).reduce((a, d) => a + +(d['home_amount'] ?? d['amount']), 0);
  private openS = computed(() => this.stages().filter((s) => s['kind'] === 'open'));
  openSum = computed(() => this.openS().reduce((a, s) => a + this.sum(s), 0)); likely = computed(() => this.openS().reduce((a, s) => a + (this.sum(s) * s['chance']) / 100, 0)); openN = computed(() => this.openS().reduce((a, s) => a + this.list(s).length, 0));
  year = /, \d{4}$/; late = (d: Row) => d['expected_close'] < new Date().toISOString().slice(0, 10);
  private asked = false;
  constructor() { this.load(); }
  ngOnInit() { if (this.open()) this.form.set({ id: +this.open()! }); }
  to(p: number) { this.pipe.set(p); localStorage.setItem('sy.pipe', String(p)); this.stuck.set(false); this.load(); }
  async load(): Promise<void> {
    const g = this.mine() + ':' + this.pipe();
    try {
      if (!this.pipes().length && !this.asked) { this.asked = true; const [p, r] = await Promise.all([this.api.get('/r/pipelines?size=100'), this.api.get('/r/lost_reasons?size=100')]); this.pipes.set(p.rows); this.reasons.set(r.rows); if (!p.rows.some((x: Row) => x['id'] === this.pipe())) this.pipe.set(p.rows[0]?.['id'] ?? 0); return this.load(); }
      const w = '&f.pipeline_id=' + this.pipe(), [s, d] = await Promise.all([this.api.get('/r/stages?size=100' + w), this.api.get('/r/deals?size=500' + w + (this.mine() ? '&f.owner_id=me' : ''))]); if (g !== this.mine() + ':' + this.pipe()) return; this.stages.set(s.rows); this.deals.set(d.rows);
    } catch (e) { this.ui.err(e); }
    this.loaded.set(true);
  }
  over(e: DragEvent, s: Row) { if (this.drag) { e.preventDefault(); this.hot.set(s['id']); } }
  drop(e: DragEvent, s: Row) {
    e.preventDefault(); this.hot.set(0); const d = this.drag; this.drag = null; if (!d) return;
    const cards = [...(e.currentTarget as HTMLElement).querySelectorAll('article')].filter((a) => +a.dataset['id']! !== d['id']);
    const i = cards.findIndex((a) => { const r = a.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    this.move(d, s, i < 0 ? cards.length : i);
  }
  keys(e: KeyboardEvent, d: Row) {
    if (!this.edit || !e.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); const i = this.stages().findIndex((s) => s['id'] === d['stage_id']) + (e.key === 'ArrowRight' ? 1 : -1), s = this.stages()[i]; if (!s) return;
    this.move(d, s, 0); setTimeout(() => (document.querySelector(`article[data-id="${d['id']}"]`) as HTMLElement)?.focus());
  }
  async move(d: Row, s: Row, i: number) {
    const l = this.list(s).filter((x) => x['id'] !== d['id']), a = +(l[i - 1]?.['position'] ?? +(l[0]?.['position'] ?? 1) - 2), b = +(l[i]?.['position'] ?? a + 2), position = (a + b) / 2, before = this.deals();
    this.deals.set([...before.filter((x) => x['id'] !== d['id']), { ...d, stage_id: s['id'], position }].sort((x, y) => x['position'] - y['position'] || x['id'] - y['id']));
    if (s['kind'] === 'lost' && s['id'] !== d['stage_id'] && this.reasons().length && this.pipes().find((p) => p['id'] === this.pipe())?.['ask_reason']) { this.why.set(0); this.note = ''; this.losing.set({ d, s, position }); return; }
    if (!(await this.ui.run(this.api.patch('/r/deals/' + d['id'], { stage_id: s['id'], position }).then(() => true), s['id'] !== d['stage_id'] && s['kind'] === 'won' ? 'Won: ' + money(d['amount'], d['currency']) + '. Well done!' : undefined))) this.deals.set(before);
  }
  async lose() { const l = this.losing()!; if (!this.why()) return; if (await this.ui.run(this.api.patch('/r/deals/' + l.d['id'], { stage_id: l.s['id'], position: l.position, lost_reason_id: this.why(), lost_note: this.note }).then(() => true), 'Marked as lost.')) { this.losing.set(null); this.load(); } }
}
