import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from '../core/icons';
import { Row } from '../core/util';
import type { AutoEd } from './autokit';
import { Words } from './basic';
import { Filters } from './filters';

/** The ways out of a step: answers of a customer, branches with conditions, or shares. The step is changed in place, and every way keeps its id, so that its line stays. */
@Component({
  selector: 'sy-ways', imports: [Filters, FormsModule, Icon, Words], changeDetection: ChangeDetectionStrategy.Eager,
  template: `<span class="label">{{ kind() === 'chat' || kind() === 'call' ? 'Answers' : 'Ways' }}</span>
    @for (w of s()['ways'] ?? []; track w['id']; let i = $index) { <div class="way" [attr.data-way]="w['id']"><div class="top">
        @if (kind() === 'call') { <select class="in k" [attr.aria-label]="'Key of answer ' + (i + 1)" [(ngModel)]="w['key']">@for (k of keys; track k) { <option>{{ k }}</option> }</select> }
        <input class="in grow" type="text" [attr.maxlength]="kind() === 'chat' && s()['way'] !== 'sms' ? 20 : 60" [placeholder]="kind() === 'chat' || kind() === 'call' ? 'Answer' : 'Name of this way'" [attr.aria-label]="(kind() === 'chat' || kind() === 'call' ? 'Answer ' : 'Name of way ') + (i + 1)" [(ngModel)]="w['label']">
        @if (kind() === 'share') { <input class="in k" type="number" min="0" max="100" [attr.aria-label]="'Share of way ' + (i + 1)" [(ngModel)]="w['share']"><span>%</span> }
        @if (kind() === 'conds' && i) { <button type="button" class="icon" [attr.aria-label]="'Move way ' + (i + 1) + ' up'" (click)="up(i)"><sy-icon name="up" [size]="15" /></button> }<button type="button" class="icon" [attr.aria-label]="'Remove ' + (w['label'] || 'way ' + (i + 1))" (click)="s()['ways'].splice(i, 1)"><sy-icon name="x" [size]="15" /></button></div>
      @if (kind() === 'call') { <input class="in" type="text" maxlength="300" placeholder="What the call says then" [attr.aria-label]="'What the call says after answer ' + (i + 1)" [(ngModel)]="w['say']"><select class="in" [attr.aria-label]="'What the call does after answer ' + (i + 1)" [ngModel]="w['then'] ?? ''" (ngModelChange)="w['then'] = $event"><option value="">Then it hangs up</option><option value="agent">Then an agent talks to the customer</option><option value="stop">Then no more calls to this number</option></select> }
      @if (kind() === 'chat') { <sy-words [value]="w['words'] ?? []" (valueChange)="w['words'] = $event" placeholder="Words that mean the same" /> }
      @if (kind() === 'conds') { @if ((w['conds'] ?? []).length > 1) { <select class="in" aria-label="How many" [ngModel]="w['match'] || 'all'" (ngModelChange)="w['match'] = $event"><option value="all">All of these are true</option><option value="any">One of these is true</option></select> }<sy-filters res="" [more]="ed().conds()" [conds]="w['conds'] ?? []" (condsChange)="w['conds'] = $event" /> }</div> }
    @if (kind() === 'share' && sum() !== 100) { <p class="err">Together {{ sum() }}%. It must be 100%.</p> }
    @if ((s()['ways'] ?? []).length < (kind() === 'chat' && s()['way'] !== 'sms' ? 10 : 20)) { <button type="button" class="btn small" (click)="add()"><sy-icon name="plus" [size]="14" />{{ kind() === 'chat' || kind() === 'call' ? 'Add an answer' : 'Add a way' }}</button> }`,
  styles: `:host{display:grid;gap:8px;justify-items:stretch}.label{margin:0}.way{display:grid;gap:7px;border:1px solid var(--line);border-radius:9px;padding:9px}.top{display:flex;gap:7px;align-items:center}.top .grow{min-width:0;flex:1}.k{width:72px;flex:none}.icon{width:28px;height:28px;color:var(--ink-3)}.btn{justify-self:start}.err{color:var(--bad);font-size:13px}`,
})
export class WaysEdit {
  ed = input.required<AutoEd>(); s = input.required<Row>(); kind = input.required<'chat' | 'call' | 'conds' | 'share' | 'names'>(); keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  sum = () => (this.s()['ways'] ?? []).reduce((a: number, w: Row) => a + (+w['share'] || 0), 0);
  up(i: number) { const l = this.s()['ways']; [l[i - 1], l[i]] = [l[i], l[i - 1]]; }
  add() {
    const l: Row[] = (this.s()['ways'] ??= []); let n = 0, id = ''; do id = n < 26 ? String.fromCharCode(97 + n) : 'w' + n; while (n++ < 60 && l.some((w) => w['id'] === id));
    l.push({ id, label: '', ...(this.kind() === 'call' ? { key: this.keys.find((k) => !l.some((w) => w['key'] === k)) ?? '', say: '' } : this.kind() === 'conds' ? { match: 'all', conds: [] } : this.kind() === 'share' ? { share: Math.max(0, 100 - this.sum()) } : {}) });
  }
}
