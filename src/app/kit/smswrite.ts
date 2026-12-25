import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Drawer, Pick } from './basic';

const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€\f]*$/;
export const smsParts = (t: string) => { const wide = !GSM.test(t), n = wide ? t.length : t.length + (t.match(/[\^{}\\[~\]|€\f]/g)?.length ?? 0), [one, many] = wide ? [70, 67] : [160, 153]; return n <= one ? 1 : Math.ceil(n / many); };

/** One text to a contact or to any number. */
@Component({
  selector: 'sy-sms-write', imports: [FormsModule, Drawer, Pick], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [mid]="true" [width]="480" [title]="name() ? 'Text to ' + name() : 'Write a text'" (close)="close.emit()"><div class="stack">
      @if (!contact()) { <div class="field"><span>Contact</span><sy-pick ref="contacts" label="Contact" placeholder="Choose a contact" [value]="who()" (chosen)="who.set($event?.['id'] ?? null)" /></div>@if (!who()) { <label class="field"><span>Or a phone number</span><input class="in" type="tel" placeholder="With the country code" [ngModel]="phone()" (ngModelChange)="phone.set($event)"></label> } }
      <label class="field"><span>Text</span><textarea class="in" rows="5" maxlength="1530" [ngModel]="text()" (ngModelChange)="text.set($event)"></textarea></label><p class="help">{{ text().length }} letters, {{ parts() }} {{ parts() === 1 ? 'part' : 'parts' }}</p></div>
    <ng-container foot><button class="btn main" [disabled]="busy() || !text().trim() || !(contact() || who() || phone().trim())" (click)="send()">Send</button><button class="btn" (click)="close.emit()">Cancel</button></ng-container></sy-drawer>`,
})
export class SmsWrite {
  private api = inject(Api); private ui = inject(Ui); contact = input(0); name = input(''); close = output<void>(); sent = output<void>(); who = signal<number | null>(null); phone = signal(''); text = signal(''); busy = signal(false); parts = computed(() => smsParts(this.text()));
  async send() { this.busy.set(true); const id = this.contact() || this.who(); const r = await this.ui.run(this.api.post('/sms', { ...(id ? { contact_id: id } : { phone: this.phone() }), text: this.text() }), 'The text is on its way.'); this.busy.set(false); if (r) { this.sent.emit(); this.close.emit(); } }
}
