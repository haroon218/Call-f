import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, MenuItem } from './core/api';
import { BRAND } from './core/brand';
import { Desk } from './core/desk';
import { Icon } from './core/icons';
import { Live } from './core/live';
import { Ui } from './core/ui';
import { PIPES, Row, STATE, since } from './core/util';
import { CallPanel } from './kit/callpanel';

const PLATFORM: MenuItem[] = [
  { key: 'p-home', label: 'Platform', icon: 'home', path: '/platform', group: 'Platform' }, { key: 'p-co', label: 'Companies', icon: 'building', path: '/platform/companies', group: 'Platform' },
  { key: 'p-plans', label: 'Plans', icon: 'card', path: '/platform/plans', group: 'Platform' }, { key: 'p-trunks', label: 'Shared trunks', icon: 'phone', path: '/platform/trunks', group: 'Phone network' },
  { key: 'p-num', label: 'Numbers', icon: 'keypad', path: '/platform/numbers', group: 'Phone network' }, { key: 'p-ast', label: 'Asterisk tables', icon: 'database', path: '/platform/asterisk', group: 'Phone network' },
];

/** Jump to a contact, deal, call or page. */
@Component({
  selector: 'sy-search', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #d (cancel)="hide()" (mousedown)="$event.target === d && hide()" (close)="on.set(false)">
      <label><sy-icon name="search" /><input #i placeholder="Search people, deals, tickets, pages, or type a number to call" aria-label="Search" (input)="find(i.value)" (keydown)="key($event)" autocomplete="off"></label>
      <ul>@for (r of rows(); track $index; let n = $index) { <li [class.on]="n === at()" (mouseenter)="at.set(n)" (click)="go(r)"><sy-icon [name]="icon(r['type'])" /><span class="cut grow">{{ r['label'] }}</span><small>{{ r['hint'] }}</small></li> } @empty { <li class="none">{{ q() ? 'Nothing found' : 'Type at least two letters' }}</li> }</ul>
    </dialog>`,
  styles: `dialog{width:min(620px,calc(100vw - 24px));margin:12vh auto auto;border:0;border-radius:14px;padding:0;background:var(--raised);color:var(--ink);box-shadow:var(--pop)}dialog::backdrop{background:rgb(6 20 19/.45)}label{display:flex;gap:11px;align-items:center;padding:0 18px;border-bottom:1px solid var(--line);color:var(--ink-3)}input{flex:1;height:56px;border:0;background:none;outline:0;font-size:16px;color:var(--ink)}ul{padding:7px;max-height:50vh;overflow:auto}li{display:flex;gap:11px;align-items:center;padding:9px 11px;border-radius:8px;cursor:pointer}li.on{background:var(--accent-soft)}small{color:var(--ink-3)}.none{color:var(--ink-3);cursor:default}`,
})
export class Search {
  private api = inject(Api); private router = inject(Router); private desk = inject(Desk);
  on = signal(false); q = signal(''); rows = signal<Row[]>([]); at = signal(0);
  d = viewChild.required<ElementRef<HTMLDialogElement>>('d'); i = viewChild.required<ElementRef<HTMLInputElement>>('i');
  private t: any; private n = 0;
  show() { this.d().nativeElement.showModal(); this.on.set(true); this.i().nativeElement.value = ''; this.find(''); }
  hide() { this.d().nativeElement.close(); }
  icon = (t: string) => ({ contact: 'users', deal: 'columns', ticket: 'ticket', call: 'history', order: 'bag', page: 'right', dial: 'phone' } as Row)[t] ?? 'right';
  find(v: string) {
    this.q.set(v); clearTimeout(this.t); const n = ++this.n;
    const pages = (this.api.me()?.['menu'] ?? []).filter((m: Row) => !v || m['label'].toLowerCase().includes(v.toLowerCase())).slice(0, v ? 5 : 8).map((m: Row) => ({ type: 'page', label: m['label'], hint: 'Page', path: m['path'] }));
    const call = /^\+?[\d\s()-]{3,}$/.test(v.trim()) && this.desk.usesPhone() ? [{ type: 'dial', label: 'Call ' + v, hint: 'Phone', number: v }] : [];
    this.rows.set([...call, ...pages]); this.at.set(0);
    if (v.trim().length < 2) return;
    this.t = setTimeout(async () => { const l = await this.api.get('/search?q=' + encodeURIComponent(v)).catch(() => []); if (n === this.n) this.rows.set([...call, ...l, ...pages]); }, 160);
  }
  key(e: KeyboardEvent) { const l = this.rows().length; if (e.key === 'ArrowDown') { e.preventDefault(); this.at.set((this.at() + 1) % l || 0); } else if (e.key === 'ArrowUp') { e.preventDefault(); this.at.set((this.at() - 1 + l) % l || 0); } else if (e.key === 'Enter' && this.rows()[this.at()]) this.go(this.rows()[this.at()]); }
  go(r: Row) {
    this.hide();
    if (r['type'] === 'dial') this.desk.dial(r['number']);
    else if (r['type'] === 'page') this.router.navigateByUrl(r['path']);
    else if (r['type'] === 'contact') this.router.navigate(['/contacts', r['id']]);
    else this.router.navigate(['/' + ({ deal: 'deals', ticket: 'tickets', call: 'calls', order: 'orders' } as Row)[r['type']]], { queryParams: { open: r['id'] } });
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
          <hr>
          <p class="ph"><sy-icon name="phone" [size]="15" /><span class="grow">Extension {{ a['extension'] }}<small>{{ phoneText() }}</small></span>@if (phone.status() === 'elsewhere') { <button class="btn small" (click)="phone.start(true)">Use here</button> }</p>
          @if (phone.status() !== 'desk') {
            <label>Microphone<select class="in" [ngModel]="phone.mic()" (ngModelChange)="phone.setMic($event)" (focus)="phone.devices(!phone.mics().length)"><option value="">Default</option>@for (m of phone.mics(); track m.deviceId) { <option [value]="m.deviceId">{{ m.label || 'Microphone' }}</option> }</select></label>
            <label>Speaker<select class="in" [ngModel]="phone.speaker()" (ngModelChange)="phone.setSpeaker($event)"><option value="">Default</option>@for (m of phone.speakers(); track m.deviceId) { <option [value]="m.deviceId">{{ m.label || 'Speaker' }}</option> }</select></label>
            <label>Ringer volume<input type="range" min="0" max="1" step="0.1" [ngModel]="phone.volume()" (ngModelChange)="phone.setVolume(+$event)"></label>
          }
        </div> }
    }`,
  styles: `:host{position:relative}.pill{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;border-radius:18px;font-weight:600;background:var(--away-bg)}.pill span{font-weight:500;opacity:.8}.free{background:var(--free-bg)}.ring{background:var(--ring-bg)}.busy{background:var(--busy-bg)}.wrapup{background:var(--wrap-bg)}.dot.free{background:var(--free)}.dot.ring{background:var(--ring)}.dot.busy{background:var(--busy)}.dot.wrapup{background:var(--wrap)}
    .menu{position:absolute;z-index:50;right:0;top:44px;width:270px;padding:7px;background:var(--raised);border:1px solid var(--line);border-radius:12px;box-shadow:var(--pop);display:grid}.menu>button{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:7px;text-align:left;font-weight:540}.menu>button:hover{background:var(--sunk)}small{color:var(--ink-3);margin-left:auto}.ph{display:flex;gap:9px;align-items:center;padding:6px 10px}.ph small{display:block}hr{border:0;border-top:1px solid var(--line);margin:6px 0;width:100%}label{padding:5px 10px;font-size:12.500px;color:var(--ink-2);display:grid;gap:3px}`,
})
export class MeState {
  desk = inject(Desk); phone = this.desk.phone; open = signal(false);
  st = computed(() => STATE[this.desk.agent()?.['state']] ?? ['', '']);
  secs = computed(() => since(this.desk.agent()?.['since']));
  phoneText = computed(() => ({ ready: 'Ready in this browser', connecting: 'Connecting', elsewhere: 'Open in another tab', desk: 'Desk phone' + (this.desk.agent()?.['registered'] ? '' : ', not connected'), none: 'No extension', failed: 'Connecting again', off: 'Off' } as Row)[this.phone.status()]);
  words = (s: string) => STATE[s]?.[0] ?? s;
  set(s: string, r = '') { this.open.set(false); this.desk.state(s, r); }
  out(e: FocusEvent) { if (e.relatedTarget && !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) this.open.set(false); }
  @HostListener('document:click', ['$event']) away(e: MouseEvent) { if (this.open() && !(e.target as HTMLElement).closest('sy-me-state')) this.open.set(false); }
}

@Component({
  selector: 'sy-shell', imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Search, MeState, CallPanel, FormsModule, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="sr" href="#main">Skip to content</a>
    <nav [class.slim]="slim()" [class.show]="drawer()" aria-label="Main">
      <a class="logo" routerLink="/"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M5 10h8l6 12h8M5 22h6m10-12h6" fill="none" stroke="#7fd6c8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg><b>{{ brand }}</b></a>
      <div class="menu">
        @for (g of groups(); track g[0]) { <section><h3>{{ g[0] }}</h3>@for (m of g[1]; track m.key) { <a [routerLink]="m.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: m.path === '/platform' }" [title]="slim() ? m.label : ''" (click)="drawer.set(false)"><sy-icon [name]="m.icon" /><span>{{ m.label }}</span>@if (badge(m.key); as b) { <em class="num">{{ b }}</em> }</a> }</section> }
      </div>
      <button class="fold" (click)="fold()" [attr.aria-label]="slim() ? 'Wide menu' : 'Narrow menu'"><sy-icon [name]="slim() ? 'right' : 'left'" /></button>
    </nav>
    @if (drawer()) { <div class="veil" (click)="drawer.set(false)"></div> }
    <div class="main">
      @if (api.acting()) { <div class="acting">You are working inside {{ api.company()?.['name'] }} as platform administrator. <button (click)="back()">Back to the platform</button></div> }
      <header>
        <button class="icon burger" (click)="drawer.set(true)" aria-label="Menu"><sy-icon name="menu" /></button>
        @if (api.company()) { <button class="find" (click)="search.show()"><sy-icon name="search" [size]="16" /><span>Search or call</span><kbd>Ctrl K</kbd></button> }
        <div class="strip" aria-label="Live calls">
          @for (c of calls(); track c['id']) { <a [routerLink]="'/floor'" [class]="'cap ' + capTone(c)" [title]="(c['name'] || c['phone']) + (c['user'] ? ' with ' + c['user'] : '')"><i></i><span class="cut">{{ c['name'] || c['phone'] }}</span><b class="num">{{ secs(c) | clock }}</b></a> }
          @if (more()) { <a class="cap" routerLink="/floor">+{{ more() }}</a> }
          @for (p of parked(); track p['id']) { <button class="cap ring" (click)="desk.act('pickup', {}, p['id'])" title="Pick up this parked call"><i></i><span class="cut">Parked {{ p['slot'] }}, {{ p['name'] || p['phone'] }}</span></button> }
        </div>
        @if (api.company() && !live.up()) { <span class="tag ring">Reconnecting</span> }
        @if (desk.usesPhone()) { <sy-me-state /> }
        <div class="user" (focusout)="$event.relatedTarget && !u.contains($any($event.relatedTarget)) && menu.set(false)" #u>
          <button class="face" (click)="menu.set(!menu())" [attr.aria-expanded]="menu()" [attr.aria-label]="'Account of ' + api.me()?.['name']">{{ api.me()?.['name'] | initials }}</button>
          @if (menu()) { <div class="pop"><p><b>{{ api.me()?.['name'] }}</b><small class="cut">{{ api.me()?.['email'] }}</small></p>
            <div class="seg">@for (t of [['light','Light'],['dark','Dark'],['auto','Auto']]; track t[0]) { <button [class.on]="theme() === t[0]" (click)="api.theme(t[0])">{{ t[1] }}</button> }</div>
            <a routerLink="/account" (click)="menu.set(false)"><sy-icon name="shield" [size]="16" />Password and security</a><button (click)="api.logout()"><sy-icon name="out" [size]="16" />Sign out</button></div> }
        </div>
      </header>
      <main id="main" tabindex="-1"><router-outlet /></main>
    </div>
    @if (!onDesk() && desk.usesPhone()) {
      <aside class="dock" aria-label="Phone">
        @if (busy()) { @if (small()) { <button class="mini" (click)="small.set(false)"><i class="dot busy"></i>{{ desk.call()?.['name'] || desk.call()?.['phone'] || 'Wrap up' }}<sy-icon name="up" [size]="15" /></button> } @else { <button class="icon min" (click)="small.set(true)" aria-label="Make smaller"><sy-icon name="down" [size]="16" /></button><sy-call /> } }
        @else if (pad()) { <form class="padbox" (ngSubmit)="call()"><input class="in" name="n" placeholder="Name of extension or number" aria-label="Number" inputmode="tel" [ngModel]="num()" (ngModelChange)="num.set($event)" autofocus><button class="btn solid-good" aria-label="Call"><sy-icon name="phone" /></button><button type="button" class="icon" (click)="pad.set(false)" aria-label="Close"><sy-icon name="x" [size]="16" /></button></form> }
        @else { <button class="fab" (click)="pad.set(true)" aria-label="Call a number"><sy-icon name="phone" [size]="22" /></button> }
      </aside> }
    <sy-search #search />`,
  styles: `
    :host { display: flex; height: 100dvh; overflow: hidden; }
    nav { width: 226px; flex: none; background: var(--rail); color: var(--rail-ink); display: flex; flex-direction: column; transition: width .16s; z-index: 40; }
    .logo { display: flex; align-items: center; gap: 10px; padding: 14px 16px 10px; color: #fff; font-size: 17px; letter-spacing: -.01em; } .logo:hover { text-decoration: none; }
    .menu { flex: 1; overflow-y: auto; padding: 4px 10px 12px; scrollbar-color: #24494a transparent; }
    section { margin-top: 12px; } h3 { font-size: 12px; font-weight: 560; color: #7fa09c; padding: 0 10px 4px; }
    .menu a { display: flex; align-items: center; gap: 11px; height: 35px; padding: 0 10px; border-radius: 8px; color: inherit; font-weight: 520; }
    .menu a:hover { background: #15393a; text-decoration: none; color: #fff; } .menu a.on { background: var(--rail-on); color: #fff; } .menu a.on sy-icon { color: #7fd6c8; }
    .menu span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } em { margin-left: auto; font-style: normal; font-size: 12px; font-weight: 650; background: #f3b14b; color: #2a1a00; border-radius: 9px; padding: 0 7px; line-height: 18px; }
    .fold { height: 40px; display: grid; place-items: center; color: #7fa09c; border-top: 1px solid #1a3f40; } .fold:hover { color: #fff; }
    .slim { width: 60px; } .slim h3, .slim .menu span, .slim .logo b { display: none; } .slim section { border-top: 1px solid #1a3f40; padding-top: 10px; } .slim section:first-child { border: 0; } .slim em { position: absolute; translate: 14px -9px; padding: 0 5px; line-height: 15px; font-size: 11px; }
    .main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    header { display: flex; align-items: center; gap: 12px; height: 58px; flex: none; padding: 0 clamp(12px, 2vw, 24px); background: var(--surface); border-bottom: 1px solid var(--line); }
    .find { display: flex; align-items: center; gap: 9px; height: 36px; padding: 0 9px 0 12px; border-radius: 9px; background: var(--sunk); color: var(--ink-3); width: 218px; flex: none; } .find kbd { margin-left: auto; font: 500 11.5px var(--font); border: 1px solid var(--line); background: var(--surface); border-radius: 5px; padding: 1px 5px; }
    .strip { flex: 1; display: flex; gap: 6px; overflow: hidden; } .cap { display: flex; align-items: center; gap: 7px; height: 30px; padding: 0 10px; border-radius: 15px; background: var(--away-bg); font-size: 12.5px; font-weight: 560; color: var(--ink); max-width: 190px; flex: none; animation: rise .2s; } .cap:hover { text-decoration: none; filter: brightness(.97); } .cap i { width: 7px; height: 7px; border-radius: 50%; background: var(--away); flex: none; } .cap b { font-weight: 500; color: var(--ink-2); }
    .cap.busy { background: var(--busy-bg); } .cap.busy i { background: var(--busy); } .cap.ring { background: var(--ring-bg); } .cap.ring i { background: var(--ring); animation: pulse 1.1s infinite; } .cap.free { background: var(--free-bg); } .cap.free i { background: var(--free); }
    .user { position: relative; } .pop { position: absolute; z-index: 50; right: 0; top: 44px; width: 236px; padding: 8px; background: var(--raised); border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--pop); display: grid; gap: 4px; } .pop p { padding: 6px 10px; } .pop small { display: block; color: var(--ink-3); } .pop .seg { display: flex; } .pop .seg button { flex: 1; } .pop > a, .pop > button { display: flex; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 7px; color: var(--ink); } .pop > a:hover, .pop > button:hover { background: var(--sunk); text-decoration: none; }
    main { flex: 1; overflow-y: auto; outline: 0; } .acting { background: #f3b14b; color: #2a1a00; padding: 7px 24px; font-weight: 560; font-size: 13.5px; } .acting button { text-decoration: underline; font-weight: 650; }
    .dock { position: fixed; right: 20px; bottom: 20px; z-index: 35; width: 380px; max-width: calc(100vw - 24px); display: grid; justify-items: end; } .dock sy-call { width: 100%; border-radius: 14px; box-shadow: var(--pop); animation: rise .18s; } .fab { width: 54px; height: 54px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); display: grid; place-items: center; box-shadow: var(--pop); } .fab:hover { filter: brightness(1.1); }
    .padbox { display: flex; gap: 7px; padding: 9px; background: var(--raised); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--pop); width: 330px; } .min { background: var(--raised); margin-bottom: 6px; box-shadow: var(--shadow); } .mini { display: flex; gap: 9px; align-items: center; height: 42px; padding: 0 16px; border-radius: 21px; background: var(--raised); box-shadow: var(--pop); font-weight: 600; }
    .burger { display: none; } .veil { position: fixed; inset: 0; background: rgb(6 20 19 / .5); z-index: 39; }
    @media (max-width: 900px) { nav { position: fixed; inset: 0 auto 0 0; translate: -100%; width: 250px; } nav.show { translate: 0; } .burger { display: grid; } .find span, .find kbd { display: none; } .find { width: 36px; } .strip { visibility: hidden; } .fold { display: none; } .slim { width: 250px; } .slim h3, .slim .menu span, .slim .logo b { display: revert; } }`,
})
export class Shell {
  api = inject(Api); desk = inject(Desk); live = inject(Live); private router = inject(Router); private ui = inject(Ui);
  brand = BRAND;
  slim = signal(localStorage.getItem('sy.slim') === '1'); drawer = signal(false); menu = signal(false); small = signal(false); pad = signal(false); num = signal('');
  search = viewChild.required(Search);
  url = signal(this.router.url); unread = signal(0);
  theme = computed(() => this.api.me()?.['prefs']?.theme ?? localStorage.getItem('sy.theme') ?? 'auto');
  onDesk = computed(() => this.url().startsWith('/desk'));
  busy = computed(() => !!this.desk.call() || !!this.desk.monitor() || this.desk.agent()?.['state'] === 'wrapup' || !!this.desk.phone.ringing());
  groups = computed(() => { const m: Map<string, MenuItem[]> = new Map(); for (const x of (this.api.company() ? this.api.me()?.['menu'] : PLATFORM) as MenuItem[]) m.set(x.group, [...(m.get(x.group) ?? []), x]); return [...m]; });
  private live_ = computed<Row[]>(() => this.desk.floor()?.['calls'] ?? []);
  calls = computed(() => this.live_().slice(0, 5));
  more = computed(() => Math.max(0, this.live_().length - 5));
  parked = computed<Row[]>(() => (this.api.can('floor.view') ? [] : this.desk.data()?.['parked'] ?? []));
  secs = (c: Row) => since(c['connected'] ?? c['queued'] ?? c['started']);
  capTone = (c: Row) => ({ talking: 'busy', held: 'ring', queued: 'ring', ringing: 'ring', parked: 'ring', dialing: 'free' } as Row)[c['status']] ?? '';
  constructor() {
    this.router.events.subscribe((e) => { if (e instanceof NavigationEnd) { this.url.set(e.urlAfterRedirects); this.menu.set(false); } });
    this.live.on('notice', (n) => this.ui.say(n.text, n.kind === 'error' ? 'error' : 'info'));
    const count = () => this.api.can('inbox.view') && this.api.get('/inbox?size=1').then((r) => this.unread.set(r.unread.reduce((a: number, x: Row) => a + x['unread'], 0))).catch(() => 0);
    let t: any;
    this.live.on('inbox', () => { clearTimeout(t); t = setTimeout(count, 600); });
    effect(() => { if (this.live.up()) count(); });
  }
  badge(k: string): number { return k === 'inbox' ? this.unread() : k === 'floor' ? (this.desk.floor()?.['queues'] ?? []).reduce((a: number, q: Row) => a + q['waiting'].length, 0) : 0; }
  fold() { this.slim.set(!this.slim()); localStorage.setItem('sy.slim', this.slim() ? '1' : '0'); }
  call() { this.desk.dial(this.num()); this.pad.set(false); this.num.set(''); }
  back() { this.api.leave(); location.assign('/platform'); }
  @HostListener('document:keydown', ['$event']) hot(e: KeyboardEvent) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && this.api.company()) { e.preventDefault(); this.search().show(); } }
  @HostListener('document:click', ['$event']) away(e: MouseEvent) { if (this.menu() && !(e.target as HTMLElement).closest('.user')) this.menu.set(false); }
}
