import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Pick } from './basic';

/** The settings of a step that sends an email. It writes into the step itself. */
@Component({
  selector: 'sy-mail-step', imports: [FormsModule, Pick], changeDetection: ChangeDetectionStrategy.Eager,
  template: `@let s = x(); <select class="in" aria-label="Who gets it" [(ngModel)]="s.to"><option [ngValue]="undefined" hidden>Who gets it</option><option value="contact">The contact</option><option value="person">A person of your team</option><option value="address">Another address</option></select>
    @if (s.to === 'person') { <sy-pick ref="users" placeholder="Person" label="Person" [(value)]="s.user_id" /> } @if (s.to === 'address') { <input class="in" type="email" placeholder="name@example.com" aria-label="Address" [(ngModel)]="s.address"> }
    <input class="in" placeholder="Subject, for example Thank you, {{ '{' + '{name}' + '}' }}" aria-label="Subject" [(ngModel)]="s.subject"><textarea class="in" rows="5" placeholder="Text. An empty line starts a new paragraph." aria-label="Text of the email" [(ngModel)]="s.text"></textarea>`,
  styles: ':host{display:grid;gap:8px}',
})
export class MailStep { x = input.required<any>(); }
