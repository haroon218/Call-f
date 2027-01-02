import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Row } from '../core/util';

/** A message on Telegram as one step of an automation or a message series. */
@Component({
  selector: 'sy-tg-write', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let x = value();
    <textarea class="in" rows="3" maxlength="4000" [placeholder]="'Hello {{name}}, …'" [attr.aria-label]="'Telegram message' + of()" [ngModel]="x['text']" (ngModelChange)="put.emit({ text: $event })"></textarea>
    <div class="two"><input class="in" maxlength="60" placeholder="Words on a button (optional)" [attr.aria-label]="'Button of the Telegram message' + of()" [ngModel]="x['subject']" (ngModelChange)="put.emit({ subject: $event })"><input class="in" inputmode="url" placeholder="It opens: https://…" [attr.aria-label]="'Address of the Telegram button' + of()" [ngModel]="x['url']" (ngModelChange)="put.emit({ url: $event })"></div>
    <small class="help">Only people who started your bot, and did not stop offers, get it.</small>`,
  styles: ':host{display:grid;gap:8px;min-width:0}.two{display:grid;grid-template-columns:1fr 1.4fr;gap:8px}@media(max-width:560px){.two{grid-template-columns:1fr}}',
})
export class TgWrite { value = input.required<Row>(); of = input(''); put = output<Row>(); }
