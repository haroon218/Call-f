import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, Field } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Drawer, Pick, Words } from './basic';
import { FieldInput } from './record';
import { Write } from './write';
import { VisitNew } from './visitkit';

/** Lists in which people can change many lines at once. */
export const BULK = ['contacts', 'organizations', 'deals', 'tickets', 'tasks', 'products', 'meetings', 'dnc', 'blocked_numbers', 'phonebook', 'callbacks', 'saved_replies', 'email_texts', 'campaign_contacts'];
const NOT = ['name', 'title', 'subject', 'phone', 'alt_phone', 'email', 'position', 'lost_note', 'number', 'code', 'body'];

/** What to do with the chosen lines of a list. */
@Component({
  selector: 'sy-bulk', imports: [Drawer, FieldInput, FormsModule, Icon, Pick, Words, Write, VisitNew], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="b" role="toolbar" aria-label="Chosen lines"><b>{{ n() }} chosen</b>@if (!all() && more()) { <button class="lnk" (click)="takeAll.emit()">Choose all {{ total() }}</button> }<span class="grow"></span>
      @if (!working()) { @if (fields().length) { <button class="btn small" (click)="start()"><sy-icon name="edit" [size]="15" />Change</button> }@if (res() === 'contacts' && crm) { <button class="btn small" (click)="mail.set(true)"><sy-icon name="mail" [size]="15" />Email</button>@if (visits && !all()) { <button class="btn small" (click)="road.set(true)"><sy-icon name="route" [size]="15" />Plan visits</button> }@if (rules().length) { <button class="btn small" (click)="share.set(rules()[0]['id'])"><sy-icon name="users" [size]="15" />Share out</button> } }@if (res() === 'contacts' && dials) { <button class="btn small" (click)="list.set(null); listing.set(true)"><sy-icon name="phone" [size]="15" />Add to a lead list</button> }
      @if (!def().no_delete) { <button class="btn small danger" (click)="remove()"><sy-icon name="trash" [size]="15" />Delete</button> } } @else { <span class="faint" role="status">Working…</span> }<button class="icon" aria-label="Choose nothing" (click)="clear.emit()"><sy-icon name="x" [size]="16" /></button></div>
    @if (edit()) { <sy-drawer [title]="'Change ' + n() + (n() === 1 ? ' line' : ' lines')" [width]="440" (close)="edit.set(false)"><form id="bk" class="stack" (ngSubmit)="save()"><label class="field"><span>What to change</span><select class="in" name="f" [ngModel]="field()?.name" (ngModelChange)="choose($event)">@for (f of fields(); track f.name) { <option [value]="f.name">{{ f.label }}</option> }</select></label>
      @if (field(); as f) { @if (f.kind === 'tags') { <div class="seg" role="group" aria-label="How">@for (m of modes; track m[0]) { <button type="button" [class.on]="mode() === m[0]" (click)="mode.set(m[0])">{{ m[1] }}</button> }</div><sy-words [value]="value()" (valueChange)="value.set($event)" /> } @else { <sy-field [field]="f" [res]="res()" [value]="value()" (valueChange)="value.set($event)" /> } }</form>
      <ng-container foot><button class="btn" (click)="edit.set(false)">Cancel</button><button class="btn main" form="bk" [disabled]="working()">Change {{ n() }}</button></ng-container></sy-drawer> }
    @if (share(); as s) { <sy-drawer title="Share out" [mid]="true" [width]="440" (close)="share.set(0)"><p class="muted" style="margin-bottom:12px">{{ n() }} {{ n() === 1 ? 'contact gets' : 'contacts get' }} an owner from the people in this rule.</p><label class="field"><span>Rule</span><select class="in" [ngModel]="s" (ngModelChange)="share.set(+$event)">@for (r of rules(); track r['id']) { <option [value]="r['id']">{{ r['name'] }}</option> }</select></label><ng-container foot><button class="btn" (click)="share.set(0)">Cancel</button><button class="btn main" [disabled]="working()" (click)="give(s)">Share out</button></ng-container></sy-drawer> }
    @if (listing()) { <sy-drawer title="Add to a lead list" [mid]="true" [width]="440" (close)="listing.set(false)"><p class="muted" style="margin-bottom:12px">The campaign of the list calls {{ n() === 1 ? 'this contact' : 'these ' + n() + ' contacts' }}. Who is in the campaign already, or on the do-not-call list, stays out.</p><label class="label" for="dl">Lead list</label><sy-pick id="dl" ref="dial_lists" placeholder="Choose a list" [value]="list()" (valueChange)="list.set($event)" />
      <ng-container foot><button class="btn" (click)="listing.set(false)">Cancel</button><button class="btn main" [disabled]="working() || !list()" (click)="call()">Add {{ n() }}</button></ng-container></sy-drawer> }
    @if (road()) { <sy-visit-new [ids]="ids()" (close)="road.set(false)" (done)="clear.emit()" /> }
    @if (mail()) { <sy-write [ids]="ids()" [all]="all() ? { n: total(), query: query() } : null" (close)="mail.set(false); $event && clear.emit()" /> }`,
  styles: '.b{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px;background:var(--accent-soft);border-bottom:1px solid var(--line)}.lnk{color:var(--accent);font-weight:560;text-decoration:underline}.seg{justify-self:start}',
})
export class Bulk {
  private api = inject(Api); private ui = inject(Ui); crm = this.api.has('contacts') && !!this.api.def('email_texts');
  visits = this.api.mod('crm') && this.api.can('visits.view'); road = signal(false);
  res = input.required<string>(); ids = input<number[]>([]); all = input(false); total = input(0); query = input(''); more = input(false); clear = output<void>(); takeAll = output<void>(); done = output<void>();
  n = computed(() => (this.all() ? this.total() : this.ids().length)); def = computed(() => this.api.def(this.res())!);
  fields = computed<Field[]>(() => this.def().fields.filter((f) => !f.read && !f.once && ['enum', 'ref', 'bool', 'tags', 'date', 'num', 'int', 'text'].includes(f.kind) && !NOT.includes(f.name)));
  edit = signal(false); mail = signal(false); share = signal(0); rules = signal<Row[]>([]); field = signal<Field | null>(null); value = signal<any>(null); mode = signal('add'); modes = [['add', 'Add'], ['cut', 'Take away'], ['set', 'Replace all']]; working = signal(false);
  constructor() { if (this.crm && this.api.can('contacts.edit')) this.api.get('/leads/rules').then((r) => this.rules.set(r), () => 0); }
  dials = this.api.can('campaigns.edit') && !!this.api.def('dial_lists'); listing = signal(false); list = signal<number | null>(null);
  async call() { this.working.set(true); const r = await this.ui.run(this.api.post('/contacts/to-list' + (this.all() ? '?' + this.query() : ''), { ...this.what(), list_id: this.list() })); this.working.set(false); if (!r) return; this.ui.say([`${r.added} added.`, ...r.problems].join(' ')); this.listing.set(false); this.clear.emit(); }
  start() { this.choose((this.fields().find((f) => f.name === 'owner_id' || f.name === 'assignee_id') ?? this.fields()[0]).name); this.edit.set(true); }
  choose(n: string) { const f = this.fields().find((x) => x.name === n)!; this.field.set(f); this.value.set(f.kind === 'tags' ? [] : f.kind === 'bool' ? true : f.kind === 'enum' ? f.enum![0] : null); }
  private what = () => (this.all() ? { all: true } : { ids: this.ids() });
  private async run(b: Row, did: string) {
    this.working.set(true); const r = await this.ui.run(this.api.post(`/r/${this.res()}/bulk${this.all() ? '?' + this.query() : ''}`, { ...this.what(), ...b })); this.working.set(false); if (!r) return;
    this.ui.say(r.failed ? `${r.done} ${did}, ${r.failed} not: ${r.why}` : `${r.done} ${did}.`, r.failed ? 'error' : undefined); this.edit.set(false); this.done.emit(); if (!r.failed || b['delete']) this.clear.emit();
  }
  save() { const f = this.field()!, v = this.value(); return f.kind === 'tags' ? this.run({ [this.mode()]: { [f.name]: v } }, 'changed') : this.run({ set: { [f.name]: v } }, 'changed'); }
  async remove() { if (await this.ui.confirm(`Delete ${this.n()} ${this.n() === 1 ? 'line' : 'lines'}?`, this.api.goes(this.res()), 'Delete')) await this.run({ delete: true }, 'deleted'); }
  async give(rule: number) { this.working.set(true); const r = await this.ui.run(this.api.post(`/leads/share/${rule}${this.all() ? '?' + this.query() : ''}`, this.what())); this.working.set(false); if (!r) return; this.ui.say(`${r.done} ${r.done === 1 ? 'contact is' : 'contacts are'} being shared out.`); this.share.set(0); this.clear.emit(); }
}
