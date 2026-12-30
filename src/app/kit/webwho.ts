import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Pick } from './basic';

/** What we know about a caller from the website, what is proved, and the button that joins the call with the right contact. */
@Component({
  selector: 'sy-web-who', imports: [Icon, Pick, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let x = w();
    <div class="in_"><dl>@if (x['topic']) { <div><dt>About</dt><dd><b>{{ x['topic'] }}</b></dd></div> }@if (x['page']) { <div><dt>Page</dt><dd class="any" [title]="x['title'] || ''">{{ x['page'] }}</dd></div> }@if (x['name'] && !w()['line_id']) { <div><dt>Name</dt><dd>{{ x['name'] }}</dd></div> }@if (x['phone'] && !w()['line_id']) { <div><dt>Phone</dt><dd class="num">{{ x['phone'] }}</dd></div> }@if (x['email']) { <div><dt>Email</dt><dd class="any">{{ x['email'] }}</dd></div> }@if (x['device']) { <div><dt>With</dt><dd>{{ x['device'] }}</dd></div> }</dl>
      <p [class.sure]="sure()"><sy-icon [name]="sure() ? 'check' : 'eye'" [size]="15" /><span>{{ x['proved'] === 'account' ? 'Signed in to the customer account.' : x['proved'] === 'signature' ? 'Signed in on your website.' : x['proved'] === 'chat' ? 'Called from the website chat.' : 'Name and number are only typed. Ask before you speak about private things.' }}</span></p>
      @if (!contact() && !done() && api.can('contacts.view')) {
        @if (x['maybe']) { <div class="may"><span>This may be <a [routerLink]="['/contacts', x['maybe']]">{{ x['maybe_name'] }}</a>.</span><button class="btn small" [disabled]="busy()" (click)="join(x['maybe'])">It is them</button></div> }
        @else { <sy-pick ref="contacts" label="Who is it?" placeholder="Choose the contact" (chosen)="$event && join($event['id'])" /> } }</div>`,
  styles: `:host{display:block}.in_{display:grid;gap:9px;background:var(--sunk);border:1px solid var(--line);border-radius:10px;padding:11px 13px;font-size:13.5px}dl{display:grid;gap:4px;margin:0}dl div{display:grid;grid-template-columns:52px minmax(0,1fr);gap:10px}dt{color:var(--ink-3)}dd{margin:0}.any{overflow-wrap:anywhere}p{margin:0;display:flex;gap:7px;align-items:flex-start;color:var(--ink-2);font-size:13px;line-height:1.45}p sy-icon{margin-top:2px;flex:none}.sure{color:var(--accent)}.may{display:flex;gap:10px;align-items:center;justify-content:space-between}`,
})
export class WebWho {
  api = inject(Api); private ui = inject(Ui); w = input.required<Row>(); call = input.required<number | string>(); contact = input<number | null | undefined>(); linked = output<void>(); busy = signal(false); done = signal(false);
  sure = () => ['account', 'signature'].includes(this.w()['proved']);
  async join(contact: number) { this.busy.set(true); const r = await this.ui.run(this.api.post(`/calls/${this.call()}/contact`, { contact_id: contact })); this.busy.set(false); if (r) { this.done.set(true); this.ui.say('The call belongs to ' + r['name'] + ' now.'); this.linked.emit(); } }
}
