import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { inject } from '@angular/core';
import { Api } from '../core/api';
import { Row, words } from '../core/util';
import { Pick, Words } from './basic';
import { CouponPick } from './coupon';
import { PushWrite } from './pushwrite';
import { SurveyPick } from './survey';
import { TgWrite } from './tgwrite';

export const DOES: [string, string][] = [['add_tag', 'Add a tag'], ['set_stage', 'Change the stage'], ['add_score', 'Add points to the lead score'], ['give_points', 'Give points of the rewards program'], ['create_task', 'Create a task'], ['create_deal', 'Create a deal'], ['create_ticket', 'Open a ticket'], ['add_to_campaign', 'Add to a dialer campaign'], ['send_template', 'Send a WhatsApp template'], ['start_sequence', 'Start a message series'], ['notify', 'Notify someone'], ['send_email', 'Send an email'], ['send_sms', 'Send an SMS'], ['send_document', 'Send a document to sign or to read'], ['send_fax', 'Send a fax'], ['send_push', 'Send a notification'], ['send_telegram', 'Send a Telegram message'], ['robo_call', 'Start a campaign on demand, for example a robo call'], ['team_chat', 'Write in the team chat']];
/** What has to be there for an action. */
const NEEDS: Row = { send_fax: 'fax_lines', give_points: 'reward_members', create_deal: 'stages', create_ticket: 'tickets', add_to_campaign: 'campaigns', send_template: 'wa_templates', start_sequence: 'sequences', send_sms: 'outreach', send_document: 'paper_templates', send_push: 'push_people', send_telegram: 'telegram_bots', robo_call: 'outreach' };

/** One thing that Switchyard does by itself. Every change gives a new value. */
@Component({
  selector: 'sy-action', imports: [CouponPick, FormsModule, Pick, PushWrite, SurveyPick, TgWrite, Words], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let x = value();
    @if (!bare()) { <div class="row"><select class="in grow" aria-label="Action" [ngModel]="x['type']" (ngModelChange)="put({ type: $event })">@for (d of does(); track d[0]) { <option [value]="d[0]">{{ d[1] }}</option> }</select><ng-content /></div> }
    @if (['add_tag','create_task','create_deal','create_ticket','notify'].includes(x['type'])) { <input class="in" [placeholder]="x['type'] === 'add_tag' ? 'Tag' : x['type'] === 'notify' ? 'Message, for example {{name}} called' : 'Title, for example Call {{name}}'" aria-label="Text" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"> }
    @switch (x['type']) {
      @case ('set_stage') { <select class="in" aria-label="Stage" [ngModel]="x['stage']" (ngModelChange)="put({ stage: $event })"><option [ngValue]="undefined" hidden>Choose a stage</option>@for (s of stages; track s) { <option [value]="s">{{ say(s) }}</option> }</select> }
      @case ('give_points') { <div class="two"><input class="in" type="number" placeholder="Points" aria-label="Points" [ngModel]="x['points']" (ngModelChange)="put({ points: $event })"><input class="in" placeholder="What for? The customer reads it" aria-label="What for" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"></div> }
      @case ('add_score') { <input class="in" type="number" placeholder="Points" aria-label="Points" [ngModel]="x['points']" (ngModelChange)="put({ points: $event })"> }
      @case ('create_deal') { <div class="two"><sy-pick ref="stages" placeholder="First stage" label="Stage" [value]="x['stage_id']" (valueChange)="put({ stage_id: $event })" /><input class="in" type="number" placeholder="Amount" aria-label="Amount" [ngModel]="x['amount']" (ngModelChange)="put({ amount: $event })"></div> }
      @case ('create_task') { <label class="row"><span>Due after</span><input class="in" style="width:90px" type="number" min="0" aria-label="Minutes" [ngModel]="x['minutes']" (ngModelChange)="put({ minutes: $event })"><span>minutes</span></label> }
      @case ('create_ticket') { <sy-pick ref="ticket_kinds" placeholder="Category" label="Category" [value]="x['kind_id']" (valueChange)="put({ kind_id: $event })" /> }
      @case ('add_to_campaign') { <sy-pick ref="campaigns" placeholder="Campaign" label="Campaign" [value]="x['campaign_id']" (valueChange)="put({ campaign_id: $event })" /> }
      @case ('start_sequence') { <sy-pick ref="sequences" placeholder="Message series" label="Message series" [value]="x['sequence_id']" (valueChange)="put({ sequence_id: $event })" /> }
      @case ('send_template') { <sy-pick ref="wa_templates" placeholder="Template" label="Template" [value]="x['template_id']" (valueChange)="put({ template_id: $event })" /><sy-words [value]="x['vars']" (valueChange)="put({ vars: $event })" placeholder="Values, in order" /> }
      @case ('send_sms') { <select class="in" aria-label="Who gets it" [ngModel]="x['to'] || 'contact'" (ngModelChange)="put({ to: $event })"><option value="contact">The contact</option><option value="address">Another phone number</option></select>@if (x['to'] === 'address') { <input class="in" type="tel" placeholder="With the country code" aria-label="Phone number" [ngModel]="x['address']" (ngModelChange)="put({ address: $event })"> }<textarea class="in" rows="3" [placeholder]="'Text, for example Hello {{name}}'" aria-label="Text of the SMS" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"></textarea> }
      @case ('send_push') { <sy-push-write [value]="x" (put)="put($event)" /> }
      @case ('send_telegram') { <sy-tg-write [value]="x" (put)="put($event)" /> }
      @case ('team_chat') { <select class="in" aria-label="Room" [ngModel]="x['room_id']" (ngModelChange)="put({ room_id: $event })"><option [ngValue]="undefined" hidden>Choose a room</option>@for (r of rooms(); track r['id']) { <option [ngValue]="r['id']">{{ r['name'] }}</option> }</select>@if (!rooms().length) { <small class="help">There is no open room yet. Make one under Team chat.</small> }<textarea class="in" rows="3" [placeholder]="'Text, for example {{name}} signed the offer'" aria-label="Text for the team" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"></textarea> }
      @case ('send_fax') { <sy-pick ref="fax_lines" placeholder="First fax line" label="Fax line" [value]="x['fax_line_id']" (valueChange)="put({ fax_line_id: $event })" /><input class="in" maxlength="120" placeholder="Title" aria-label="Title of the fax" [ngModel]="x['subject']" (ngModelChange)="put({ subject: $event })"><textarea class="in" rows="3" placeholder="Text on the cover page" aria-label="Text on the cover page" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"></textarea><label class="row"><input type="checkbox" [checked]="x['way'] === 'paper'" (change)="put({ way: x['way'] === 'paper' ? '' : 'paper' })"> With the quote, invoice or document of this event</label><small class="help">It goes to the fax number of the contact, or to their phone number.</small> }
      @case ('send_document') { <sy-pick ref="paper_templates" placeholder="Document template" label="Document template" [value]="x['paper_id']" (valueChange)="put({ paper_id: $event })" /><select class="in" aria-label="How it goes out" [ngModel]="x['way'] || 'email'" (ngModelChange)="put({ way: $event })"><option value="email">By email</option><option value="sms">By SMS</option><option value="chat">Into the chat</option></select><input class="in" maxlength="200" placeholder="Title, if it should be another one" aria-label="Title" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"> }
      @case ('robo_call') { <sy-pick ref="outreach" placeholder="Campaign on demand" label="Campaign" [value]="x['outreach_id']" (valueChange)="put({ outreach_id: $event })" /> }
      @case ('send_email') { <select class="in" aria-label="Who gets it" [ngModel]="x['to']" (ngModelChange)="put({ to: $event })"><option [ngValue]="undefined" hidden>Who gets it</option><option value="contact">The contact</option><option value="person">A person of your team</option><option value="address">Another address</option></select>
        @if (x['to'] === 'person') { <sy-pick ref="users" placeholder="Person" label="Person" [value]="x['user_id']" (valueChange)="put({ user_id: $event })" /> } @if (x['to'] === 'address') { <input class="in" type="email" placeholder="name@example.com" aria-label="Address" [ngModel]="x['address']" (ngModelChange)="put({ address: $event })"> }
        <input class="in" placeholder="Subject, for example Thank you, {{ '{' + '{name}' + '}' }}" aria-label="Subject" [ngModel]="x['subject']" (ngModelChange)="put({ subject: $event })"><textarea class="in" rows="5" placeholder="Text. An empty line starts a new paragraph." aria-label="Text of the email" [ngModel]="x['text']" (ngModelChange)="put({ text: $event })"></textarea> } }
    @if (['send_sms','send_push','send_telegram','send_email','send_template'].includes(x['type'])) { <sy-coupon [value]="x['coupon_id']" [text]="(x['subject'] ?? '') + ' ' + (x['text'] ?? '') + ' ' + (x['vars'] ?? []).join(' ')" (chosen)="put({ coupon_id: $event })" (put)="x['type'] === 'send_template' ? put({ vars: [...(x['vars'] ?? []), $event] }) : put({ text: ((x['text'] ?? '') + ' ' + $event).trim() })" /> <sy-survey [text]="(x['text'] ?? '') + ' ' + (x['vars'] ?? []).join(' ')" (put)="x['type'] === 'send_template' ? put({ vars: [...(x['vars'] ?? []), $event] }) : put({ text: ((x['text'] ?? '') + ' ' + $event).trim() })" /> }
    @if (['create_task','create_deal','create_ticket','notify'].includes(x['type'])) { <sy-pick ref="users" [placeholder]="x['type'] === 'notify' ? 'Everyone who supervises' : 'For: nobody yet'" label="Person" [value]="x['user_id']" (valueChange)="put({ user_id: $event })" /> }`,
  styles: ':host{display:grid;gap:8px;min-width:0}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
})
export class Action {
  private api = inject(Api);
  value = model.required<Row>();
  /** Actions that make no sense here. */
  not = input<string[]>([]);
  /** Without the choice of the action: the page has its own. */
  bare = input(false);
  private rooms_ = signal<Row[]>([]); private asked = false;
  rooms = computed(() => { if (this.value()['type'] === 'team_chat' && !this.asked) { this.asked = true; this.api.get('/talk-rooms').then((r) => this.rooms_.set(r['rows']), () => 0); } return this.rooms_(); });
  stages = ['new', 'contacted', 'qualified', 'customer', 'lost']; say = words;
  does = computed(() => DOES.filter((d) => d[0] === this.value()['type'] || (!this.not().includes(d[0]) && (d[0] !== 'team_chat' || !!this.api.me()?.['talk']) && (!NEEDS[d[0]] || this.api.has(NEEDS[d[0]])))));
  put(d: Row) { const v = { ...this.value(), ...d }; for (const k in d) if (d[k] == null) delete v[k]; this.value.set(v); }
}
