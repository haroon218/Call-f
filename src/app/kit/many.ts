import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { PIPES, Row } from '../core/util';
import { Pick } from './basic';

/** Several records of one table, for example the people in a meeting. */
@Component({
  selector: 'sy-many', imports: [Icon, Pick, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (list().length) { <div class="l">@for (n of list(); track n) { <span class="tag">{{ names()[n] || '…' }}@if (!disabled()) { <button type="button" (click)="value.set(without(n))" [attr.aria-label]="'Remove ' + names()[n]"><sy-icon name="x" [size]="12" /></button> }</span> }</div> }
    @if (!disabled()) { @for (k of [turn()]; track k) { <sy-pick [ref]="ref()" [id]="id()" [label]="label()" [placeholder]="list().length ? 'Add one more' : 'Choose'" (chosen)="add($event)" /> } }`,
  styles: ':host{display:grid;gap:7px}.l{display:flex;flex-wrap:wrap;gap:5px}.tag{height:26px}.tag button{display:grid;color:inherit}',
})
export class Many {
  private api = inject(Api);
  ref = input.required<string>(); value = model<any>([]); id = input(''); label = input(''); disabled = input(false);
  list = computed<number[]>(() => this.value() ?? []); names = signal<Row>({}); turn = signal(0);
  constructor() { effect(() => { for (const n of this.list()) if (!untracked(this.names)[n]) this.api.get(`/lookup/${this.ref()}?q=${n}`).then((l) => { const r = l.find((x: Row) => x['id'] === n); this.names.update((m) => ({ ...m, [n]: r?.label ?? 'Somebody who left' })); }, () => 0); }); }
  without = (n: number) => this.list().filter((x) => x !== n);
  add(r: Row | null) { if (!r) return; this.names.update((m) => ({ ...m, [r['id']]: r['label'] })); if (!this.list().includes(r['id'])) this.value.set([...this.list(), r['id']]); this.turn.update((t) => t + 1); }
}
