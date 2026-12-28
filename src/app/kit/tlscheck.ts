import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';
import { Drawer } from './basic';

/** Whether the encrypted line to a carrier works, with a button that knocks there now. */
@Component({
  selector: 'sy-tls-check', imports: [Icon, Drawer, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let t = trunk(); @let ok = r() ? r()!['ok'] : t['tls_ok']; @let why = r() ? r()!['why'] : t['tls_problem'];
    <button type="button" class="t" [class.bad]="ok === false" (click)="$event.stopPropagation(); open.set(true)" [attr.aria-label]="'Encryption of ' + t['name']"><sy-icon [name]="ok === false ? 'warn' : 'lock'" [size]="13" />{{ ok === false ? 'Not secure' : t['media'] === 'plain' ? 'Encrypted connection' : 'Encrypted' }}</button>
    @if (open()) { <sy-drawer [mid]="true" [width]="500" [title]="'Encryption of ' + t['name']" (close)="open.set(false); done.emit()" (click)="$event.stopPropagation()">
      <div [class]="'st' + (ok === false ? ' no' : '')" role="status"><sy-icon [name]="ok === false ? 'warn' : ok ? 'lock' : 'clock'" [size]="22" /><div><b>{{ ok === false ? 'The encrypted connection does not work' : ok ? 'The connection is encrypted' : 'Not checked yet' }}</b><p>{{ ok === false ? why : ok ? 'The provider shows a valid certificate.' : 'It is checked in a moment, or press the button below.' }}</p></div></div>
      <dl><dt>Address</dt><dd class="num">{{ t['host'] }}:{{ t['port'] }}</dd>@if (ok) { <dt>Certificate from</dt><dd>{{ (r() ? r()!['issuer'] : t['tls_issuer']) || 'Unknown' }}</dd><dt>Valid until</dt><dd>{{ (r() ? r()!['until'] : t['tls_until']) | day }}</dd>@if (r()) { <dt>Version</dt><dd>{{ r()!['version'] }}</dd> } }<dt>Sound</dt><dd>{{ t['media'] | words }}</dd>@if (!r() && t['tls_at']) { <dt>Checked</dt><dd>{{ t['tls_at'] | ago }}</dd> }</dl>
      @if (t['media'] === 'plain') { <p class="note warn">Only the connection is encrypted. Who called whom is hidden, what they say is not. If the provider supports SRTP, choose encrypted sound in the settings of this line.</p> }
      <ng-container foot><button class="btn" (click)="open.set(false); done.emit()">Close</button><button class="btn main" [disabled]="busy() || !may" (click)="check()">{{ busy() ? 'Checking' : 'Check the encryption' }}</button></ng-container></sy-drawer> }`,
  styles: `sy-drawer{text-align:left;white-space:normal}.t{display:inline-flex;gap:5px;align-items:center;height:24px;padding:0 9px;border-radius:6px;font-size:12.5px;font-weight:560;background:var(--accent-soft);color:var(--accent);cursor:pointer}.t.bad{background:var(--bad-bg);color:var(--bad)}.st{display:flex;gap:13px;padding:14px 16px;border-radius:10px;background:var(--accent-soft)}.st sy-icon{color:var(--accent)}.st.no{background:var(--bad-bg)}.st.no sy-icon{color:var(--bad)}.st p{color:var(--ink-2);margin-top:2px}dl{display:grid;grid-template-columns:140px 1fr;gap:9px 14px;margin:16px 0}dt{color:var(--ink-3)}dd{font-weight:560;overflow-wrap:anywhere}`,
})
export class TlsCheck {
  trunk = input.required<Row>(); base = input(''); done = output(); private api = inject(Api); private ui = inject(Ui); open = signal(false); busy = signal(false); r = signal<Row | null>(null); may = !!this.api.me()?.['super'] || this.api.can('telephony.edit');
  async check() { this.busy.set(true); this.r.set((await this.ui.run(this.api.post(`${this.base()}/trunks/${this.trunk()['id']}/tls`, {}))) ?? this.r()); this.busy.set(false); }
}
