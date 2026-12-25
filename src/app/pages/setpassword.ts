import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Mark, brand } from '../core/brand';

/** Opened from an email. The secret part stands behind the #, so it is never sent to a server by itself. */
@Component({
  selector: 'sy-set-password', imports: [FormsModule, RouterLink, Mark], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main class="panel"><b class="nm">@if (brand()['logo']) { <img [src]="brand()['logo']" [alt]="brand()['name']"> } @else { <sy-mark [size]="26" />{{ brand()['name'] }} }</b>
    @if (dead()) { <h1>This link does not work anymore</h1><p class="muted">{{ dead() }}</p><a class="btn main" routerLink="/login" [queryParams]="{ forgot: 1 }">Ask for a new link</a> }
    @else if (who(); as w) { <form (ngSubmit)="go()"><h1>{{ w['purpose'] === 'invite' ? 'Welcome. Choose your password' : 'Choose a new password' }}</h1><p class="muted">For {{ w['email'] }}</p><input type="email" autocomplete="username" [value]="w['email']" hidden>
      <label class="field"><span>New password</span><span class="pw"><input class="in" [type]="see() ? 'text' : 'password'" name="n" autocomplete="new-password" minlength="10" required autofocus [(ngModel)]="pw"><button type="button" (click)="see.set(!see())">{{ see() ? 'Hide' : 'Show' }}</button></span></label><p class="help">At least 10 characters. {{ w['purpose'] === 'reset' ? 'All your devices are signed out.' : '' }}</p>
      @if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }<button class="btn main" [disabled]="busy()">{{ busy() ? 'One moment' : 'Save and sign in' }}</button></form> }
    @else { <div class="skeleton" style="height:160px"></div> }</main>`,
  styles: ':host{display:grid;place-items:center;min-height:100dvh;background:var(--bg);padding:20px}main{width:100%;max-width:420px;padding:30px 32px 32px;display:grid;gap:14px}form{display:grid;gap:14px}h1{font-size:23px;letter-spacing:-.015em}.nm{font-weight:600;display:flex;gap:10px;align-items:center}.nm img{max-height:36px;max-width:200px;object-fit:contain}.muted{margin-top:-8px}.in,.btn{height:42px}.pw{position:relative;display:block}.pw .in{padding-right:62px}.pw button{position:absolute;right:4px;top:4px;height:34px;padding:0 11px;color:var(--accent);font-weight:550;font-size:13px}.help{margin:0}a.btn{justify-content:center}',
})
export class SetPassword {
  private api = inject(Api); private router = inject(Router); brand = brand; private token = location.hash.slice(1); who = signal<Record<string, string> | null>(null); dead = signal(''); error = signal(''); busy = signal(false); see = signal(false); pw = '';
  constructor() { history.replaceState(null, '', '/set-password'); this.ask('link', { token: this.token }).then((w) => this.who.set(w)).catch((e) => this.dead.set(e.message)); }
  private async ask(path: string, body: object) { const r = await fetch('/api/auth/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error?.message ?? 'The server cannot be reached. Try again.'), { code: d.error?.code }); return d; }
  async go() {
    this.busy.set(true); this.error.set('');
    try { await this.ask('link/password', { token: this.token, password: this.pw }); await this.api.login(this.who()!['email'], this.pw, '').then(() => this.router.navigateByUrl('/')).catch(() => this.router.navigate(['/login'], { queryParams: { email: this.who()!['email'] } })); }
    catch (e: any) { if (e.code === 'link') this.dead.set(e.message); else this.error.set(e.message); }
    this.busy.set(false);
  }
}
