import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import qrcode from 'qrcode-generator';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { KIT } from '../kit';

@Component({
  selector: 'sy-account', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page narrow"><div class="head"><div><h1>Your account</h1><p>{{ api.me()?.['email'] }}</p></div></div>
      <section class="panel pad stack"><h2>Look</h2><div class="seg">@for (t of [['auto','Same as the device'],['light','Light'],['dark','Dark']]; track t[0]) { <button [class.on]="theme() === t[0]" (click)="look(t[0])">{{ t[1] }}</button> }</div></section>
      <section class="panel pad stack"><div class="row"><h2 class="grow">Second step at sign-in</h2><span [class]="'tag ' + (on() ? 'free' : 'ring')">{{ on() ? 'On' : 'Off' }}</span></div><p class="muted">A code from an app on your phone. Somebody who learns your password still cannot sign in.</p>
        @if (setup(); as s) { <div class="qr"><svg [attr.viewBox]="'0 0 ' + s.n + ' ' + s.n" role="img" aria-label="QR code" shape-rendering="crispEdges"><path [attr.d]="s.d" /></svg><div class="stack"><p>Scan this with an authenticator app, or type the key:</p><code>{{ s.secret }}</code><form class="row" (ngSubmit)="turn(true)"><input class="in num" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="Code" [(ngModel)]="code"><button class="btn main">Turn on</button></form></div></div> }
        @else if (on()) { <form class="row" (ngSubmit)="turn(false)"><input class="in num" style="width:150px" name="c" inputmode="numeric" maxlength="6" placeholder="6-digit code" aria-label="Code" [(ngModel)]="code"><button class="btn danger">Turn off</button></form> } @else { <button class="btn" style="justify-self:start" (click)="start()">Set up</button> }</section>
      @if (choices.length) { <section class="panel pad stack"><h2>Emails to you</h2><p class="muted">They go to {{ api.me()?.['email'] }}.</p>@for (c of choices; track c[0]) { <label class="row"><input type="checkbox" [checked]="want()[c[0]] ?? c[2]" [disabled]="c[0] === 'sound' && !(want()['voicemail'] ?? true)" (change)="tell(c[0], $any($event.target).checked)"><span>{{ c[1] }}</span></label> }</section> }
      <form class="panel pad stack" (ngSubmit)="pass()"><h2>Password</h2><label class="field"><span>Current password</span><input class="in" type="password" name="a" autocomplete="current-password" [(ngModel)]="cur"></label><label class="field"><span>New password (at least 10 characters)</span><input class="in" type="password" name="b" autocomplete="new-password" minlength="10" [(ngModel)]="next"></label><button class="btn main" style="justify-self:start">Change password</button></form></div>`,
  styles: ':host{display:block}.narrow{max-width:680px;display:grid;gap:16px}.qr{display:flex;gap:20px;flex-wrap:wrap}svg{width:172px;height:172px;background:#fff;padding:10px;border-radius:10px}path{fill:#111}code{overflow-wrap:anywhere}.seg{justify-self:start}',
})
export class Account {
  api = inject(Api); private ui = inject(Ui); on = signal(!!this.api.me()?.['totp']); setup = signal<{ secret: string; n: number; d: string } | null>(null); theme = signal(this.api.me()?.['prefs']?.theme ?? 'auto'); code = ''; cur = ''; next = '';
  want = signal<Record<string, boolean>>(this.api.me()?.['prefs']?.notify ?? {}); choices: [string, string, boolean][] = this.api.me()?.['company'] && !this.api.me()?.['client'] ? [...(this.api.me()?.['extension'] ? ([['voicemail', 'Somebody left me a voicemail', true], ['sound', 'Attach the recording to it', true], ['missed', 'I missed a call on my own number', false]] as [string, string, boolean][]) : []), ['task', 'A task of mine is due', false]] : [];
  async tell(k: string, on: boolean) { const n = { ...this.want(), [k]: on }; if (await this.ui.run(this.api.put('/me/prefs', { notify: n }).then(() => true), 'Saved.')) { this.want.set(n); this.api.me.update((m) => ({ ...m!, prefs: { ...m!['prefs'], notify: n } })); } }
  look(t: string) { this.theme.set(t); this.api.theme(t); }
  async start() { const r = await this.ui.run(this.api.post('/me/totp')); if (!r) return; const q = qrcode(0, 'M'); q.addData(r.uri); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; this.setup.set({ secret: r.secret, n, d }); }
  async turn(on: boolean) { if (await this.ui.run(this.api.put('/me/totp', { code: this.code.trim(), on }).then(() => true), on ? 'The second step is on.' : 'The second step is off.')) { this.on.set(on); this.setup.set(null); this.api.me.update((m) => ({ ...m!, totp: on })); } this.code = ''; }
  async pass() { if (await this.ui.run(this.api.post('/me/password', { current: this.cur, next: this.next }).then(() => true), 'Password changed. Other devices are signed out.')) this.cur = this.next = ''; }
}
