import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row } from '../core/util';

/** What the service said after the person came back from it. */
export function mailBack(ui: Ui, path: string) {
  const why = new URLSearchParams(location.search).get('sign'); if (!why) return; history.replaceState(null, '', path);
  const l: Record<string, [string, string]> = { mailme: ['Your mailbox is connected. Emails with your contacts from the last weeks come in now.', 'good'], mailserver: ['The mail server is connected.', 'good'], mailbox: ['The mailbox is connected. New emails become tickets.', 'good'], mailrights: ['The service gave no right to read and send emails. Try again, and allow it when it asks.', 'error'], stopped: ['It was stopped. Nothing changed.', 'info'], old: ['That took too long. Try again.', 'error'] };
  ui.say(...(l[why] ?? ['The service did not answer as it should. Try again.', 'error']));
}

/** Connects a mailbox with Google or Microsoft, without a password. Shows nothing when no service is set up for it. */
@Component({
  selector: 'sy-mail-ways', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (w of list(); track w['id']) { <button type="button" class="btn" [disabled]="busy()" (click)="go(w)"><sy-icon name="key" [size]="15" />{{ again() === w['name'] ? 'Connect again with ' : 'Connect with ' }}{{ w['name'] }}</button> }`,
  styles: ':host{display:flex;flex-wrap:wrap;gap:8px}:host:empty{display:none}',
})
export class MailWays {
  private api = inject(Api); private ui = inject(Ui); for = input.required<'me' | 'server' | 'box'>(); again = input(''); ways = input<Row[] | null>(null); own = signal<Row[]>([]); busy = signal(false);
  list = () => this.ways() ?? this.own();
  ngOnInit() { if (!this.ways()) this.api.get('/mail-ways').then((r) => this.own.set(r.rows), () => 0); }
  async go(w: Row) { this.busy.set(true); const r = await this.ui.run(this.api.post('/mail-ways/' + w['id'], { for: this.for() })); if (r) location.assign(r.url); else this.busy.set(false); }
}
