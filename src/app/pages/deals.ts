import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, day, money, short } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-deals', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page wide">
      <div class="head"><div><h1>Deals</h1><p>{{ sh(openSum()) }} open in {{ openN() }} deals.</p></div>
        <div class="row wrap"><div class="seg">@for (v of views; track v[0]) { <button [class.on]="view() === v[0]" (click)="view.set(v[0])">{{ v[1] }}</button> }</div>@if (view() === 'board') { <div class="seg"><button [class.on]="!mine()" (click)="mine.set(false); load()">Everyone</button><button [class.on]="mine()" (click)="mine.set(true); load()">Mine</button></div>@if (edit) { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add deal</button> } }</div></div>
      @switch (view()) {
        @case ('board') {
          <div class="board">@for (s of stages(); track s['id']) {
            <section [class]="s['kind']" (dragover)="over($event, s)" (dragleave)="hot.set(0)" (drop)="drop($event, s)" [class.hot]="hot() === s['id']">
              <header><i [style.background]="s['color']"></i><b>{{ s['name'] }}</b><span class="num">{{ list(s).length }}</span><em class="num">{{ sh(sum(s)) }}</em></header>
              <div class="cards">@for (d of list(s); track d['id']) {
                <article tabindex="0" [draggable]="edit" (dragstart)="drag = d; $event.dataTransfer?.setData('text', '' + d['id'])" [attr.data-id]="d['id']" (click)="form.set({ id: d['id'] })" (keydown.enter)="form.set({ id: d['id'] })" (keydown)="keys($event, d)">
                  <b>{{ d['title'] }}</b>@if (d['contact_id_label'] && d['contact_id_label'] !== d['title']) { <p class="muted cut">{{ d['contact_id_label'] }}</p> }
                  <footer><strong class="num">{{ d['amount'] | money: d['currency'] }}</strong>@if (d['expected_close']) { <span [class.late]="s['kind'] === 'open' && late(d)">{{ day(d['expected_close']) }}</span> }@if (d['owner_id_label']) { <span class="face" [title]="d['owner_id_label']">{{ d['owner_id_label'] | initials }}</span> }</footer>
                </article> } @empty { <p class="faint none">{{ edit ? 'Drop a deal here' : 'No deals' }}</p> }</div>
            </section> } @empty { @if (loaded()) { <div class="panel empty"><h3>No stages yet</h3><p>Stages are the steps a deal goes through, from first talk to won.</p></div> } }</div>
          @if (edit) { <p class="faint tip">Drag a deal to another stage. With the keyboard: select a deal, then Shift with the left or right arrow.</p> }
        }
        @case ('list') { <sy-table res="deals" start="-created_at" (changed)="load()" /> }
        @case ('quotes') { <sy-table res="quotes" /> }
        @case ('products') { <sy-table res="products" /> }
        @case ('stages') { <sy-table res="stages" (changed)="load()" /> }
      }
    </div>
    @if (form(); as f) { <sy-record res="deals" [id]="f.id" (close)="form.set(null)" (saved)="load()">
      @if (cur(); as d) { @if (d['contact_id']) { <div class="row"><a class="btn small" [routerLink]="['/contacts', d['contact_id']]">Open {{ d['contact_id_label'] }}</a></div> } }</sy-record> }`,
  styles: `.wide{max-width:none}.board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(238px,1fr);gap:12px;overflow-x:auto;padding-bottom:8px;align-items:start}section{border-radius:12px;background:var(--sunk);padding:4px;min-height:58vh;transition:outline .1s}section.hot{outline:2px solid var(--accent)}section.won{background:var(--free-bg)}section.lost{opacity:.85}section>header{display:flex;gap:8px;align-items:center;padding:10px 10px 8px}header i{width:9px;height:9px;border-radius:3px}header span{color:var(--ink-3)}header em{font-style:normal;margin-left:auto;font-weight:600;color:var(--ink-2)}
    .cards{display:grid;gap:7px;padding:3px;max-height:66vh;overflow-y:auto}article{background:var(--surface);border-radius:10px;padding:12px;box-shadow:var(--shadow);cursor:pointer;animation:rise .15s}article:hover{outline:1px solid var(--accent)}article[draggable=true]{cursor:grab}article b{font-weight:580;display:block;line-height:1.3}article p{font-size:13px}footer{display:flex;align-items:center;gap:8px;margin-top:9px;font-size:13px;color:var(--ink-2)}footer strong{font-weight:620;color:var(--ink);margin-right:auto}.late{color:var(--bad);font-weight:560}.face{width:24px;height:24px;font-size:10px}.none{padding:18px 10px;text-align:center}.tip{font-size:13px;margin-top:8px}`,
})
export class Deals {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui); sh = short; day = day;
  open = input<string>(); // from search
  views: [string, string][] = [['board', 'Board'], ['list', 'List'], ['quotes', 'Quotes'], ['products', 'Products'], ...(this.api.can('settings.edit') ? [['stages', 'Stages'] as [string, string]] : [])];
  view = signal('board'); mine = signal(false); stages = signal<Row[]>([]); deals = signal<Row[]>([]); loaded = signal(false); hot = signal(0); form = signal<{ id: number | null } | null>(null); edit = this.api.can('deals.edit'); drag: Row | null = null;
  cur = computed(() => this.deals().find((d) => d['id'] === this.form()?.id));
  list = (s: Row) => this.deals().filter((d) => d['stage_id'] === s['id']);
  sum = (s: Row) => this.list(s).reduce((a, d) => a + +d['amount'], 0);
  private openS = computed(() => this.stages().filter((s) => s['kind'] === 'open'));
  openSum = computed(() => this.openS().reduce((a, s) => a + this.sum(s), 0)); openN = computed(() => this.openS().reduce((a, s) => a + this.list(s).length, 0));
  late = (d: Row) => d['expected_close'] < new Date().toISOString().slice(0, 10);
  constructor() { this.load(); }
  ngOnInit() { if (this.open()) this.form.set({ id: +this.open()! }); }
  async load() { try { const [s, d] = await Promise.all([this.api.get('/r/stages?size=50'), this.api.get('/r/deals?size=500' + (this.mine() ? '&f.owner_id=me' : ''))]); this.stages.set(s.rows); this.deals.set(d.rows); } catch (e) { this.ui.err(e); } this.loaded.set(true); }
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
    if (!(await this.ui.run(this.api.patch('/r/deals/' + d['id'], { stage_id: s['id'], position }).then(() => true), s['id'] !== d['stage_id'] && s['kind'] === 'won' ? 'Won: ' + money(d['amount'], d['currency']) + '. Well done!' : undefined))) this.deals.set(before);
  }
}
