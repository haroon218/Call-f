import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row, ago, day, money, span, when } from '../core/util';
import { Drawer } from './basic';

export const WEBWAY: Row = { direct: 'Typed the address', search: 'Search', ads: 'Ads', social: 'Social media', email: 'Email', sms: 'SMS', push: 'Notifications', whatsapp: 'WhatsApp', ai: 'AI answers', link: 'Other website', inside: 'Another article', campaign: 'Own campaign' };
const DID: Row = { page: ['globe', 'Opened'], product: ['tag', 'Looked at'], search: ['search', 'Searched for'], cart: ['bag', 'Changed the cart'], checkout: ['card', 'Went to the checkout'], order: ['check', 'Ordered'], form: ['edit', 'Filled in a form'], own: ['bolt', ''] };
export const cameFrom = (v: Row) => (v['sent'] ? `Campaign “${v['sent']}”` : [WEBWAY[v['way']] ?? v['way'], v['source'], v['campaign']].filter(Boolean).join(', '));

/** The things in a cart. */
@Component({
  selector: 'sy-cart-items', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (i of c()['items']; track $index) { <div class="i">@if (i.img) { <img [src]="i.img" alt="" loading="lazy" referrerpolicy="no-referrer"> } @else { <span class="no"><sy-icon name="bag" [size]="16" /></span> }<div><b>{{ i.name }}</b><small>{{ i.qty }} ×@if (i.price != null) { {{ money(i.price) }} }</small></div>@if (i.price != null) { <span class="num">{{ money(i.price * i.qty) }}</span> }</div> }
    <div class="sum"><span>Total</span><b class="num">{{ money(c()['total'], c()['currency']) }}</b></div>`,
  styles: `.i{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}.i>div{flex:1;min-width:0}b{font-weight:580}small{display:block;color:var(--ink-3)}img,.no{width:44px;height:44px;border-radius:7px;object-fit:cover;background:var(--sunk);display:grid;place-items:center;color:var(--ink-3);flex:none}.sum{display:flex;justify-content:space-between;padding-top:10px}`,
})
export class CartItems { c = input.required<Row>(); money = money; }

/** What one person did on the websites, visit by visit. Works for a contact and for somebody unknown. */
@Component({
  selector: 'sy-web', imports: [CartItems, Drawer, Icon, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @if (contact() && d['visitors'].length) { @let v = d['visitors'][0]; <section class="panel pad box"><h2>On your website</h2><dl><dt>Last here</dt><dd>{{ ago(last()) }}</dd><dt>Visits</dt><dd>{{ sum('visits') }}, {{ sum('pages') }} pages</dd><dt>First came from</dt><dd>{{ from(v) }}</dd>@if (open_(); as c) { <dt>In the cart</dt><dd>{{ money(c.total, c.currency) }}</dd> }@if (seen().length) { <dt>Looked at</dt><dd>{{ seen().join(', ') }}</dd> }</dl><button class="btn small" (click)="full.set(true)">See every visit</button></section> } }
    @if ((visitor() || full()) && d(); as d) { @let v = d['visitors'][0]; <sy-drawer [title]="name()" [width]="600" (close)="full.set(false); close.emit()">
      @if (v) { <div class="top">@for (x of [['Visits', sum('visits')], ['Pages', sum('pages')], ['First here', day(v.first_at)], ['Device', word[v.device]]]; track x[0]) { <div><small>{{ x[0] }}</small><b>{{ x[1] }}</b></div> }</div>
        <p class="who">@if (v.contact_id && !contact()) { <a class="btn small" [routerLink]="['/contacts', v.contact_id]" (click)="close.emit()">Open the contact</a> }<span>{{ v.contact_id ? 'Known since ' + day(v.known_at) + ', ' + how[v.known_by] : 'Not known yet. Once this person fills in a form, opens a link in one of your emails or signs in, all of this joins their contact.' }}</span></p> }
      @for (p of d['push'] ?? []; track p.id) { <p class="note"><sy-icon name="bell" [size]="14" /> {{ p.status === 'on' ? 'Gets notifications' : p.status === 'off' ? 'Stopped notifications' : 'The browser is gone' }}: {{ p.browser }} on a {{ p.device }}, since {{ day(p.created_at) }}</p> }
      @for (c of d['carts']; track c.id) { @if (c.status !== 'ordered') { <section class="cart"><header><b>{{ c.status === 'left' ? 'Left in the cart' : 'In the cart' }}</b><small>{{ ago(c.updated_at) }}{{ c.checkout ? ', reached the checkout' : '' }}</small></header><sy-cart-items [c]="c" /></section> } }
      @for (s of d['sales']; track s.number) { <p class="note">Ordered {{ s.number }} for <b>{{ money(s.amount, s.currency) }}</b>, {{ when(s.at) }}</p> }
      <ol>@for (t of d['visits']; track t.id) { <li><header><b>{{ when(t.started_at) }}</b><small>{{ from(t) }}{{ t.seconds ? ', ' + span(t.seconds) : '' }}{{ t.term ? ', searched “' + t.term + '”' : '' }}</small></header><ul>@for (e of t.events ?? []; track e.id) { <li [attr.data-k]="e.kind"><span class="ic"><sy-icon [name]="did[e.kind][0]" [size]="14" /></span><span class="grow">{{ did[e.kind][1] }} <b>{{ what(e) }}</b>@if (e.kind === 'page' && e.name) { <small>{{ e.path }}</small> }</span>@if (e.amount != null && e.kind !== 'page') { <span class="num">{{ money(e.amount, e.currency) }}</span> }</li> }</ul></li> } @empty { <li class="faint">No visits are kept any more.</li> }</ol></sy-drawer> }`,
  styles: `dl{display:grid;grid-template-columns:110px minmax(0,1fr);gap:6px 12px;margin:10px 0 12px;font-size:14px}dt{color:var(--ink-3)}dd{margin:0}.top{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.top>div{background:var(--sunk);border-radius:8px;padding:10px 12px}.top small,header small,li small{display:block;color:var(--ink-3)}.top b{font-weight:600}.who{display:flex;gap:12px;align-items:center;margin:14px 0;color:var(--ink-2);font-size:13.5px}.cart{border:1px solid var(--line);border-radius:9px;padding:12px 14px;margin-bottom:14px}ol,ul{list-style:none;margin:0;padding:0}ol>li{padding:16px 0;border-top:1px solid var(--line)}ul{margin-top:8px}ul li{display:flex;gap:11px;align-items:flex-start;padding:6px 0}ul b{font-weight:580}.ic{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;background:var(--sunk);color:var(--ink-2);flex:none}[data-k=order] .ic,[data-k=cart] .ic,[data-k=checkout] .ic{background:var(--accent-soft);color:var(--accent)}.grow{flex:1;min-width:0;overflow-wrap:anywhere}.note{margin-bottom:12px}@media(max-width:560px){.top{grid-template-columns:1fr 1fr}}`,
})
export class Web {
  private api = inject(Api); private ui = inject(Ui); contact = input(0); visitor = input(0); close = output<void>(); d = signal<Row | null>(null); full = signal(false); did = DID; from = cameFrom; ago = ago; day = day; when = when; money = money; span = span; word: Row = { phone: 'Phone', tablet: 'Tablet', computer: 'Computer' };
  how: Row = { form: 'from a form', link: 'from a link in a campaign', page: 'your website said it', api: 'another system said it' };
  constructor() { effect(() => { const c = this.contact(), v = this.visitor(); untracked(() => { this.d.set(null); if (c || v) this.api.get(c ? `/contacts/${c}/website` : `/visitors/${v}`).then((d) => (c || v) === (this.contact() || this.visitor()) && this.d.set(d)).catch((e) => v && this.ui.err(e)); }); }); }
  sum = (k: string) => (this.d()?.['visitors'] ?? []).reduce((a: number, v: Row) => a + v[k], 0);
  last = computed(() => (this.d()?.['visitors'] ?? []).map((v: Row) => v['last_at']).sort().at(-1));
  open_ = computed(() => (this.d()?.['carts'] ?? []).find((c: Row) => c['status'] !== 'ordered'));
  seen = computed(() => [...new Set<string>((this.d()?.['visits'] ?? []).flatMap((v: Row) => (v['events'] ?? []).filter((e: Row) => e['kind'] === 'product').map((e: Row) => e['name'])))].slice(0, 3));
  name = computed(() => { const v = this.d()?.['visitors'][0]; return v?.['name'] || (v?.['contact_id'] ? 'Contact' : 'Unknown visitor'); });
  what(e: Row) { return e['kind'] === 'page' ? e['name'] || e['path'] : e['kind'] === 'cart' ? (+e['name'] === 1 ? '1 piece' : e['name'] + ' pieces') : e['kind'] === 'checkout' || e['kind'] === 'form' ? '' : e['name']; }
}
