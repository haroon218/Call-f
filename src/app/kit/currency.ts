import { ChangeDetectionStrategy, Component, Injectable, computed, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Row } from '../core/util';

const NAMES = new Intl.DisplayNames(['en'], { type: 'currency' });
export const curName = (c: string) => { try { const n = NAMES.of(c); return n && n !== c ? n : ''; } catch { return ''; } };

/** The currencies that this company can use, asked for once. */
@Injectable({ providedIn: 'root' })
export class Currencies {
  private api = inject(Api); private at = 0; rows = signal<Row[]>([]);
  load(again = false) { if (!again && Date.now() - this.at < 60000) return; this.at = Date.now(); this.api.get('/currencies').then((r) => this.rows.set(r)).catch(() => (this.at = 0)); }
}

/** Choose a currency. The one of the company comes first. */
@Component({
  selector: 'sy-cur', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<select class="in" [id]="id()" [attr.aria-label]="label() || null" [attr.aria-invalid]="bad()" [ngModel]="value() ?? ''" (ngModelChange)="value.set($event)" [disabled]="disabled()">@if (!value()) { <option value=""></option> }@for (c of list(); track c[0]) { <option [value]="c[0]">{{ c[0] }}{{ c[1] ? '  ' + c[1] : '' }}</option> }</select>`,
  styles: ':host{display:block;min-width:0}select{width:100%}',
})
export class Cur {
  private all = inject(Currencies); value = model<any>(''); id = input('currency'); label = input(''); bad = input(false); disabled = input(false);
  list = computed(() => { const l = this.all.rows().map((r) => r['code'] as string), v = this.value(); if (v && !l.includes(v)) l.unshift(v); return l.map((c) => [c, curName(c)]); });
  constructor() { this.all.load(); }
}
