import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT, Table } from '../kit';

const NET: Row = { google: { name: 'Google', ads: 'Google Ads', from: 'Search, YouTube and Discover' }, linkedin: { name: 'LinkedIn', ads: 'LinkedIn', from: 'Ads and lead gen forms' }, tiktok: { name: 'TikTok', ads: 'TikTok', from: 'Ads and instant forms' } };
const APP: Row = { google: ['Google', 'Results of ads, YouTube, Google Business and its reviews'], linkedin: ['LinkedIn, for ads', 'Results of ads'], linkedin_pages: ['LinkedIn, for pages', 'Posts on company pages'], tiktok: ['TikTok', 'Posts'] };
const STEPS: Row = {
  google: ['In Google Cloud, make a project and switch on the “Data Manager API”.', 'To post videos on YouTube, switch on the “YouTube Data API v3”. For Google Business, first ask Google for access to its Business Profile APIs, then switch them on.', 'Fill in the consent screen and add the scopes that you need: auth/datamanager for results, auth/youtube.upload and auth/youtube.readonly for YouTube, auth/business.manage for Google Business. Publish it. Google looks at the app before people outside your company can use it.', 'Under Credentials, make an OAuth client of the type “Web application”. Enter the address below as the redirect address.', 'Copy the client ID and the client secret to here.'],
  linkedin_pages: ['On the developer page of LinkedIn, make another app for your company page. LinkedIn gives the right to post only to an app that has no other product.', 'Under Products, ask for the Community Management API. LinkedIn looks at the app, which can take some weeks.', 'Under Auth, enter the address below as the redirect address.', 'Copy the client ID and the client secret to here.'],
  tiktok: ['On the developer page of TikTok, make an app and add “Login Kit” and the “Content Posting API” with direct posting.', 'Enter the address below as the redirect address, and ask for the scopes user.info.basic and video.publish.', 'For posts with pictures, confirm the address of this server under “URL properties”.', 'Let TikTok check the app. Until it is approved, posts can be seen by yourself only. TikTok approves apps for many different customers, not tools that a company makes for its own accounts.', 'Copy the client key and the client secret to here.'],
  linkedin: ['On the developer page of LinkedIn, make an app for your company page.', 'Under Products, ask for the Conversions API.', 'Under Auth, enter the address below as the redirect address.', 'Copy the client ID and the client secret to here.'],
};

/** An app at Google or LinkedIn: that of the platform for everybody, or the own one of a company. */
@Component({
  selector: 'sy-netapp', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="stack"><ol>@for (t of steps(); track t) { <li>{{ t }}</li> }</ol>
    <div class="field"><span>Redirect address</span><div class="row"><input class="in grow" readonly aria-label="Redirect address" [value]="back()"><button type="button" class="btn" (click)="ui.copy(back())">Copy</button></div></div>
    <label class="field"><span>{{ row()['provider'] === 'tiktok' ? 'Client key' : 'Client ID' }}</span><input class="in" autocomplete="off" [ngModel]="client() ?? row()['client_id'] ?? ''" (ngModelChange)="client.set($event)"></label>
    <label class="field"><span>Client secret</span><input class="in" type="password" autocomplete="new-password" [placeholder]="row()['set'] ? 'Saved. Enter a new one to change it' : ''" [ngModel]="secret()" (ngModelChange)="secret.set($event)"></label>
    <div class="row"><button type="button" class="btn main" (click)="save()">Save the app</button>@if (row()['set']) { <button type="button" class="btn danger" (click)="drop()">Remove</button> }</div></div>`,
  styles: `ol{margin:0;padding-left:20px;display:grid;gap:7px;color:var(--ink-2)}.field .in{width:100%}`,
})
export class NetApp {
  private api = inject(Api); ui = inject(Ui); base = input.required<string>(); row = input.required<Row>(); back = input(''); done = input<() => void>(() => {});
  client = signal<string | null>(null); secret = signal(''); steps = computed(() => STEPS[this.row()['provider']] as string[]);
  async save() { const r = this.row(); if (await this.ui.run(this.api.put(`${this.base()}/${r['provider']}`, { client_id: this.client() ?? r['client_id'] ?? '', secret: this.secret() }).then(() => true), 'Saved.')) { this.client.set(null); this.secret.set(''); this.done()(); } }
  async drop() { const r = this.row(); if (await this.ui.confirm('Remove this app?', +r['logins'] ? `${r['logins']} sign-ins stop working at once.` : 'Nobody has signed in with it.', 'Remove')) { await this.ui.run(this.api.del(`${this.base()}/${r['provider']}`), 'Removed.'); this.done()(); } }
}

/** For the super admin: one app at each network, so that companies only press a button. */
@Component({
  selector: 'sy-netapps', imports: [...KIT, NetApp], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Network apps</h1><p>Google, LinkedIn and TikTok want every service to register an app. Do it once here, and your companies only press “Sign in”. A company can also use its own app.</p></div></div>
    @if (rows(); as l) { <div class="cards">@for (r of l; track r['provider']) { <article class="panel pad"><div class="row"><div class="grow"><h2>{{ app[r['provider']][0] }}</h2><small>{{ app[r['provider']][1] }}</small><small>{{ r['set'] ? (r['logins'] === 1 ? '1 sign-in uses it' : r['logins'] + ' sign-ins use it') : 'No app yet. Companies need their own one.' }}</small></div><span class="tag" [class.on]="r['set']">{{ r['set'] ? 'Ready' : 'Missing' }}</span></div><sy-netapp base="/platform/net-apps" [row]="r" [back]="back()" [done]="load" /></article> }</div>
      <p class="note" style="margin-top:16px">To send results, TikTok needs no app. Each company enters the access token of its own pixel.</p> } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:16px}article{display:grid;gap:16px;align-content:start}small{color:var(--ink-3);display:block}.tag.on{background:var(--accent-soft);color:var(--accent)}`,
})
export class NetApps {
  private api = inject(Api); private ui = inject(Ui); app = APP; rows = signal<Row[] | null>(null); back = signal('');
  load = () => { this.api.get('/platform/net-apps').then((r) => { this.rows.set(r.rows); this.back.set(r.back); }).catch(this.ui.err); };
  constructor() { this.load(); }
}

/** The page where somebody pressed “Sign in”, to go back to it if it fails. */
export const signedFrom = (page?: string) => { try { if (page) sessionStorage.setItem('signin', page); return sessionStorage.getItem('signin') || '/ad-results'; } catch { return page || '/ad-results'; } };

/** Where a person lands after the sign-in page of a network. */
@Component({
  selector: 'sy-signedin', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="panel empty">@if (bad(); as t) { <sy-icon name="alert" [size]="32" /><h3>It did not work</h3><p>{{ t }}</p><a class="btn main" [routerLink]="from">Back</a> } @else { <h3>One moment</h3><p>The sign-in is being finished.</p> }</div></div>`,
})
export class SignedIn {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); state = input(''); code = input(''); error = input(''); bad = signal(''); from = signedFrom();
  async ngOnInit() {
    if (this.state().startsWith('shop-')) { try { const r = await this.api.post('/shop-sign/finish', { state: this.state(), code: this.code(), error: this.error() }); this.ui.say('Signed in at Daraz.'); this.router.navigateByUrl(this.from === '/ad-results' ? r.to : this.from, { replaceUrl: true }); } catch (e: any) { this.bad.set(e?.message || 'Try it again.'); } return; }
    try { const r = await this.api.post('/net/signin/finish', { state: this.state(), code: this.code(), error: this.error() }); if (r.goal === 'search') { this.ui.say(`Signed in at Google. We found ${r.found} ${r.found === 1 ? 'website' : 'websites'}.`); this.router.navigate(['/search-setup'], { replaceUrl: true }); return; } if (r.goal !== 'sales') { this.ui.say(r.found > 5 ? `We found ${r.found}. Switch on those that you want to use.` : `Signed in at ${r.network}.`); this.router.navigate(['/channels'], { replaceUrl: true }); return; }
      this.ui.say(`Signed in at ${r.network}.`); this.router.navigate(['/ad-results'], { queryParams: { setup: r.ref }, replaceUrl: true }); }
    catch (e: any) { this.bad.set(e?.message || 'Try it again.'); }
  }
}

/** Tells Meta, Google, LinkedIn and TikTok which people from ads became customers. */
@Component({
  selector: 'sy-adresults', imports: [...KIT, NetApp], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Results for networks</h1><p>Tell the networks which people from your ads became good leads or bought something. Then they look for more people like them, and not just for clicks.</p></div>@if (net) { <button class="btn main" (click)="add.set(true)"><sy-icon name="plus" [size]="16" />Add a network</button> }</div>
    <div class="cards">@for (a of meta(); track a['id']) { <article class="panel pad"><div class="row"><sy-icon [name]="a['channel']" [size]="20" /><div class="grow"><h2>{{ a['name'] }}</h2><small>{{ a['channel'] === 'whatsapp' ? 'Chats that began with an ad' : 'Lead forms, and Messenger chats from ads' }}</small></div>@if (edit) { <button class="sw" role="switch" [attr.aria-checked]="!!a['results_since']" [attr.aria-label]="'Send results of ' + a['name']" (click)="flip(a)"><i></i></button> }</div>
        @if (a['results_since']) { <div class="nm"><div><b class="num">{{ a['sent'] | money }}</b><small>results sent in 30 days</small></div>@if (+a['amount']) { <div><b class="num">{{ a['amount'] | money: a['currency'] }}</b><small>in sales</small></div> }</div>@if (a['failed']) { <p class="note warn">{{ a['failed'] }} could not be sent.</p> }<small>Dataset {{ a['dataset_id'] }}. You see the events in Meta Events Manager under this number.</small> } @else { <small>Off. Nothing is sent.</small> }</article> }
      @for (n of nets(); track n['id']) { <article class="panel pad"><div class="row"><div class="grow"><h2>{{ n['name'] }}</h2><small>{{ kinds[n['kind']].from }}</small></div>@if (net && (n['sales_since'] || n['lead'] || n['sale'])) { <button class="sw" role="switch" [attr.aria-checked]="!!n['sales_since']" [attr.aria-label]="'Send results to ' + n['name']" (click)="flipNet(n)"><i></i></button> }</div>
        @if (n['sales_since']) { <div class="nm"><div><b class="num">{{ n['sent'] | money }}</b><small>results sent in 30 days</small></div>@if (+n['amount']) { <div><b class="num">{{ n['amount'] | money: n['currency'] }}</b><small>in sales</small></div> }@if (n['waiting']) { <div><b class="num">{{ n['waiting'] | money }}</b><small>on their way</small></div> }</div>
          @if (n['problem'] || (!n['login'] && n['kind'] !== 'tiktok')) { <div class="note bad row"><span class="grow">{{ n['problem'] || 'Nobody is signed in.' }} Results wait for up to a week.</span>@if (net) { <button class="btn small" (click)="signin(n)">Sign in</button> }</div> } @else if (soon(n['ends'])) { <div class="note warn row"><span class="grow">The sign-in ends {{ n['ends'] | when }}.</span>@if (net) { <button class="btn small" (click)="signin(n)">Sign in again</button> }</div> }
          @if (n['failed']) { <div class="note warn row"><span class="grow">{{ n['failed'] === 1 ? '1 result was' : n['failed'] + ' results were' }} not taken. The list below says why.</span>@if (net) { <button class="btn small" (click)="again(n)">Try again</button> }</div> }
          <small>{{ told(n) }}</small> } @else { <small>Off. Nothing is sent.</small> }
        @if (net) { <div><button class="btn small" (click)="open(n['id'])">{{ n['sales_since'] ? 'Change' : 'Set up' }}</button></div> }</article> }
      @if (nets() && meta() && !nets()!.length && !meta()!.length) { <div class="panel empty wide"><sy-icon name="send" [size]="32" /><h3>No network yet</h3><p>Add the network where you run ads: Google, LinkedIn or TikTok.</p></div> }</div>
    <p class="note" style="margin:16px 0">A network gets the result, the time, the amount and the number that it gave the click or the lead itself. Names and what people wrote are never sent. Email addresses and phone numbers go out only if you switch it on for a network, and only as a code that cannot be read back. People who did not come from its ads are never reported.</p>
    <sy-table res="ad_results" heading="Sent results" /></div>

    @if (add()) { <sy-drawer [mid]="true" [width]="560" title="Add a network" (close)="add.set(false)"><div class="stack"><div class="pick">@for (k of keys; track k) { <button type="button" (click)="make(k)"><b>{{ kinds[k].ads }}</b><small>{{ kinds[k].from }}</small></button> }</div>@if (metaOn) { <p class="muted">Facebook, Instagram and WhatsApp show up here by themselves once they are connected.</p> }</div></sy-drawer> }

    @if (f(); as f) { @let s = f['sales']; <sy-drawer [mid]="true" [width]="640" [title]="'Results for ' + f['name']" (close)="f_.set(null)"><div class="stack">
      @if (f['kind'] === 'tiktok') { <section><h3>Your pixel</h3><p class="muted">In TikTok Ads Manager, open Tools, Events, and your web pixel. Its settings show the ID and make an access token.</p>
        <div class="two"><label class="field"><span>Pixel ID</span><input class="in" [ngModel]="s.pixel ?? ''" (ngModelChange)="put('pixel', $event)"></label><label class="field"><span>Access token</span><input class="in" type="password" autocomplete="new-password" [placeholder]="f['key'] ? 'Saved. Enter a new one to change it' : ''" [ngModel]="f['newkey'] ?? ''" (ngModelChange)="set('newkey', $event)"></label></div>
        <label class="field"><span>CRM event set, if you have one</span><input class="in half" [ngModel]="s.set ?? ''" (ngModelChange)="put('set', $event)"><small class="help">Needed only to report leads from forms inside TikTok.</small></label></section> }
      @else { <section><h3>Sign in</h3>
          @if (f['login']; as l) { <div class="who"><div class="grow"><b>{{ l.name }}</b><small [class.err]="l.problem">{{ l.problem || (l.ends ? 'Works until ' + day(l.ends) + '. We tell you a week before.' : 'Works until you take it back.') }}</small></div><button type="button" class="btn small" (click)="signin(f)">Sign in again</button><button type="button" class="btn small quiet" (click)="signout(f)">Sign out</button></div> }
          @else if (f['app']) { <p class="muted">Use the {{ kinds[f['kind']].name }} account that may manage your ads.</p><button type="button" class="btn main fit" (click)="signin(f)">Sign in with {{ kinds[f['kind']].name }}</button> }
          @else { <p class="note warn">There is no app for {{ kinds[f['kind']].name }} yet. Ask your provider to add one, or use your own.</p> }
          @if (!own()) { <button type="button" class="link fit" (click)="showOwn()">{{ f['own'] ? 'You use your own app. Change it' : 'Use your own app' }}</button> } @else if (ownRow(); as r) { <div class="box"><sy-netapp base="/net/apps" [row]="r" [back]="backTo()" [done]="ownDone" /></div> }</section>
        @if (f['login']) { <section><h3>Ad account</h3>@if (f['kind'] === 'google') { <div class="two"><label class="field"><span>Google Ads account</span><input class="in" placeholder="123-456-7890" [ngModel]="s.customer ?? ''" (ngModelChange)="put('customer', $event)"></label><label class="field"><span>Manager account, if you use one</span><input class="in" placeholder="123-456-7890" [ngModel]="s.manager ?? ''" (ngModelChange)="put('manager', $event)"></label></div> }
          @else { <label class="field"><span>Number of the ad account</span><div class="row"><input class="in half" [ngModel]="s.account ?? ''" (ngModelChange)="put('account', $event)"><button type="button" class="btn" (click)="loadGoals(f)">Load its goals</button></div></label> }</section> } }
      @if (f['kind'] === 'tiktok' || f['login']) { <section><h3>What is told</h3>
          @if (f['kind'] === 'google') { <p class="muted">In Google Ads, make a conversion goal that is imported from clicks. Open it: its number stands in the address of the page after “ctId=”.</p><div class="two"><label class="field"><span>Number of the goal for sales</span><input class="in" inputmode="numeric" [ngModel]="s.sale ?? ''" (ngModelChange)="put('sale', $event)"></label><label class="field"><span>Number of the goal for good leads</span><input class="in" inputmode="numeric" [ngModel]="s.lead ?? ''" (ngModelChange)="put('lead', $event)"></label></div> }
          @else { <div class="two">@for (k of ['sale', 'lead']; track k) { <div class="field"><span>{{ k === 'sale' ? 'Sales count as' : 'Good leads count as' }}</span><select class="in" [attr.aria-label]="k === 'sale' ? 'Sales count as' : 'Good leads count as'" [ngModel]="s[k] ?? ''" (ngModelChange)="put(k, $event)"><option value="">Not told</option>@for (g of choices(f, k); track g[0]) { <option [value]="g[0]">{{ g[1] }}</option> }</select>@if (f['kind'] === 'linkedin') { <button type="button" class="link fit" (click)="newGoal(f, k)">Make a new goal at LinkedIn</button> }</div> }</div> }
          <small class="help">A sale is a won deal, an order, or a purchase on your website. A good lead is a contact with the status “Qualified” or “Customer”.</small>
          <label class="field"><span>Tell a sale</span><select class="in half" [ngModel]="s.wait ?? 0" (ngModelChange)="put('wait', $event)"><option [ngValue]="0">At once</option><option [ngValue]="1">After 1 day</option><option [ngValue]="3">After 3 days</option><option [ngValue]="5">After 5 days</option></select><small class="help">Orders that are cancelled in the meantime are never told.</small></label></section>
        <section><h3>People</h3><div class="opt"><div class="grow"><b>Send the email address and the phone number too</b><small>As a code that cannot be read back. {{ kinds[f['kind']].name }} then finds more of the people, also those who switched phones. Your privacy policy must say so.</small></div><button type="button" class="sw" role="switch" aria-label="Send the email address and the phone number too" [attr.aria-checked]="!!s.people" (click)="put('people', !s.people)"><i></i></button></div>
          @if (f['kind'] === 'google') { <div class="opt"><div class="grow"><b>Our visitors agreed to ads</b><small>Google counts people from Europe only with this. Switch it on if your website asks them.</small></div><button type="button" class="sw" role="switch" aria-label="Our visitors agreed to ads" [attr.aria-checked]="!!s.agreed" (click)="put('agreed', !s.agreed)"><i></i></button></div> }</section>
        <section><h3>Try it</h3>@if (f['kind'] === 'tiktok') { <label class="field"><span>Test code</span><input class="in half" [ngModel]="f['code'] ?? ''" (ngModelChange)="set('code', $event)"><small class="help">TikTok shows it in the Events Manager under Test events.</small></label> }<button type="button" class="btn fit" (click)="test(f)">Save and test</button>@if (f['ok']) { <p class="note info">{{ f['ok'] }}</p> }</section> }
      </div>
      <ng-container foot>@if (f['kind'] === 'tiktok' || f['login']) { <button class="btn main" (click)="save(f, true)">{{ f['on'] ? 'Save' : 'Save and switch on' }}</button> }<button class="btn" (click)="f_.set(null)">Close</button></ng-container></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(360px,100%),1fr));gap:16px}.wide{grid-column:1/-1}article{display:grid;gap:12px;align-content:start}small{color:var(--ink-3);display:block}.nm{display:flex;gap:28px}.nm b{font-size:24px;font-weight:640;line-height:1.1}
    section{border-top:1px solid var(--line);padding-top:16px;display:grid;gap:12px}section:first-child{border:0;padding:0}h3{font-size:14px;margin:0}section p{margin:0}.field .in{width:100%}.field .half{width:min(280px,100%)}.fit{justify-self:start}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}.two .field{align-content:start}@media(max-width:600px){.two{grid-template-columns:1fr}}
    .who,.opt{display:flex;gap:12px;align-items:center}.who{padding:12px 14px;border:1px solid var(--edge);border-radius:10px;flex-wrap:wrap}.opt{align-items:flex-start}.box{border:1px solid var(--line);border-radius:10px;padding:16px;background:var(--sunk)}.link{background:none;border:0;padding:0;color:var(--accent);cursor:pointer;font:inherit;font-size:13.5px}
    .pick{display:grid;gap:10px}.pick button{text-align:left;padding:14px;border:1px solid var(--edge);border-radius:10px;background:var(--surface);display:grid;gap:3px;cursor:pointer}.pick button:hover{border-color:var(--accent)}.note.row{gap:10px}`,
})
export class AdResults {
  private api = inject(Api); private ui = inject(Ui); metaOn = this.api.mod('meta'); edit = this.api.can('ads.edit'); net = this.api.can('ads.edit|outreach.edit'); kinds = NET; keys = Object.keys(NET); table = viewChild(Table);
  setup = input(''); meta = signal<Row[] | null>(null); nets = signal<Row[] | null>(null); add = signal(false); f_ = signal<Row | null>(null); f = this.f_.asReadonly(); goals = signal<Row[]>([]); own = signal(false); ownRow = signal<Row | null>(null); backTo = signal('');
  constructor() { this.load(); inject(Live).on('changed', (d: Row) => d['res'] === 'networks' && this.load(), inject(DestroyRef)); }
  ngOnInit() { if (this.setup() && this.net) this.open(+this.setup()); }
  load() {
    if (this.metaOn && this.api.can('ads.view')) this.api.get('/ads/results').then((r) => this.meta.set(r.rows)).catch(this.ui.err); else this.meta.set([]);
    return this.api.get('/net/sales').then((r) => this.nets.set(r.rows)).catch(this.ui.err);
  }
  day = (t: string) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  soon = (t: string) => !!t && +new Date(t) - Date.now() < 7 * 864e5;
  told = (n: Row) => (n['sale'] && n['lead'] ? 'Sales and good leads are told.' : n['sale'] ? 'Sales are told.' : 'Good leads are told.');
  async flip(a: Row) { const on = !a['results_since']; if (on && !(await this.ui.confirm('Send results to Meta?', 'From now on Meta learns which people from your ads became good leads or bought something. Your privacy policy must say so.', 'Send results'))) return; await this.ui.run(this.api.post('/ads/results/' + a['id'], { on }), on ? 'Switched on.' : 'Switched off.'); this.load(); this.table()?.load(); }
  async flipNet(n: Row) { const on = !n['sales_since']; await this.ui.run(this.api.put(`/networks/${n['id']}/sales`, { on }), on ? 'Switched on.' : 'Switched off.'); this.load(); }
  async again(n: Row) { const r = await this.ui.run(this.api.post(`/networks/${n['id']}/sales/again`)); if (r) { this.ui.say(r.count ? 'They are sent again in a moment.' : 'They are too old. Networks take results of the last week.'); this.load(); this.table()?.load(); } }
  async make(k: string) { const r = await this.ui.run(this.api.post('/r/networks', { kind: k, name: NET[k].ads })); if (r) { this.add.set(false); this.load(); this.open(r['id']); } }
  async open(id: number) { this.own.set(false); this.goals.set([]); const r = await this.ui.run(this.api.get(`/networks/${id}/sales`)); if (!r) return; this.f_.set(r); if (r['kind'] === 'linkedin' && r['login'] && !r['login'].problem && r['sales'].account) this.loadGoals(r); }
  put(k: string, v: any) { this.f_.update((f) => ({ ...f!, ok: '', sales: { ...f!['sales'], [k]: v } })); }
  set(k: string, v: any) { this.f_.update((f) => ({ ...f!, [k]: v })); }
  choices(f: Row, k: string): [string, string][] {
    if (f['kind'] === 'tiktok') return f['events'][k].map((e: string) => [e, e.replace(/([a-z])([A-Z])/g, '$1 $2')]);
    const l = this.goals().map((g) => [g['id'], g['name']] as [string, string]), v = f['sales'][k]; return v && !l.some((x) => x[0] === v) ? [...l, [v, 'Goal ' + v]] : l;
  }
  private body(f: Row): Row { return { sales: f['sales'], ...(f['newkey'] ? { key: f['newkey'] } : {}) }; }
  async save(f: Row, on?: boolean) { const r = await this.ui.run(this.api.put(`/networks/${f['id']}/sales`, { ...this.body(f), ...(on ? { on: true } : {}) }), on ? (f['on'] ? 'Saved.' : 'Switched on.') : ''); if (!r) return false; if (on) this.f_.set(null); else this.f_.update((x) => ({ ...x!, ...r, newkey: '' })); this.load(); return true; }
  async test(f: Row) { if (!(await this.save(f))) return; const r = await this.ui.run(this.api.post(`/networks/${f['id']}/sales/test`, { code: f['code'] ?? '' })); if (r) this.set('ok', r.text); }
  async signin(n: Row) {
    signedFrom('/ad-results');
    if (n['sales'] && !(await this.save(n))) return; // what was typed stays
    const r = await this.ui.run(this.api.post('/net/signin', { provider: n['kind'], goal: 'sales', ref: n['id'] })); if (r) location.href = r.url;
  }
  async signout(f: Row) { if (await this.ui.confirm('Sign out?', 'Results wait for up to a week until somebody signs in again.', 'Sign out')) { await this.ui.run(this.api.del('/net/logins/' + f['login'].id), 'Signed out.'); this.open(f['id']); this.load(); } }
  async loadGoals(f: Row) { const r = await this.ui.run(this.api.get(`/networks/${f['id']}/sales/goals?account=${encodeURIComponent(f['sales'].account ?? '')}`)); if (r) { this.goals.set(r.rows); if (!r.rows.length) this.ui.say('This account has no goals for sales from a CRM yet. Make one here.'); } }
  async newGoal(f: Row, k: string) { const g = await this.ui.run(this.api.post(`/networks/${f['id']}/sales/goals`, { account: f['sales'].account ?? '', what: k }), 'LinkedIn made the goal. Add it to your campaigns there.'); if (g) { this.goals.update((l) => [...l, g]); this.put(k, g.id); } }
  async showOwn() { const r = await this.ui.run(this.api.get('/net/apps')); if (r) { this.ownRow.set(r.rows.find((x: Row) => x['provider'] === this.f()!['kind'])); this.backTo.set(r.back); this.own.set(true); } }
  ownDone = () => { this.own.set(false); this.open(this.f()!['id']); };
}
