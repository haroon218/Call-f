import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../core/icons';
import { Row } from '../core/util';
import { Words } from './basic';

const TYPES: [string, string][] = [['text', 'Their own words'], ['choice', 'One from a list'], ['many', 'Several from a list'], ['stars', 'One to five stars'], ['recommend', '0 to 10'], ['yes', 'Yes or no']];
export const newQuestion = (label: string, type = 'text', more: Row = {}): Row => ({ id: '', type, label, must: false, for: '', ...more });

/** Own questions of a survey or an event. With moods, a question can be only for happy or unhappy people. */
@Component({
  selector: 'sy-questions', imports: [FormsModule, Icon, Words], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (q of value(); track $index; let i = $index) { @let n = i + 1; <div class="q"><div class="row"><input class="in grow" [attr.aria-label]="'Question ' + n" placeholder="What do you want to know?" [ngModel]="q['label']" (ngModelChange)="set(i, { label: $event })"><button type="button" class="icon" [attr.aria-label]="'Move question ' + n + ' up'" [disabled]="!i" (click)="up(i)"><sy-icon name="undo" [size]="14" style="rotate:90deg" /></button><button type="button" class="icon" [attr.aria-label]="'Remove question ' + n" (click)="drop(i)"><sy-icon name="x" [size]="15" /></button></div>
      <div class="row wrap"><select class="in" [attr.aria-label]="'Kind of answer ' + n" [ngModel]="q['type']" (ngModelChange)="set(i, { type: $event })">@for (t of types; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }</select>
        @if (moods()) { <select class="in" [attr.aria-label]="'Who gets question ' + n" [ngModel]="q['for'] || ''" (ngModelChange)="set(i, { for: $event })"><option value="">Everybody</option><option value="good">Only happy people</option><option value="mid">Only if so-so</option><option value="bad">Only unhappy people</option></select> }<label class="chk"><input type="checkbox" [checked]="q['must']" (change)="set(i, { must: !q['must'] })">Must be answered</label></div>
      @if (q['type'] === 'choice' || q['type'] === 'many') { <sy-words [value]="q['options'] ?? []" (valueChange)="set(i, { options: $event })" placeholder="An answer, then Enter" /> }</div> }
    @if (value().length < 20) { <button type="button" class="btn small fit" (click)="add()"><sy-icon name="plus" [size]="14" />Add a question</button> }`,
  styles: ':host{display:grid;gap:13px;min-width:0}.q{border:1px solid var(--line);border-radius:10px;padding:10px;display:grid;gap:8px}.q .wrap{gap:8px 12px}.q select{width:auto}.icon:disabled{opacity:.3}.fit{justify-self:start}.chk{display:flex;gap:8px;align-items:center;font-size:13.5px}',
})
export class Questions {
  value = model.required<Row[]>(); moods = input(false); types = TYPES;
  set(i: number, v: Row) { this.value.update((l) => l.map((q, j) => (j === i ? { ...q, ...v } : q))); }
  drop(i: number) { this.value.update((l) => l.filter((_, j) => j !== i)); }
  add() { this.value.update((l) => [...l, newQuestion('')]); }
  up(i: number) { this.value.update((o) => { const l = [...o]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; return l; }); }
}
