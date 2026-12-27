import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Row } from '../core/util';

/** A notification as one step of an automation or a message series. */
@Component({
  selector: 'sy-push-write', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let x = value();
    <input class="in" maxlength="120" placeholder="Title, for example Your order is ready" [attr.aria-label]="'Title of the notification' + of()" [ngModel]="x['subject']" (ngModelChange)="put.emit({ subject: $event })">
    <textarea class="in" rows="2" maxlength="500" placeholder="Text (optional)" [attr.aria-label]="'Text of the notification' + of()" [ngModel]="x['text']" (ngModelChange)="put.emit({ text: $event })"></textarea>
    <input class="in" inputmode="url" placeholder="Where a click leads: https://…" [attr.aria-label]="'Address of the notification' + of()" [ngModel]="x['url']" (ngModelChange)="put.emit({ url: $event })">
    <small class="help">Only people who allowed notifications on your website get it.</small>`,
  styles: ':host{display:grid;gap:8px;min-width:0}',
})
export class PushWrite { value = input.required<Row>(); of = input(''); put = output<Row>(); }
