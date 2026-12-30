import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Cond, KIT } from '../kit';

export const HOW: Row = { preview: 'The agent looks first', progressive: 'One call for each free agent', power: 'A fixed number of calls for each agent', predictive: 'Adjusts itself', broadcast: 'Plays a call flow, without agents', ai: 'An AI agent talks with each person' };

/** How far a list or a campaign is. */
@Component({
  selector: 'sy-progress', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let s = of(); <div class="split" role="img" [attr.aria-label]="s['done'] + ' finished, ' + s['failed'] + ' not reached, ' + s['pending'] + ' left'">@if (s['done']) { <i [style.flex]="s['done']" style="background:var(--s1)"></i> }@if (s['dialing']) { <i [style.flex]="s['dialing']" style="background:var(--s3)" class="live"></i> }@if (s['failed']) { <i [style.flex]="s['failed']" style="background:var(--s4)"></i> }@if (s['pending'] || !s['total']) { <i [style.flex]="s['pending'] || 1" style="background:var(--line)"></i> }</div>
    @if (words()) { <p><span><i style="background:var(--s1)"></i>{{ s['done'] | money }} finished</span><span><i style="background:var(--s4)"></i>{{ s['failed'] | money }} not reached</span><span><i style="background:var(--line)"></i>{{ s['pending'] | money }} left</span>@if (s['dialing']) { <span><i style="background:var(--s3)"></i>{{ s['dialing'] }} calling</span> }</p> }`,
  styles: ':host{display:grid;gap:8px;min-width:90px}.split{display:flex;gap:2px;height:10px}.split i{border-radius:3px;min-width:3px}.live{animation:pulse 1.2s infinite}p{display:flex;gap:5px 14px;flex-wrap:wrap;font-size:13px;color:var(--ink-2)}p span{display:flex;gap:6px;align-items:center}p i{width:9px;height:9px;border-radius:3px}',
})
export class Progress { of = input.required<Row>(); words = input(false); }

/** Adds people to a lead list: from a file or from the contacts. Without a list, a campaign gives a choice of its lists or a new one. */
@Component({
  selector: 'sy-add-people', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (file()) { <sy-import [title]="title()" [path]="to() ? '/lead-lists/' + to() + '/import' : '/campaigns/' + campaign()!['id'] + '/import'" [fields]="fields" [need]="['phone']" [tagged]="false" [extra]="{ list: to() ? '' : name(), skip: skip(), days: days(), contacts: also() }" (close)="done()" (imported)="changed = true">
      <p class="note">All other columns stay with each person. The agent sees them, and you can use them as conditions and in texts, for example {{ '{{' }}City{{ '}}' }}.</p>
      @if (crm) { <label class="row"><input type="checkbox" [checked]="also()" (change)="also.set(!also())"><span>Add new people to the contacts as well</span></label> }</sy-import> }
    @else { <sy-drawer [title]="title()" [width]="620" (close)="done()">
      @if (result(); as r) { <div class="empty"><h3>{{ r['added'] | money }} {{ r['added'] === 1 ? 'person' : 'people' }} added</h3>@for (x of r['problems']; track $index) { <p>{{ x }}</p> }</div> }
      @else { <div class="stack">
        @if (!list()) { <label class="field"><span>Lead list</span><select class="in" name="l" [ngModel]="to()" (ngModelChange)="to.set(+$event)"><option [ngValue]="0">New list</option>@for (l of lists(); track l['id']) { <option [ngValue]="l['id']">{{ l['name'] }}</option> }</select></label>
          @if (!to()) { <label class="field"><span>Name of the new list</span><input class="in" name="n" maxlength="80" [ngModel]="name()" (ngModelChange)="name.set($event)" placeholder="For example Website visitors in March"></label> } }
        <label class="field"><span>Leave out</span><select class="in" name="s" [ngModel]="skip()" (ngModelChange)="skip.set($event)"><option value="">Only who is in this campaign already</option><option value="any">Everybody who is in any other lead list</option><option value="called">Everybody whom a campaign called in the last days</option></select></label>
        @if (skip() === 'called') { <label class="field"><span>Days</span><input class="in" style="width:110px" type="number" min="1" max="3650" name="d" [ngModel]="days()" (ngModelChange)="days.set(+$event || 30)"></label> }
        <p class="help">Numbers on the do-not-call list always stay out.</p>
        <h3>Where are the people?</h3>
        <div class="two"><button class="src" (click)="file.set(true)" [disabled]="!to() && !name().trim()"><sy-icon name="upload" [size]="20" /><b>In a file</b><small>A CSV file from Excel or another system.</small></button>
          @if (crm) { <button class="src" [class.on]="mine()" (click)="mine.set(true)" [disabled]="!to() && !name().trim()"><sy-icon name="users" [size]="20" /><b>In your contacts</b><small>Choose them by city, stage, tags or anything else.</small></button> }</div>
        @if (mine()) { <sy-filters res="contacts" [conds]="conds()" (condsChange)="conds.set($event)" /><p class="note" role="status">{{ found() === null ? 'Counting…' : found() === 1 ? '1 contact with a phone number fits.' : (found() | money) + ' contacts with a phone number fit.' }}</p> }
      </div> }
      <ng-container foot>@if (result()) { <button class="btn main" (click)="done()">Done</button> } @else { <button class="btn" (click)="done()">Cancel</button>@if (mine()) { <button class="btn main" [disabled]="busy() || !found()" (click)="fill()">{{ busy() ? 'Adding' : 'Add them' }}</button> } }</ng-container></sy-drawer> }`,
  styles: 'h3{font-size:14.5px;padding-top:14px;border-top:1px solid var(--line)}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.src{display:grid;gap:4px;text-align:left;padding:14px;border:1px solid var(--line);border-radius:8px;align-content:start;justify-items:start}.src:hover:not(:disabled),.src.on{border-color:var(--accent);background:var(--accent-soft)}.src:disabled{opacity:.5}.src sy-icon{color:var(--accent)}small{color:var(--ink-3)}@media(max-width:560px){.two{grid-template-columns:1fr}}',
})
export class AddPeople {
  private api = inject(Api); private ui = inject(Ui); crm = this.api.can('contacts.view') && !!this.api.def('contacts');
  campaign = input<Row | null>(null); lists = input<Row[]>([]); list = input<Row | null>(null); close = output<boolean>();
  fields = ['phone', 'phone_2', 'phone_3', 'name'];
  file = signal(false); mine = signal(false); to = signal(0); name = signal(''); skip = signal(''); days = signal(30); also = signal(false); conds = signal<Cond[]>([]); found = signal<number | null>(null); result = signal<Row | null>(null); busy = signal(false); changed = false; private n = 0; private t: any;
  title = computed(() => 'Add people to ' + (this.list()?.['name'] ?? this.campaign()?.['name'] ?? 'a list'));
  constructor() {
    effect(() => { const l = this.list(); if (l) this.to.set(l['id']); });
    effect(() => { const c = this.conds(); if (!this.mine()) return; untracked(() => { this.found.set(null); clearTimeout(this.t); const n = ++this.n; this.t = setTimeout(async () => { const r = await this.api.post(`/lead-lists/${this.to() || 1}/fill`, { conds: c, count: true }).catch(this.ui.err); if (r && n === this.n) this.found.set(r.people); }, 350); }); });
  }
  done() { this.close.emit(this.changed); }
  async fill() {
    this.busy.set(true);
    try {
      let id = this.to(); if (!id) { id = (await this.api.post('/r/dial_lists', { name: this.name().trim(), campaign_id: this.campaign()!['id'] })).id; this.to.set(id); this.changed = true; }
      this.result.set(await this.api.post(`/lead-lists/${id}/fill`, { conds: this.conds(), skip: this.skip(), days: this.days() })); this.changed = true;
    } catch (e) { this.ui.err(e); }
    this.busy.set(false);
  }
}
