import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Rows, Col } from './basic';

/** Who gets the commission of a deal or an invoice, when it is not only the owner. */
@Component({
  selector: 'sy-comm-share', imports: [Rows], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @if (d['on'].yes || d['rows'].length) { <section class="panel pad cs"><div class="row"><h2 class="grow">Commission</h2>@if (may() && !edit()) { <button type="button" class="btn small" (click)="open()">{{ d['rows'].length ? 'Change' : 'Share it' }}</button> }</div>
    @if (edit()) { <sy-rows [value]="rows()" (valueChange)="rows.set($event)" [cols]="cols" [blank]="{ user_id: null, percent: left() }" addLabel="Add person" />
      <p class="faint" [class.bad]="sum() !== 100 && rows().length">{{ rows().length ? 'Together ' + sum() + ' percent' + (sum() === 100 ? '.' : ', it must be 100.') : 'Without people here the owner gets it.' }}</p>
      <div class="row"><button type="button" class="btn small main" [disabled]="busy() || (rows().length > 0 && sum() !== 100)" (click)="save()">Save</button><button type="button" class="btn small" (click)="edit.set(false)">Cancel</button></div> }
    @else { @for (r of d['rows']; track r.user_id) { <p class="who"><span>{{ r.name }}</span><b class="num">{{ r.percent }}%</b></p> } @empty { <p class="who"><span>{{ d['owner'].name || 'Nobody owns it yet' }}</span><b class="num">{{ d['owner'].name ? '100%' : '' }}</b></p> } }</section> } }`,
  styles: ':host{display:contents}.cs{display:grid;gap:8px;justify-items:start}h2{font-size:15px;font-weight:620}.who{display:flex;justify-content:space-between;gap:14px;width:100%;font-size:14px}.who b{font-weight:600}sy-rows{width:100%}.faint{font-size:13px}.faint.bad{color:var(--bad)}.row{gap:8px}.cs>.row:first-child{width:100%}',
})
export class CommShare {
  private api = inject(Api); private ui = inject(Ui); res = input.required<'deals' | 'bills'>(); id = input.required<number>(); 
  d = signal<Row | null>(null); edit = signal(false); rows = signal<Row[]>([]); busy = signal(false);
  cols: Col[] = [{ key: 'user_id', label: 'Person', kind: 'ref', ref: 'users' }, { key: 'percent', label: 'Part in %', kind: 'num', width: '96px' }];
  sum = computed(() => Math.round(this.rows().reduce((n, r) => n + (+r['percent'] || 0), 0) * 100) / 100); left = computed(() => Math.max(0, 100 - this.sum()));
  may = computed(() => this.api.can(this.res() + '.edit') && (this.api.can('commissions.edit') || this.d()?.['owner'].id === this.api.me()?.['id']));
  constructor() { effect(() => { const u = `/commission-shares/${this.res()}/${this.id()}`; untracked(() => { this.edit.set(false); this.load(u); }); }); }
  load(u = `/commission-shares/${this.res()}/${this.id()}`) { return this.api.get(u).then((d) => this.d.set(d)).catch(() => this.d.set(null)); }
  open() { const d = this.d()!; this.rows.set(d['rows'].length ? d['rows'].map((r: Row) => ({ user_id: r['user_id'], percent: r['percent'] })) : d['owner'].id ? [{ user_id: d['owner'].id, percent: 50 }, { user_id: null, percent: 50 }] : []); this.edit.set(true); }
  async save() { this.busy.set(true); if (await this.ui.run(this.api.put(`/commission-shares/${this.res()}/${this.id()}`, { rows: this.rows().filter((r) => r['user_id'] || r['percent']) }), 'Saved.')) { await this.load(); this.edit.set(false); } this.busy.set(false); }
}
