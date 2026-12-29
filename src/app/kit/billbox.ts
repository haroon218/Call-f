import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Icon } from '../core/icons';
import { Row, money } from '../core/util';

/** The invoices of a contact or of a deal, with a way to write the next one. */
@Component({
  selector: 'sy-bill-box', imports: [RouterLink, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on && rows(); as l) { @if (l.length || edit) { <section class="panel pad"><div class="row"><h2 class="grow">Invoices</h2>@if (edit) { <a class="btn small" routerLink="/customer-invoices/new" [queryParams]="deal() ? { deal: deal() } : { contact: contact() }"><sy-icon name="plus" [size]="14" />New invoice</a> }</div>
    @for (q of l; track q['id']) { <a class="q" [routerLink]="'/customer-invoices/' + q['id']"><span class="grow cut"><b>{{ q['title'] || q['label'] || 'Draft' }}</b><small>{{ q['label'] || 'No number yet' }}</small></span><span class="num">{{ money(q['total'], q['currency']) }}<small [class.bad]="q['state'] === 'late'">{{ say[q['state']] }}</small></span></a> } @empty { <p class="faint">None yet.</p> }</section> } }`,
  styles: `h2{font-size:15px;margin:0}section{display:grid;gap:8px}.q{display:flex;gap:12px;padding:8px 0;border-top:1px solid var(--line);color:inherit;font-size:14px}.q:hover b{color:var(--accent)}.q>span{min-width:0}.num{text-align:right;white-space:nowrap}small{display:block;color:var(--ink-3)}small.bad{color:var(--bad,#b91c1c)}p{margin:0}`,
})
export class BillBox {
  private api = inject(Api); contact = input<number | null>(null); deal = input<number | null>(null); on = this.api.can('bills.view') && !!this.api.def('bills'); edit = this.api.can('bills.edit'); d = signal<Row | null>(null); rows = computed<Row[] | null>(() => this.d()?.['rows'] ?? null); money = money;
  say: Row = { draft: 'Draft', open: 'Open', part: 'Partly paid', late: 'Late', paid: 'Paid', void: 'Cancelled', credit: 'Credit note' };
  constructor() { effect(() => { this.contact(); this.deal(); untracked(() => this.load()); }); inject(Live).soon(['bills'], () => this.load(), inject(DestroyRef), 800); }
  load() { const c = this.contact(), d = this.deal(); if (this.on && (c || d)) this.api.get(`/bill-list?limit=8&${d ? 'deal=' + d : 'contact=' + c}`).then((r) => this.d.set(r)).catch(() => 0); }
}
