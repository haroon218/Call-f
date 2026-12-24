import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** Every pipeline with its stages in order. */
@Component({
  selector: 'sy-pipelines', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Pipelines</h1><p>The steps a deal goes through. Use one pipeline for each kind of business, for example new customers and renewals.</p></div><button class="btn main" (click)="form.set({ res: 'pipelines', pre: { position: pipes().length } })"><sy-icon name="plus" [size]="16" />Add pipeline</button></div>
    <div class="stack">@for (p of pipes(); track p['id']; let i = $index, last = $last) { <section class="panel"><header><h2>{{ p['name'] }}</h2><span class="faint grow">{{ p['deals'] }} {{ p['deals'] === 1 ? 'deal' : 'deals' }}{{ p['ask_reason'] ? ', asks why a deal is lost' : '' }}</span>
        <button class="icon" aria-label="Move this pipeline up" [disabled]="!i" (click)="swap('pipelines', pipes(), i, -1)"><sy-icon name="up" [size]="16" /></button><button class="icon" aria-label="Move this pipeline down" [disabled]="last" (click)="swap('pipelines', pipes(), i, 1)"><sy-icon name="down" [size]="16" /></button><button class="btn small" (click)="form.set({ res: 'pipelines', id: p['id'] })">Edit</button></header>
      <div class="steps">@for (s of of(p); track s['id']; let n = $index, end = $last) { <div class="step" [style.border-top-color]="s['color']"><button class="body" (click)="form.set({ res: 'stages', id: s['id'] })"><b>{{ s['name'] }}</b><small>{{ s['kind'] === 'won' ? 'The deal is won' : s['kind'] === 'lost' ? 'The deal is lost' : s['chance'] + '% chance' }}</small><small>{{ s['kind'] === 'open' ? (s['stuck_days'] ? 'Warns after ' + s['stuck_days'] + (s['stuck_days'] === 1 ? ' day' : ' days') : 'No warning') : ' ' }}</small></button>
          <span class="mv"><button class="icon" [attr.aria-label]="'Move ' + s['name'] + ' left'" [disabled]="!n" (click)="swap('stages', of(p), n, -1)"><sy-icon name="left" [size]="15" /></button><button class="icon" [attr.aria-label]="'Move ' + s['name'] + ' right'" [disabled]="end" (click)="swap('stages', of(p), n, 1)"><sy-icon name="right" [size]="15" /></button></span></div> }
        <button class="add" (click)="form.set({ res: 'stages', pre: { pipeline_id: p['id'], pipeline_id_label: p['name'], position: of(p).length } })"><sy-icon name="plus" [size]="16" />Add stage</button></div></section> }
    </div></div>
    @if (form(); as f) { <sy-record [res]="f['res']" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" [hide]="['position']" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: `header{gap:6px}header h2{margin-right:6px}.steps{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:10px;padding:14px}.step{border:1px solid var(--line);border-top:3px solid;border-radius:8px;background:var(--surface);display:flex;flex-direction:column}.body{text-align:left;padding:10px 12px 4px;flex:1;display:block;width:100%}.body:hover b{color:var(--accent)}b{font-weight:580;display:block;overflow-wrap:anywhere}small{display:block;color:var(--ink-3);font-size:12.5px;min-height:18px}.mv{display:flex;justify-content:space-between;padding:0 4px 4px}.add{border:1px dashed var(--line-2,var(--line));border-radius:8px;color:var(--ink-2);display:flex;gap:6px;align-items:center;justify-content:center;min-height:92px}.add:hover{color:var(--accent);border-color:var(--accent)}`,
})
export class Pipelines {
  private api = inject(Api); private ui = inject(Ui); pipes = signal<Row[]>([]); stages = signal<Row[]>([]); form = signal<Row | null>(null); of = (p: Row) => this.stages().filter((s) => s['pipeline_id'] === p['id']);
  constructor() { this.load(); }
  async load() { try { const [p, s] = await Promise.all([this.api.get('/r/pipelines?size=100'), this.api.get('/r/stages?size=500')]); this.pipes.set(p.rows); this.stages.set(s.rows); } catch (e) { this.ui.err(e); } }
  async swap(res: string, l: Row[], i: number, by: number) { const o = [...l]; [o[i], o[i + by]] = [o[i + by], o[i]]; await this.ui.run(Promise.all(o.map((x, n) => (x['position'] === n ? 0 : this.api.patch(`/r/${res}/${x['id']}`, { position: n }))))); this.load(); }
}
