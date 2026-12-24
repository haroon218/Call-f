import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-people', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>People</h1><p>Everyone who can sign in.</p></div></div>
    <sy-table res="users" start="name"><ng-template #actions let-r>@if (edit && r['status'] === 'active' && r['id'] !== me) { <button class="btn small quiet" [title]="r['last_login_at'] ? 'An email with a link to choose a new password' : 'An email with a link to choose the first password'" (click)="link(r)"><sy-icon name="mail" [size]="14" />{{ r['last_login_at'] ? 'New password' : 'Invite again' }}</button> }</ng-template></sy-table></div>`,
})
export class People {
  private api = inject(Api); private ui = inject(Ui); edit = this.api.can('users.edit'); me = this.api.me()?.['id'];
  async link(r: Row) { if (await this.ui.confirm(`Send an email to ${r['name']}?`, `${r['email']} gets a link to choose a password.` + (r['last_login_at'] ? ' The old one works until then.' : ''), 'Send')) await this.ui.run(this.api.post(`/users/${r['id']}/link`).then(() => true), `Sent to ${r['email']}.`); }
}
