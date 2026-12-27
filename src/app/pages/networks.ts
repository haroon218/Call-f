import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const KINDS: Row = {
  google: { name: 'Google Ads', about: 'Lead forms in Search, YouTube and Discover', steps: ['Open the lead form in Google Ads and go to the part about how you get the leads.', 'Choose the webhook. Paste the address and the key from here.', 'Press “Send test data” there. The test shows up on this page.'] },
  tiktok: { name: 'TikTok', about: 'Instant forms, through Make, Zapier or a similar tool', steps: ['Make a scenario in your tool that starts with a new TikTok lead.', 'Add a step that sends a web request: POST, as JSON, with every answer.', 'Use the address from here, and send the key in the header X-Key.'] },
  linkedin: { name: 'LinkedIn', about: 'Lead gen forms, through Make, Zapier or a similar tool', steps: ['Make a scenario in your tool that starts with a new LinkedIn lead.', 'Add a step that sends a web request: POST, as JSON, with every answer.', 'Use the address from here, and send the key in the header X-Key.'] },
  other: { name: 'Something else', about: 'Any website, app or tool that can send a web request', steps: ['Send each lead as a POST request to the address from here, as JSON or as a form.', 'Send the key in the header X-Key.', 'Any names of fields will do. Those we do not know you match here.'] },
};
const MEANS: Row = { full_name: 'Full name', first_name: 'First name', last_name: 'Last name', phone_number: 'Phone number', email: 'Email', city: 'City', street_address: 'Street address', company_name: 'Company', campaign: 'Campaign', form: 'Form', ad: 'Ad', skip: 'Leave it out' };

/** Google, TikTok, LinkedIn and others: their leads arrive at an address of ours. */
@Component({
  selector: 'sy-networks', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Other networks</h1><p>Leads from Google, TikTok, LinkedIn and others become contacts at once, just like those from Facebook and Instagram.</p></div>@if (edit) { <button class="btn main" (click)="open(null)"><sy-icon name="plus" [size]="16" />Connect a network</button> }</div>
    @if (rows(); as l) { <div class="cards">@for (x of l; track x['id']) { <article class="panel pad" [class.off]="!x['enabled']"><div class="row"><div class="grow"><h2>{{ x['name'] }}</h2><small>{{ kinds[x['kind']].name }}</small></div>@if (edit) { <button type="button" class="sw" role="switch" [attr.aria-checked]="x['enabled']" [attr.aria-label]="'Take leads from ' + x['name']" (click)="flip(x)"><i></i></button> }</div>
        <div class="nm"><div><b class="num">{{ x['month'] | money }}</b><small>leads in 30 days</small></div><div><b class="num">{{ x['leads'] | money }}</b><small>in all</small></div></div>
        @if (x['problem']) { <p class="note warn">{{ x['problem'] }} <small>{{ x['problem_at'] | ago }}</small></p> }
        <small>{{ state(x) }}</small>
        @if (edit) { <div class="row wrap"><button class="btn small" (click)="connect(x)">Address and key</button><button class="btn small" (click)="match(x)">Match fields</button>@if (x['kind'] !== 'other') { <a class="btn small" routerLink="/ad-results" [queryParams]="{ setup: x['id'] }">Tell it about sales</a> }<button class="btn small quiet" (click)="open(x)">Change</button></div> }</article> }
      @empty { <div class="panel empty wide"><sy-icon name="plug" [size]="32" /><h3>No other network yet</h3><p>Connect the lead forms of Google Ads directly, and TikTok or LinkedIn through a tool such as Make or Zapier.</p></div> }</div>
      @if (l.length) { <p class="more"><a routerLink="/ad-leads">See all leads from ads</a></p> } } @else { <div class="skeleton" style="height:220px"></div> }</div>

    @if (f(); as f) { <sy-drawer [mid]="true" [width]="560" [title]="f['id'] ? f['name'] : 'Connect a network'" (close)="f_.set(null)"><div class="stack">
      @if (!f['id']) { <div class="pick" role="radiogroup" aria-label="Network">@for (k of keys; track k) { <button type="button" role="radio" [attr.aria-checked]="f['kind'] === k" [class.on]="f['kind'] === k" (click)="kind(k)"><b>{{ kinds[k].name }}</b><small>{{ kinds[k].about }}</small></button> }</div> }
      <label class="field"><span>Name</span><input class="in" maxlength="80" [ngModel]="f['name']" (ngModelChange)="put('name', $event)"></label>
      <section><h3>What happens with a lead</h3><div class="field"><span>Tags for the contact</span><sy-words [value]="f['tags'] ?? []" (valueChange)="put('tags', $event)" placeholder="sofa" /></div>
        <div class="field"><span>Belongs to</span><sy-pick ref="users" label="Belongs to" placeholder="Nobody yet" [value]="f['owner_id']" [text]="f['owner_id_label']" (chosen)="put('owner_id', $event?.['id'] ?? null)" /></div>
        @if (dial) { <div class="field"><span>Call them in</span><sy-pick ref="campaigns" label="Call them in" placeholder="No call campaign" [value]="f['campaign_id']" [text]="f['campaign_id_label']" (chosen)="put('campaign_id', $event?.['id'] ?? null)" /></div> }</section></div>
      <ng-container foot><button class="btn main" (click)="save(f)">Save</button><button class="btn" (click)="f_.set(null)">Cancel</button>@if (f['id']) { <span class="grow"></span><button class="btn danger" (click)="drop(f)">Delete</button> }</ng-container></sy-drawer> }

    @if (c(); as c) { <sy-drawer [mid]="true" [width]="560" [title]="'Connect ' + c['name']" (close)="c_.set(null)"><div class="stack"><ol>@for (t of kinds[c['kind']].steps; track t) { <li>{{ t }}</li> }</ol>
      <div class="field"><span>Address</span><div class="row"><input class="in grow" readonly aria-label="Address" [value]="c['url']"><button class="btn" (click)="ui.copy(c['url'])">Copy</button></div></div>
      <div class="field"><span>Key</span><div class="row"><input class="in grow" readonly aria-label="Key" [value]="c['key']"><button class="btn" (click)="ui.copy(c['key'])">Copy</button></div><small>Whoever has the address and the key can send leads. </small><button class="btn small fit" (click)="renew(c)">Make a new key</button></div>
      @if (c['kind'] !== 'google') { <div class="field"><span>Example</span><pre>{{ example }}</pre></div> }
      @let now = live(c); <p class="note" [class.info]="now['tested_at'] || now['last_at']">{{ now['last_at'] ? 'It works. The last lead came ' : now['tested_at'] ? 'The test arrived ' : 'Nothing has arrived yet. This page notices it by itself.' }}@if (now['last_at'] || now['tested_at']; as t) { {{ t | ago }} }</p></div>
      <ng-container foot><button class="btn main" (click)="c_.set(null)">Done</button></ng-container></sy-drawer> }

    @if (m(); as m) { <sy-drawer [mid]="true" [width]="640" [title]="'Fields of ' + m['name']" (close)="m_.set(null)"><div class="stack"><p class="muted">Names, phone numbers and emails are usually found alone. Here is what else came. Everything that you do not match stays with the lead as an answer.</p>
      @if (m['rows'].length) { <table class="t"><thead><tr><th>They call it</th><th>For example</th><th>It is</th></tr></thead><tbody>@for (r of m['rows']; track r['name']) { <tr><td><b>{{ r['name'] }}</b></td><td class="ex">{{ r['example'] }}</td><td><select class="in" [attr.aria-label]="'Meaning of ' + r['name']" [ngModel]="r['is']" (ngModelChange)="r['is'] = $event"><option value="">An answer</option>@for (k of means; track k) { <option [value]="k">{{ meaning[k] }}</option> }</select></td></tr> }</tbody></table><small>It counts for the leads that come from now on.</small> }
      @else { <div class="empty"><h3>Nothing to match</h3><p>As soon as a lead brings a field that we do not know, it shows up here.</p></div> }</div>
      <ng-container foot>@if (m['rows'].length) { <button class="btn main" (click)="keep(m)">Save</button> }<button class="btn" (click)="m_.set(null)">Close</button></ng-container></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}.wide{grid-column:1/-1}article{display:grid;gap:12px;align-content:start}article.off .nm{opacity:.55}small{color:var(--ink-3);display:block}.field .in{width:100%}section{border-top:1px solid var(--line);padding-top:14px;display:grid;gap:12px}h3{font-size:14px}
    .nm{display:flex;gap:28px}.nm b{font-size:24px;font-weight:640;line-height:1.1}.more{margin:16px 0 0}.pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pick button{text-align:left;padding:12px 14px;border:1px solid var(--edge);border-radius:10px;background:var(--surface);display:grid;gap:3px;cursor:pointer;align-content:start}.pick .on{border-color:var(--accent);background:var(--accent-soft)}
    .fit{justify-self:start}ol{margin:0;padding-left:20px;display:grid;gap:7px;color:var(--ink-2)}pre{margin:0;padding:12px;background:var(--sunk);border-radius:8px;font-size:12.5px;overflow:auto}.t{width:100%;border-collapse:collapse}.t th{text-align:left;font-size:12.5px;color:var(--ink-2);padding:0 10px 8px 0}.t td{border-top:1px solid var(--line);padding:9px 10px 9px 0;vertical-align:middle}.ex{color:var(--ink-2);overflow-wrap:anywhere}.t .in{width:170px}@media(max-width:600px){.cards,.pick{grid-template-columns:1fr}.t .in{width:130px}}`,
})
export class Networks {
  private api = inject(Api); ui = inject(Ui); edit = this.api.can('ads.edit|outreach.edit'); dial = this.api.has('campaigns'); kinds = KINDS; keys = Object.keys(KINDS); meaning = MEANS; means = Object.keys(MEANS);
  rows = signal<Row[] | null>(null); f_ = signal<Row | null>(null); f = this.f_.asReadonly(); c_ = signal<Row | null>(null); c = this.c_.asReadonly(); m_ = signal<Row | null>(null); m = this.m_.asReadonly();
  example = '{\n  "full_name": "Sara Malik",\n  "phone_number": "+923001234567",\n  "email": "sara@example.com",\n  "campaign": "Winter sofas",\n  "Which size?": "3 seats"\n}';
  constructor() { this.load(); inject(Live).on('changed', (d: Row) => d['res'] === 'networks' && this.load(), inject(DestroyRef)); }
  load() { return this.api.get('/r/networks?size=200').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  live = (c: Row) => this.rows()?.find((x) => x['id'] === c['id']) ?? c;
  state = (x: Row) => (!x['enabled'] ? 'Off. Leads are refused.' : x['last_at'] ? 'Works' : x['tested_at'] ? 'The test arrived. No lead yet.' : 'Waiting for the first lead');
  put(k: string, v: any) { this.f_.update((f) => ({ ...f!, [k]: v })); }
  kind(k: string) { const f = this.f()!, mine = !f['name'] || this.keys.some((x) => KINDS[x].name === f['name']); this.f_.set({ ...f, kind: k, name: mine ? KINDS[k].name : f['name'] }); }
  open(x: Row | null) { this.f_.set(x ? { ...x } : { kind: 'google', name: 'Google Ads', tags: [], owner_id: null, campaign_id: null }); }
  async save(f: Row) {
    const b: Row = { name: f['name'], tags: f['tags'], owner_id: f['owner_id'], campaign_id: f['campaign_id'] };
    const r = await this.ui.run(f['id'] ? this.api.patch('/r/networks/' + f['id'], b).then((x) => x ?? true) : this.api.post('/r/networks', { ...b, kind: f['kind'] }), 'Saved.');
    if (!r) return; this.f_.set(null); await this.load(); if (!f['id']) this.connect({ ...f, id: r['id'] });
  }
  async flip(x: Row) { await this.ui.run(this.api.patch('/r/networks/' + x['id'], { enabled: !x['enabled'] }), x['enabled'] ? 'Switched off.' : 'Switched on.'); this.load(); }
  async connect(x: Row) { const r = await this.ui.run(this.api.get(`/networks/${x['id']}/address`)); if (r) this.c_.set({ ...x, ...r }); }
  async renew(c: Row) { if (await this.ui.confirm('Make a new key?', 'The old key stops working at once. Enter the new one at the network.', 'New key')) { await this.ui.run(this.api.post(`/networks/${c['id']}/key`), 'New key made.'); this.connect(c); } }
  async match(x: Row) {
    const r = await this.ui.run(this.api.get(`/networks/${x['id']}/names`)); if (!r) return; const word = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
    const l: Row[] = r.rows.map((y: Row) => ({ ...y, is: r.names[word(y['name'])] ?? '' })); for (const k of Object.keys(r.names)) if (!l.some((y) => word(y['name']) === k)) l.push({ name: k, example: '', is: r.names[k] });
    this.m_.set({ ...x, rows: l });
  }
  async keep(m: Row) { const names = Object.fromEntries(m['rows'].map((r: Row) => [r['name'], r['is']])); if (await this.ui.run(this.api.put(`/networks/${m['id']}/names`, { names }), 'Saved.')) this.m_.set(null); }
  async drop(f: Row) { if (await this.ui.confirm('Delete this connection?', 'Its leads disappear from the list of leads. The contacts stay.', 'Delete')) { await this.ui.run(this.api.del('/r/networks/' + f['id']), 'Deleted.'); this.f_.set(null); this.load(); } }
}
