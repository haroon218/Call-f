import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const live = (res: string[], load: () => void) => inject(Live).on('changed', (e) => res.includes(e.res) && load(), inject(DestroyRef));
const cash = (v: any, cur = '') => (cur ? cur + ' ' : '') + (+v || 0).toLocaleString(undefined, { maximumFractionDigits: 3 });
/** What a payment is doing now, in words and in the colour of a label. */
export const PAY: Record<string, [string, string]> = { open: ['Not paid yet', 'ring'], check: ['Check your account', 'bad'], paid: ['Paid', 'accent'], expired: ['Too late', ''], cancelled: ['Cancelled', ''], returned: ['Given back', ''] };
const TIMES: [number, string][] = [[60, '1 hour'], [1440, '1 day'], [4320, '3 days'], [10080, '1 week'], [43200, '30 days'], [0, 'No end']];

/** Asks a customer for money: a link for a chat, or one to copy. */
@Component({
  selector: 'sy-pay-new', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="link() ? 'Payment link' : 'Ask for a payment'" [mid]="true" [width]="520" (close)="close.emit()">@if (link()) { <div class="stack"><p>{{ sent ? 'The customer has the link in the chat.' : 'Send this link to the customer. You see here when it is paid.' }}</p><div class="row"><input class="in grow" readonly aria-label="Link" [value]="link()" (focus)="$any($event.target).select()"><button class="btn" (click)="ui.copy(link())">Copy</button></div></div> }
    @else { <div class="stack">@if (!conversation() && !contact()) { <div class="field"><span>Customer</span><sy-pick ref="contacts" label="Customer" placeholder="Choose a contact, or leave it empty" [value]="f['contact_id']" (chosen)="who($event)" /></div>@if (!f['contact_id']) { <label class="field"><span>Name</span><input class="in" [(ngModel)]="f['name']"></label> } }
      <div class="two"><label class="field"><span>Amount</span><input class="in" type="number" min="0" step="any" [(ngModel)]="f['amount']" autofocus></label><label class="field"><span>Currency</span><input class="in" maxlength="3" [ngModel]="f['currency']" (ngModelChange)="f['currency'] = $event.toUpperCase()"></label></div>
      <label class="field"><span>What it is for</span><input class="in" maxlength="200" [(ngModel)]="f['about']" placeholder="Repair of the sofa"></label>
      <label class="field"><span>Can be paid for</span><select class="in" [(ngModel)]="f['minutes']">@for (t of times; track t[0]) { <option [ngValue]="t[0]">{{ t[1] }}</option> }</select></label></div> }
    <ng-container foot>@if (link()) { <span class="grow"></span><button class="btn main" (click)="close.emit()">Done</button> } @else { @if (err()) { <p class="err grow">{{ err() }}</p> } @else { <span class="grow"></span> }<button class="btn" [class.main]="!conversation()" [disabled]="busy()" (click)="make(false)">Make a link</button>@if (conversation()) { <button class="btn main" [disabled]="busy()" (click)="make(true)">Send it in the chat</button> } }</ng-container></sy-drawer>`,
  styles: `.two{display:grid;grid-template-columns:1fr 120px;gap:14px}`,
})
export class PayNew {
  private api = inject(Api); ui = inject(Ui); conversation = input(0); contact = input(0); preset = input<Row>({}); close = output<void>(); link = signal(''); err = signal(''); busy = signal(false); sent = false; times = TIMES; f: Row = { minutes: 1440, currency: '', amount: null, about: '', name: '' };
  ngOnInit() { Object.assign(this.f, this.preset()); this.api.get('/pay/usual').then((r) => (this.f['currency'] ||= r.currency)).catch(() => 0); }
  who(c: Row | null) { this.f['contact_id'] = c?.['id'] ?? 0; }
  async make(send: boolean) { this.busy.set(true); this.err.set(''); try { const r = await this.api.post('/payments', { ...this.f, amount: +this.f['amount'] || 0, contact_id: this.f['contact_id'] || this.contact(), conversation_id: this.conversation(), send }); this.sent = send; this.link.set(r.url); } catch (e: any) { this.err.set(e.message); } this.busy.set(false); }
}

/** One payment, with everything that can be done with it. */
@Component({
  selector: 'sy-pay-view', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (p(); as p) { <sy-drawer [title]="cash(p['amount'], p['currency'])" [width]="540" (close)="close.emit()"><div class="stack">
      <div class="row wrap"><span [class]="'tag ' + pay[p['status']][1]">{{ pay[p['status']][0] }}</span><span class="faint">Asked {{ p['created_at'] | when }}{{ p['by'] ? ' by ' + p['by'] : '' }}</span></div>
      @if (p['problem']) { <p class="note bad">{{ p['problem'] }}</p> }
      @if (p['status'] === 'check' && !p['problem']) { <p class="note">The customer says that the money is sent. Look in your account, and then confirm it here.</p> }
      @if (pic()) { <a [href]="pic()" target="_blank" rel="noopener"><img [src]="pic()" alt="Receipt from the customer"></a> }
      <dl><dt>Customer</dt><dd>@if (p['contact_id'] && crm) { <a [routerLink]="['/contacts', p['contact_id']]">{{ p['name'] || p['phone'] }}</a> } @else { {{ p['name'] || p['phone'] || 'Not known' }} }</dd>@if (p['about']) { <dt>For</dt><dd>{{ p['about'] }}</dd> }@if (p['method']) { <dt>Way to pay</dt><dd>{{ p['method'] }}</dd> }@if (p['reference']) { <dt>Reference</dt><dd>{{ p['reference'] }}</dd> }<dt>Page opened</dt><dd>{{ p['opened_at'] ? (p['opened_at'] | when) : 'Not yet' }}</dd>@if (p['paid_at']) { <dt>Paid</dt><dd>{{ p['paid_at'] | when }}{{ p['paid_by'] ? ', ' + (p['paid_by'] === p['method'] ? 'told by ' : 'confirmed by ') + p['paid_by'] : '' }}</dd> } @else if (p['expires_at']) { <dt>Can be paid until</dt><dd>{{ p['expires_at'] | when }}</dd> }</dl>
      @if (more(); as m) { @if (p['status'] === 'open' || p['status'] === 'check') { <div class="field"><span>Link for the customer</span><div class="row"><input class="in grow" readonly aria-label="Link for the customer" [value]="m['url']" (focus)="$any($event.target).select()"><button class="btn" (click)="ui.copy(m['url'])">Copy</button></div></div> }
        @if (m['tries'].length) { <section><h3>At the payment service</h3>@for (t of m['tries']; track t.id) { <div class="row try"><span class="grow cut">{{ t.name }} <span class="faint">{{ t.external_id }}</span></span><span class="tag" [class.accent]="t.state === 'paid'">{{ t.state === 'paid' ? 'Paid' : t.state === 'open' ? 'Open' : 'Closed' }}</span><span class="faint">{{ t.created_at | when }}</span></div> }</section> } }
      @if (check && ask()) { <label class="field"><span>{{ ask() === 'paid' ? 'Reference of the money, if you have one' : 'Reference of the money you gave back' }}</span><input class="in" [(ngModel)]="ref"></label> }</div>
    <ng-container foot>@if (ask(); as a) { <button class="btn" (click)="ask.set('')">Back</button><span class="grow"></span><button class="btn main" [disabled]="busy()" (click)="go(p, a)">{{ a === 'paid' ? 'The money is there' : 'The money is given back' }}</button> } @else { @if (p['conversation_id'] && inbox) { <a class="btn" routerLink="/inbox" [queryParams]="{ open: p['conversation_id'] }" (click)="close.emit()">Open chat</a> }<span class="grow"></span>
      @switch (p['status']) { @case ('open') { <button class="btn" [disabled]="busy()" (click)="go(p, 'cancel')">Cancel it</button>@if (more()?.['tries'].length) { <button class="btn" [disabled]="busy()" (click)="go(p, 'look')">Look again</button> }@if (p['conversation_id']) { <button class="btn" [disabled]="busy()" (click)="go(p, 'send')">Send again</button> }@if (check) { <button class="btn main" (click)="ask.set('paid')">Mark as paid</button> } }
        @case ('check') { @if (check) { <button class="btn" [disabled]="busy()" (click)="go(p, 'not-paid')">Not there</button><button class="btn main" (click)="ask.set('paid')">Confirm the money</button> } }
        @case ('paid') { @if (check) { <button class="btn" (click)="ask.set('returned')">Give back</button> } } } }</ng-container></sy-drawer> }`,
  styles: `dl{display:grid;grid-template-columns:140px 1fr;gap:9px 14px;margin:0}dt{color:var(--ink-3)}dd{margin:0;overflow-wrap:anywhere}img{max-width:100%;max-height:300px;border-radius:8px;border:1px solid var(--line)}section{border-top:1px solid var(--line);padding-top:14px}h3{font-size:14.5px;margin-bottom:6px}.try{padding:5px 0;gap:10px}`,
})
export class PayView {
  private api = inject(Api); ui = inject(Ui); id = input.required<number>(); close = output<void>(); p = signal<Row | null>(null); more = signal<Row | null>(null); pic = signal(''); ask = signal(''); busy = signal(false); ref = ''; cash = cash; pay = PAY; check = this.api.can('payments.check'); crm = this.api.can('contacts.view'); inbox = this.api.can('inbox.view');
  constructor() { live(['payments'], () => this.load()); }
  ngOnInit() { this.load(); }
  async load() { const p = await this.api.get('/r/payments/' + this.id()).catch(this.ui.err); if (!p) return; this.p.set(p); this.api.get('/payments/' + this.id()).then((m) => this.more.set(m)).catch(() => 0); if (p.proof_id && !this.pic() && this.inbox) this.api.blob('/inbox/media/' + p.proof_id).then((u) => this.pic.set(u)).catch(() => 0); }
  async go(p: Row, what: string) {
    if (what === 'cancel' && !(await this.ui.confirm('Cancel this payment?', 'The customer cannot pay with this link any more.', 'Cancel it'))) return;
    this.busy.set(true); const ok = await this.ui.run(this.api.post(`/payments/${p['id']}/${what}`, { reference: this.ref }).then(() => true), { paid: 'Confirmed. The customer is told.', 'not-paid': 'The customer is asked again.', send: 'Sent.', look: 'Looked.', cancel: 'Cancelled.', returned: 'Saved.' }[what]); this.busy.set(false);
    if (ok) { this.ask.set(''); this.ref = ''; this.load(); }
  }
}

@Component({
  selector: 'sy-payments', imports: [...KIT, RouterLink, PayNew, PayView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Payments</h1><p>Who was asked for money, and who paid.</p></div><button class="btn main" (click)="add.set(true)"><sy-icon name="plus" [size]="16" />Ask for a payment</button></div>
    @if (none()) { <p class="note row" style="margin-bottom:14px"><span class="grow">Customers cannot pay yet.</span>@if (setup) { <a class="btn small" routerLink="/ways-to-pay">Set up a way to pay</a> } @else { Ask your administrator to set up a way to pay. }</p> }
    <div class="row wrap top"><div class="seg">@for (s of tabs; track s[0]) { <button [class.on]="show() === s[0]" (click)="show.set(s[0]); page.set(1); load()">{{ s[1] }}</button> }</div><input class="in" type="search" placeholder="Name, phone or reference" aria-label="Search" #q (input)="find(q.value)"></div>
    @if (rows(); as l) { @if (l.length) { <div class="panel grid-table"><table><thead><tr><th>Customer</th><th>For</th><th class="r">Amount</th><th>State</th><th>Way to pay</th><th>Asked</th></tr></thead><tbody>@for (p of l; track p['id']) { <tr class="go" tabindex="0" (click)="at.set(p['id'])" (keydown.enter)="at.set(p['id'])"><td><b>{{ p['name'] || p['phone'] || 'Not known' }}</b></td><td class="cut">{{ p['about'] }}</td><td class="r num">{{ cash(p['amount'], p['currency']) }}</td><td><span [class]="'tag ' + pay[p['status']][1]">{{ pay[p['status']][0] }}</span>@if (p['problem'] && p['status'] !== 'check') { <span class="tag bad">Look at it</span> }</td><td>{{ p['method'] }}</td><td>{{ p['created_at'] | when }}</td></tr> }</tbody></table></div>
        @if (total() > 50) { <div class="row" style="justify-content:center;margin-top:14px"><button class="btn small" [disabled]="page() === 1" (click)="page.set(page() - 1); load()">Before</button><span class="num">{{ page() }} of {{ pages() }}</span><button class="btn small" [disabled]="page() >= pages()" (click)="page.set(page() + 1); load()">Next</button></div> } }
      @else { <div class="panel empty"><sy-icon name="card" [size]="32" /><h3>{{ show() ? 'Nothing here' : 'No payments yet' }}</h3><p>Ask a customer for a payment, or let your chat services ask by themselves when somebody orders.</p></div> } } @else { <div class="skeleton" style="height:260px"></div> }</div>
  @if (add()) { <sy-pay-new (close)="add.set(false); load()" /> } @if (at(); as id) { <sy-pay-view [id]="id" (close)="at.set(0); load()" /> }`,
  styles: `.top{margin-bottom:14px;justify-content:space-between}.top .in{width:240px}td .tag+.tag{margin-left:5px}`,
})
export class Payments {
  private api = inject(Api); ui = inject(Ui); rows = signal<Row[] | null>(null); total = signal(0); page = signal(1); pages = computed(() => Math.ceil(this.total() / 50)); show = signal(''); add = signal(false); none = signal(false); at = signal(+(new URLSearchParams(location.search).get('open') ?? 0)); cash = cash; pay = PAY; setup = this.api.can('payments.edit'); private q = ''; private t: any;
  tabs = [['', 'All'], ['check', 'To check'], ['open', 'Not paid yet'], ['paid', 'Paid'], ['expired', 'Too late']];
  constructor() { this.load(); live(['payments'], () => this.load()); this.api.get('/r/pay_methods?size=1&f.enabled=true').then((r) => this.none.set(!r.total)).catch(() => 0); }
  find(v: string) { this.q = v; clearTimeout(this.t); this.t = setTimeout(() => { this.page.set(1); this.load(); }, 250); }
  load() { this.api.get(`/r/payments?size=50&page=${this.page()}&q=${encodeURIComponent(this.q)}${this.show() ? '&f.status=' + this.show() : ''}`).then((r) => { this.rows.set(r.rows); this.total.set(r.total); }).catch(this.ui.err); }
}

/** The payments of one customer, next to a chat or on the page of a contact. */
@Component({
  selector: 'sy-pay-box', imports: [...KIT, PayNew, PayView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (ready()) { <section class="panel"><header><h2 class="grow">Payments</h2><button class="btn small" (click)="add.set(true)"><sy-icon name="card" [size]="14" />Ask for a payment</button></header>@for (p of rows(); track p['id']) { <button class="it" (click)="at.set(p['id'])"><span class="grow"><b class="num">{{ cash(p['amount'], p['currency']) }}</b><small>{{ p['about'] || (p['created_at'] | when) }}</small></span><span [class]="'tag ' + pay[p['status']][1]">{{ pay[p['status']][0] }}</span></button> }</section> }
  @if (add()) { <sy-pay-new [conversation]="conversation()" [contact]="contact()" (close)="add.set(false); load()" /> } @if (at(); as id) { <sy-pay-view [id]="id" (close)="at.set(0); load()" /> }`,
  styles: `:host{display:block;margin-bottom:14px}section{overflow:hidden}.it{display:flex;gap:10px;align-items:center;width:100%;padding:10px 14px;text-align:left;border-bottom:1px solid var(--line)}.it:last-child{border:0}.it:hover{background:var(--ground)}.it .grow{min-width:0}.it b,.it small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.it small{color:var(--ink-3)}`,
})
export class PayBox {
  private api = inject(Api); conversation = input(0); contact = input(0); quiet = input(false); rows = signal<Row[]>([]); add = signal(false); at = signal(0); ready = signal(false); cash = cash; pay = PAY;
  constructor() { live(['payments', 'pay_methods'], () => this.load()); }
  ngOnChanges() { this.rows.set([]); this.add.set(false); this.at.set(0); this.load(); }
  async load() { if (!this.api.can('payments.view') || !this.api.has('payments')) return; const c = this.conversation(), k = this.contact(), [m, r] = await Promise.all([this.api.get('/r/pay_methods?size=1&f.enabled=true'), this.api.get(`/r/payments?size=5&${c ? 'f.conversation_id=' + c : 'f.contact_id=' + k}`)]).catch(() => [null, null]); if (!r || c !== this.conversation() || k !== this.contact()) return; this.rows.set(r.rows); this.ready.set(!!r.total || (!!m.total && !this.quiet())); }
}

// ── how customers can pay ──

const EXAMPLE: Row = { method: 'POST', url: '', body: '{\n  "amount": {{amount}},\n  "currency": "{{currency}}",\n  "reference": "{{code}}",\n  "description": "{{about}}",\n  "customer": { "name": "{{name}}", "phone": "{{phone}}", "email": "{{email}}" },\n  "return_url": "{{return_url}}",\n  "webhook_url": "{{hook_url}}"\n}', id_path: 'id', link_path: 'url', check_url: '', check_body: '', state_path: 'status', paid: ['paid'], closed: ['expired', 'cancelled'], amount_path: '', small_units: false, needs_email: false, hours: 24 };

@Component({
  selector: 'sy-pay-methods', imports: [...KIT, NgTemplateOutlet], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>{{ platform ? 'Ways to be paid' : 'Ways to pay' }}</h1><p>{{ platform ? 'How companies pay their invoices and add money to their balance.' : 'The money goes straight to your own account. We only make the link and look if it is paid.' }}</p></div>@if (rows()?.length) { <button class="btn main" (click)="pick.set(true)"><sy-icon name="plus" [size]="16" />Add a way to pay</button> }</div>
    @if (rows(); as l) { @if (l.length) { <div class="panel grid-table"><table><thead><tr><th>Name</th><th>Currencies</th><th class="r">Paid in 30 days</th><th>Works</th><th>On</th><th></th></tr></thead><tbody>@for (m of l; track m['id']) { <tr class="go" tabindex="0" (click)="open(m)" (keydown.enter)="open(m)"><td><div class="row"><span class="face"><sy-icon [name]="m['kind'] === 'transfer' ? 'building' : 'card'" [size]="17" /></span><div><b>{{ m['name'] }}</b><small class="faint">{{ of(m['kind'])?.name }}</small></div></div></td><td>{{ m['currencies'].join(', ') || 'All' }}</td><td class="r num">{{ m['paid_30d'] | money }}</td><td>@if (m['last_error']) { <span class="tag bad">Problem</span> } @else if (m['kind'] === 'transfer' || m['last_at']) { <span class="tag accent">Yes</span> } @else { <span class="tag">Not tested</span> }</td><td><button class="sw" role="switch" [attr.aria-checked]="m['enabled']" [attr.aria-label]="'Turn on ' + m['name']" (click)="$event.stopPropagation(); flip(m)"><i></i></button></td><td class="r"><button class="icon" (click)="$event.stopPropagation(); drop(m)" [attr.aria-label]="'Delete ' + m['name']"><sy-icon name="trash" [size]="16" /></button></td></tr> }</tbody></table></div> } @else { <ng-container [ngTemplateOutlet]="choice" /> } } @else { <div class="skeleton" style="height:220px"></div> }</div>
  <ng-template #choice><div class="kinds">@for (k of kinds(); track k['kind']) { <button class="panel pad" (click)="start(k)"><sy-icon [name]="k['kind'] === 'transfer' ? 'building' : k['kind'] === 'service' ? 'plug' : 'card'" [size]="20" /><b>{{ k['name'] }}</b><span>{{ k['hint'] }}</span></button> }</div></ng-template>
  @if (pick()) { <sy-drawer title="Add a way to pay" [width]="620" (close)="pick.set(false)"><ng-container [ngTemplateOutlet]="choice" /></sy-drawer> }
  @if (f_(); as f) { <sy-drawer [title]="f['id'] ? f['name'] : of(f['kind'])!.name" [width]="f['kind'] === 'service' ? 760 : 560" (close)="f_.set(null)"><div class="form">
      @if (f['last_error']) { <p class="note bad">{{ f['last_error'] }}</p> }
      <label class="field"><span>Name that customers see</span><input class="in" [(ngModel)]="f['name']" [placeholder]="f['kind'] === 'transfer' ? 'Bank transfer' : 'Card'"></label>
      @if (f['kind'] === 'transfer') { <label class="field"><span>Where they send the money</span><textarea class="in" rows="5" [(ngModel)]="f['details']" placeholder="Bank, name of the account and number, one below the other"></textarea></label> }
      @else { @for (x of of(f['kind'])!.fields ?? []; track x[0]; let i = $index) { <label class="field"><span>{{ x[1] }}</span><input class="in" autocomplete="off" [type]="x[0] === 'id' ? 'text' : 'password'" [(ngModel)]="keys[i]" [placeholder]="f['ready'] ? 'Saved. Enter a new one to change it' : ''"></label> }@if (of(f['kind'])!.page; as u) { <p class="help">You find it <a [href]="u" target="_blank" rel="noopener noreferrer">in your account there</a>. Begin with a test key to try everything.</p> } }
      @if (f['kind'] === 'service') { @let r = f['recipe']; <label class="field"><span>Headers with the key</span><textarea class="in mono" rows="2" [(ngModel)]="keys[0]" [placeholder]="f['ready'] ? 'Saved. Enter new ones to change them' : 'Authorization: Bearer your-key'"></textarea><small class="help">One on each line. For a user name and password write Authorization: Basic name:password.</small></label>
        <section><h3>1. Make a link</h3><div class="addr"><select class="in" aria-label="Method" [(ngModel)]="r.method"><option>POST</option><option>PUT</option><option>GET</option></select><input class="in mono" aria-label="Address that makes the link" [(ngModel)]="r.url" placeholder="https://api.example.com/v1/payment-links"></div>
          <label class="field"><span>What is sent</span><textarea class="in mono" rows="10" spellcheck="false" [(ngModel)]="r.body"></textarea><small class="help" [textContent]="hint"></small></label>
          <div class="two"><label class="field"><span>Where the answer has the link</span><input class="in mono" [(ngModel)]="r.link_path" placeholder="data.url"></label><label class="field"><span>Where the answer has the ID</span><input class="in mono" [(ngModel)]="r.id_path" placeholder="data.id"></label></div>
          <label class="row"><input type="checkbox" [(ngModel)]="r.small_units"> The service counts in cents (1050 for 10.50)</label><label class="row"><input type="checkbox" [(ngModel)]="r.needs_email"> It needs the email address of the customer</label></section>
        <section><h3>2. Ask if it is paid</h3><label class="field"><span>Address that tells the state</span><input class="in mono" [(ngModel)]="r.check_url" placeholder="https://api.example.com/v1/payment-links/{{ '{' }}{id}}"></label>
          <div class="two"><label class="field"><span>Where the answer has the state</span><input class="in mono" [(ngModel)]="r.state_path" placeholder="data.status"></label><label class="field"><span>Where it has the paid amount (optional)</span><input class="in mono" [(ngModel)]="r.amount_path" placeholder="data.amount_paid"></label></div>
          <div class="field"><span>Words that mean paid</span><sy-words [(value)]="r.paid" /></div><div class="field"><span>Words that mean it is over</span><sy-words [(value)]="r.closed" /></div><label class="field half"><span>A link works for (hours)</span><input class="in" type="number" min="1" [(ngModel)]="r.hours"></label></section> }
      <div class="field"><span>Only for these currencies</span><sy-words [(value)]="f['currencies']" placeholder="Type PKR and press Enter. Empty: all" /></div>
      <label class="field"><span>Words below the button (optional)</span><input class="in" [(ngModel)]="f['hint']" [placeholder]="f['kind'] === 'transfer' ? 'Usually confirmed within an hour' : 'Visa, Mastercard'"></label>
      @if (f['id'] && f['kind'] !== 'transfer') { <section><h3>Test it</h3><p class="help">Makes a real link at the service and asks for its state. Nothing is paid.</p><div class="test"><input class="in" type="number" min="0" step="any" aria-label="Amount of the test" [(ngModel)]="t.amount"><input class="in" maxlength="3" aria-label="Currency of the test" [(ngModel)]="t.currency"><input class="in" type="email" aria-label="Email for the test" placeholder="Email" [(ngModel)]="t.email"><button class="btn" [disabled]="busy()" (click)="test(f)">Test</button></div>@if (made(); as l) { <p class="note row"><span class="grow">It works.</span><a class="btn small" [href]="l" target="_blank" rel="noopener noreferrer">Open the link</a></p> }
        <div class="field"><span>Address for messages of the service (webhook)</span><div class="row"><input class="in grow mono" readonly aria-label="Webhook address" [value]="hook(f)"><button class="btn" (click)="ui.copy(hook(f))">Copy</button></div><small class="help">Optional. We also look by ourselves. With it, a payment shows up a few seconds earlier.</small></div></section> }</div>
    <ng-container foot>@if (err()) { <p class="err grow">{{ err() }}</p> } @else { <span class="grow"></span> }<button class="btn" (click)="f_.set(null)">Close</button><button class="btn main" [disabled]="busy()" (click)="save()">Save</button></ng-container></sy-drawer> }`,
  styles: `.kinds{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}.kinds button{display:grid;gap:6px;text-align:left;justify-items:start;align-content:start}.kinds sy-icon{color:var(--accent)}.kinds span{color:var(--ink-2);font-size:13.5px}.kinds button:hover{border-color:var(--accent)}td small{display:block}.form{display:grid;gap:16px}section{display:grid;gap:13px;border-top:1px solid var(--line);padding-top:18px}h3{font-size:15px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.half{max-width:50%}.addr{display:grid;grid-template-columns:100px 1fr;gap:8px}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}.test{display:grid;grid-template-columns:110px 80px 1fr auto;gap:8px}@media(max-width:700px){.two,.test{grid-template-columns:1fr}}`,
})
export class PayMethods {
  private api = inject(Api); ui = inject(Ui); rows = signal<Row[] | null>(null); kinds = signal<Row[]>([]); pick = signal(false); f_ = signal<Row | null>(null); err = signal(''); busy = signal(false); made = signal(''); platform = !this.api.company(); private res = this.platform ? 'platform_pay_methods' : 'pay_methods'; keys = ['', '']; t = { amount: 10, currency: '', email: '' };
  hint = 'JSON, or a form like amount={{amount}}&name={{name}}. You can use {{amount}}, {{currency}}, {{code}}, {{about}}, {{name}}, {{phone}}, {{email}}, {{return_url}} and {{hook_url}}. Fields without a value are left out.';
  of = (k: string) => this.kinds().find((x) => x['kind'] === k); hook = (f: Row) => this.hooks + f['hook']; private hooks = '';
  constructor() { this.load(); this.api.get(this.platform ? '/platform/pay-kinds' : '/pay/kinds').then((k) => this.kinds.set(k)).catch(this.ui.err); if (this.platform) { this.t.currency = 'USD'; this.api.get('/platform/setup').then((u) => (this.hooks = u.hook_url)).catch(() => 0); } else this.api.get('/pay/usual').then((r) => { this.t.currency = r.currency; this.hooks = r.hooks; }).catch(() => 0); live(['pay_methods'], () => this.load()); }
  load() { this.api.get(`/r/${this.res}?size=100`).then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  start(k: Row) { this.pick.set(false); this.open({ kind: k['kind'], name: ['service', 'transfer'].includes(k['kind']) ? '' : k['name'], enabled: true, hint: '', details: '', currencies: [], recipe: EXAMPLE }); }
  open(m: Row) { this.err.set(''); this.made.set(''); this.keys = ['', '']; this.f_.set({ ...structuredClone(m), recipe: { ...EXAMPLE, ...structuredClone(m['recipe'] ?? {}) } }); }
  async save() {
    const f = this.f_()!, k = this.keys.map((x) => x.trim()), fields = this.of(f['kind'])?.['fields']?.length ?? 1, key = fields > 1 ? (k[0] || k[1] ? k.join(':') : '') : k[0]; const b: Row = { name: f['name'], hint: f['hint'], details: f['details'], currencies: f['currencies'], enabled: f['enabled'] };
    if (fields > 1 && key && !(k[0] && k[1])) { this.err.set('Enter both parts of the key.'); return; }
    if (key) b['credentials'] = key; if (f['kind'] === 'service') b['recipe'] = { ...f['recipe'], hours: +f['recipe'].hours || 24 }; if (!f['id']) { b['kind'] = f['kind']; b['position'] = this.rows()?.length ?? 0; }
    this.busy.set(true); this.err.set(''); try { const r = await (f['id'] ? this.api.patch(`/r/${this.res}/${f['id']}`, b) : this.api.post('/r/' + this.res, b)); this.ui.say('Saved.'); this.load(); if (f['id'] || f['kind'] === 'transfer') this.f_.set(null); else this.api.get(`/r/${this.res}/${r.id}`).then((m) => this.open(m)).catch(this.ui.err); } catch (e: any) { this.err.set(e.message); } this.busy.set(false);
  }
  async test(f: Row) { this.busy.set(true); this.made.set(''); this.err.set(''); try { const r = await this.api.post(`${this.platform ? '/platform/pay-methods' : '/pay/methods'}/${f['id']}/check`, { ...this.t, amount: +this.t.amount || 0 }); this.made.set(r.link); f['last_error'] = ''; } catch (e: any) { this.err.set(e.message); } this.busy.set(false); }
  async flip(m: Row) { await this.ui.run(this.api.patch(`/r/${this.res}/${m['id']}`, { enabled: !m['enabled'] })); this.load(); }
  async drop(m: Row) { if (await this.ui.confirm(`Delete ${m['name']}?`, 'Links that customers already opened with it are not looked at any more. Turn it off instead, if somebody may still pay.', 'Delete')) { await this.ui.run(this.api.del(`/r/${this.res}/${m['id']}`)); this.load(); } }
}
