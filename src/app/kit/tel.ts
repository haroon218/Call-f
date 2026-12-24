import { ChangeDetectionStrategy, Component, booleanAttribute, inject, input } from '@angular/core';
import { Desk } from '../core/desk';
import { Icon } from '../core/icons';

/** A phone number. People who may make calls can click it, for everyone else it is only text. */
@Component({
  selector: 'sy-tel', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (n(); as n) { @if (desk.usesPhone()) { <button type="button" class="num" [class.ico]="icon()" [title]="'Call ' + n" [attr.aria-label]="'Call ' + (who() || n)" [disabled]="!!desk.call()" (click)="$event.stopPropagation(); desk.dial(n)" (keydown.enter)="$event.stopPropagation()"><sy-icon name="phone" [size]="icon() ? 16 : 13" />@if (!icon()) { {{ n }} }</button> } @else if (!icon()) { <span class="num">{{ n }}</span> } }`,
  styles: `button{display:inline-flex;align-items:center;gap:6px;color:var(--accent);border-radius:4px;font-weight:500}button:hover:not(:disabled){text-decoration:underline}.ico{width:28px;height:28px;justify-content:center;border-radius:6px}.ico:hover:not(:disabled){background:var(--accent-soft)}`,
})
export class Tel { desk = inject(Desk); n = input<string | null | undefined>(''); who = input(''); icon = input(false, { transform: booleanAttribute }); }
