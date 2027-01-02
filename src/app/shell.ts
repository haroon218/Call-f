import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, MenuItem } from './core/api';
import { Mark, brand } from './core/brand';
import { Desk } from './core/desk';
import { ClockButton } from './kit/clock';
import { ProjectClock } from './kit/projectkit';
import { TicketClock } from './kit/tickettime';
import { Icon } from './core/icons';
import { Live } from './core/live';
import { Ui } from './core/ui';
import { PIPES, Row, STATE, day, since, when } from './core/util';
import { CallPanel } from './kit/callpanel';
import { Device } from './core/device';
import { Dialer } from './kit/dialer';

const OWN: Row = { organizations: 'companies', quotes: 'quotes', bills: 'customer-invoices', papers: 'documents' }; // search results with a page of their own
const m = (group: string, l: [string, string, string, string][]): MenuItem[] => l.map(([key, label, icon, path]) => ({ key, label, icon, path, group }));
const PLATFORM: MenuItem[] = [
  ...m('Companies', [['p-home', 'Overview', 'home', '/platform'], ['p-co', 'Companies', 'building', '/platform/companies'], ['p-plans', 'Plans', 'box', '/platform/plans'], ['p-resellers', 'Resellers', 'store', '/platform/resellers'], ['p-signups', 'Sign-ups', 'users', '/platform/sign-ups'], ['p-signup-set', 'Sign-up settings', 'gear', '/platform/sign-up-settings'], ['p-news', 'Announcements', 'bell', '/platform/announcements'], ['p-brand', 'Brand', 'star', '/platform/brand']]),
  ...m('Help', [['p-help', 'Help requests', 'chat', '/platform/help-requests'], ['p-help-rep', 'Help report', 'chart', '/platform/help-report'], ['p-help-set', 'Help settings', 'gear', '/platform/help-settings']]),
  ...m('Billing', [['p-inv', 'Invoices', 'file', '/platform/invoices'], ['p-subs', 'Subscriptions', 'refresh', '/platform/subscriptions'], ['p-paid', 'Payments received', 'check', '/platform/payments-received'], ['p-ways', 'Ways to be paid', 'card', '/platform/ways-to-be-paid'], ['p-inv-set', 'Invoice settings', 'gear', '/platform/invoice-settings'], ['p-revenue', 'Revenue report', 'chart', '/platform/revenue']]),
  ...m('Call costs', [['p-profit', 'Profit', 'chart', '/platform/profit'], ['p-bal', 'Balances', 'card', '/platform/balances'], ['p-prices', 'Price lists', 'tag', '/platform/prices'], ['p-cur', 'Currencies', 'globe', '/platform/currencies']]),
  ...m('AI', [['p-ai', 'AI settings', 'gear', '/platform/ai'], ['p-ai-svc', 'AI services', 'plug', '/platform/ai-services'], ['p-ai-co', 'AI by company', 'building', '/platform/ai-companies']]),
  ...m('Email', [['p-mail', 'Mail server', 'mail', '/platform/mail-server'], ['p-mail-domains', 'Sending domains', 'check', '/platform/sending-domains'], ['p-emails', 'Sent emails', 'send', '/platform/sent-emails']]),
  ...m('Marketing', [['p-net', 'Network apps', 'plug', '/platform/network-apps']]),
  ...m('SMS', [['p-sms', 'SMS services', 'chat', '/platform/sms-services']]),
  ...m('Security', [['p-sign', 'Sign-in rules', 'shield', '/platform/sign-in-rules'], ['p-sign-ways', 'Sign-in services', 'key', '/platform/sign-in-services'], ['p-devices', 'People and devices', 'users', '/platform/people-and-devices']]),
  ...m('Phone network', [['p-health', 'Phone health', 'activity', '/platform/health'], ['p-queues', 'Live queues', 'queue', '/platform/live-queues'], ['p-line', 'Encrypted line', 'lock', '/platform/encrypted-line'], ['p-trunks', 'Carriers', 'phone', '/platform/trunks'], ['p-num', 'Numbers', 'keypad', '/platform/numbers'], ['p-num-price', 'Number prices', 'tag', '/platform/number-prices'], ['p-num-rep', 'Number report', 'chart', '/platform/number-report'], ['p-pre', 'Prefixes', 'hash', '/platform/prefixes'], ['p-ast', 'Asterisk tables', 'database', '/platform/asterisk']]),
];
const PORTAL: MenuItem[] = m('Order confirmation', [['c-orders', 'Orders', 'bag', '/portal'], ['c-connect', 'Connect', 'plug', '/portal/connect'], ['c-balance', 'Balance', 'card', '/portal/balance']]);
/** The icon and the short word of each module in the first column. */
const MODULE: Record<string, [string, string]> = {
  Work: ['home', 'Work'], 'Call centre': ['headset', 'Calls'], 'Phone system': ['phone', 'Phones'], 'Auto dialer': ['broadcast', 'Dialer'], Fax: ['printer', 'Fax'], Video: ['video', 'Video'], Orders: ['bag', 'Orders'], 'Order confirmation': ['bag', 'Orders'], Sales: ['columns', 'Sales'], Support: ['ticket', 'Support'], Messages: ['chat', 'Messages'], Marketing: ['send', 'Marketing'], Team: ['users', 'Team'], Reports: ['chart', 'Reports'], Settings: ['gear', 'Settings'], Records: ['box', 'Records'], Email: ['mail', 'Email'],
  Partner: ['store', 'Partner'], Help: ['help', 'Help'], Companies: ['building', 'Companies'], SMS: ['chat', 'SMS'], Billing: ['file', 'Billing'], 'Call costs': ['card', 'Costs'], 'Phone network': ['phone', 'Network'], AI: ['star', 'AI'], Security: ['shield', 'Security'],
};

/** Jump to a contact, deal, call or page. */
@Component({
  selector: 'sy-search', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #d (cancel)="hide()" (mousedown)="$event.target === d && hide()" (close)="on.set(false)">
      <label><sy-icon name="search" /><input #i placeholder="Search people, deals, tickets, pages, or type a number to call" aria-label="Search" (input)="find(i.value)" (keydown)="key($event)" autocomplete="off"></label>
      <ul>@for (r of rows(); track $index; let n = $index) { <li [class.on]="n === at()" (mouseenter)="at.set(n)" (click)="go(r)"><sy-icon [name]="icon(r['type'])" /><span class="cut grow">{{ r['label'] }}</span><small>{{ r['hint'] }}</small></li> } @empty { <li class="none">{{ q() ? 'Nothing found' : 'Type at least two letters' }}</li> }</ul>
    </dialog>`,
  styles: `dialog{width:min(620px,calc(100vw - 24px));margin:12vh auto auto;border:0;border-radius:8px;padding:0;background:var(--raised);color:var(--ink);box-shadow:var(--pop)}dialog::backdrop{background:rgb(10 18 38 /.45)}label{display:flex;gap:11px;align-items:center;padding:0 18px;border-bottom:1px solid var(--line);color:var(--ink-3)}input{flex:1;height:56px;border:0;background:none;outline:0;font-size:16px;color:var(--ink)}ul{padding:7px;max-height:50vh;overflow:auto}li{display:flex;gap:11px;align-items:center;padding:9px 11px;border-radius:8px;cursor:pointer}li.on{background:var(--accent-soft)}small{color:var(--ink-3)}.none{color:var(--ink-3);cursor:default}`,
})
export class Search {
  private api = inject(Api); private router = inject(Router); private desk = inject(Desk);
  on = signal(false); q = signal(''); rows = signal<Row[]>([]); at = signal(0);
  d = viewChild.required<ElementRef<HTMLDialogElement>>('d'); i = viewChild.required<ElementRef<HTMLInputElement>>('i');
  private t: any; private n = 0;
  show() { this.d().nativeElement.showModal(); this.on.set(true); this.i().nativeElement.value = ''; this.find(''); }
  hide() { this.d().nativeElement.close(); }
  icon = (t: string) => ({ contact: 'users', deal: 'columns', ticket: 'ticket', call: 'history', order: 'bag', page: 'right', ask: 'chart', dial: 'phone', organizations: 'building', quotes: 'file', bills: 'file', papers: 'clipboard' } as Row)[t] ?? this.api.schema()?.resources[t]?.type?.icon ?? 'right';
  find(v: string) {
    this.q.set(v); clearTimeout(this.t); const n = ++this.n;
    const pages = (this.api.me()?.['menu'] ?? []).filter((m: Row) => !v || (m['label'] + ' ' + m['group'] + ' ' + (m['part'] ?? '')).toLowerCase().includes(v.toLowerCase())).slice(0, v ? 6 : 8).map((m: Row) => ({ type: 'page', label: m['label'], hint: m['group'] + (m['part'] ? ', ' + m['part'] : ''), path: m['path'] }));
    const asks = this.api.can('reports.ask') && (v.trim().endsWith('?') || v.trim().split(/\s+/).length > 3) ? [{ type: 'ask', label: v.trim(), hint: 'Ask your data', path: '/ask?q=' + encodeURIComponent(v.trim()) }] : [];
    const call = /^\+?[\d\s()-]{3,}$/.test(v.trim()) && this.desk.usesPhone() ? [{ type: 'dial', label: 'Call ' + v, hint: 'Phone', number: v }] : [];
    this.rows.set([...call, ...asks, ...pages]); this.at.set(0);
    if (v.trim().length < 2) return;
    this.t = setTimeout(async () => { const l = await this.api.get('/search?q=' + encodeURIComponent(v)).catch(() => []); if (n === this.n) this.rows.set([...call, ...asks, ...l, ...pages]); }, 160);
  }
  key(e: KeyboardEvent) { const l = this.rows().length; if (e.key === 'ArrowDown') { e.preventDefault(); this.at.set((this.at() + 1) % l || 0); } else if (e.key === 'ArrowUp') { e.preventDefault(); this.at.set((this.at() - 1 + l) % l || 0); } else if (e.key === 'Enter' && this.rows()[this.at()]) this.go(this.rows()[this.at()]); }
  go(r: Row) {
    this.hide();
    if (r['type'] === 'dial') this.desk.dial(r['number']);
    else if (r['type'] === 'page' || r['type'] === 'ask') this.router.navigateByUrl(r['path']);
    else if (r['type'].startsWith('x_')) this.router.navigate(['/records', r['type'], r['id']]);
    else if (r['type'] === 'contact' || r['type'] === 'ticket') this.router.navigate(['/' + r['type'] + 's', r['id']]);
    else if (OWN[r['type']]) this.router.navigate(['/' + OWN[r['type']], r['id']]);
    else this.router.navigate(['/' + ({ deal: 'deals', call: 'calls', order: 'orders' } as Row)[r['type']]], { queryParams: { open: r['id'] } });
  }
}

/** My state, my breaks, my sound settings. */
@Component({
  selector: 'sy-me-state', imports: [Icon, FormsModule, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'out($event)', '(keydown.escape)': 'open.set(false)' },
  template: `
    @if (desk.agent(); as a) {
      <button [class]="'pill ' + st()[1]" (click)="open.set(!open())" [attr.aria-expanded]="open()"><i [class]="'dot ' + st()[1]"></i>{{ a['reason'] && a['state'] === 'break' ? a['reason'] : st()[0] }}<span class="num">{{ secs() | clock }}</span><sy-icon name="down" [size]="14" /></button>
      @if (open()) {
        <div class="menu" tabindex="-1">
          @if (a['next']) { <p class="note">After this call: {{ words(a['next']) }}</p> }
          <button (click)="set('available')"><i class="dot free"></i>Available</button>
          @for (b of desk.data()?.['breaks'] ?? []; track b.id) { <button (click)="set('break', b.name)"><i class="dot ring"></i>{{ b.name }}<small>{{ b.max_minutes ? b.max_minutes + ' min' : '' }}</small></button> }
          <button (click)="set('offline')"><i class="dot"></i>Offline</button>
          @if (queues().length) { <hr><p class="qh">My queues</p>@for (q of queues(); track q['id']) { <div class="q"><span class="grow cut">{{ q['name'] }}</span><button role="switch" class="sw" [attr.aria-checked]="inQueue(q)" [attr.aria-label]="'Signed in to ' + q['name']" (click)="desk.sign(q['id'], !inQueue(q))"><i></i></button></div> } }
          <hr>
          <p class="ph"><sy-icon name="phone" [size]="15" /><span class="grow">Extension {{ a['extension'] }}<small>{{ phoneText() }}</small></span>@if (phone.status() === 'elsewhere') { <button class="btn small" (click)="phone.start(true)">Use here</button> }</p>
          @if (phone.status() !== 'desk') {
            <label>Microphone<select class="in" [ngModel]="phone.mic()" (ngModelChange)="phone.setMic($event)" (focus)="phone.devices(!phone.mics().length)"><option value="">Default</option>@for (m of phone.mics(); track m.deviceId) { <option [value]="m.deviceId">{{ m.label || 'Microphone' }}</option> }</select></label>
            <label>Speaker<select class="in" [ngModel]="phone.speaker()" (ngModelChange)="phone.setSpeaker($event)"><option value="">Default</option>@for (m of phone.speakers(); track m.deviceId) { <option [value]="m.deviceId">{{ m.label || 'Speaker' }}</option> }</select></label>
            <label>Ringer volume<input type="range" min="0" max="1" step="0.1" [ngModel]="phone.volume()" (ngModelChange)="phone.setVolume(+$event)"></label>
          }
        </div> }
    }`,
  styles: `@media(max-width:480px){.pill .num,.pill>sy-icon:last-child{display:none}}:host{position:relative}.pill{display:flex;align-items:center;gap:8px;height:34px;padding:0 11px;border-radius:6px;font-weight:600;background:var(--away-bg)}.pill span{font-weight:500;opacity:.8}.free{background:var(--free-bg)}.ring{background:var(--ring-bg)}.busy{background:var(--busy-bg)}.wrapup{background:var(--wrap-bg)}.dot.free{background:var(--free)}.dot.ring{background:var(--ring)}.dot.busy{background:var(--busy)}.dot.wrapup{background:var(--wrap)}
    .menu{position:absolute;z-index:50;right:0;top:44px;width:270px;padding:7px;background:var(--raised);border:1px solid var(--line);border-radius:8px;box-shadow:var(--pop);display:grid}.menu>button{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:7px;text-align:left;font-weight:540}.menu>button:hover{background:var(--sunk)}small{color:var(--ink-3);margin-left:auto}.ph{display:flex;gap:9px;align-items:center;padding:6px 10px}.ph small{display:block}.q{display:flex;align-items:center;gap:10px;padding:6px 10px}.qh{padding:4px 10px;font-size:12px;font-weight:550;color:var(--ink-3)}hr{border:0;border-top:1px solid var(--line);margin:6px 0;width:100%}label{padding:5px 10px;font-size:12.500px;color:var(--ink-2);display:grid;gap:3px}`,
})
export class MeState {
  desk = inject(Desk); phone = this.desk.phone; open = signal(false);
  st = computed(() => STATE[this.desk.agent()?.['state']] ?? ['', '']);
  secs = computed(() => since(this.desk.agent()?.['since']));
  phoneText = computed(() => ({ ready: 'Ready in this browser', connecting: 'Connecting', elsewhere: 'Open in another tab', desk: 'Desk phone' + (this.desk.agent()?.['registered'] ? '' : ', not connected'), none: 'No extension', failed: 'Connecting again', off: 'Off' } as Row)[this.phone.status()]);
  words = (s: string) => STATE[s]?.[0] ?? s;
  queues = computed<Row[]>(() => this.desk.data()?.['queues'] ?? []); inQueue = (q: Row) => (this.desk.agent()?.['signed_in'] ?? []).includes(q['id']);
  set(s: string, r = '') { this.open.set(false); this.desk.state(s, r); }
  out(e: FocusEvent) { if (e.relatedTarget && !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) this.open.set(false); }
  @HostListener('document:click', ['$event']) away(e: MouseEvent) { if (this.open() && !(e.target as HTMLElement).closest('sy-me-state')) this.open.set(false); }
}

@Component({
  selector: 'sy-shell', imports: [ClockButton, ProjectClock, TicketClock, RouterOutlet, RouterLink, RouterLinkActive, Icon, Mark, Search, MeState, CallPanel, Dialer, FormsModule, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="sr" href="#main">Skip to content</a>
    <nav [class.slim]="slim() && !solo()" [class.show]="drawer()" [class.peek]="peek()" [class.solo]="solo()" aria-label="Main" (mouseleave)="peek.set(false)">
      <div class="mods"><a class="mark" routerLink="/" [title]="brand()['name']"><sy-mark [size]="32" [plain]="true" /><span class="sr">{{ brand()['name'] }}</span></a>
        @for (g of groups(); track g[0]) { <button [class.on]="here() === g[0]" [class.look]="shown() === g[0]" [attr.aria-pressed]="shown() === g[0]" [attr.aria-label]="g[0]" (click)="look(g[0])"><sy-icon [name]="mod[g[0]]?.[0] ?? 'grid'" [size]="21" /><span>{{ mod[g[0]]?.[1] ?? g[0] }}</span>@if (count(g[1]); as b) { <em class="num">{{ b > 99 ? '99+' : b }}</em> }</button> }
        <button class="fold" (click)="fold()" [attr.aria-label]="slim() ? 'Keep the menu open' : 'Narrow menu'"><sy-icon [name]="slim() ? 'right' : 'left'" [size]="18" /></button></div>
      <div class="menu"><h2>{{ solo() ? brand()['name'] : shown() }}</h2>
        @for (p of parts(); track p.id) { @if (p.name) { <button class="part" [attr.aria-expanded]="p.open" (click)="unfold(p)"><span>{{ p.name }}</span>@if (!p.open && count(p.pages); as b) { <em class="num">{{ b }}</em> }<sy-icon name="down" [size]="14" /></button> }
        @if (p.open) { @for (x of p.pages; track x.key) { <a [routerLink]="x.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: x.path === '/platform' || x.path === '/partner' || x.path === '/portal' }" (click)="drawer.set(false); peek.set(false)"><sy-icon [name]="x.icon" /><span>{{ x.label }}</span>@if (badge(x.key); as b) { <em class="num">{{ b }}</em> }</a> } } }
      </div>
    </nav>
    @if (drawer()) { <div class="veil" (click)="drawer.set(false)"></div> }
    <div class="main">
      @if (api.acting()) { <div class="acting">You are {{ api.me()?.['guest']?.level === 'look' ? 'looking into' : 'working inside' }} {{ api.company()?.['name'] }} {{ api.me()?.['partner'] ? 'as their provider' : 'as platform administrator' }}{{ api.me()?.['guest']?.until ? ', until ' + clock(api.me()!['guest'].until) : '' }}.{{ api.me()?.['guest']?.level === 'look' ? ' You cannot change anything.' : '' }} <button (click)="back()">{{ api.me()?.['partner'] ? 'Back to your own account' : 'Back to the platform' }}</button></div> }
      <header>
        <button class="icon burger" (click)="drawer.set(true)" aria-label="Menu"><sy-icon name="menu" /></button>
        @if (api.company() && !api.me()?.['client']) { <span class="where">{{ api.company()?.['name'] }}@if (here()) { <i>/</i>{{ here() }} }</span><button class="find" (click)="search.show()"><sy-icon name="search" [size]="16" /><span>{{ desk.usesPhone() ? 'Search or call' : 'Search' }}</span><kbd>Ctrl K</kbd></button> }
        <div class="strip" aria-label="Live calls">
          @for (c of calls(); track c['id']) { <a [routerLink]="'/floor'" [class]="'cap ' + capTone(c)" [title]="(c['name'] || c['phone']) + (c['user'] ? ' with ' + c['user'] : '')"><i></i><span class="cut">{{ c['name'] || (c['phone'] | nr) }}</span><b class="num">{{ secs(c) | clock }}</b></a> }
          @if (more()) { <a class="cap" routerLink="/floor">+{{ more() }}</a> }
          @for (p of parked(); track p['id']) { <button class="cap ring" (click)="desk.act('pickup', {}, p['id'])" title="Pick up this parked call"><i></i><span class="cut">Parked {{ p['slot'] }}, {{ p['name'] || p['phone'] }}</span></button> }
        </div>
        @if (api.company() && !api.me()?.['client'] && !live.up()) { <span class="tag ring">Reconnecting</span> }
        @if (desk.usesPhone()) { @if (!onDesk()) { <button class="call" [class.on]="pad()" (click)="pad.set(!pad())" [disabled]="busy()" aria-label="Call a number" title="Call a number"><sy-icon name="phone" [size]="17" /></button> }<sy-me-state /> }<sy-ticket-clock /><sy-project-clock /><sy-clock />
        @if (api.me()?.['talk']) { <a class="icon bell" routerLink="/team-chat" title="Team chat" [attr.aria-label]="'Team chat' + (badge('talk') ? ', ' + badge('talk') + ' not read' : '')"><sy-icon name="talk" [size]="18" />@if (badge('talk')) { <i></i> }</a> }
        @if (!api.me()?.['client']) { <a class="icon bell" routerLink="/notices" title="Notices" [attr.aria-label]="'Notices' + (told() ? ', ' + told() + ' not read' : '')"><sy-icon name="bell" [size]="18" />@if (told()) { <i></i> }</a> }
        <div class="user" (focusout)="$event.relatedTarget && !u.contains($any($event.relatedTarget)) && menu.set(false)" #u>
          <button class="face" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()" [attr.aria-label]="'Account of ' + api.me()?.['name']">{{ api.me()?.['name'] | initials }}</button>
          @if (menu()) { <div class="pop"><p><b>{{ api.me()?.['name'] }}</b><small class="cut">{{ api.me()?.['email'] }}</small></p>
            <div class="seg">@for (t of [['light','Light'],['dark','Dark'],['auto','Auto']]; track t[0]) { <button [class.on]="theme() === t[0]" (click)="api.theme(t[0])">{{ t[1] }}</button> }</div>
            <a routerLink="/account" (click)="menu.set(false)"><sy-icon name="shield" [size]="16" />Password and security</a>@if (!api.me()?.['client']) { <a routerLink="/app-and-devices" (click)="menu.set(false)"><sy-icon name="sms" [size]="16" />App and devices</a><a routerLink="/news" (click)="menu.set(false)"><sy-icon name="star" [size]="16" />What is new</a> }<button (click)="api.logout()"><sy-icon name="out" [size]="16" />Sign out</button></div> }
        </div>
      </header>
      @if (closing()) { <div class="ban bad" role="alert"><span><b>You will be signed out in a moment,</b> because nothing happened for a while.</span><button class="stay" (click)="alive()">Stay signed in</button></div> }
      @if (twoBy(); as d) { <div class="ban" role="status"><span>Your company asks for a second step at the sign-in. Set it up {{ d }}.</span><a routerLink="/account">Set it up</a></div> }
      @if (note(); as n) { <div class="ban" [class.bad]="n['kind'] === 'late'"><span>{{ say(n) }}</span><a routerLink="/your-plan">{{ n['kind'] === 'late' ? 'Pay it' : n['kind'] === 'trial' ? 'Choose a plan' : 'Open' }}</a></div> }
      @for (b of banners(); track b['id']) { <div class="ban" [class.bad]="b['kind'] === 'problem'" [class.info]="b['kind'] === 'new' || b['kind'] === 'change'" role="status"><span><b>{{ b['title'] }}</b>{{ b['work_from'] ? ' ' + span(b) : '' }}</span><a routerLink="/news">Read more</a><button aria-label="Close" (click)="shut(b)"><sy-icon name="x" [size]="15" /></button></div> }
      <main id="main" tabindex="-1"><router-outlet /></main>
    </div>
    @if (!onDesk() && desk.usesPhone()) {
      <aside class="dock" aria-label="Phone">
        @if (busy()) { @if (small()) { <button class="mini" (click)="small.set(false)"><i class="dot busy"></i>{{ desk.call()?.['name'] || desk.call()?.['phone'] || desk.phone.ringing()?.from || 'Wrap up' }}<sy-icon name="up" [size]="15" /></button> } @else { <button class="icon min" (click)="small.set(true)" aria-label="Make smaller"><sy-icon name="down" [size]="16" /></button><sy-call /> } }
        @else if (pad()) { <sy-dialer [closable]="true" (close)="pad.set(false)" (keydown.escape)="pad.set(false)" /> }
      </aside> }
    <sy-search #search />`,
  styles: `
    :host { display: flex; height: 100dvh; overflow: hidden; }
    nav { display: flex; flex: none; z-index: 40; position: relative; }
    .mods { width: 72px; background: var(--rail); display: flex; flex-direction: column; align-items: stretch; gap: 2px; padding: 0 6px; overflow-y: auto; scrollbar-width: none; } .mark { display: grid; place-items: center; height: 52px; flex: none; }
    .mods button { position: relative; display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 52px; flex: 0 1 56px; border-radius: 6px; font-size: 11px; font-weight: 500; color: var(--rail-ink); transition: background .12s; } .mods button:hover { background: rgb(255 255 255 / .07); color: #fff; } .mods .look { background: var(--rail-on); color: #fff; } .mods .on::before { content: ''; position: absolute; left: -6px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 2px 2px 0; background: #8fb0ff; }
    .mods .fold { margin-top: auto; flex: 0 0 38px; min-height: 38px; }
    .menu { width: 212px; background: var(--surface); border-right: 1px solid var(--line); padding: 0 8px 16px; overflow-y: auto; } .menu h2 { height: 52px; display: flex; align-items: center; padding: 0 10px; font-size: 14.5px; } .part { display: flex; align-items: center; width: 100%; height: 32px; padding: 0 10px; margin-top: 6px; border-radius: 6px; font-size: 12px; font-weight: 580; color: var(--ink-3); text-align: left; } .part:hover { background: var(--sunk); color: var(--ink); } .part sy-icon { margin-left: auto; transition: rotate .14s; } .part[aria-expanded=false] sy-icon { rotate: -90deg; } .part em + sy-icon { margin-left: 8px; } a + .part { margin-top: 12px; }
    .menu a { position: relative; display: flex; align-items: center; gap: 10px; height: 33px; padding: 0 10px; border-radius: 6px; color: var(--ink-2); font-weight: 480; } .menu a:hover { background: var(--sunk); text-decoration: none; color: var(--ink); } .menu a.on { background: var(--accent-soft); color: var(--accent); font-weight: 580; }
    .menu span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } em { margin-left: auto; font-style: normal; font-size: 11.5px; font-weight: 600; background: #f3b14b; color: #2a1a00; border-radius: 9px; padding: 0 7px; line-height: 18px; } .mods em { position: absolute; top: 5px; left: calc(50% + 6px); padding: 0 5px; line-height: 16px; font-size: 11px; }
    .slim .menu { position: absolute; left: 72px; top: 0; bottom: 0; visibility: hidden; translate: -14px; opacity: 0; transition: .14s; box-shadow: var(--pop); } .slim.peek .menu { visibility: visible; translate: 0; opacity: 1; }
    .solo .mods { display: none; }
    .main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    header { display: flex; align-items: center; gap: 12px; height: 52px; flex: none; padding: 0 clamp(12px, 1.8vw, 28px); background: var(--surface); border-bottom: 1px solid var(--line); }
    .where { color: var(--ink-3); white-space: nowrap; flex: none; } .where b { color: var(--ink); font-weight: 550; } .where i { font-style: normal; margin: 0 7px; }
    .find { display: flex; align-items: center; gap: 9px; height: 34px; padding: 0 8px 0 11px; border-radius: 6px; border: 1px solid var(--line); background: var(--ground); color: var(--ink-3); width: 250px; flex: none; } .find:hover { border-color: var(--edge); } .find kbd { margin-left: auto; font: 500 11px var(--font); border: 1px solid var(--line); background: var(--surface); border-radius: 4px; padding: 1px 5px; }
    .strip { flex: 1; display: flex; gap: 6px; overflow: hidden; } .cap { display: flex; align-items: center; gap: 7px; height: 30px; padding: 0 10px; border-radius: 15px; background: var(--away-bg); font-size: 12.5px; font-weight: 560; color: var(--ink); max-width: 190px; flex: none; animation: rise .2s; } .cap:hover { text-decoration: none; filter: brightness(.97); } .cap i { width: 7px; height: 7px; border-radius: 50%; background: var(--away); flex: none; } .cap b { font-weight: 500; color: var(--ink-2); }
    .cap.busy { background: var(--busy-bg); } .cap.busy i { background: var(--busy); } .cap.ring { background: var(--ring-bg); } .cap.ring i { background: var(--ring); animation: pulse 1.1s infinite; } .cap.free { background: var(--free-bg); } .cap.free i { background: var(--free); }
    .user { position: relative; } .pop { position: absolute; z-index: 50; right: 0; top: 44px; width: 236px; padding: 8px; background: var(--raised); border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--pop); display: grid; gap: 4px; } .pop p { padding: 6px 10px; } .pop small { display: block; color: var(--ink-3); } .pop .seg { display: flex; } .pop .seg button { flex: 1; } .pop > a, .pop > button { display: flex; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 7px; color: var(--ink); } .pop > a:hover, .pop > button:hover { background: var(--sunk); text-decoration: none; }
    .bell { position: relative; } .bell i { position: absolute; right: 7px; top: 7px; width: 8px; height: 8px; border-radius: 50%; background: var(--bad); border: 1px solid var(--surface); }
    .ban { display: flex; align-items: center; gap: 14px; padding: 8px clamp(12px, 1.8vw, 28px); background: var(--ring-bg); font-size: 13.5px; border-bottom: 1px solid var(--line); } .ban span { flex: 1; } .ban b { font-weight: 600; } .ban .stay { font-weight: 600; color: var(--accent); } .ban a { font-weight: 600; white-space: nowrap; } .ban button { display: grid; padding: 4px; } .ban.bad { background: var(--bad-bg); } .ban.info { background: var(--accent-soft); }
    main { flex: 1; overflow-y: auto; outline: 0; } .acting { background: #f3b14b; color: #2a1a00; padding: 7px 24px; font-weight: 560; font-size: 13.5px; } .acting button { text-decoration: underline; font-weight: 650; }
    .dock { position: fixed; right: 20px; bottom: 20px; z-index: 35; width: 352px; max-width: calc(100vw - 24px); display: grid; justify-items: end; } .dock sy-call, .dock sy-dialer { width: 100%; border-radius: 12px; box-shadow: var(--pop); animation: rise .18s; } .call { width: 36px; height: 36px; flex: none; border-radius: 6px; background: var(--accent); color: var(--accent-ink); display: grid; place-items: center; } .call:hover { filter: brightness(1.1); } .call:disabled { opacity: .4; } .call.on { background: var(--accent-soft); color: var(--accent); }
    .min { background: var(--raised); margin-bottom: 6px; box-shadow: var(--shadow); } .mini { display: flex; gap: 9px; align-items: center; height: 42px; padding: 0 16px; border-radius: 21px; background: var(--raised); box-shadow: var(--pop); font-weight: 600; }
    .burger { display: none; } .veil { position: fixed; inset: 0; background: rgb(10 18 38 / .5); z-index: 39; }
    @media (max-width: 480px) { header { gap: 5px !important; padding-inline: 10px; } .call { width: 32px; } header .icon.bell { width: 28px; } }
    @media (max-width: 900px) { nav { position: fixed; inset: 0 auto 0 0; translate: -101%; transition: translate .18s; } nav.show { translate: 0; } .burger { display: grid; } .find span, .find kbd { display: none; } .find { width: 36px; } .where { display: none; } header { gap: 8px; } .strip { visibility: hidden; } .mods .fold { display: none; } .slim .menu { position: static; visibility: visible; translate: 0; opacity: 1; box-shadow: none; } }`,
})
export class Shell {
  api = inject(Api); desk = inject(Desk); live = inject(Live); private router = inject(Router); private ui = inject(Ui);
  brand = brand;
  slim = signal(localStorage.getItem('sy.slim') === '1'); drawer = signal(false); menu = signal(false); small = signal(false); pad = signal(false);
  search = viewChild.required(Search);
  url = signal(this.router.url); unread = signal(0);
  theme = computed(() => this.api.me()?.['prefs']?.theme ?? localStorage.getItem('sy.theme') ?? 'auto');
  onDesk = computed(() => this.url().startsWith('/desk'));
  busy = this.desk.busy;
  groups = computed(() => { const m: Map<string, MenuItem[]> = new Map(); for (const x of (this.api.me()?.['client'] ? PORTAL : this.api.company() ? this.api.me()?.['menu'] : PLATFORM) as MenuItem[]) m.set(x.group, [...(m.get(x.group) ?? []), x]); return [...m]; });
  mod = MODULE; peek = signal(false); private picked = signal('');
  /** The module of the page that is open. */
  here = computed(() => { const u = this.url().split('?')[0]; let best = '', n = 0; for (const [g, l] of this.groups()) for (const x of l) if ((u === x.path || u.startsWith(x.path + '/')) && x.path.length > n) { best = g; n = x.path.length; } return best; });
  shown = computed(() => this.picked() || this.here() || this.groups()[0]?.[0]);
  solo = computed(() => this.groups().length < 2);
  pages = computed(() => this.groups().find((g) => g[0] === this.shown())?.[1] ?? []);
  /** Headings inside a long group. The part of the open page and the first one are open; what a person opens or closes stays so. */
  parts = computed(() => {
    const g = this.shown(), l = this.pages(), u = this.url().split('?')[0], m = new Map<string, MenuItem[]>(); for (const x of l) m.set(x.part ?? '', [...(m.get(x.part ?? '') ?? []), x]);
    return [...m].map(([name, pages], i) => { const id = g + '/' + name, set = this.folds()[id], here = pages.some((x) => u === x.path || u.startsWith(x.path + '/')); return { id, name, pages, open: !name || (set ?? (here || l.length <= 16 || i === 0)) }; });
  });
  private folds = signal<Record<string, boolean>>(JSON.parse(localStorage.getItem('sy.folds') || '{}'));
  unfold(p: { id: string; open: boolean }) { this.folds.update((f) => ({ ...f, [p.id]: !p.open })); localStorage.setItem('sy.folds', JSON.stringify(this.folds())); }
  look(g: string) { this.peek.set(this.slim() && !(this.peek() && this.shown() === g)); this.picked.set(g); }
  count = (l: MenuItem[]) => l.reduce((a, x) => a + this.badge(x.key), 0);
  private live_ = computed<Row[]>(() => this.desk.floor()?.['calls'] ?? []);
  calls = computed(() => this.live_().slice(0, 5));
  more = computed(() => Math.max(0, this.live_().length - 5));
  parked = computed<Row[]>(() => (this.api.can('floor.view') ? [] : this.desk.data()?.['parked'] ?? []));
  secs = (c: Row) => since(c['connected'] ?? c['queued'] ?? c['started']);
  capTone = (c: Row) => ({ talking: 'busy', held: 'ring', queued: 'ring', ringing: 'ring', parked: 'ring', dialing: 'free' } as Row)[c['status']] ?? '';
  constructor() {
    this.router.events.subscribe((e) => { if (e instanceof NavigationEnd) { this.url.set(e.urlAfterRedirects); this.menu.set(false); this.picked.set(''); const p = this.parts().find((x) => !x.open && x.pages.some((y) => e.urlAfterRedirects.split('?')[0] === y.path)); if (p) this.unfold(p); } });
    this.live.on('notice', (n) => (n.talk && +n.talk === this.ui.room) || (n.kind !== 'error' && n.conversation_id && +n.conversation_id === this.ui.chat) || this.ui.say(n.text, n.kind === 'error' ? 'error' : 'info', n.ticket_id ? ['/tickets', n.ticket_id] : n.call_id ? ['/calls', n.call_id] : n.path ? [n.path] : undefined));
    // A notice about what is on the screen is read already.
    const told = () => { this.device.count(); }, seen0 = () => { const u = this.url(), l = [u.split('?')[0], u]; if (this.ui.chat) l.push('/inbox?open=' + this.ui.chat); if (this.device.unread() && !document.hidden) for (const path of new Set(l)) if (path.length > 8) this.api.post('/notices/seen', { path }).catch(() => 0); };
    let t3: any; this.live.on('notices', () => { clearTimeout(t3); t3 = setTimeout(told, 400); dispatchEvent(new Event('sy-notices')); }); this.live.on('toast', (n) => this.ui.say(n.text, 'info', n.path ? [n.path.split('?')[0]] : undefined));
    effect(() => { this.url(); if (this.device.unread()) { clearTimeout(this.t4); this.t4 = setTimeout(seen0, 900); } }); effect(() => { if (this.live.up()) told(); }); effect(() => { if (this.desk.typed() && !this.onDesk()) this.pad.set(true); });
    const count = () => this.api.can('inbox.view') && this.api.get('/inbox?size=1').then((r) => this.unread.set(r.unread.reduce((a: number, x: Row) => a + x['unread'], 0))).catch(() => 0);
    let t: any;
    this.live.on('inbox', () => { clearTimeout(t); t = setTimeout(count, 600); });
    const todo = () => this.api.me()?.['company'] && !this.api.me()?.['client'] && this.api.get('/badges').then((r) => this.todo.set(r)).catch(() => 0); let t2: any; const soon = () => { clearTimeout(t2); t2 = setTimeout(todo, 700); };
    this.live.on('alert', soon); this.live.on('talk', soon); this.live.on('changed', (e) => ['plan', 'clock', 'provider_help', 'provider_access'].includes(e['res']) && soon());
    effect(() => { if (this.live.up()) { count(); todo(); } });
    const plat = () => this.api.me()?.['super'] && !this.api.company() && this.api.get('/platform/todo').then((r) => this.todo.set(r)).catch(() => 0);
    plat(); this.loadNews(); if (!this.api.company()) told(); const every = setInterval(() => { plat(); this.loadNews(); if (!this.api.company()) told(); }, 120000), seen = () => this.loadNews(); addEventListener('sy-news-seen', seen); addEventListener('sy-todo', plat);
    inject(DestroyRef).onDestroy(() => { clearInterval(every); removeEventListener('sy-news-seen', seen); removeEventListener('sy-todo', plat); });
    this.live.on('news', () => this.loadNews()); this.live.on('changed', (e) => e['res'] === 'invoices' && soon());
    // Nobody works here any more: sign out. What happens in another tab counts too, and so does a call.
    const seen2 = () => { if (Date.now() - this.last > 5000) this.alive(); }, on = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']; on.forEach((e) => addEventListener(e, seen2, { passive: true })); this.alive();
    const idle = setInterval(() => {
      const most = (this.api.me()?.['idle_minutes'] ?? 0) * 60000; if (!most) { this.closing.set(false); return; }
      if (this.busy()) { this.alive(); return; }
      const rest = most - (Date.now() - Math.max(this.last, +(localStorage.getItem('sy.seen') ?? 0)));
      this.closing.set(rest < 60000); if (rest <= 0) this.api.logout().then(() => location.assign('/login?sign=idle'));
    }, 5000);
    inject(DestroyRef).onDestroy(() => { clearInterval(idle); on.forEach((e) => removeEventListener(e, seen2)); });
    // The account was closed or opened again: begin afresh, with the pages that are there now.
    this.live.on('account', async () => { const was = this.api.me()?.['closed'] ?? ''; await this.api.loadMe().catch(() => 0); if ((this.api.me()?.['closed'] ?? '') !== was) location.assign(this.api.me()?.['closed'] ? '/your-plan' : '/'); else soon(); });
  }
  private todo = signal<Row>({}); private news = signal<Row[]>([]);
  closing = signal(false); private last = 0;
  alive() { this.last = Date.now(); localStorage.setItem('sy.seen', String(this.last)); this.closing.set(false); }
  /** The day until which the second step has to be there. */
  twoBy = computed(() => { const m = this.api.me(), d = m?.['two_step_by']; return !d || m!['totp'] ? '' : new Date(d).getTime() - Date.now() < 86400000 ? 'today' : 'before ' + day(d); });
  private device = inject(Device); private t4: any; told = computed(() => this.device.unread() + this.fresh());
  fresh = computed(() => this.news().filter((n) => !n['seen']).length); banners = computed(() => this.news().filter((n) => n['banner'] && !n['closed']).slice(0, 2));
  note = computed<Row | null>(() => (this.api.me()?.['closed'] || this.url().startsWith('/your-plan') ? null : this.todo()['account'] ?? null));
  say = (n: Row) => (n['kind'] === 'late' ? `Invoice ${n['what']} was due on ${day(n['on'])}.` + (n['closes'] ? ` The panel closes on ${day(n['closes'])}.` : '') : n['kind'] === 'ends' ? `Your account ends on ${day(n['on'])}.` : `Your free time ends on ${day(n['on'])}.`);
  span = (b: Row) => { const a = when(b['work_from']), z = b['work_to'] ? when(b['work_to']) : ''; return z ? `${a} to ${day(b['work_from']) === day(b['work_to']) ? z.split(', ').pop() : z}` : `From ${a}`; };
  shut(b: Row) { this.news.update((l) => l.map((n) => (n['id'] === b['id'] ? { ...n, closed: true, seen: true } : n))); this.api.post('/news/seen', { ids: [b['id']], close: true }).catch(() => 0); }
  private loadNews() { if (!this.api.me()?.['client']) this.api.get('/news').then((r) => this.news.set(r.rows)).catch(() => 0); }
  badge(k: string): number { return this.todo()[k] ? this.todo()[k] : k === 'inbox' ? this.unread() : k === 'callbacks' ? (this.desk.data()?.['callbacks'] ?? []).filter((c: Row) => c['due']).length : k === 'control' ? (this.desk.floor()?.['queues'] ?? []).reduce((a: number, q: Row) => a + q['waiting'].length, 0) : 0; }
  fold() { this.slim.set(!this.slim()); localStorage.setItem('sy.slim', this.slim() ? '1' : '0'); }
  clock = (v: string) => when(v);
  back() { const to = this.api.me()?.['partner'] ? '/partner/companies' : '/platform'; this.api.leave(); location.assign(to); }
  @HostListener('document:keydown', ['$event']) hot(e: KeyboardEvent) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && this.api.company()) { e.preventDefault(); this.search().show(); } }
  @HostListener('document:click', ['$event']) away(e: MouseEvent) { if (this.menu() && !(e.target as HTMLElement).closest('.user')) this.menu.set(false); }
}
