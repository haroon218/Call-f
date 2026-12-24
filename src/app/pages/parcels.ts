import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const live = (res: string[], load: () => void) => inject(Live).on('changed', (e) => res.includes(e.res) && load(), inject(DestroyRef));
/** Where a parcel is, in words and in the colour of a label. */
export const PARCEL: Record<string, [string, string]> = { booked: ['Not picked up yet', ''], on_way: ['On the way', 'ring'], out: ['Comes today', 'ring'], failed: ['Not delivered', 'bad'], delivered: ['Delivered', 'accent'], returned: ['Comes back', 'bad'] };
const STATES = Object.keys(PARCEL);

/** Adds one parcel, or many from a list. */
@Component({
  selector: 'sy-parcel-new', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="many() ? 'Add many parcels' : 'Add a parcel'" [mid]="true" [width]="560" (close)="close.emit()"><div class="stack">
    @if (many()) { <label class="field"><span>One parcel on each line</span><textarea class="in mono" rows="10" spellcheck="false" [(ngModel)]="list" placeholder="Tracking number, phone, name, city, order"></textarea><small class="help">Only the tracking number is needed. You can paste rows from Excel or Google Sheets.</small></label> }
    @else { <label class="field"><span>Tracking number</span><input class="in" [(ngModel)]="f['number']" autofocus></label>
      <label class="field"><span>Courier</span><select class="in" [(ngModel)]="f['courier_id']"><option [ngValue]="0">Find it by the number</option>@for (c of couriers(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select></label>
      @if (!conversation() && !contact()) { <div class="field"><span>Customer</span><sy-pick ref="contacts" label="Customer" placeholder="Choose a contact, or write the phone number below" [value]="f['contact_id']" (chosen)="f['contact_id'] = $event?.['id'] ?? 0" /></div>@if (!f['contact_id']) { <div class="two"><label class="field"><span>Phone</span><input class="in" type="tel" [(ngModel)]="f['phone']"></label><label class="field"><span>Name</span><input class="in" [(ngModel)]="f['name']"></label></div> } }
      <div class="two"><label class="field"><span>Order</span><input class="in" [(ngModel)]="f['order']" placeholder="C14 or 1042"></label><label class="field"><span>City</span><input class="in" [(ngModel)]="f['city']"></label></div> }</div>
    <ng-container foot>@if (err()) { <p class="err grow">{{ err() }}</p> } @else if (!conversation() && !contact()) { <button class="btn quiet" (click)="many.set(!many())">{{ many() ? 'Only one' : 'Add many at once' }}</button><span class="grow"></span> } @else { <span class="grow"></span> }<button class="btn" (click)="close.emit()">Cancel</button><button class="btn main" [disabled]="busy()" (click)="save()">Add</button></ng-container></sy-drawer>`,
  styles: `.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}`,
})
export class ParcelNew {
  private api = inject(Api); private ui = inject(Ui); conversation = input(0); contact = input(0); close = output<void>(); many = signal(false); err = signal(''); busy = signal(false); couriers = signal<Row[]>([]); list = ''; f: Row = { number: '', courier_id: 0, contact_id: 0, phone: '', name: '', order: '', city: '' };
  constructor() { this.api.get('/r/couriers?size=100&f.enabled=true').then((r) => this.couriers.set(r.rows)).catch(() => 0); }
  async save() {
    const rows = this.many() ? this.list.split('\n').map((l) => l.split(/\t|,|;/).map((x) => x.trim())).filter((l) => l[0]).map(([number, phone, name, city, order]) => ({ number, phone, name, city, order })) : [{ ...this.f, contact_id: this.f['contact_id'] || this.contact(), conversation_id: this.conversation() }];
    if (!rows.length) { this.err.set('Write at least one tracking number.'); return; }
    this.busy.set(true); this.err.set(''); try { const r = await this.api.post('/parcels', { rows }); this.ui.say(r.added + r.known === 1 ? (r.added ? 'Added.' : 'It was there already.') : `${r.added} added${r.known ? ', ' + r.known + ' were there already' : ''}.`); this.close.emit(); } catch (e: any) { this.err.set(e.message); } this.busy.set(false);
  }
}

/** One parcel with its way. */
@Component({
  selector: 'sy-parcel-view', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (p(); as p) { <sy-drawer [title]="p['number']" [width]="520" (close)="close.emit()"><div class="stack">
      <div class="row wrap"><span [class]="'tag ' + st[p['state']][1]">{{ st[p['state']][0] }}</span><span class="faint">since {{ p['changed_at'] | when }}</span></div>
      @if (p['problem']) { <p class="note">{{ p['problem'] }}</p> }
      <dl><dt>Courier</dt><dd>{{ p['courier_id_label'] || 'Not known' }}</dd><dt>Customer</dt><dd>@if (p['contact_id'] && crm) { <a [routerLink]="['/contacts', p['contact_id']]">{{ p['name'] || p['phone'] }}</a> } @else { {{ p['name'] || p['phone'] || 'Not known' }} }</dd>@if (p['phone'] && p['name']) { <dt>Phone</dt><dd>+{{ p['phone'] }}</dd> }@if (p['order_no']) { <dt>Order</dt><dd>{{ p['order_no'] }}</dd> }@if (p['city']) { <dt>City</dt><dd>{{ p['city'] }}</dd> }@if (p['expected'] && p['state'] !== 'delivered') { <dt>Expected</dt><dd>{{ p['expected'] }}</dd> }</dl>
      <section><h3>Its way</h3>@if (steps(p); as l) { <ol>@for (h of l; track $index) { <li [class.bad]="h.state === 'failed' || h.state === 'returned'"><b>{{ h.words || st[h.state][0] }}</b><small>{{ h.at | when }}{{ h.place ? ', ' + h.place : '' }}</small></li> } @empty { <li><b>No news yet</b><small>Added {{ p['created_at'] | when }}</small></li> }</ol> }
        @if (p['looked_at']) { <p class="faint small">Asked the courier {{ p['looked_at'] | when }}</p> }</section>
      @if (told(p); as t) { <p class="faint small">{{ t }}</p> }
      @if (set()) { <label class="field"><span>Where is it now?</span><select class="in" [(ngModel)]="to">@for (s of states; track s) { <option [value]="s">{{ st[s][0] }}</option> }</select></label><label class="field"><span>Note (optional)</span><input class="in" [(ngModel)]="words"></label> }</div>
    <ng-container foot>@if (set()) { <button class="btn" (click)="set.set(false)">Back</button><span class="grow"></span><button class="btn main" [disabled]="busy()" (click)="change(p)">Save</button> } @else { @if (p['conversation_id'] && inbox) { <a class="btn" routerLink="/inbox" [queryParams]="{ open: p['conversation_id'] }" (click)="close.emit()">Open chat</a> }<span class="grow"></span>@if (edit) { <button class="icon" aria-label="Delete this parcel" (click)="drop(p)"><sy-icon name="trash" [size]="16" /></button> }<button class="btn" (click)="to = p['state']; set.set(true)">Change state</button>@if (p['page']) { <a class="btn" [href]="p['page']" target="_blank" rel="noopener noreferrer">Page of the courier</a> }@if (p['asks']) { <button class="btn main" [disabled]="busy()" (click)="look(p)">Look now</button> } }</ng-container></sy-drawer> }`,
  styles: `dl{display:grid;grid-template-columns:110px 1fr;gap:9px 14px;margin:0}dt{color:var(--ink-3)}dd{margin:0;overflow-wrap:anywhere}section{border-top:1px solid var(--line);padding-top:14px}h3{font-size:14.5px;margin-bottom:10px}ol{list-style:none;margin:0;padding:0}li{position:relative;padding:0 0 16px 24px}li:before{content:'';position:absolute;left:3px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--surface);border:2px solid var(--ink-3);box-sizing:border-box}li:first-child:before{background:var(--accent);border-color:var(--accent)}li.bad:first-child:before{background:var(--bad);border-color:var(--bad)}li:not(:last-child):after{content:'';position:absolute;left:7px;top:18px;bottom:-3px;width:2px;background:var(--line)}li b,li small{display:block}li b{font-weight:550}li small,.small{color:var(--ink-3);font-size:13px}`,
})
export class ParcelView {
  private api = inject(Api); private ui = inject(Ui); id = input.required<number>(); close = output<void>(); p = signal<Row | null>(null); set = signal(false); busy = signal(false); to = ''; words = ''; st = PARCEL; states = STATES; crm = this.api.can('contacts.view'); inbox = this.api.can('inbox.view'); edit = this.api.can('parcels.edit');
  constructor() { live(['parcels'], () => this.load()); }
  ngOnInit() { this.load(); }
  load() { this.api.get('/r/parcels/' + this.id()).then((p) => this.p.set(p)).catch(this.ui.err); }
  steps(p: Row) { return [...(p['history'] ?? [])].reverse(); }
  told(p: Row) { const l = (p['told'] ?? []).map((s: string) => PARCEL[s][0].toLowerCase()); return l.length ? 'The customer was told: ' + l.join(', ') + '.' : ''; }
  async look(p: Row) { this.busy.set(true); await this.ui.run(this.api.post(`/parcels/${p['id']}/look`, {}), 'Asked the courier.'); this.busy.set(false); this.load(); }
  async change(p: Row) { this.busy.set(true); const ok = await this.ui.run(this.api.post(`/parcels/${p['id']}/state`, { state: this.to, words: this.words }).then(() => true), 'Saved.'); this.busy.set(false); if (ok) { this.set.set(false); this.words = ''; this.load(); } }
  async drop(p: Row) { if (await this.ui.confirm('Delete this parcel?', 'Its way is deleted, and the customer gets no more messages about it.', 'Delete')) { await this.ui.run(this.api.del('/r/parcels/' + p['id'])); this.close.emit(); } }
}

@Component({
  selector: 'sy-parcels', imports: [...KIT, RouterLink, ParcelNew, ParcelView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Parcels</h1><p>Where every parcel is, and which customers wait.</p></div><button class="btn main" (click)="add.set(true)"><sy-icon name="plus" [size]="16" />Add parcels</button></div>
    @if (none()) { <p class="note row" style="margin-bottom:14px"><span class="grow">No courier is set up, so nobody can look where the parcels are.</span>@if (setup) { <a class="btn small" routerLink="/couriers">Add a courier</a> }</p> }
    <div class="row wrap top"><div class="seg">@for (s of tabs; track s[0]) { <button [class.on]="show() === s[0]" (click)="show.set(s[0]); page.set(1); load()">{{ s[1] }}</button> }</div><input class="in" type="search" placeholder="Number, name or phone" aria-label="Search" #q (input)="find(q.value)"></div>
    @if (rows(); as l) { @if (l.length) { <div class="panel grid-table"><table><thead><tr><th>Number</th><th>Customer</th><th>Order</th><th>State</th><th>Last seen</th><th>Since</th></tr></thead><tbody>@for (p of l; track p['id']) { <tr class="go" tabindex="0" (click)="at.set(p['id'])" (keydown.enter)="at.set(p['id'])"><td><b class="num">{{ p['number'] }}</b><small>{{ p['courier_id_label'] || 'No courier' }}</small></td><td>{{ p['name'] || p['phone'] || 'Not known' }}<small>{{ p['city'] }}</small></td><td>{{ p['order_no'] }}</td><td><span [class]="'tag ' + st[p['state']][1]">{{ st[p['state']][0] }}</span></td><td class="cut">{{ p['place'] || p['words'] }}</td><td>{{ p['changed_at'] | when }}</td></tr> }</tbody></table></div>
        @if (total() > 50) { <div class="row" style="justify-content:center;margin-top:14px"><button class="btn small" [disabled]="page() === 1" (click)="page.set(page() - 1); load()">Before</button><span class="num">{{ page() }} of {{ pages() }}</span><button class="btn small" [disabled]="page() >= pages()" (click)="page.set(page() + 1); load()">Next</button></div> } }
      @else { <div class="panel empty"><sy-icon name="truck" [size]="32" /><h3>{{ show() || q ? 'Nothing here' : 'No parcels yet' }}</h3><p>Parcels appear by themselves when your shop gives an order a tracking number. You can also add them here or send them through the API.</p></div> } } @else { <div class="skeleton" style="height:260px"></div> }</div>
  @if (add()) { <sy-parcel-new (close)="add.set(false); load()" /> } @if (at(); as id) { <sy-parcel-view [id]="id" (close)="at.set(0); load()" /> }`,
  styles: `.top{margin-bottom:14px;justify-content:space-between}.top .in{width:240px}td small{display:block;color:var(--ink-3)}`,
})
export class Parcels {
  private api = inject(Api); private ui = inject(Ui); rows = signal<Row[] | null>(null); total = signal(0); page = signal(1); pages = computed(() => Math.ceil(this.total() / 50)); show = signal(''); add = signal(false); none = signal(false); at = signal(+(new URLSearchParams(location.search).get('open') ?? 0)); st = PARCEL; setup = this.api.can('parcels.edit'); q = ''; private t: any;
  tabs = [['', 'All'], ['failed', 'Not delivered'], ['on_way', 'On the way'], ['out', 'Comes today'], ['returned', 'Comes back'], ['delivered', 'Delivered']];
  constructor() { this.load(); live(['parcels'], () => this.load()); this.api.get('/r/couriers?size=1&f.enabled=true').then((r) => this.none.set(!r.total)).catch(() => 0); }
  find(v: string) { this.q = v; clearTimeout(this.t); this.t = setTimeout(() => { this.page.set(1); this.load(); }, 250); }
  load() { this.api.get(`/r/parcels?size=50&page=${this.page()}&q=${encodeURIComponent(this.q)}${this.show() ? '&f.state=' + this.show() : ''}`).then((r) => { this.rows.set(r.rows); this.total.set(r.total); }).catch(this.ui.err); }
}

/** The parcels of one customer, next to a chat or on the page of a contact. */
@Component({
  selector: 'sy-parcel-box', imports: [...KIT, ParcelNew, ParcelView], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (ready()) { <section class="panel"><header><h2 class="grow">Parcels</h2><button class="btn small" (click)="add.set(true)"><sy-icon name="plus" [size]="14" />Add a parcel</button></header>@for (p of rows(); track p['id']) { <button class="it" (click)="at.set(p['id'])"><span class="grow"><b class="num">{{ p['number'] }}</b><small>{{ p['place'] || p['courier_id_label'] || (p['created_at'] | when) }}</small></span><span [class]="'tag ' + st[p['state']][1]">{{ st[p['state']][0] }}</span></button> }</section> }
  @if (add()) { <sy-parcel-new [conversation]="conversation()" [contact]="contact()" (close)="add.set(false); load()" /> } @if (at(); as id) { <sy-parcel-view [id]="id" (close)="at.set(0); load()" /> }`,
  styles: `:host{display:block;margin-bottom:14px}section{overflow:hidden}.it{display:flex;gap:10px;align-items:center;width:100%;padding:10px 14px;text-align:left;border-bottom:1px solid var(--line)}.it:last-child{border:0}.it:hover{background:var(--ground)}.it .grow{min-width:0}.it b,.it small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.it small{color:var(--ink-3)}`,
})
export class ParcelBox {
  private api = inject(Api); conversation = input(0); contact = input(0); quiet = input(false); rows = signal<Row[]>([]); add = signal(false); at = signal(0); ready = signal(false); st = PARCEL;
  constructor() { live(['parcels', 'couriers'], () => this.load()); }
  ngOnChanges() { this.rows.set([]); this.add.set(false); this.at.set(0); this.load(); }
  async load() { if (!this.api.can('parcels.view') || !this.api.has('parcels')) return; const c = this.conversation(), k = this.contact(), [m, r] = await Promise.all([this.api.get('/r/couriers?size=1&f.enabled=true'), this.api.get(`/r/parcels?size=5&${c ? 'f.conversation_id=' + c : 'f.contact_id=' + k}`)]).catch(() => [null, null]); if (!r || c !== this.conversation() || k !== this.contact()) return; this.rows.set(r.rows); this.ready.set(!!r.total || (!!m.total && !this.quiet())); }
}

// ── who brings the parcels ──

const MEANS: Row[] = [
  { state: 'booked', words: ['booked', 'label created', 'pending pickup', 'pre transit'] }, { state: 'on_way', words: ['picked up', 'in transit', 'arrived at', 'departed', 'dispatched', 'on the way', 'shipped'] }, { state: 'out', words: ['out for delivery', 'on route'] },
  { state: 'failed', words: ['not delivered', 'undelivered', 'delivery attempt', 'attempted', 'refused', 'address incomplete', 'not available'] }, { state: 'delivered', words: ['delivered', 'collected by'] }, { state: 'returned', words: ['return', 'returned', 'delivered to shipper', 'returned to shipper'] }];
const RECIPE: Row = { method: 'GET', url: '', body: '', state_path: '', words_path: '', place_path: '', time_path: '', expected_path: '', number_path: '', means: MEANS };

@Component({
  selector: 'sy-couriers', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Couriers</h1><p>Who brings your parcels, and how we ask where they are. Every courier can be added here, without new software.</p></div><button class="btn main" (click)="open(null)"><sy-icon name="plus" [size]="16" />Add a courier</button></div>
    @if (rows(); as l) { @if (l.length) { <div class="panel grid-table"><table><thead><tr><th>Courier</th><th>Its numbers</th><th>How we know</th><th class="r">Parcels in 30 days</th><th>Works</th><th>On</th><th></th></tr></thead><tbody>@for (m of l; track m['id']) { <tr class="go" tabindex="0" (click)="open(m)" (keydown.enter)="open(m)"><td><b>{{ m['name'] }}</b></td><td class="mono">{{ m['patterns'].join(', ') || 'All' }}</td><td>{{ m['recipe']?.url ? 'We ask' : m['recipe']?.number_path ? 'It tells us' : 'Only its page' }}</td><td class="r num">{{ m['parcels_30d'] | money }}</td><td>@if (m['last_error']) { <span class="tag bad">Problem</span> } @else if (m['unknown'].length) { <span class="tag ring">New words</span> } @else if (m['last_at'] || !m['recipe']?.url) { <span class="tag accent">Yes</span> } @else { <span class="tag">Not tested</span> }</td><td><button class="sw" role="switch" [attr.aria-checked]="m['enabled']" [attr.aria-label]="'Turn on ' + m['name']" (click)="$event.stopPropagation(); flip(m)"><i></i></button></td><td class="r"><button class="icon" (click)="$event.stopPropagation(); drop(m)" [attr.aria-label]="'Delete ' + m['name']"><sy-icon name="trash" [size]="16" /></button></td></tr> }</tbody></table></div> }
      @else { <div class="panel empty"><sy-icon name="truck" [size]="32" /><h3>No couriers yet</h3><p>Add a courier with its public tracking page. When it also has an API, the state of each parcel comes here by itself, and customers get an answer at once.</p></div> } } @else { <div class="skeleton" style="height:220px"></div> }</div>
  @if (f_(); as f) { @let r = f['recipe']; <sy-drawer [title]="f['id'] ? f['name'] : 'Add a courier'" [width]="760" (close)="f_.set(null)"><div class="form">
      @if (f['last_error']) { <p class="note bad">{{ f['last_error'] }}</p> }
      <label class="field"><span>Name that customers see</span><input class="in" [(ngModel)]="f['name']"></label>
      <div class="field"><span>How its numbers look</span><sy-words [(value)]="f['patterns']" placeholder="Type TCS####### and press Enter" /><small class="help"># is a digit, &#64; a letter, * anything. So the right courier is found by the number alone. Empty: every number, if it is your only courier.</small></div>
      <label class="field"><span>Public page for customers</span><input class="in mono" [(ngModel)]="f['link']" placeholder="https://courier.example.com/track?number={{ '{' }}{number}}"><small class="help" [textContent]="hint"></small></label>
      <div class="field"><span>How do we know where a parcel is?</span><div class="seg">@for (w of ways; track w[0]) { <button [class.on]="way() === w[0]" (click)="way.set(w[0])">{{ w[1] }}</button> }</div></div>
      @if (way() !== 'page') { <section>@if (way() === 'ask') { <h3>The request</h3><div class="addr"><select class="in" aria-label="Method" [(ngModel)]="r.method"><option>GET</option><option>POST</option></select><input class="in mono" aria-label="Address of the request" [(ngModel)]="r.url" placeholder="https://api.courier.example.com/track/{{ '{' }}{number}}"></div>
          @if (r.method === 'POST') { <label class="field"><span>What is sent</span><textarea class="in mono" rows="4" spellcheck="false" [(ngModel)]="r.body"></textarea></label> }
          <label class="field"><span>Headers with the key</span><textarea class="in mono" rows="2" [(ngModel)]="key" [placeholder]="f['ready'] ? 'Saved. Enter new ones to change them' : 'X-Api-Key: your-key'"></textarea><small class="help">One on each line. For a user name and password write Authorization: Basic name:password.</small></label> }
          <h3>{{ way() === 'ask' ? 'What the answer says' : 'What its message says' }}</h3><div class="two">@if (way() === 'told') { <label class="field"><span>Where it has the tracking number</span><input class="in mono" [(ngModel)]="r.number_path" placeholder="shipment.number"></label> }<label class="field"><span>Where it has the state</span><input class="in mono" [(ngModel)]="r.state_path" placeholder="data.status"></label><label class="field"><span>Where it has a sentence (optional)</span><input class="in mono" [(ngModel)]="r.words_path" placeholder="data.events.0.text"></label><label class="field"><span>Where it has the place (optional)</span><input class="in mono" [(ngModel)]="r.place_path" placeholder="data.events.0.city"></label><label class="field"><span>Where it has the time (optional)</span><input class="in mono" [(ngModel)]="r.time_path" placeholder="data.events.0.time"></label><label class="field"><span>Where it has the expected day (optional)</span><input class="in mono" [(ngModel)]="r.expected_path" placeholder="data.expected"></label></div><p class="help">A number counts in a list: 0 is the first, -1 the last.</p>
          @if (way() === 'ask') { <label class="field half"><span>Ask again every (minutes)</span><input class="in" type="number" min="15" max="1440" [(ngModel)]="f['every_minutes']"></label> }</section>
        <section><h3>What its words mean</h3><p class="help">When several fit, the longest one counts. So “not delivered” is never “delivered”.</p>
          @if (f['unknown']?.length) { <div class="note"><b>These words came from {{ f['name'] }} and have no meaning yet:</b>@for (u of f['unknown']; track u) { <div class="row new"><span class="grow">{{ u }}</span><select class="in" [attr.aria-label]="'Meaning of ' + u" (change)="learn(f, u, $any($event.target).value)"><option value="">Choose</option>@for (s of states; track s) { <option [value]="s">{{ st[s][0] }}</option> }</select></div> }</div> }
          @for (m of r.means; track m.state) { <div class="mean"><span [class]="'tag ' + st[m.state][1]">{{ st[m.state][0] }}</span><sy-words [(value)]="m.words" /></div> }</section> }
      @if (f['id'] && way() === 'told') { <section><h3>Address for the courier</h3><div class="row"><input class="in grow mono" readonly aria-label="Address for the courier" [value]="hooks + f['hook']"><button class="btn" (click)="ui.copy(hooks + f['hook'])">Copy</button></div><p class="help">Enter it at your courier as webhook or status push.</p></section> }
      @if (f['id'] && way() !== 'told') { <section><h3>Test it</h3><div class="row"><input class="in grow" aria-label="A real tracking number" placeholder="A real tracking number" [(ngModel)]="t"><button class="btn" [disabled]="busy()" (click)="test(f)">Test</button></div>@if (got(); as g) { <div class="note stack">@if (!g.fits) { <span>This number does not look like the numbers above.</span> }@if (g.word) { <div class="row wrap"><span>The courier says “{{ g.words || g.word }}”{{ g.place ? ', ' + g.place : '' }}{{ g.expected ? ', expected ' + g.expected : '' }}.</span>@if (g.state) { <span [class]="'tag ' + st[g.state][1]">{{ st[g.state][0] }}</span> } @else { <b>These words have no meaning yet. Add them above.</b> }</div> }@if (g.page) { <div><a [href]="g.page" target="_blank" rel="noopener noreferrer">Open the page for customers</a></div> }</div> }</section> }</div>
    <ng-container foot>@if (err()) { <p class="err grow">{{ err() }}</p> } @else { <span class="grow"></span> }<button class="btn" (click)="f_.set(null)">Close</button><button class="btn main" [disabled]="busy()" (click)="save()">Save</button></ng-container></sy-drawer> }`,
  styles: `.form{display:grid;gap:16px}section{display:grid;gap:13px;border-top:1px solid var(--line);padding-top:18px}h3{font-size:15px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.half{max-width:50%}.addr{display:grid;grid-template-columns:100px 1fr;gap:8px}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}.mean{display:grid;grid-template-columns:130px 1fr;gap:10px;align-items:start}.mean .tag{justify-self:start;margin-top:8px}.new{margin-top:8px}.new .in{width:190px}@media(max-width:700px){.two,.mean{grid-template-columns:1fr}}`,
})
export class Couriers {
  private api = inject(Api); ui = inject(Ui); rows = signal<Row[] | null>(null); f_ = signal<Row | null>(null); way = signal('page'); err = signal(''); busy = signal(false); got = signal<Row | null>(null); key = ''; t = ''; st = PARCEL; states = STATES; hooks = location.origin + '/parcel-hook/';
  ways = [['page', 'Only its page'], ['ask', 'We ask its API'], ['told', 'It sends messages']]; hint = 'Write {{number}} where the tracking number belongs. Customers get this page as a button.';
  constructor() { this.load(); live(['couriers'], () => this.load()); }
  load() { this.api.get('/r/couriers?size=100').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  open(m: Row | null) { const x: Row = m ? structuredClone(m) : { name: '', enabled: true, patterns: [], link: '', every_minutes: 120, unknown: [] }; x['recipe'] = { ...structuredClone(RECIPE), ...(x['recipe'] ?? {}) }; const means = x['recipe'].means as Row[]; x['recipe'].means = STATES.map((s) => means.find((y) => y['state'] === s) ?? { state: s, words: [] }); this.err.set(''); this.got.set(null); this.key = ''; this.t = ''; this.way.set(x['recipe'].url ? 'ask' : x['recipe'].number_path ? 'told' : 'page'); this.f_.set(x); }
  learn(f: Row, word: string, state: string) { if (!state) return; const m = f['recipe'].means.find((x: Row) => x['state'] === state); m.words = [...m.words, word.toLowerCase()]; f['unknown'] = f['unknown'].filter((u: string) => u !== word); this.f_.set({ ...f }); }
  async save() {
    const f = this.f_()!, w = this.way(), r = { ...f['recipe'] }; if (w === 'page') { r.url = ''; r.number_path = ''; } else if (w === 'told') r.url = ''; else r.number_path = '';
    if (w === 'told' && !r.number_path) { this.err.set('Say where the message has the tracking number.'); return; } if (w === 'ask' && !r.url) { this.err.set('Enter the address of the request.'); return; }
    const b: Row = { name: f['name'], enabled: f['enabled'], patterns: f['patterns'], link: f['link'].trim(), every_minutes: +f['every_minutes'] || 120, recipe: r }; if (this.key.trim()) b['credentials'] = this.key.trim(); if (!f['id']) b['position'] = this.rows()?.length ?? 0;
    this.busy.set(true); this.err.set(''); try { const x = await (f['id'] ? this.api.patch('/r/couriers/' + f['id'], b) : this.api.post('/r/couriers', b)); this.ui.say('Saved.'); this.load(); if (f['id'] || w === 'page') this.f_.set(null); else this.api.get('/r/couriers/' + x.id).then((m) => this.open(m)).catch(this.ui.err); } catch (e: any) { this.err.set(e.message); } this.busy.set(false);
  }
  async test(f: Row) { this.busy.set(true); this.got.set(null); this.err.set(''); try { this.got.set(await this.api.post(`/couriers/${f['id']}/check`, { number: this.t })); f['last_error'] = '';  this.load(); } catch (e: any) { this.err.set(e.message); } this.busy.set(false); }
  async flip(m: Row) { await this.ui.run(this.api.patch('/r/couriers/' + m['id'], { enabled: !m['enabled'] })); this.load(); }
  async drop(m: Row) { if (await this.ui.confirm(`Delete ${m['name']}?`, 'Its parcels stay in the list, but nobody looks where they are any more.', 'Delete')) { await this.ui.run(this.api.del('/r/couriers/' + m['id'])); this.load(); } }
}

// ── what customers hear ──

const TEXTS: Record<string, string> = { booked: 'Hi {{name}}, your parcel {{number}} is ready and waits for {{courier}}.', on_way: 'Hi {{name}}, your parcel {{number}} is on the way with {{courier}}.', out: 'Good news, {{name}}! Your parcel comes today. Please keep your phone near you.', failed: '{{courier}} could not deliver your parcel {{number}}. When are you at home, and is the address right?', delivered: 'Your parcel has arrived. Thank you, {{name}}! Is everything all right?', returned: 'Your parcel {{number}} is on the way back to us. Shall we send it again?' };

@Component({
  selector: 'sy-parcel-texts', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page mid"><div class="head"><div><h1>Parcel messages</h1><p>What customers hear by themselves while their parcel travels. Each message is sent once for a parcel.</p></div></div>
    @if (rows(); as l) { @for (m of l; track m['state']) { <section class="panel"><div class="top row"><span class="grow"><b>{{ st[m['state']][0] }}</b><small>{{ about[m['state']] }}</small></span><button class="sw" role="switch" [attr.aria-checked]="m['enabled']" [attr.aria-label]="st[m['state']][0]" (click)="m['enabled'] = !m['enabled']; m['text'] ||= texts[m['state']]; save(m)"><i></i></button></div>
      @if (m['enabled']) { <div class="pad stack"><label class="field"><span>In the chat, up to 24 hours after the customer wrote</span><textarea class="in" rows="2" [(ngModel)]="m['text']" (ngModelChange)="touch(m)"></textarea></label><div class="field"><span>Later, as a WhatsApp template (optional)</span><sy-pick ref="wa_templates" label="Template" placeholder="No message after 24 hours" [value]="m['template_id']" (chosen)="m['template_id'] = $event?.['id'] ?? null; touch(m)" /><small class="help">The template gets the first name, the tracking number and the order, in this order.</small></div>@if (dirty().has(m['state'])) { <div class="row"><span class="grow"></span><button class="btn main small" (click)="save(m)">Save</button></div> }</div> }</section> }
      <p class="help" [textContent]="hint"></p> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.mid{max-width:820px}section{margin-bottom:12px}.top{padding:14px 18px}.top b,.top small{display:block}.top small{color:var(--ink-3)}section .pad{border-top:1px solid var(--line)}`,
})
export class ParcelTexts {
  private api = inject(Api); private ui = inject(Ui); rows = signal<Row[] | null>(null); dirty = signal(new Set<string>()); st = PARCEL; texts = TEXTS;
  about: Record<string, string> = { booked: 'The parcel is packed, and the courier does not have it yet.', on_way: 'The courier has the parcel.', out: 'The parcel comes today.', failed: 'Nobody was there, or the address was wrong. A quick answer saves most of these parcels.', delivered: 'The parcel has arrived. A good moment to ask if all is well.', returned: 'The parcel is on the way back to you.' };
  hint = 'You can use {{name}}, {{number}}, {{order}}, {{courier}}, {{place}}, {{expected}}, {{state}} and {{link}}. Without {{link}} the page of the courier comes as a button. When a chat service has its own message for a sent or finished order, customers get only that one.';
  constructor() { this.load(); }
  load() { this.api.get('/r/parcel_texts?size=20').then((r) => this.rows.set(STATES.map((s) => r.rows.find((x: Row) => x['state'] === s) ?? { state: s, enabled: false, text: '', template_id: null }))).catch(this.ui.err); }
  touch(m: Row) { this.dirty.update((d) => new Set(d).add(m['state'])); }
  async save(m: Row) { const b = { enabled: m['enabled'], text: m['text'], template_id: m['template_id'] }; const r = await this.ui.run(m['id'] ? this.api.patch('/r/parcel_texts/' + m['id'], b).then(() => ({ id: m['id'] })) : this.api.post('/r/parcel_texts', { ...b, state: m['state'] }), m['enabled'] ? 'Saved.' : 'Turned off.'); if (r) { m['id'] = r.id; this.dirty.update((d) => { const x = new Set(d); x.delete(m['state']); return x; }); } else this.load(); }
}
