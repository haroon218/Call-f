import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, Field } from '../core/api';
import { Icon } from '../core/icons';
import { PIPES } from '../core/util';
import { Pick, Words } from './basic';

export interface Cond { f: string; o: string; v?: any }
type Op = [string, string];
const FILLED: Op[] = [['set', 'is filled in'], ['empty', 'is empty']], TEXT: Op[] = [['has', 'contains'], ['hasnt', 'does not contain'], ['is', 'is exactly'], ...FILLED], MANY: Op[] = [['in', 'is any of'], ['not', 'is none of'], ...FILLED], NUM: Op[] = [['gt', 'is at least'], ['lt', 'is at most'], ['is', 'is exactly'], ...FILLED];
const DATE: Op[] = [['last', 'in the last … days'], ['older', 'more than … days ago'], ['next', 'in the next … days'], ['after', 'is after'], ['before', 'is before'], ...FILLED];
export const COMPARE: Record<string, Op[]> = { any: [...TEXT.slice(0, 3), ['not', 'is not'], ['gt', 'is more than'], ['lt', 'is less than'], ...FILLED], text: TEXT, long: TEXT, phone: TEXT, email: TEXT, enum: MANY, tags: MANY, ref: [['in', 'is'], ['not', 'is not'], ...FILLED], int: NUM, num: NUM, ts: DATE, date: DATE, bool: [['yes', 'is yes'], ['no', 'is no']], flag: [['is', 'applies'], ['not', 'does not apply']] };

/** Conditions that narrow a list: a field, how to compare it, and with what. */
@Component({
  selector: 'sy-filters', imports: [FormsModule, Icon, Pick, Words, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (c of conds(); track $index; let i = $index) { @let f = field(c.f); <div class="c">
      <span class="and">{{ i ? 'and' : 'Where' }}</span>
      <select class="in" aria-label="Field" [ngModel]="c.f" (ngModelChange)="put(i, first($event))">@if (!f) { <option [value]="c.f">Deleted field</option> }@for (g of groups(); track g[0]) { @if (g[0]) { <optgroup [label]="g[0]">@for (x of g[1]; track x.name) { <option [value]="x.name">{{ x.label }}</option> }</optgroup> } @else { @for (x of g[1]; track x.name) { <option [value]="x.name">{{ x.label }}</option> } } }</select>
      @if (f) {
        <select class="in" aria-label="Compare" [ngModel]="op(c, f)" (ngModelChange)="compare(i, c, f, $event)">@for (o of ops(f); track o[0]) { <option [value]="o[0]">{{ o[1] }}</option> }@if (f.ref === 'users' && !f.group) { <option value="me">is me</option> }</select>
        @if (needs(c, f)) { <div class="v">
          @if (f.enum?.length) { <sy-words [options]="f.enum!" [names]="f.names ?? {}" [value]="c.v ?? []" (valueChange)="value(i, $event)" /> }
          @else if (f.kind === 'tags') { <sy-words [value]="c.v ?? []" (valueChange)="value(i, $event)" placeholder="Type and press Enter" /> }
          @else if (f.kind === 'ref') { <sy-pick [ref]="f.ref!" [label]="f.label" placeholder="Choose" [value]="c.v?.[0] ?? null" (valueChange)="value(i, $event ? [$event] : null)" /> }
          @else { <input class="in" aria-label="Value" [type]="c.o === 'before' || c.o === 'after' ? 'date' : num(c, f) ? 'number' : 'text'" [min]="num(c, f) && f.kind !== 'num' && f.kind !== 'int' ? 0 : null" step="any" [ngModel]="c.v" [ngModelOptions]="{ updateOn: 'change' }" (ngModelChange)="value(i, $event)"> }
        </div> } }
      <button type="button" class="icon" aria-label="Remove this condition" (click)="drop(i)"><sy-icon name="x" [size]="15" /></button></div> }
    <button type="button" class="btn small" (click)="add()"><sy-icon name="plus" [size]="15" />Add condition</button>`,
  styles: `:host{display:grid;gap:8px;justify-items:start}.c{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.and{width:48px;color:var(--ink-3);font-size:13px;text-align:right}.c select{width:190px}.v{min-width:210px}@media(max-width:600px){.c{width:100%}.and{width:auto;flex-basis:100%;text-align:left}.c select{flex:1 1 40%;width:auto;min-width:0}.v{flex:1 1 70%}}`,
})
export class Filters {
  private api = inject(Api);
  res = input.required<string>(); conds = model<Cond[]>([]);
  /** Fields that the page adds, for example the columns of a file, and fields that make no sense here. */
  more = input<Field[]>([]); skip = input<string[]>([]);
  groups = computed<[string, Field[]][]>(() => { const m = new Map<string, Field[]>(); for (const f of this.fields()) m.set(f.group ?? '', [...(m.get(f.group ?? '') ?? []), f]); return [...m]; });
  fields = computed<Field[]>(() => this.more().concat(this.api.columns(this.res()).filter((f) => !this.skip().includes(f.name) && !['secret', 'virtual', 'json', 'ints', 'time'].includes(f.kind))).concat((this.api.def(this.res())?.flags ?? []).map(([name, label]) => ({ name, label, kind: 'flag' }))));
  field = (n: string) => this.fields().find((f) => f.name === n);
  ops = (f: Field) => COMPARE[f.kind] ?? TEXT;
  op = (c: Cond, f: Field) => (f.kind === 'bool' ? (String(c.v) === 'true' ? 'yes' : 'no') : f.ref === 'users' && c.o === 'in' && c.v?.[0] === 'me' ? 'me' : c.o);
  needs = (c: Cond, f: Field) => !['bool', 'flag'].includes(f.kind) && !['set', 'empty'].includes(c.o) && this.op(c, f) !== 'me';
  num = (c: Cond, f: Field) => ['num', 'int'].includes(f.kind) || ['last', 'older', 'next'].includes(c.o);
  first(name: string): Cond { const f = this.field(name)!; return f.kind === 'bool' ? { f: name, o: 'is', v: true } : { f: name, o: this.ops(f)[0][0] }; }
  add() { const used = this.conds().map((c) => c.f), f = this.fields().find((x) => !used.includes(x.name)) ?? this.fields()[0]; if (f) this.conds.update((l) => [...l, this.first(f.name)]); }
  put(i: number, c: Cond) { this.conds.update((l) => l.map((x, n) => (n === i ? c : x))); }
  value(i: number, v: any) { const c = this.conds()[i]; this.put(i, { ...c, v: v === '' ? null : v }); }
  drop(i: number) { this.conds.update((l) => l.filter((_, n) => n !== i)); }
  compare(i: number, c: Cond, f: Field, o: string) {
    if (o === 'me') return this.put(i, { f: c.f, o: 'in', v: ['me'] }); if (f.kind === 'bool') return this.put(i, { f: c.f, o: 'is', v: o === 'yes' });
    const same = (x: string) => (['last', 'older', 'next'].includes(x) ? 'days' : ['before', 'after'].includes(x) ? 'date' : 'v');
    this.put(i, { f: c.f, o, ...(same(o) === same(c.o) && c.v != null && c.v?.[0] !== 'me' ? { v: c.v } : {}) });
  }
}
