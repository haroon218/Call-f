import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import qrcode from 'qrcode-generator';
import { Api } from '../core/api';
import { Ui } from '../core/ui';

/** Ten codes for the day when the phone is lost. They are shown once. */
@Component({
  selector: 'sy-codes', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Keep these codes in a safe place, not on the phone. If you lose it, each one lets you in once. We cannot show them again.</p><ul>@for (c of list(); track c) { <li>{{ c }}</li> }</ul>
    <div class="row wrap"><button type="button" class="btn" (click)="ui.copy(list().join('\\n'))">Copy</button><button type="button" class="btn" (click)="file()">Save as a file</button><button type="button" class="btn main" (click)="done.emit()">I saved them</button></div>`,
  styles: ':host{display:grid;gap:14px}ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:7px;padding:14px;border:1px solid var(--line);border-radius:8px;background:var(--sunk)}li{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:14.5px;text-align:center}',
})
export class Codes {
  ui = inject(Ui); private api = inject(Api); list = input.required<string[]>(); done = output();
  file() { const u = URL.createObjectURL(new Blob([`Recovery codes of ${this.api.me()?.['email']}\nEach code works once.\n\n${this.list().join('\n')}\n`], { type: 'text/plain' })); Object.assign(document.createElement('a'), { href: u, download: 'recovery-codes.txt' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
}

/** Connects an authenticator app: picture, key, first code, and then the codes for a lost phone. */
@Component({
  selector: 'sy-second-step', imports: [Codes, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (codes(); as l) { <sy-codes [list]="l" (done)="done.emit()" /> }
    @else if (key(); as k) { <ol><li>Open an authenticator app on your phone, for example the one of Google or Microsoft.</li><li>Scan this picture with it.</li><li>Type the 6 digits that the app shows.</li></ol>
      <div class="qr"><svg [attr.viewBox]="'0 0 ' + q().n + ' ' + q().n" role="img" aria-label="QR code" shape-rendering="crispEdges"><path [attr.d]="q().d" /></svg><div><small>No camera? Type this key into the app:</small><code>{{ k.secret }}</code></div></div>
      <form (ngSubmit)="turn()"><input class="in num" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="Code" [(ngModel)]="code"><button class="btn main" [disabled]="busy() || code.trim().length < 6">Turn on</button></form>@if (err()) { <p class="note bad" role="alert">{{ err() }}</p> } }
    @else { <div class="skeleton" style="height:210px"></div> }`,
  styles: ':host{display:grid;gap:14px}ol{margin:0;padding-left:20px;display:grid;gap:4px;color:var(--ink-2)}.qr{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.qr>div{flex:1;min-width:150px}svg{width:150px;height:150px;padding:9px;background:#fff;border:1px solid var(--line);border-radius:8px}path{fill:#000}small{display:block;color:var(--ink-3);margin-bottom:5px}code{overflow-wrap:anywhere;font-size:13px}form{display:flex;gap:9px}form .in{width:150px;height:36px;letter-spacing:.12em}form .btn{height:36px}',
})
export class SecondStep {
  private api = inject(Api); key = signal<{ secret: string; uri: string } | null>(null); codes = signal<string[] | null>(null); code = ''; busy = signal(false); err = signal(''); done = output();
  q = computed(() => { const q = qrcode(0, 'M'); q.addData(this.key()?.uri ?? ''); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return { n, d }; });
  constructor() { this.api.post('/me/totp').then((r) => this.key.set(r)).catch((e) => this.err.set(e.message)); }
  async turn() { this.busy.set(true); this.err.set(''); try { this.codes.set((await this.api.put('/me/totp', { code: this.code.trim(), on: true })).codes); } catch (e) { this.err.set((e as Error).message); } this.code = ''; this.busy.set(false); }
}
