import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';
import { Drawer, Pick } from './basic';
import { FieldInput } from './record';

/** A ticket that somebody of the team writes down, or that begins with an email to the customer. */
@Component({
  selector: 'sy-new-ticket', imports: [Drawer, Pick, FieldInput, FormsModule, Icon, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer title="New ticket" [width]="600" (close)="leave()"><form id="nt" class="stack" (ngSubmit)="save()">@if (from(); as o) { <p class="note">{{ o['call_id'] ? 'The ticket keeps the call, with its recording and notes.' : 'The ticket keeps the chat. Your answers can go there, too.' }}</p> }
      <div><label class="label" for="nt-c">Customer</label><sy-pick ref="contacts" [id]="'nt-c'" placeholder="Search by name or number" [value]="v()['contact_id']" [text]="who()" (chosen)="customer($event)" /></div>
      <label class="field"><span>Email address</span><input class="in" type="email" name="to" [ngModel]="v()['to']" (ngModelChange)="put('to', $event)" [placeholder]="v()['contact_id'] ? 'Empty: the address of the contact' : 'name@example.com'"></label>@if (bad()?.field === 'to' || bad()?.field === 'email') { <p class="err">{{ bad()!.message }}</p> }
      <label class="field"><span>Subject</span><input class="in" name="s" maxlength="300" required [ngModel]="v()['subject']" (ngModelChange)="put('subject', $event)"></label>
      <div class="two"><div><label class="label" for="nt-k">Category</label><sy-pick ref="ticket_kinds" [id]="'nt-k'" placeholder="Choose" [value]="v()['kind_id']" (valueChange)="put('kind_id', $event)" /></div>
        <label class="field"><span>Priority</span><select class="in" name="p" [ngModel]="v()['priority']" (ngModelChange)="put('priority', $event)">@for (p of ['low', 'normal', 'high', 'urgent']; track p) { <option [value]="p">{{ p | words }}</option> }</select></label>
        <div><label class="label" for="nt-t">Team</label><sy-pick ref="ticket_teams" [id]="'nt-t'" placeholder="As the category says" [value]="v()['team_id']" (valueChange)="put('team_id', $event)" /></div>
        <div><label class="label" for="nt-u">Person</label><sy-pick ref="users" [id]="'nt-u'" placeholder="Nobody yet" [value]="v()['assignee_id']" (valueChange)="put('assignee_id', $event)" /></div></div>
      <label class="row"><input type="checkbox" name="send" [ngModel]="v()['send']" (ngModelChange)="put('send', $event)"><span>Send the text to the customer as an email</span></label>
      <label class="field"><span>{{ v()['send'] ? 'Email to the customer' : 'What happened' }}</span><textarea class="in" name="t" rows="8" [ngModel]="v()['text']" (ngModelChange)="put('text', $event)"></textarea></label>
      @for (o of own; track o.name) { <sy-field [field]="o" res="tickets" [value]="v()['custom'][o.name.slice(7)] ?? null" (valueChange)="put('custom', with(o.name.slice(7), $event))" [error]="bad()?.field === o.name ? bad()!.message : ''" /> }
      @if (files().length) { <div class="row wrap">@for (f of files(); track f['id']) { <span class="tag"><sy-icon name="clip" [size]="12" />{{ f['name'] }}<button type="button" (click)="files.set(without(f))" [attr.aria-label]="'Remove ' + f['name']"><sy-icon name="x" [size]="12" /></button></span> }</div> }
      <div><button type="button" class="btn small" [disabled]="busy()" (click)="p.click()"><sy-icon name="clip" [size]="15" />Attach a file</button><input class="sr" type="file" #p aria-label="Attach a file" tabindex="-1" (change)="file(p)"></div>
      @if (bad(); as b) { @if (!seen(b.field)) { <p class="note bad" role="alert">{{ b.message }}</p> } }
    </form><ng-container foot><button class="btn" (click)="leave()">Cancel</button><button class="btn main" form="nt" [disabled]="busy() || !v()['subject'].trim() || (v()['send'] && !v()['text'].trim())">{{ v()['send'] ? 'Send and open' : 'Open ticket' }}</button></ng-container></sy-drawer>`,
  styles: '.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}.tag button{display:grid;color:inherit}textarea{line-height:1.5}',
})
export class NewTicket {
  private api = inject(Api); private ui = inject(Ui); contact = input<Row | null>(null); subject = input(''); /** The chat or the call it comes from. */ from = input<Row | null>(null); close = output<void>(); made = output<number>();
  v = signal<Row>({ contact_id: null, to: '', subject: '', kind_id: null, priority: 'normal', team_id: null, assignee_id: null, send: false, text: '', custom: {} }); who = computed(() => this.contact()?.['name'] ?? ''); own = this.api.own('tickets'); files = signal<Row[]>([]); busy = signal(false); bad = signal<ApiError | null>(null); private touched = false;
  without = (f: Row) => this.files().filter((x) => x !== f); with = (k: string, x: any) => ({ ...this.v()['custom'], [k]: x }); seen = (f?: string) => f === 'to' || f === 'email' || this.own.some((o) => o.name === f);
  ngOnInit() { if (this.contact() || this.subject()) this.v.update((v) => ({ ...v, contact_id: this.contact()?.['id'] ?? null, subject: this.subject() })); }
  put(k: string, x: any) { this.touched = true; this.v.update((v) => ({ ...v, [k]: x })); this.bad.set(null); }
  customer(r: Row | null) { this.put('contact_id', r?.['id'] ?? null); }
  async file(p: HTMLInputElement) { const x = p.files?.[0]; p.value = ''; if (!x) return; const d = new FormData(); d.set('file', x); this.busy.set(true); const r = await this.ui.run(this.api.post('/tickets/files', d)); this.busy.set(false); if (r) { this.touched = true; this.files.update((l) => [...l, r]); } }
  async leave() { if (this.touched && !(await this.ui.confirm('Discard this ticket?', 'It is not saved yet.', 'Discard'))) return; this.close.emit(); }
  async save() { this.busy.set(true); try { const r = await this.api.post('/tickets/new', { ...this.from(), ...this.v(), files: this.files().map((f) => f['id']), status: '' }); this.ui.say(this.v()['send'] ? 'The email is on its way.' : 'The ticket is open.'); this.close.emit(); this.made.emit(r.id); } catch (e) { if (e instanceof ApiError) this.bad.set(e); else this.ui.err(e); } this.busy.set(false); }
}
