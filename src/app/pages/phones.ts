import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { Api, ApiError } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, fromLocal, initials, toLocal, when } from '../core/util';
import { KIT, LANGS, Table } from '../kit';
import { Chart, Series } from '../kit/charts';

const HEAD = '<div class="page"><div class="head"><div><h1>';
export const MAKER: Row = { yealink: 'Yealink', grandstream: 'Grandstream', fanvil: 'Fanvil', snom: 'Snom', poly: 'Poly', other: 'Other phone' };
/** Where the address goes in the web page of the phone. */
const WHERE: Row = {
  yealink: ['Settings, Auto Provision', 'Server URL', 'Auto Provision Now'], grandstream: ['Maintenance, Upgrade and Provisioning', 'Config Server Path (without https://, and choose HTTPS)', 'Save and Apply, then Reboot'],
  fanvil: ['System, Auto Provision, Static Provisioning Server', 'Server Address', 'Apply, then Reboot'], snom: ['Advanced, Update', 'Setting URL', 'Apply, then Reboot'], poly: ['Settings, Provisioning Server', 'Server Address (choose HTTPS)', 'Save, then Restart Phone'],
};

/** The phones on the desks: who sits there, whether they are connected, and how they get their settings. */
@Component({
  selector: 'sy-desk-phones', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Desk phones</h1><p>The phones on your desks. They read their settings from here, so nobody types on a phone.</p></div></div>
    <sy-table res="desk_phones">@if (edit) { <ng-container ngProjectAs="[tools]"><button class="btn" (click)="many.set({ text: '', brand: '', shared: false, keyset_id: null })"><sy-icon name="upload" [size]="16" />Add many</button></ng-container> }
      <ng-template #actions let-r><span class="st">@if (r['refused_at']) { <span class="tag bad">Refused</span> }@if (!r['enabled']) { <span class="tag">Off</span> } @else { <span class="tag" [class.free]="r['online']" [class.bad]="!r['online'] && r['fetched_at']">{{ r['online'] ? 'Connected' : r['fetched_at'] || r['brand'] === 'other' ? 'Not connected' : 'Waits for setup' }}</span> }@if (edit) { <button class="btn small" (click)="show(r)">Setup</button> }</span></ng-template></sy-table>
    @if (one(); as r) { <sy-drawer [title]="r['name']" [width]="640" (close)="one.set(null)"><div class="stack">
      @if (r['refused_at']) { <div class="note bad"><b>This phone was refused {{ r['refused_at'] | ago }}.</b><p>It asked for its settings from {{ r['refused_ip'] }}, and we only answer the address it used first{{ r['fetched_ip'] ? ' (' + r['fetched_ip'] + ')' : '' }}. If you moved the phone or have a new internet line, allow it for one day.</p><button class="btn small" (click)="act('allow', 'The phone may read its settings for one day.')">Allow for one day</button></div> }
      <dl><dt>Now</dt><dd>{{ r['online'] ? 'Connected' : 'Not connected' }}</dd>@if (r['extension_id_label']) { <dt>{{ r['shared'] ? 'Signed in' : 'Belongs to' }}</dt><dd>{{ r['extension_id_label'] }}{{ r['signed_at'] ? ', since ' + when(r['signed_at']) : '' }}</dd> }@if (r['brand'] !== 'other') { <dt>Settings</dt><dd>{{ r['fetched_at'] ? 'Read ' + when(r['fetched_at']) + ' from ' + r['fetched_ip'] : 'Not read yet' }}{{ r['open'] && !r['fetched_at'] ? '. It may ask from any address during the first day.' : '' }}</dd> }@if (r['fetched_agent']) { <dt>Phone</dt><dd>{{ r['fetched_agent'] }}</dd> }</dl>
      @if (r['shared']) { <div class="row wrap">@if (r['extension_id']) { <button class="btn" (click)="act('sign-out', 'Signed out.')">Sign out</button> } @else { <sy-pick ref="extensions" placeholder="Sign somebody in here" class="grow" [(value)]="who" /><button class="btn" [disabled]="!who()" (click)="act('sign-in', 'Signed in.', { extension_id: who() })">Sign in</button> }</div> }
      @if (s(); as s) {
        @if (s['url']) { <h3>Let the phone read its settings</h3>
          @if (s['local']) { <p class="note warn">Phones cannot reach this address, because the platform runs under a local name. Set the public address first.</p> }
          <ol><li>Connect the phone to your network. Its display shows its IP address in the menu under Status.</li><li>Open that address in a browser and go to <b>{{ where()[0] }}</b>.</li><li>Enter this address at <b>{{ where()[1] }}</b>:<div class="copy"><code>{{ s['url'] }}</code><button class="btn small" (click)="ui.copy(s['url'])">Copy</button></div></li><li>Press <b>{{ where()[2] }}</b>. The phone starts again and shows its name.</li></ol>
          <p class="help">For many phones: enter the same address once in your router as DHCP option 66. Then every new phone finds it by itself.</p>
          <details><summary>The settings file ({{ s['file'] }})</summary><pre>{{ s['text'] }}</pre></details> }
        <details [attr.open]="s['url'] ? null : ''"><summary>Enter it by hand, or use an app</summary><dl class="hand">@for (x of hand(); track x[0]) { <dt>{{ x[0] }}</dt><dd><code>{{ x[0] === 'Password' && !seen() ? '••••••••••••' : x[1] }}</code>@if (x[0] === 'Password') { <button class="btn small quiet" (click)="seen.set(!seen())">{{ seen() ? 'Hide' : 'Show' }}</button> }<button class="btn small quiet" (click)="ui.copy(x[1])">Copy</button></dd> }</dl></details>
      } @else { <div class="skeleton" style="height:180px"></div> }</div>
      <ng-container foot><button class="btn" [disabled]="!r['online']" (click)="act('reload', 'The phone reads its settings again.')">Read settings again</button><button class="btn" [disabled]="!r['online']" (click)="restart(r)">Restart phone</button></ng-container></sy-drawer> }
    @if (many(); as m) { <sy-drawer title="Add many phones" [width]="560" (close)="many.set(null)">@if (res(); as x) { <p class="note">{{ x['added'] }} {{ x['added'] === 1 ? 'phone' : 'phones' }} added.</p>@if (x['wrong'].length) { <h3 class="gap">These lines were not added</h3><div class="grid-table"><table><thead><tr><th>Line</th><th>Text</th><th>Why</th></tr></thead><tbody>@for (w of x['wrong']; track w['line']) { <tr><td class="num">{{ w['line'] }}</td><td>{{ w['text'] }}</td><td>{{ w['why'] }}</td></tr> }</tbody></table></div> } }
      @else { <form id="mp" class="stack" (ngSubmit)="add()"><label class="field"><span>One phone on each line</span><textarea class="in mono" rows="9" name="t" [(ngModel)]="m['text']" placeholder="805EC0123456, Front desk, 101&#10;C0:74:AD:11:22:33, Meeting room" required></textarea></label><p class="help">Hardware address, name and extension, with commas between them. You can paste three columns from a spreadsheet. The name and the extension may be missing.</p>
        <label class="field"><span>Maker, when the address does not tell</span><select class="in" name="b" [(ngModel)]="m['brand']"><option value="">Leave these lines out</option>@for (b of makers; track b[0]) { @if (b[0] !== 'other') { <option [value]="b[0]">{{ b[1] }}</option> } }</select></label>
        <div><label class="label" for="ks">Keys</label><sy-pick id="ks" ref="phone_keysets" placeholder="The normal keys" [(value)]="m['keyset_id']" /></div><label class="row"><input type="checkbox" name="s" [(ngModel)]="m['shared']"><span>These are shared desks. People sign in there with a code.</span></label></form> }
      <ng-container foot>@if (res()) { <button class="btn main" (click)="many.set(null); res.set(null)">Done</button> } @else { <button class="btn main" form="mp" [disabled]="busy() || !m['text'].trim()">Add phones</button> }</ng-container></sy-drawer> }</div>`,
  styles: `.st{display:inline-flex;gap:7px;align-items:center}dl{display:grid;grid-template-columns:auto 1fr;gap:6px 18px;font-size:14px}dt{color:var(--ink-3)}dd{overflow-wrap:anywhere}h3{font-size:15px;margin-top:6px}.gap{margin:16px 0 8px}ol{display:grid;gap:10px;padding-left:20px;list-style:decimal;font-size:14px}ol .copy{margin-top:7px}details{border:1px solid var(--line);border-radius:10px;background:var(--surface)}summary{padding:11px 14px;cursor:pointer;font-weight:560;font-size:14px}pre{margin:0;padding:12px 14px;border-top:1px solid var(--line);font-size:12px;max-height:340px;overflow:auto}.hand{padding:4px 14px 12px;align-items:center}.hand dd{display:flex;gap:4px;align-items:center}.hand code{margin-right:auto}.note p{margin:4px 0 10px}`,
})
export class DeskPhones {
  private api = inject(Api); ui = inject(Ui); private table = viewChild(Table); when = when; edit = this.api.can('telephony.edit'); makers = Object.entries(MAKER);
  one = signal<Row | null>(null); s = signal<Row | null>(null); seen = signal(false); who = signal<number | null>(null); many = signal<Row | null>(null); res = signal<Row | null>(null); busy = signal(false);
  where = computed(() => WHERE[this.s()?.['brand']] ?? ['', '', '']);
  hand = computed(() => { const s = this.s()!; return [['Server', s['server']], ['Port', String(s['port'])], ['Connection', String(s['transport']).toUpperCase()], ['User and account ID', s['user']], ['Password', s['password']]]; });
  constructor() { inject(Live).on('changed', (e) => e['res'] === 'desk_phones' && this.fresh(), inject(DestroyRef)); }
  show(r: Row) { this.one.set(r); this.s.set(null); this.seen.set(false); this.who.set(null); this.api.get(`/desk-phones/${r['id']}/setup`).then((s) => this.s.set(s)).catch(this.ui.err); }
  private fresh() { const r = this.one(); if (r) this.api.get('/r/desk_phones/' + r['id']).then((x) => this.one() && this.one.set(x)).catch(() => 0); }
  async act(a: string, ok: string, b: Row = {}) { if (await this.ui.run(this.api.post(`/desk-phones/${this.one()!['id']}/${a}`, b).then(() => true), ok)) { this.fresh(); this.table()?.load(); this.who.set(null); } }
  async restart(r: Row) { if (await this.ui.confirm(`Restart ${r['name']}?`, 'The phone is off for about a minute. A call on it ends.', 'Restart')) this.act('restart', 'The phone starts again.'); }
  async add() { this.busy.set(true); const r = await this.ui.run(this.api.post('/desk-phones/bulk', this.many()!)); this.busy.set(false); if (r) { this.res.set(r); this.table()?.load(); } }
}

/** Sets of keys for many phones. */
@Component({
  selector: 'sy-phone-key-sets', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Phone keys</h1><p>What the keys next to the display do. A change reaches the phones by itself.</p></div></div><sy-table res="phone_keysets"><ng-template #actions let-r><span class="muted num">{{ r['count'] }} {{ r['count'] === 1 ? 'key' : 'keys' }}, on {{ r['phones'] }} {{ r['phones'] === 1 ? 'phone' : 'phones' }}</span></ng-template></sy-table></div>`,
})
export class PhoneKeySets {}

/** What is the same for all desk phones of the company. */
@Component({
  selector: 'sy-phone-setup', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Desk phone settings</h1><p>The same for all desk phones of your company. The phones read a change at once.</p></div></div>
    @if (d(); as d) { <form class="two" (ngSubmit)="save()">
      <section class="panel"><header><h2>Shared desks</h2></header><div class="pad stack"><label class="field"><span>While nobody is signed in</span><select class="in" name="nb" [(ngModel)]="d['nobody']"><option value="inside">Colleagues can be called</option><option value="none">No calls at all</option></select></label>
        <div><label class="label" for="alw">Numbers that always work</label><sy-words id="alw" [(value)]="d['always_numbers']" placeholder="For example 1122" /><p class="help">Also when nobody is signed in: emergency services, the reception.</p></div>
        <label class="field"><span>Sign everybody out at</span><input class="in t" type="time" name="so" [(ngModel)]="d['sign_out_at']"></label><p class="help">Every day at this time, so nobody’s calls ring at an empty desk. Empty: never.</p></div></section>
      <section class="panel"><header><h2>On the phones</h2></header><div class="pad stack"><label class="row"><input type="checkbox" name="bk" [(ngModel)]="d['book']"><span>Colleagues and phone book in the menu of the phone</span></label>
        <label class="field"><span>Password for the web page of the phones</span><input class="in" type="password" name="ap" autocomplete="new-password" [placeholder]="d['admin_set'] ? 'Saved. Type to replace it.' : 'The one of the maker'" [(ngModel)]="pw"></label><p class="help">Set one. The passwords of the makers are known to everybody.</p>
        <label class="field"><span>Time server</span><input class="in" name="ntp" [(ngModel)]="d['ntp']"></label></div></section>
      <section class="panel"><header><h2>Connection</h2></header><div class="pad stack"><label class="field"><span>Server that the phones call</span><input class="in" name="sv" [(ngModel)]="d['server']" [placeholder]="d['normal_server']"></label><p class="help">Empty: {{ d['normal_server'] }}. Change it only if your phones reach us by another name or port.</p>
        <label class="field"><span>Connection</span><select class="in" name="tr" [(ngModel)]="d['transport']"><option value="udp">UDP, works almost everywhere</option><option value="tcp">TCP, when calls break off behind your router</option></select></label></div></section>
      <section class="panel"><header><h2>Address for the settings</h2></header><div class="pad stack"><p class="muted">Every phone of your company reads its settings here. Enter it in the phone, or once in your router as DHCP option 66.</p><div class="copy"><code>{{ d['url'] }}</code><button type="button" class="btn small" (click)="ui.copy(d['url'])">Copy</button></div><p class="help">Does somebody know the address who should not? Make a new one. Your connected phones move to it by themselves within 30 days.</p><div><button type="button" class="btn" (click)="renew()">Make a new address</button></div></div></section>
      @if (error()) { <p class="note bad full">{{ error() }}</p> }<div class="full"><button class="btn main" [disabled]="busy()">Save</button></div></form> } @else { <div class="skeleton" style="height:380px"></div> }</div>`,
  styles: `.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:16px}.full{grid-column:1/-1}.t{width:130px}form .stack>.help{margin-top:-6px}`,
})
export class PhoneSetup {
  private api = inject(Api); ui = inject(Ui); d = signal<Row | null>(null); pw = ''; error = signal(''); busy = signal(false);
  constructor() { this.api.get('/desk-setup').then((d) => this.d.set(d)).catch(this.ui.err); }
  async save(more: Row = {}, ok = 'Saved.') {
    const d = this.d()!; this.busy.set(true); this.error.set('');
    try { this.d.set(await this.api.put('/desk-setup', { server: d['server'], transport: d['transport'], ntp: d['ntp'], nobody: d['nobody'], admin_password: this.pw, book: d['book'], sign_out_at: d['sign_out_at'] ?? '', always_numbers: d['always_numbers'], ...more })); this.pw = ''; this.ui.say(ok); } catch (e) { if (e instanceof ApiError) this.error.set(e.message); else this.ui.err(e); }
    this.busy.set(false);
  }
  async renew() { if (await this.ui.confirm('Make a new address?', 'New phones, and a DHCP option in your router, need the new address. Phones that are connected now move to it by themselves.', 'Make a new address', false)) this.save({ new_url: true }, 'This is the new address.'); }
}

/** Speak to many phones at once. */
@Component({
  selector: 'sy-paging', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Paging</h1><p>Speak through the loudspeakers of many phones at once. From a phone, dial *75 and the number of the group.</p></div></div>
    <sy-table res="page_groups"><ng-template #actions let-r>@if (r['number']) { <code class="cd">*75{{ r['number'] }}</code> }<button class="btn small" [disabled]="!r['enabled']" (click)="open(r)"><sy-icon name="speaker" [size]="14" />Speak</button></ng-template></sy-table>
    @if (g(); as g) { <sy-drawer [title]="'Speak to ' + g['name']" [mid]="true" [width]="500" (close)="g_.set(null)"><form id="pg" class="stack" (ngSubmit)="say()"><p class="muted">The phones of this group play it at once. People on a call are left in peace.</p>
      @if (!audio()) { <label class="field"><span>What the phones say</span><textarea class="in" rows="4" name="t" maxlength="1000" placeholder="The shop closes in ten minutes." [ngModel]="text()" (ngModelChange)="text.set($event)"></textarea></label><label class="field"><span>Language</span><select class="in" name="l" [(ngModel)]="lang">@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></label> }
      @if (!text()) { <div><label class="label" for="pa">Or play a recording</label><sy-pick id="pa" ref="audio_files" [(value)]="audio" /></div> }</form><ng-container foot><button class="btn" (click)="g_.set(null)">Cancel</button><button class="btn main" form="pg" [disabled]="busy() || (!text().trim() && !audio())">Speak now</button></ng-container></sy-drawer> }</div>`,
  styles: '.cd{margin-right:12px;color:var(--ink-2)}',
})
export class Paging {
  private api = inject(Api); private ui = inject(Ui); g_ = signal<Row | null>(null); g = this.g_.asReadonly(); text = signal(''); audio = signal<number | null>(null); lang = 'en'; langs = LANGS; busy = signal(false);
  open(r: Row) { this.text.set(''); this.audio.set(null); this.g_.set(r); }
  async say() { this.busy.set(true); if (await this.ui.run(this.api.post(`/page-groups/${this.g()!['id']}/say`, { text: this.text(), lang: this.lang, audio_id: this.audio() ?? 0 }).then(() => true), 'The phones speak now. You hear from us when they are done.')) this.g_.set(null); this.busy.set(false); }
}

/** When it is open, and the switch for today. */
@Component({
  selector: 'sy-opening-hours', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Opening hours</h1><p>When you are open, with holidays and special days. Call flows, numbers, tickets and WhatsApp calls use them.</p></div></div>
    <sy-table res="schedules" (changed)="load()"><ng-template #actions let-r>@let s = st()[r['id']]; @if (s) { <span class="st"><small>@if (s['forced']) { By hand{{ s['next'] ? ', until ' + when(s['next']) : ', until you change it' }} } @else if (s['day']) { {{ s['day'] }}{{ s['next'] ? (s['open'] ? ', closes ' : ', opens ') + when(s['next']) : '' }} } @else if (s['next']) { {{ s['open'] ? 'Closes ' : 'Opens ' }}{{ when(s['next']) }} }</small><span class="tag" [class.free]="s['open']" [class.bad]="!s['open']">{{ s['open'] ? 'Open' : 'Closed' }}</span>@if (may) { <button class="btn small" (click)="one.set(r); mins.set(-1)">{{ s['forced'] ? 'Change' : s['open'] ? 'Close now' : 'Open now' }}</button> }</span> }</ng-template></sy-table>
    @if (one(); as r) { @let s = st()[r['id']]; <sy-drawer [title]="r['name']" [mid]="true" [width]="460" (close)="one.set(null)"><div class="stack">@if (s['forced']) { <p class="note">Somebody {{ s['open'] ? 'opened' : 'closed' }} this by hand{{ s['next'] ? ', until ' + when(s['next']) : '' }}.</p> }
      <p class="muted">{{ s['open'] ? 'Close now, for example because the team is in a meeting. Callers hear what your call flow says when you are closed.' : 'Open now, although the plan says closed.' }}</p>
      <div><span class="label">For how long</span><div class="how">@for (m of how; track m[0]) { <label class="row"><input type="radio" name="how" [checked]="mins() === m[0]" (change)="mins.set(m[0])"><span>{{ m[1] }}</span></label> }</div></div>
      @if (r['code']) { <p class="help">From any phone: *71{{ r['code'] }} closes or opens until somebody dials it again.</p> }</div>
      <ng-container foot>@if (s['forced']) { <button class="btn" style="margin-right:auto" (click)="put('', 'The normal opening hours count again.')">Back to the plan</button> }<button class="btn main" (click)="put(s['open'] ? 'closed' : 'open', s['open'] ? 'Closed.' : 'Open.')">{{ s['open'] ? 'Close now' : 'Open now' }}</button></ng-container></sy-drawer> }</div>`,
  styles: '.st{display:inline-flex;gap:9px;align-items:center}.st small{color:var(--ink-3)}.how{display:grid;gap:9px}',
})
export class OpeningHours {
  private api = inject(Api); private ui = inject(Ui); when = when; st = signal<Record<number, Row>>({}); one = signal<Row | null>(null); mins = signal(-1); may = this.api.can('telephony.edit') || this.api.can('settings.edit') || this.api.can('floor.control');
  how: [number, string][] = [[60, 'One hour'], [240, 'Four hours'], [-1, 'Until the end of the day'], [0, 'Until somebody changes it']];
  constructor() { this.load(); const ref = inject(DestroyRef), t = setInterval(() => this.load(), 60000); ref.onDestroy(() => clearInterval(t)); inject(Live).on('changed', (e) => e['res'] === 'schedules' && this.load(), ref); }
  load() { this.api.get('/schedules/now').then((l: Row[]) => this.st.set(Object.fromEntries(l.map((x) => [x['id'], x])))).catch(this.ui.err); }
  async put(state: string, ok: string) { if (await this.ui.run(this.api.post(`/schedules/${this.one()!['id']}/now`, { state, minutes: state ? this.mins() : 0 }).then(() => true), ok)) { this.one.set(null); this.load(); } }
}

/** Everything that can be dialed. */
@Component({
  selector: 'sy-dial-codes', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Dial codes</h1><p>Short codes for every phone, in the browser and on the desk.</p></div><button class="btn" (click)="print()"><sy-icon name="file" [size]="16" />Print</button></div>
    @if (l(); as l) { <div class="cards">@for (g of groups(); track g[0]) { <section class="panel"><header><h2>{{ g[0] }}</h2></header><dl>@for (c of g[1]; track c['code']) { <div><dt>{{ c['code'] }}</dt><dd>{{ c['what'] }}</dd></div> }</dl></section> }</div> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.cards{columns:380px;column-gap:16px}section{break-inside:avoid;margin-bottom:16px}dl>div{display:grid;grid-template-columns:150px 1fr;gap:14px;padding:10px 16px;border-top:1px solid var(--line);font-size:14px}dl>div:first-child{border-top:0}dt{font-weight:620;font-variant-numeric:tabular-nums}dd{color:var(--ink-2)}@media(max-width:480px){dl>div{grid-template-columns:118px 1fr}}`,
})
export class DialCodes { print = () => window.print(); l = signal<Row[] | null>(null); groups = computed(() => { const m = new Map<string, Row[]>(); for (const c of this.l() ?? []) m.set(c['group'], [...(m.get(c['group']) ?? []), c]); return [...m]; }); constructor() { inject(Api).get('/dial-codes').then((l) => this.l.set(l)).catch(inject(Ui).err); } }

const UNITS: [number, string][] = [[1e9, 'GB'], [1e6, 'MB'], [1e3, 'KB']];
export function bytes(n: number): string { const u = UNITS.find((x) => n >= x[0]) ?? UNITS[2], v = n / u[0]; return `${v >= 100 || !v ? Math.round(v) : v.toFixed(1)} ${u[1]}`; }

/** How much space recordings take, and when they are deleted. */
@Component({
  selector: 'sy-storage', imports: [...KIT, Chart], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Recording storage</h1><p>How much space recordings take, and how long they stay. A recording that somebody marked to keep is never deleted.</p></div></div>
    @if (d(); as d) { @let n = d['now'];
      <div class="kpis"><div><b class="num">{{ bytes(n['bytes']) }}</b><small>used</small></div><div><b class="num">{{ n['files'] | money }}</b><small>recordings, {{ hours(n['seconds']) }}</small></div><div><b class="num">{{ n['kept'] | money }}</b><small>marked to keep</small></div><div><b class="num">{{ n['going'] | money }}</b><small>deleted within a week</small></div></div>
      <section class="panel"><header><h2>New recordings each month, in {{ unit() }}</h2>@if (n['oldest']) { <span class="faint">The oldest is from {{ n['oldest'] | day }}</span> }</header><div class="pad">@if (months().length) { <sy-chart [rows]="months()" [series]="series" x="month" [height]="200" label="Space of new recordings for each month" /> } @else { <p class="muted">Nothing is recorded yet.</p> }</div></section>
      <form class="panel" (ngSubmit)="save()"><header><h2>How long they stay</h2></header><div class="pad stack">
        @if (d['plan_days']) { <p class="note">Your plan keeps recordings for {{ d['plan_days'] }} days at most.</p> }
        <div class="rules"><label class="field"><span>Calls</span><span class="row"><input class="in n" type="number" min="0" max="3650" name="c" [disabled]="!edit" [(ngModel)]="n['calls_days']"><span>days</span></span></label><label class="field"><span>Voicemail</span><span class="row"><input class="in n" type="number" min="0" max="3650" name="v" [disabled]="!edit" [(ngModel)]="n['voicemail_days']"><span>days</span></span></label></div><p class="help">0: for ever. Old recordings are deleted at night.</p></div>
        @if (d['queues'].length) { <div class="grid-table"><table><thead><tr><th>Queue</th><th class="r">Recordings</th><th class="r">Space</th><th>Days for this queue</th></tr></thead><tbody>@for (q of d['queues']; track q['id']) { <tr><td>{{ q['name'] }}</td><td class="r num">{{ q['files'] | money }}</td><td class="r num">{{ bytes(q['bytes']) }}</td><td><input class="in n" type="number" min="0" max="3650" placeholder="As above" [attr.aria-label]="'Days for ' + q['name']" [name]="'q' + q['id']" [disabled]="!edit" [(ngModel)]="q['keep_days']"></td></tr> }</tbody></table></div> }
        @if (edit) { <footer><button class="btn main" [disabled]="busy()">Save</button></footer> }</form> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.kpis{margin-bottom:16px}section,form{margin-bottom:16px;display:block}.n{width:120px}.rules{display:flex;gap:32px;flex-wrap:wrap}footer{padding:14px 16px;border-top:1px solid var(--line)}header .faint{margin-left:auto}`,
})
export class Storage {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); busy = signal(false); edit = this.api.can('settings.edit'); bytes = bytes;
  series: Series[] = [{ key: 'calls', label: 'Calls', color: 'var(--s1)' }, { key: 'voicemail', label: 'Voicemail', color: 'var(--s2)' }];
  private by = computed(() => { const most = Math.max(0, ...(this.d()?.['months'] ?? []).map((m: Row) => m['calls'] + m['voicemail'])); return UNITS.find((u) => most >= u[0]) ?? UNITS[2]; });
  unit = computed(() => this.by()[1]); months = computed<Row[]>(() => (this.d()?.['months'] ?? []).map((m: Row) => ({ month: m['month'], calls: +(m['calls'] / this.by()[0]).toFixed(1), voicemail: +(m['voicemail'] / this.by()[0]).toFixed(1) })));
  hours = (s: number) => (s < 120 ? `${Math.round(s)} seconds` : s < 7200 ? `${Math.round(s / 60)} minutes` : `${Math.round(s / 3600)} hours`);
  constructor() { this.api.get('/storage').then((d) => this.d.set(d)).catch(this.ui.err); }
  async save() {
    const d = this.d()!, n = d['now'], c = +n['calls_days'] || 0, v = +n['voicemail_days'] || 0, days = (x: any) => (x === null || x === '' || x === undefined ? null : +x);
    const some = c || v || d['queues'].some((q: Row) => days(q['keep_days']));
    if (some && !(await this.ui.confirm('Delete old recordings from now on?', 'What is older than your rules is deleted tonight and cannot be brought back. Marked recordings stay.', 'Use these rules'))) return;
    this.busy.set(true); const r = await this.ui.run(this.api.put('/storage', { calls_days: c, voicemail_days: v, queues: Object.fromEntries(d['queues'].map((q: Row) => [q['id'], days(q['keep_days'])])) }), 'Saved.'); if (r) this.d.set(r); this.busy.set(false);
  }
}

/** What callers hear when somebody does not answer, and the code for shared phones. */
@Component({
  selector: 'sy-my-greeting', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}My greeting</h1><p>What callers hear when you do not answer, and your code for shared phones.</p></div></div>
    @if (none()) { <div class="panel empty"><h3>You have no extension</h3><p>{{ none() }}</p></div> } @else if (d(); as d) { <div class="two">
      <section class="panel"><header><h2>Greeting</h2></header><div class="pad stack">
        <label class="row"><input type="checkbox" [checked]="d['voicemail']" #vm (change)="put({ voicemail: vm.checked })"><span>Callers can leave a message for extension {{ d['number'] }}</span></label>
        @if (d['greeting_audio_id']) { <div><span class="label">Your recording</span><sy-player [path]="'/audio/' + d['greeting_audio_id'] + '/play'" [seconds]="d['audio_seconds']" /><button class="btn small quiet danger" (click)="put({ greeting_audio_id: 0 }, 'Your recording is no longer used.')">Use text instead</button></div> }
        @else { <form class="stack" (ngSubmit)="text()"><label class="field"><span>Text that we read out</span><textarea class="in" rows="4" name="t" maxlength="1000" placeholder="Empty: the normal text" [(ngModel)]="d['greeting_text']"></textarea></label><label class="field"><span>Language</span><select class="in" name="l" [(ngModel)]="d['greeting_lang']"><option value="">As the company</option>@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></label><div><button class="btn main">Save text</button></div></form> }
        <div><span class="label">{{ d['greeting_audio_id'] ? 'A new recording' : 'Or speak it yourself' }}</span><sy-recorder (made)="up($event)" /><p class="help">Or dial *98 on your phone and speak after the tone.</p></div></div></section>
      <div class="col"><section class="panel"><header><h2>Messages</h2></header><form class="pad stack" (ngSubmit)="more()"><label class="field"><span>This greeting until</span><input class="in w" type="datetime-local" name="u" [(ngModel)]="until"></label><p class="help">Then the normal text comes back, after your holiday for example. Empty: always.</p>
        <label class="field"><span>Longest message</span><select class="in w" name="s" [(ngModel)]="d['message_seconds']">@for (m of long; track m[0]) { <option [ngValue]="m[0]">{{ m[1] }}</option> }@if (odd()) { <option [ngValue]="d['message_seconds']">{{ d['message_seconds'] }} seconds</option> }</select></label><div><button class="btn main">Save</button></div></form></section>
      <section class="panel"><header><h2>Desk phones</h2></header><div class="pad stack"><label class="row"><input type="checkbox" [checked]="d['intercom']" #ic (change)="put({ intercom: ic.checked })"><span>Colleagues may speak to me without ringing (*74{{ d['number'] }})</span></label>
        <form class="stack" (ngSubmit)="code()"><label class="field"><span>Code for shared phones and for messages from another phone</span><span class="row"><input class="in w" type="password" inputmode="numeric" autocomplete="new-password" name="p" [placeholder]="d['pin'] ? 'Saved. Type to replace it.' : '4 to 10 digits'" [(ngModel)]="pin"><button class="btn" [disabled]="!pin">Save code</button></span></label><p class="help">At a shared phone, dial *77, then your extension {{ d['number'] }} and this code. *76 signs you out.</p></form></div></section></div></div> } @else { <div class="skeleton" style="height:360px"></div> }</div>`,
  styles: '.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(400px,100%),1fr));gap:16px;align-items:start}.col{display:grid;gap:16px}.w{width:250px}.field .help{margin-top:4px}',
})
export class MyGreeting {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); none = signal(''); until = ''; pin = ''; langs = LANGS; long: [number, string][] = [[0, 'No messages, only the greeting'], [30, '30 seconds'], [60, '1 minute'], [180, '3 minutes'], [300, '5 minutes'], [600, '10 minutes']];
  odd = computed(() => !this.long.some((m) => m[0] === this.d()?.['message_seconds']));
  constructor() { this.api.get('/my-greeting').then((d) => this.take(d)).catch(this.ui.err); }
  private take(d: Row) { if (d['none']) { this.none.set(d['none']); return; } this.d.set(d); this.until = d['greeting_until'] ? toLocal(d['greeting_until']) : ''; }
  async put(b: Row, ok = 'Saved.') { const r = await this.ui.run(this.api.put('/my-greeting', b), ok); if (r) this.take(r); return !!r; }
  text() { const d = this.d()!; this.put({ greeting_text: d['greeting_text'], greeting_lang: d['greeting_lang'] }, 'Callers hear this text now.'); }
  more() { this.put({ greeting_until: this.until ? fromLocal(this.until) : '', message_seconds: this.d()!['message_seconds'] }); }
  async code() { if (await this.put({ pin: this.pin }, 'Your code is saved.')) this.pin = ''; }
  async up(f: File) { const b = new FormData(); b.set('file', f); const r = await this.ui.run(this.api.post('/my-greeting/audio', b), 'Callers hear your recording now.'); if (r) this.take(r); }
}

/** Phones that no one owns. Sit down, and your calls ring there. */
@Component({
  selector: 'sy-shared-desks', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `${HEAD}Shared desks</h1><p>Sit down at a free phone and your calls ring there. On the phone itself: *77 to sign in, *76 to sign out.</p></div></div>
    @if (d(); as d) { @if (d['me'] && !d['me']['pin']) { <p class="note" style="margin-bottom:14px">You have no code yet, so you can only sign in from this page. Choose one on <a routerLink="/my-greeting">My greeting</a>.</p> }
      <div class="cards">@for (x of d['desks']; track x['id']) { @let mine = x['extension_id'] && x['extension_id'] === d['me']?.['id']; <article class="panel pad" [class.mine]="mine"><div class="row"><span class="face" [class.no]="!x['person']">@if (x['person']) { {{ initials(x['person']) }} } @else { <sy-icon name="phone" [size]="16" /> }</span><div class="grow"><b class="cut">{{ x['name'] }}</b><small>{{ mine ? 'You sit here' : x['person'] ? x['person'] + ', ' + x['number'] : 'Free' }}{{ x['person'] && x['signed_at'] ? ', since ' + when(x['signed_at']) : '' }}</small></div>@if (!x['online']) { <span class="tag bad">Not connected</span> }</div>
        <div class="row">@if (x['person']) { @if (mine || lead) { <button class="btn small" (click)="act(x, 'leave', mine ? 'You are signed out here.' : x['person'] + ' is signed out here.')">Sign out</button> } } @else { @if (d['me']) { <button class="btn small main" (click)="act(x, 'sit', 'Your calls ring at ' + x['name'] + ' now.')">Sit here</button> }@if (lead && api.has('extensions')) { <button class="btn small" (click)="who.set(null); seat.set(x)">Someone else</button> } }</div></article> } @empty { <div class="panel empty wide"><h3>No shared desks</h3><p>An administrator can mark a desk phone as shared on the page Desk phones.</p></div> }</div> } @else { <div class="skeleton" style="height:240px"></div> }
    @if (seat(); as x) { <sy-drawer [title]="'Who sits at ' + x['name'] + '?'" [mid]="true" [width]="420" (close)="seat.set(null)"><sy-pick ref="extensions" placeholder="Name or extension" [(value)]="who" /><div style="height:150px"></div><ng-container foot><button class="btn main" [disabled]="!who()" (click)="act(x, 'sit', 'Signed in.', who()!)">Sign in</button></ng-container></sy-drawer> }</div>`,
  styles: '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}.wide{grid-column:1/-1}article{display:grid;gap:14px}article b{display:block;font-weight:600}small{color:var(--ink-3)}.mine{border-color:var(--accent)}.no{background:var(--sunk);color:var(--ink-3)}',
})
export class SharedDesks {
  api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); seat = signal<Row | null>(null); who = signal<number | null>(null); lead = this.api.can('floor.control'); initials = initials; when = when;
  constructor() { this.load(); inject(Live).on('changed', (e) => e['res'] === 'desk_phones' && this.load(), inject(DestroyRef)); }
  load() { this.api.get('/shared-desks').then((d) => this.d.set(d)).catch(this.ui.err); }
  async act(x: Row, a: string, ok: string, ext = 0) { if (await this.ui.run(this.api.post(`/shared-desks/${x['id']}/${a}`, ext ? { extension_id: ext } : {}).then(() => true), ok)) { this.seat.set(null); this.load(); } }
}
