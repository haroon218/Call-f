import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, Routes } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Ui } from '../core/ui';
import { Row, day, money, pct, side } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';
import { Table } from '../kit/table';
import { BillLines, state } from './plan';

const today = () => new Date().toISOString().slice(0, 10);

/** An invoice that is written by hand, or a draft that is changed. */
@Component({
  selector: 'sy-bill-write', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="old() ? 'Change the draft' : 'New invoice'" [width]="720" (close)="close.emit()"><div class="stack">
    @if (!old() && !company()) { <div><label class="label" for="bwc">Company</label>@if (companies(); as l) { <select class="in" id="bwc" [(ngModel)]="f.company_id"><option [ngValue]="null">Choose a company</option>@for (c of l; track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select> } @else { <sy-pick id="bwc" ref="companies" [(value)]="f.company_id" /> }</div> }
    <div><span class="label">What it is for</span><sy-rows [(value)]="lines" [cols]="cols" [blank]="{ qty: 1 }" addLabel="Add a line" /></div>
    <p class="total"><span>{{ taxed() || 'Sum' }}</span><b class="num">{{ sum() | money: f.currency }}</b></p>
    <div class="two"><label class="field"><span>Currency</span><input class="in" maxlength="3" [placeholder]="'Of the plan'" [(ngModel)]="f.currency" (ngModelChange)="f.currency = f.currency.toUpperCase()"></label><label class="field"><span>Days to pay</span><input class="in" type="number" min="0" max="365" [placeholder]="setup()?.['due_days'] ?? ''" [(ngModel)]="f.due_days"></label></div>
    <label class="field"><span>Note on the invoice (optional)</span><textarea class="in" rows="2" [(ngModel)]="f.note"></textarea></label>
    @if (err()) { <p class="note bad">{{ err() }}</p> }</div>
    <ng-container foot><button class="btn" (click)="close.emit()">Cancel</button><button class="btn" [disabled]="busy()" (click)="save(false)">Save as a draft</button><button class="btn main" [disabled]="busy()" (click)="save(true)">Issue it now</button></ng-container></sy-drawer>`,
  styles: `.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.total{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--line);padding-top:12px;color:var(--ink-2)}.total b{font-size:18px;color:var(--ink)}`,
})
export class BillWrite {
  private api = inject(Api); private ui = inject(Ui); old = input<Row | null>(null); company = input(0); companies = input<Row[] | null>(null); close = output<void>(); done = output<Row>(); setup = signal<Row | null>(null); err = signal(''); busy = signal(false);
  lines = signal<Row[]>([{ text: '', qty: 1, price: null }]); f: Row = { company_id: null, currency: '', due_days: null, note: '' };
  cols = [{ key: 'text', label: 'Text', hint: 'Training for the team' }, { key: 'qty', label: 'Quantity', kind: 'num' as const, width: '90px' }, { key: 'price', label: 'Price', kind: 'num' as const, width: '120px' }];
  sum = computed(() => this.lines().reduce((a, l) => a + Math.round((+l['qty'] || 0) * (+l['price'] || 0) * 100) / 100, 0)); taxed = computed(() => { const s = this.setup(); return s?.['tax_rate'] ? `Before ${s['tax_name'] || 'tax'} (${s['tax_rate']}%${s['tax_included'] ? ', included' : ''})` : ''; });
  constructor() { this.api.get(side() === '/partner' ? '/partner/settings' : '/platform/setup').then((s) => this.setup.set(s)).catch(() => 0); }
  ngOnInit() { const o = this.old(); if (o) { this.lines.set(o['lines'].map((l: Row) => ({ text: l['text'], qty: l['qty'], price: l['price'] }))); this.f = { company_id: o['company_id'], currency: o['currency'], due_days: null, note: o['note'] }; } else if (this.company()) this.f['company_id'] = this.company(); }
  async save(issue: boolean) {
    const b = { ...this.f, company_id: this.f['company_id'] ?? 0, due_days: this.f['due_days'] === null || this.f['due_days'] === '' ? null : +this.f['due_days'], lines: this.lines().map((l) => ({ text: l['text'], qty: +l['qty'] || 0, price: +l['price'] || 0 })), issue }, o = this.old();
    this.busy.set(true); this.err.set(''); try { const r = await (o ? this.api.put(side() + '/invoices/' + o['id'], b) : this.api.post(side() + '/invoices', b)); this.ui.say(issue ? 'The invoice is issued.' : 'Saved as a draft.'); this.done.emit(r ?? {}); } catch (e: any) { this.err.set(e.message); } this.busy.set(false);
  }
}

/** One invoice, and what can be done with it. */
@Component({
  selector: 'sy-bill-view', imports: [...KIT, BillLines, BillWrite, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (v(); as v) { @if (edit()) { <sy-bill-write [old]="v" (close)="edit.set(false)" (done)="edit.set(false); load()" /> } @else { <sy-drawer [title]="v['number'] ? 'Invoice ' + v['number'] : 'Draft'" [width]="600" (close)="close.emit()"><span extra [class]="'tag ' + state(v)[1]">{{ state(v)[0] }}</span><div class="stack">
      <dl><dt>Company</dt><dd>@if (v['company_id']) { <a [routerLink]="[base + '/companies', v['company_id']]" (click)="close.emit()">{{ v['bill_name'] || v['company_id_label'] }}</a> } @else { {{ v['bill_name'] }} (deleted) }</dd>@if (v['issued_on']) { <dt>Issued</dt><dd>{{ dayOf(v['issued_on']) }}</dd><dt>Due</dt><dd>{{ dayOf(v['due_on']) }}</dd> }@if (v['from_on']) { <dt>Time</dt><dd>{{ dayOf(v['from_on']) }} to {{ dayOf(v['to_on']) }}</dd> }@if (v['bill_email']) { <dt>Sent to</dt><dd>{{ v['bill_email'] }}</dd> }@if (v['status'] !== 'draft') { <dt>Email</dt><dd>{{ v['sent_at'] ? 'Sent ' + when(v['sent_at']) : 'Not sent' }}{{ v['opened_at'] ? ', opened ' + when(v['opened_at']) : '' }}</dd> }@if (v['paid_at']) { <dt>Paid</dt><dd>{{ dayOf(v['paid_at']) }}{{ v['paid_by'] ? ' with ' + v['paid_by'] : '' }}{{ v['reference'] ? ', number ' + v['reference'] : '' }}</dd> }@if (v['made_by']) { <dt>Made by</dt><dd>{{ v['made_by'] }}</dd> }</dl>
      <section class="panel pad"><sy-bill-lines [lines]="v['lines']" [cur]="v['currency']" [sub]="v['subtotal']" [tax]="v['tax']" [taxName]="v['tax_name']" [total]="v['total']" /></section>@if (v['note']) { <p class="note" style="white-space:pre-line">{{ v['note'] }}</p> }
      @if (ask(); as a) { <form id="bv" class="panel pad stack" (ngSubmit)="act(a)"><h3>{{ a === 'paid' ? 'The money is here' : a === 'void' ? 'Cancel the invoice' : 'The money went back' }}</h3>
        @if (a === 'paid') { <div class="two"><label class="field"><span>Day</span><input class="in" type="date" name="d" [max]="now" [(ngModel)]="f.on"></label><label class="field"><span>How</span><input class="in" name="b" placeholder="Bank transfer" [(ngModel)]="f.by"></label></div><label class="field"><span>Number of the payment (optional)</span><input class="in" name="r" [(ngModel)]="f.reference"></label> } @else { <label class="field"><span>Why</span><input class="in" name="w" [required]="a === 'void'" [(ngModel)]="f.why"></label>@if (a === 'void') { <p class="help">The number stays used, and the invoice stays in the list as cancelled.</p> } @else { <p class="help">Send the money back yourself first. Here it is only written down.</p> } }
        <div class="row"><button class="btn main" [disabled]="busy()">{{ a === 'paid' ? 'Mark as paid' : a === 'void' ? 'Cancel the invoice' : 'Write it down' }}</button><button type="button" class="btn quiet" (click)="ask.set('')">Back</button></div></form> }</div>
      <ng-container foot>@if (v['status'] === 'draft') { <button class="btn quiet danger" style="margin-right:auto" (click)="act('delete')">Delete</button><button class="btn" (click)="edit.set(true)">Change</button><button class="btn main" [disabled]="busy()" (click)="act('issue')">Issue it</button> }
        @else { @if (v['status'] === 'open') { <button class="btn quiet danger" style="margin-right:auto" (click)="open('void')">Cancel it</button> } @else if (v['status'] === 'paid' && !v['topup']) { <button class="btn quiet" style="margin-right:auto" (click)="open('returned')">Money went back</button> }
          <button class="btn" (click)="ui.copy(origin + '/invoice/' + v['code'])"><sy-icon name="link" [size]="15" />Link</button><button class="btn" (click)="pdf(v)">PDF</button>@if (v['company_id'] && v['status'] !== 'void') { <button class="btn" [disabled]="busy()" (click)="act('send')">Send again</button> }@if (v['status'] === 'open') { <button class="btn main" (click)="open('paid')">Paid</button> } }</ng-container></sy-drawer> } }`,
  styles: `dl{display:grid;grid-template-columns:90px 1fr;gap:6px 14px}dt{color:var(--ink-3)}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}`,
})
export class BillView {
  base = side(); private api = inject(Api); ui = inject(Ui); id = input.required<number>(); close = output<void>(); changed = output<void>(); v = signal<Row | null>(null); edit = signal(false); ask = signal(''); busy = signal(false); state = state; dayOf = day; origin = location.origin; now = today(); f = { on: today(), by: '', reference: '', why: '' };
  when = (t: string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  ngOnInit() { this.load(true); }
  async load(first = false) { const v = await (this.base === '/partner' ? this.api.get('/partner/invoices?id=' + this.id()).then((r) => r.rows[0]) : this.api.get('/r/platform_invoices/' + this.id())).catch(this.ui.err); if (v) this.v.set(v); else this.close.emit(); if (!first) this.changed.emit(); }
  open(a: string) { this.f = { on: today(), by: '', reference: '', why: '' }; this.ask.set(a); }
  async act(a: string) {
    if (a === 'delete' && !(await this.ui.confirm('Delete this draft?', 'It has no number yet, so nothing is missing afterwards.', 'Delete'))) return;
    this.busy.set(true); const ok = await this.ui.run(this.api.post(`${this.base}/invoices/${this.id()}/${a}`, a === 'paid' ? { on: this.f.on, by: this.f.by, reference: this.f.reference } : { why: this.f.why }).then(() => true), ({ issue: 'The invoice is issued.', send: 'Sent.', paid: 'Marked as paid.', void: 'Cancelled.', returned: 'Written down.', delete: 'Deleted.' } as Row)[a]); this.busy.set(false);
    if (!ok) return; this.ask.set(''); if (a === 'delete') { this.changed.emit(); this.close.emit(); } else this.load();
  }
  pdf(v: Row) { this.ui.run(this.api.save(`${this.base}/invoices/${v['id']}/pdf`, v['number'].replace(/[^\w-]+/g, '-') + '.pdf')); }
}

@Component({
  selector: 'sy-p-invoices', imports: [...KIT, BillView, BillWrite], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Invoices</h1><p>For plans, for money added to balances, and those that you write yourself.</p></div><button class="btn main" (click)="add.set(true)"><sy-icon name="plus" [size]="16" />New invoice</button></div><sy-table res="platform_invoices" [custom]="true" (opened)="at.set($event['id'])"><ng-template #actions let-r>@if (r['paying']) { <span class="tag busy">Check the money</span> } @else if (r['late']) { <span class="tag bad">Overdue</span> }</ng-template></sy-table></div>
    @if (at(); as id) { <sy-bill-view [id]="id" (close)="at.set(0)" (changed)="table()?.load()" /> }@if (add()) { <sy-bill-write (close)="add.set(false)" (done)="add.set(false); table()?.load()" /> }`,
})
class PInvoices { at = signal(Number(new URLSearchParams(location.search).get('open')) || 0); add = signal(false); table = viewChild(Table); }

@Component({
  selector: 'sy-p-subs', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Subscriptions</h1><p>Which company pays what, and when its next invoice is written.</p></div></div>
    <section class="panel"><header class="wrap"><input class="in" style="width:220px" type="search" placeholder="Search" aria-label="Search" [ngModel]="q()" (ngModelChange)="q.set($event)"><select class="in" style="width:auto" aria-label="State" [ngModel]="st()" (ngModelChange)="st.set($event)"><option value="">All</option>@for (s of kinds(); track s) { <option [value]="s">{{ s }}</option> }</select></header>
      @if (rows()) { <div class="grid-table"><table><thead><tr><th>Company</th><th>Plan</th><th class="r">Each month</th><th>State</th><th>Next invoice</th><th class="r">People</th><th class="r">Owes</th></tr></thead><tbody>@for (r of shown(); track r['id']) { <tr class="go" tabindex="0" (click)="open(r)" (keydown.enter)="open(r)"><td><b>{{ r['name'] }}</b></td><td>{{ r['plan'] ?? 'None' }}{{ r['changes'] ? ', changes soon' : '' }}</td><td class="r num">@if (r['next_invoice']) { {{ '$' + (r['month_usd'] | money) }}@if (r['cycle'] === 'year') { <span class="faint">, paid yearly</span> } } @else { <span class="faint">Nothing</span> }</td><td><span [class]="'tag ' + state(r)[1]">{{ state(r)[0] }}</span></td><td>{{ r['ends_on'] ? 'Ends ' + dayOf(r['ends_on']) : r['next_invoice'] ? dayOf(r['next_invoice']) : r['status'] === 'trial' ? 'Free until ' + dayOf(r['trial_ends_at']) : '' }}</td><td class="r num">{{ r['users'] }} of {{ r['max_users'] }}</td><td class="r num">@for (o of r['owes'] ?? []; track o.currency) { <span [class.late]="o.late">{{ o.sum | money: o.currency }}</span>&ngsp; }</td></tr> } @empty { <tr><td colspan="7" class="faint" style="text-align:center;padding:30px">Nothing matches.</td></tr> }</tbody></table></div> } @else { <div class="skeleton" style="height:240px;margin:16px"></div> }</section></div>`,
  styles: '.late{color:var(--bad);font-weight:560}',
})
class PSubs {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); rows = signal<Row[] | null>(null); q = signal(''); st = signal(''); dayOf = day;
  state = (r: Row): [string, string] => (r['lock_why'] === 'unpaid' ? ['Closed, not paid', 'bad'] : r['lock_why'] === 'trial' ? ['Trial over', 'bad'] : r['lock_why'] === 'left' ? ['Left', ''] : r['lock_why'] ? ['Waits for the first payment', 'ring'] : r['status'] === 'suspended' ? ['Suspended', 'bad'] : r['ends_on'] ? ['Leaves', 'ring'] : r['status'] === 'trial' ? ['Free trial', 'busy'] : r['next_invoice'] ? ['Pays', 'accent'] : ['No invoices', '']);
  kinds = computed(() => [...new Set((this.rows() ?? []).map((r) => this.state(r)[0]))]); shown = computed(() => (this.rows() ?? []).filter((r) => r['name'].toLowerCase().includes(this.q().toLowerCase()) && (!this.st() || this.state(r)[0] === this.st())));
  constructor() { this.api.get('/platform/subscriptions').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  open(r: Row) { this.router.navigate(['/platform/companies', r['id']]); }
}

@Component({
  selector: 'sy-p-paid', imports: [...KIT, BillView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Payments received</h1><p>From the links on invoices. Confirm a bank transfer when you see the money in your account.</p></div></div>
    <sy-table res="platform_payments" [custom]="true" (opened)="at.set($event['invoice_id'] ?? 0)"><ng-template #actions let-r>@if (r['status'] === 'check') { <button class="btn small main" (click)="act(r, 'paid')">Money is here</button> <button class="btn small" (click)="act(r, 'not-paid')">Not found</button> } @else if (r['status'] === 'open' && r['method']) { <button class="btn small quiet" (click)="act(r, 'look')">Look again</button> }</ng-template></sy-table></div>@if (at(); as id) { <sy-bill-view [id]="id" (close)="at.set(0)" (changed)="table()?.load()" /> }`,
})
class PPaid {
  private api = inject(Api); private ui = inject(Ui); at = signal(0); table = viewChild(Table);
  async act(r: Row, a: string) { if (a === 'not-paid' && !(await this.ui.confirm('The money did not come?', `${r['name']} gets an email, and the invoice is open again.`, 'Not found', false))) return; if (await this.ui.run(this.api.post(`/platform/payments/${r['id']}/${a}`).then(() => true), a === 'look' ? 'Asked the payment service again.' : 'Saved.')) { this.table()?.load(); dispatchEvent(new Event('sy-todo')); } }
}

/** One form over the settings of the platform. Two pages use it, each with its own part. */
export abstract class SetupPage {
  protected path = '/platform/setup'; protected api = inject(Api); ui = inject(Ui); s = signal<Row | null>(null); err = signal<ApiError | null>(null); busy = signal(false); dirty = signal(false); zones: string[] = (Intl as any).supportedValuesOf?.('timeZone') ?? [];
  constructor() { queueMicrotask(() => this.load()); }
  async load() { const s = await this.api.get(this.path).catch(this.ui.err); if (s) { this.s.set(s); this.dirty.set(false); } }
  put(k: string, v: any) { this.dirty.set(true); this.s.update((s) => ({ ...s, [k]: v })); if (this.err()?.field === k) this.err.set(null); }
  num = (k: string, v: any) => this.put(k, v === '' || v === null ? 0 : +v);
  bad = (k: string) => (this.err()?.field === k ? this.err()!.message : '');
  days = (k: string): string[] => (this.s()![k] ?? []).map(String); putDays(k: string, l: string[]) { this.put(k, l.map((x) => parseInt(x, 10)).filter((x) => !isNaN(x))); }
  async save() { this.busy.set(true); this.err.set(null); try { await this.api.put(this.path, this.s()); this.ui.say('Saved.'); await this.load(); } catch (e: any) { this.err.set(e); if (!e.field) this.ui.err(e); else setTimeout(() => document.querySelector('.err')?.scrollIntoView({ block: 'center' })); } this.busy.set(false); }
}
export const SET = `.g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}.on{display:flex;gap:12px;align-items:flex-start}.on .sw{flex:none;margin-top:1px}.on b{font-weight:560;display:block}.on small{color:var(--ink-3)}@media(max-width:1000px){.g{grid-template-columns:1fr}}@media(max-width:560px){.two{grid-template-columns:1fr}}`;
export function ON(k: string, title: string, text: string) { return `<div class="on"><button class="sw" type="button" role="switch" aria-label="${title}" [attr.aria-checked]="s['${k}']" (click)="put('${k}', !s['${k}'])"><i></i></button><span><b>${title}</b><small>${text}</small>@if (bad('${k}')) { <span class="err" style="display:block">{{ bad('${k}') }}</span> }</span></div>`; }
export function IN(k: string, title: string, more = '', help = '', type = 'text') { return `<label class="field"><span>${title}</span><input class="in" type="${type}" ${more} [ngModel]="s['${k}']" (ngModelChange)="${type === 'number' ? 'num' : 'put'}('${k}', $event)">${help ? `<small class="help">${help}</small>` : ''}@if (bad('${k}')) { <span class="err" style="display:block">{{ bad('${k}') }}</span> }</label>`; }

@Component({
  selector: 'sy-p-bill-setup', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Invoice settings</h1><p>Who writes the invoices, when they are written, and what happens when nobody pays.</p></div><button class="btn main" [disabled]="busy() || !dirty()" (click)="save()">Save</button></div>
    @if (s(); as s) { @if (!s['ways']) { <p class="note warn row" style="margin-bottom:16px"><span class="grow">Companies cannot pay online yet. Connect a payment service, or enter your bank account.</span><a class="btn small" routerLink="/platform/ways-to-be-paid">Ways to be paid</a></p> }@if (!s['has_mail']) { <p class="note warn row" style="margin-bottom:16px"><span class="grow">Invoices are written, but no email goes out before a mail server is set up.</span><a class="btn small" routerLink="/platform/mail-server">Mail server</a></p> }
      <div class="g"><div class="stack"><section class="panel pad stack">` + ON('invoices_on', 'Write invoices by itself', 'For every company with a day for the next invoice.') + ON('send_auto', 'Send them at once', 'Off: they wait as drafts until you issue them.') + `@if (s['unbilled']) { <p class="note">{{ s['unbilled'] }} active companies with a plan have no day for the next invoice, so nothing is charged. Set it on the page of the company.</p> }</section>
        <section class="panel pad stack"><h2>Who writes them</h2>` + IN('legal_name', 'Legal name') + `<label class="field"><span>Address</span><textarea class="in" rows="3" [ngModel]="s['address']" (ngModelChange)="put('address', $event)"></textarea></label><div class="two">` + IN('tax_id', 'Tax number') + IN('email', 'Email for questions', '', '', 'email') + IN('phone', 'Phone') + IN('website', 'Website') + `</div><label class="field"><span>At the foot of every invoice</span><textarea class="in" rows="2" [ngModel]="s['invoice_note']" (ngModelChange)="put('invoice_note', $event)"></textarea></label></section></div>
      <div class="stack"><section class="panel pad stack"><h2>Number, tax and time</h2><div class="two">` + IN('number_format', 'Form of the number', '', 'Can hold {{ \'{{year}}\' }}, {{ \'{{month}}\' }} and must hold {{ \'{{number}}\' }}.') + IN('next_number', 'Next number', 'min="1"', '', 'number') + IN('tax_name', 'Name of the tax', 'placeholder="VAT"') + IN('tax_rate', 'Tax in percent', 'min="0" max="100" step="any"', 'A company can have its own rate.', 'number') + `</div>` + ON('tax_included', 'Prices include the tax', 'Off: the tax comes on top.') + `<div class="two">` + IN('ahead_days', 'Write it this many days before the period', 'min="0" max="60"', '', 'number') + IN('due_days', 'Days to pay', 'min="0" max="180"', '', 'number') + `</div><label class="field"><span>Time zone</span><input class="in" list="bzs" [ngModel]="s['timezone']" (ngModelChange)="put('timezone', $event)"><datalist id="bzs">@for (z of zones; track z) { <option [value]="z"></option> }</datalist>@if (bad('timezone')) { <span class="err" style="display:block">{{ bad('timezone') }}</span> }</label></section>
        <section class="panel pad stack"><h2>When nobody pays</h2><div class="field"><span>Remind on these days</span><sy-words [value]="days('remind_days')" (valueChange)="putDays('remind_days', $event)" placeholder="-3, 1, 7" /><small class="help">Counted from the day it is due. -3 is three days before, 7 is a week after.</small>@if (bad('remind_days')) { <span class="err" style="display:block">{{ bad('remind_days') }}</span> }</div>` + IN('lock_after', 'Close the panel this many days after it was due', 'min="0" max="365"', '0: never. A closed company still sees its plan and its invoices, and opens by itself when it pays.', 'number') + `</section>
        <section class="panel pad stack"><h2>What companies may do themselves</h2>` + ON('change_plan', 'Choose another plan', 'More counts at once and only the difference is charged. Less counts from the next period.') + ON('change_seats', 'Change the number of people and calls', 'At the prices of their plan.') + ON('can_leave', 'End the account', 'At the end of the time that is paid.') + ON('topups', 'Add money to the balance', 'The money is added when the invoice is paid.') + `@if (s['topups']) { ` + IN('topup_min', 'Smallest amount', 'min="0" step="any"', '', 'number') + ` }</section></div></div> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: SET,
})
class PBillSetup extends SetupPage {}

@Component({
  selector: 'sy-p-signup-setup', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Sign-up settings</h1><p>Let companies open their own account, with free days to try it.</p></div><button class="btn main" [disabled]="busy() || !dirty()" (click)="save()">Save</button></div>
    @if (s(); as s) { <div class="g"><div class="stack"><section class="panel pad stack">` + ON('signup_on', 'Companies can sign up', 'They confirm their email and choose a password. The account is ready in a few seconds.') + ON('signup_approve', 'I look at each one first', 'The account opens when you allow it on the page Sign-ups.') + `<div><span class="label">Address of the page</span><div class="copy"><code class="grow cut">{{ s['signup_url'] }}</code><button type="button" class="btn small" (click)="ui.copy(s['signup_url'])">Copy</button><a class="btn small" [href]="s['signup_url']" target="_blank" rel="noopener">Open</a></div><p class="help">Add ?from=name to see later where people came from, and ?plan=ID to choose a plan for them.</p></div><p class="row"><span class="grow">{{ s['public_plans'] || 'No' }} {{ s['public_plans'] === 1 ? 'plan is' : 'plans are' }} offered there.</span><a routerLink="/platform/plans">Plans and free days</a></p></section>
        <section class="panel pad stack"><h2>The page</h2><label class="field"><span>Text below the title</span><textarea class="in" rows="3" [ngModel]="s['signup_text']" (ngModelChange)="put('signup_text', $event)" placeholder="Try everything for 14 days."></textarea></label>` + IN('terms_url', 'Terms', 'placeholder="https://"') + IN('privacy_url', 'Privacy notice', 'placeholder="https://"', 'With an address, people must accept it.') + `</section></div>
      <div class="stack"><section class="panel pad stack"><h2>What a new company gets</h2>` + ON('signup_pays_calls', 'It pays for calls from a balance', 'Without this, a new company could call over your carriers for free.') + `@if (s['signup_pays_calls']) { <label class="field"><span>Price list</span><select class="in" [ngModel]="s['signup_deck_id']" (ngModelChange)="put('signup_deck_id', $event)"><option [ngValue]="null">Choose one</option>@for (d of decks(); track d['id']) { <option [ngValue]="d['id']">{{ d['name'] }}, {{ d['currency'] }}</option> }</select>@if (bad('signup_deck_id')) { <span class="err" style="display:block">{{ bad('signup_deck_id') }}</span> }</label>` + IN('signup_credit', 'Free money for test calls', 'min="0" step="any"', 'In the currency of the price list.', 'number') + ` }</section>
        <section class="panel pad stack"><h2>Free days</h2><div class="field"><span>Remind this many days before the end</span><sy-words [value]="days('trial_remind')" (valueChange)="putDays('trial_remind', $event)" placeholder="3, 1" />@if (bad('trial_remind')) { <span class="err" style="display:block">{{ bad('trial_remind') }}</span> }</div><p class="help">When the days are over and no plan is chosen, the panel closes. The data stays.</p></section>
        <section class="panel pad stack"><h2>For you</h2>` + IN('signup_tell', 'Tell this address about new companies and changes', 'placeholder="sales@example.com"', '', 'email') + `<div class="field"><span>Do not accept emails from</span><sy-words [value]="s['signup_block']" (valueChange)="put('signup_block', $event)" placeholder="mailinator.com" /></div></section></div></div> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: SET,
})
class PSignupSetup extends SetupPage { decks = signal<Row[]>([]); constructor() { super(); this.api.get('/r/rate_decks?size=500').then((r) => this.decks.set(r.rows.filter((d: Row) => d['kind'] === 'price'))).catch(() => 0); } }

@Component({
  selector: 'sy-p-signups', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Sign-ups</h1><p>Companies that opened an account on your page, or tried to.</p></div><a class="btn" routerLink="/platform/sign-up-settings">Settings</a></div>
    <sy-table res="signups" [custom]="true" (opened)="at.set($event)"><ng-template #actions let-r>@if (r['status'] === 'waiting') { <button class="btn small main" [disabled]="busy()" (click)="allow(r)">Open the account</button> }</ng-template></sy-table></div>
    @if (at(); as r) { <sy-drawer [title]="r['company']" [mid]="true" [width]="500" (close)="at.set(null)"><div class="stack"><dl><dt>Person</dt><dd>{{ r['name'] }}</dd><dt>Email</dt><dd><a [href]="'mailto:' + r['email']">{{ r['email'] }}</a></dd>@if (r['phone']) { <dt>Phone</dt><dd>{{ r['phone'] }}</dd> }<dt>Plan</dt><dd>{{ r['plan_id_label'] ?? 'None' }}, paid each {{ r['cycle'] }}</dd><dt>Signed up</dt><dd>{{ r['created_at'] | when }}</dd><dt>Email confirmed</dt><dd>{{ r['confirmed_at'] ? (r['confirmed_at'] | when) : 'Not yet' }}</dd>@if (r['came_from']) { <dt>Came from</dt><dd class="cut">{{ r['came_from'] }}</dd> }<dt>Time zone</dt><dd>{{ r['timezone'] }}</dd><dt>Now</dt><dd>{{ now(r) }}</dd>@if (r['why']) { <dt>Reason</dt><dd>{{ r['why'] }}</dd> }</dl>
        @if (no()) { <label class="field"><span>Why not? (they get this in an email)</span><textarea class="in" rows="2" [(ngModel)]="why"></textarea></label> }</div>
      <ng-container foot>@if (r['made_id'] && r['company_status']) { <a class="btn main" [routerLink]="['/platform/companies', r['made_id']]">Open the company</a> } @else if (r['status'] === 'waiting') { @if (no()) { <button class="btn" (click)="no.set(false)">Back</button><button class="btn solid-bad" [disabled]="busy()" (click)="refuse(r)">Say no</button> } @else { <button class="btn quiet danger" style="margin-right:auto" (click)="why = ''; no.set(true)">Say no</button><button class="btn main" [disabled]="busy()" (click)="allow(r)">Open the account</button> } } @else { <button class="btn quiet danger" style="margin-right:auto" (click)="drop(r)">Delete</button><button class="btn" (click)="at.set(null)">Close</button> }</ng-container></sy-drawer> }`,
  styles: 'dl{display:grid;grid-template-columns:120px 1fr;gap:7px 14px}dt{color:var(--ink-3)}dd{overflow-wrap:anywhere}',
})
class PSignups {
  private api = inject(Api); private ui = inject(Ui); at = signal<Row | null>(null); no = signal(false); busy = signal(false); why = ''; table = viewChild(Table);
  now = (r: Row) => (r['status'] === 'new' ? 'Waits for the email to be confirmed' : r['status'] === 'waiting' ? 'Waits for you' : r['status'] === 'refused' ? 'Refused' : !r['company_status'] ? 'The company was deleted' : r['pays'] ? 'Has a paid plan' : r['company_status'] === 'trial' ? 'In the free days' : 'Has no paid plan');
  private done() { this.at.set(null); this.no.set(false); this.table()?.load(); dispatchEvent(new Event('sy-todo')); }
  async allow(r: Row) { this.busy.set(true); if (await this.ui.run(this.api.post(`/platform/signups/${r['id']}/open`).then(() => true), `The account for ${r['company']} is open. They got an email.`)) this.done(); this.busy.set(false); }
  async refuse(r: Row) { this.busy.set(true); if (await this.ui.run(this.api.post(`/platform/signups/${r['id']}/refuse`, { why: this.why }).then(() => true), 'Refused.')) this.done(); this.busy.set(false); }
  async drop(r: Row) { if (await this.ui.confirm('Delete this sign-up?', 'A link that was sent stops working.', 'Delete')) if (await this.ui.run(this.api.del('/r/signups/' + r['id']).then(() => true), 'Deleted.')) this.done(); }
}

@Component({
  selector: 'sy-p-revenue', imports: [...KIT, ...CHARTS, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Revenue report</h1><p>What plans bring in, who pays late, and who leaves. In US dollars, before tax.</p></div></div>
    @if (d(); as d) { @let n = d['now'];
      <section class="kpis"><div><b>{{ us(n.mrr) }}</b><span>Each month from plans</span></div><div><b>{{ n.paying }}</b><span>Companies that pay</span></div><div><b>{{ n.trial }}</b><span>In the free days</span></div><div><b>{{ us(n.paid_month) }}</b><span>Paid this month</span></div><a routerLink="/platform/invoices"><b>{{ us(n.open) }}</b><span>Not paid yet</span></a><a routerLink="/platform/invoices" [class.late]="n.late"><b>{{ us(n.late) }}</b><span>Overdue, {{ n.late_count }} {{ n.late_count === 1 ? 'invoice' : 'invoices' }}</span></a></section>
      <div class="g"><section class="panel"><header><h2>Invoiced and paid by month</h2></header><div class="pad"><sy-chart [rows]="months()" [series]="[{ key: 'billed', label: 'Invoiced', color: 'var(--s1)' }, { key: 'paid', label: 'Paid', color: 'var(--s2)' }]" mode="line" label="Invoiced and paid by month, in dollars" [height]="240" /></div></section>
        <section class="panel"><header><h2>Companies that came and left</h2></header><div class="pad"><sy-chart [rows]="months()" [series]="[{ key: 'new', label: 'New', color: 'var(--s1)' }, { key: 'lost', label: 'Lost', color: 'var(--s4)' }]" label="New and lost companies by month" [height]="240" /></div></section>
        <section class="panel"><header><h2>By plan, each month</h2><span class="faint">Active companies</span></header><div class="pad">@if (d['plans'].length) { <sy-hbars [rows]="plans()" key="month" unit="$" /> } @else { <p class="faint">No plans yet.</p> }</div></section>
        <section class="panel"><header><h2>How old open invoices are</h2></header><div class="grid-table"><table><tbody>@for (a of d['ages']; track a.name) { <tr><td>{{ a.name }}</td><td class="r num faint">{{ a.invoices }} {{ a.invoices === 1 ? 'invoice' : 'invoices' }}</td><td class="r num"><b>{{ us(a.sum) }}</b></td></tr> }</tbody></table></div></section>
        <section class="panel"><header><h2>Who owes most</h2></header><div class="grid-table"><table><tbody>@for (o of d['owing']; track $index) { <tr><td>@if (o.id) { <a [routerLink]="['/platform/companies', o.id]">{{ o.name }}</a> } @else { {{ o.name }} }</td><td class="r faint">{{ o.days }} {{ o.days === 1 ? 'day' : 'days' }} late</td><td class="r num"><b>{{ o.sum | money: o.currency }}</b></td></tr> } @empty { <tr><td class="faint">Nobody is late.</td></tr> }</tbody></table></div></section>
        <section class="panel"><header><h2>From sign-up to customer</h2><span class="faint">All time</span></header><div class="pad"><sy-hbars [rows]="funnel()" /><p class="help" style="margin-top:12px">{{ d['signups'].open ? pct(d['signups'].paid, d['signups'].open) + '% of the opened accounts pay.' : 'Nobody signed up yet.' }}</p></div></section></div>
      <section class="panel" style="margin-top:16px"><header><h2>Why companies leave</h2></header><div class="grid-table"><table><tbody>@for (r of d['reasons']; track r.id) { <tr><td style="width:220px"><a [routerLink]="['/platform/companies', r.id]">{{ r.name }}</a></td><td style="max-width:none">{{ r.why || 'No reason given' }}</td><td class="r faint">{{ dayOf(r.on) }}</td></tr> } @empty { <tr><td class="faint">Nobody left so far.</td></tr> }</tbody></table></div></section>
    } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: '.g{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}@media(max-width:1000px){.g{grid-template-columns:minmax(0,1fr)}}',
})
class PRevenue {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); pct = pct; dayOf = day;
  us = (n: number) => '$' + money(Math.round(n * 100) / 100); months = computed<Row[]>(() => this.d()!['months'].slice());
  plans = computed<Row[]>(() => this.d()!['plans'].map((p: Row) => ({ name: `${p['name']} (${p['companies']})`, month: p['month'] })));
  funnel = computed<Row[]>(() => { const s = this.d()!['signups']; return [{ name: 'Signed up', n: s.all }, { name: 'Confirmed the email', n: s.confirmed }, { name: 'Account opened', n: s.open }, { name: 'Paid an invoice', n: s.paid }]; });
  constructor() { this.api.get('/platform/revenue').then((d) => this.d.set(d)).catch(this.ui.err); }
}

@Component({
  selector: 'sy-p-news', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Announcements</h1><p>News, planned work and problems. People see them behind the bell, as a banner, or by email.</p></div></div><sy-table res="news"><ng-template #actions let-r><span class="tag" [class.accent]="r['state'] === 'live'" [class.ring]="r['state'] === 'planned'">{{ st[r['state']] }}</span> <span class="faint num" style="margin-left:10px">{{ r['state'] === 'draft' ? 'Would reach ' + r['reach'] : r['seen'] + ' of ' + r['reach'] + ' read it' }}</span></ng-template></sy-table></div>`,
})
class PNews { st: Row = { draft: 'Draft', planned: 'Planned', live: 'Shown now', over: 'Over' }; }

/** The plan, the price and the invoices on the page of a company. */
@Component({
  selector: 'sy-company-bill', imports: [...KIT, BillView, BillWrite], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { <section class="panel"><header><h2>Plan and invoices</h2><button class="btn small" (click)="write.set(true)">New invoice</button><button class="btn small" (click)="choose.emit(d)">{{ d['plan'] ? 'Change the plan' : 'Choose a plan' }}</button></header><div class="pad facts"><div><span>Plan</span><b>{{ d['plan']?.name ?? 'None' }}</b></div><div><span>Pays</span><b class="num">{{ d['next'] ? (d['each'] | money: d['plan']?.currency) + ' a ' + d['cycle'] : 'Nothing' }}</b></div><div><span>{{ d['ends_on'] ? 'Ends' : d['status'] === 'trial' ? 'Free until' : 'Next invoice' }}</span><b>{{ dayOf(d['ends_on'] ?? (d['status'] === 'trial' ? d['trial_ends_at'] : d['next'])) || 'None planned' }}</b></div></div>
      @if (d['closed']) { <p class="note bad in2">Closed: {{ why[d['closed']] ?? d['closed'] }}.</p> }@if (!d['next'] && d['plan'] && d['status'] === 'active') { <p class="note in2">This company is not charged. Press “Change the plan” and choose a day to begin.</p> }
      <div class="grid-table"><table><tbody>@for (i of rows(); track i['id']) { <tr class="go" tabindex="0" (click)="at.set(i['id'])" (keydown.enter)="at.set(i['id'])"><td><b>{{ i['number'] || 'Draft' }}</b></td><td class="faint">{{ dayOf(i['issued_on']) }}</td><td class="r num">{{ i['total'] | money: i['currency'] }}</td><td class="r"><span [class]="'tag ' + state(i)[1]">{{ state(i)[0] }}</span></td></tr> } @empty { <tr><td class="faint">No invoices yet.</td></tr> }</tbody></table></div></section> }
    @if (at(); as i) { <sy-bill-view [id]="i" (close)="at.set(0)" (changed)="load()" /> }@if (write()) { <sy-bill-write [company]="id()" (close)="write.set(false)" (done)="write.set(false); load()" /> }`,
  styles: `:host{display:block}.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;border-bottom:1px solid var(--line)}.facts span{display:block;font-size:12.5px;color:var(--ink-2)}.facts b{font-weight:600;font-size:15px}.in2{margin:12px 16px}`,
})
export class CompanyBill {
  private api = inject(Api); id = input.required<number>(); choose = output<Row>(); d = signal<Row | null>(null); rows = signal<Row[]>([]); at = signal(0); write = signal(false); state = state; dayOf = day; why: Row = { trial: 'the free days are over', unpaid: 'an invoice is not paid', left: 'the company left', first: 'the first invoice is not paid' };
  ngOnInit() { this.load(); }
  async load() { this.api.get(`${side()}/companies/${this.id()}/subscription`).then((d) => this.d.set(d)).catch(() => 0); this.api.get(side() === '/partner' ? '/partner/invoices?company=' + this.id() : `/r/platform_invoices?size=6&f.company_id=${this.id()}`).then((r) => this.rows.set(r.rows)).catch(() => 0); }
}

export const BILL_ROUTES: Routes = [
  { path: 'invoices', component: PInvoices, title: 'Invoices' }, { path: 'subscriptions', component: PSubs, title: 'Subscriptions' }, { path: 'payments-received', component: PPaid, title: 'Payments received' }, { path: 'ways-to-be-paid', loadComponent: () => import('./payments').then((m) => m.PayMethods), title: 'Ways to be paid' }, { path: 'invoice-settings', component: PBillSetup, title: 'Invoice settings' }, { path: 'revenue', component: PRevenue, title: 'Revenue report' },
  { path: 'sign-ups', component: PSignups, title: 'Sign-ups' }, { path: 'sign-up-settings', component: PSignupSetup, title: 'Sign-up settings' }, { path: 'brand', loadComponent: () => import('./plan').then((m) => m.Brand), title: 'Brand' }, { path: 'announcements', component: PNews, title: 'Announcements' },
];
