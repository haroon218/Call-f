import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Device } from '../core/device';
import { Ui } from '../core/ui';
import { Row, day, when } from '../core/util';
import { KIT } from '../kit';

const ICON: Record<string, string> = { calls: 'phone', chats: 'chat', open_chats: 'chat', talk: 'talk', tickets: 'ticket', tasks: 'check', customers: 'users', sales: 'file', orders: 'bag', alerts: 'warn', work: 'clock', other: 'info' };

/** Everything somebody was told in the last 60 days, newest first. */
@Component({
  selector: 'sy-notices', imports: [...KIT, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page" style="max-width:900px"><div class="head"><div><h1>Notices</h1><p>What you were told in the last 60 days.</p></div><a class="btn" routerLink="/app-and-devices"><sy-icon name="gear" [size]="16" />What reaches my devices</a></div>
    @if (news(); as n) { <a class="note news" routerLink="/news"><sy-icon name="star" [size]="16" /><span>{{ n === 1 ? 'There is news about the panel.' : 'There are ' + n + ' pieces of news about the panel.' }}</span><b>Read it</b></a> }
    <div class="row wrap pick"><select class="in" aria-label="Kind" (change)="kind.set($any($event.target).value); load()"><option value="">All kinds</option>@for (k of kinds(); track k['key']) { <option [value]="k['key']">{{ k['label'] }}</option> }</select>
      <label class="row"><input type="checkbox" [checked]="fresh()" (change)="fresh.set($any($event.target).checked); load()">Only what I did not read</label><span class="grow"></span>
      @if (unread()) { <button class="btn small" (click)="all()">Mark {{ unread() === 1 ? 'it' : 'all ' + unread() }} as read</button> }</div>
    @if (days(); as l) { @for (d of l; track d[0]) { <h2>{{ d[0] }}</h2><ul class="panel">@for (n of d[1]; track n['id']) { <li [class.new]="!n['seen_at']"><button (click)="open(n)">
        <span class="ic" [class.bad]="n['bad']"><sy-icon [name]="n['bad'] ? 'warn' : icon[n['kind']] || 'info'" [size]="17" /></span><span class="grow tx">{{ n['text'] }}@if (n['times'] > 1) { <small>{{ n['times'] }} times</small> }</span>
        <time class="num">{{ at(n) }}</time><i class="dot" [attr.aria-label]="n['seen_at'] ? null : 'Not read'" [class.off]="n['seen_at']"></i></button></li> }</ul> }
      @empty { <div class="panel empty"><h3>{{ fresh() || kind() ? 'Nothing here' : 'No notices yet' }}</h3><p>{{ fresh() ? 'You have read everything.' : 'Missed calls, messages of your customers, tasks that are due and decisions that wait for you appear here.' }}</p></div> }
      @if (more()) { <button class="btn" style="margin-top:14px" [disabled]="busy()" (click)="load(true)">Show older ones</button> } } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.pick{gap:14px;margin-bottom:6px}.pick .in{width:auto}h2{font-size:13px;color:var(--ink-2);font-weight:600;margin:20px 0 8px}ul{list-style:none;margin:0;padding:0;overflow:hidden}li+li{border-top:1px solid var(--line)}li button{display:flex;gap:13px;align-items:center;width:100%;padding:12px 16px;text-align:left}li button:hover{background:var(--h,var(--surface))}
    .ic{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:9px;background:var(--accent-soft);color:var(--accent)}.ic.bad{background:var(--bad-bg);color:var(--bad)}.tx{overflow-wrap:anywhere;color:var(--ink-2)}.new .tx{color:var(--ink);font-weight:560}.tx small{margin-left:8px;color:var(--ink-2);font-weight:400}time{color:var(--ink-2);font-size:13px;white-space:nowrap}.dot{width:8px;height:8px;flex:none;border-radius:50%;background:var(--accent)}.dot.off{visibility:hidden}
    .news{display:flex;gap:10px;align-items:center;margin-bottom:14px;color:inherit;text-decoration:none}.news span{flex:1}`,
})
export class Notices {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); private device = inject(Device); icon = ICON; at = (n: Row) => when(n['at']).split(', ').pop();
  rows = signal<Row[] | null>(null); kinds = signal<Row[]>([]); kind = signal(''); fresh = signal(false); more = signal(false); unread = signal(0); busy = signal(false); news = signal(0);
  days = computed(() => { const l = this.rows(); if (!l) return null; const m = new Map<string, Row[]>(), t = day(new Date().toISOString()), y = day(new Date(Date.now() - 864e5).toISOString()); for (const n of l) { const d = day(n['at']), k = d === t ? 'Today' : d === y ? 'Yesterday' : d; m.set(k, [...(m.get(k) ?? []), n]); } return [...m]; });
  constructor() {
    this.load(); this.api.get('/news').then((r) => this.news.set(r.rows.filter((n: Row) => !n['seen']).length), () => 0);
    let t: any; const again = () => { clearTimeout(t); t = setTimeout(() => this.load(), 500); }; addEventListener('sy-notices', again); inject(DestroyRef).onDestroy(() => { clearTimeout(t); removeEventListener('sy-notices', again); });
  }
  async load(older = false) {
    this.busy.set(true); const l = this.rows() ?? []; const q = new URLSearchParams({ kind: this.kind(), new: this.fresh() ? '1' : '', before: older ? String(l[l.length - 1]?.['id'] ?? '') : '' });
    const r = await this.api.get('/notices?' + q).catch(this.ui.err); this.busy.set(false); if (!r) { this.rows.update((x) => x ?? []); return; }
    this.rows.set(older ? [...l, ...r.rows] : r.rows); this.more.set(r.more); this.unread.set(r.unread); this.kinds.set(r.kinds); this.device.unread.set(r.unread);
  }
  async open(n: Row) { if (!n['seen_at']) { await this.api.post('/notices/seen', { id: n['id'] }).catch(() => 0); this.rows.update((l) => l!.map((x) => (x['id'] === n['id'] ? { ...x, seen_at: new Date().toISOString() } : x))); this.device.count(); } if (n['path']) this.router.navigateByUrl(n['path']); }
  async all() { if (await this.ui.run(this.api.post('/notices/seen', { all: true }).then(() => true))) this.load(); }
}

/** The panel as an app: installing it, the devices of this person, and what may disturb them. */
@Component({
  selector: 'sy-app-devices', imports: [...KIT, TitleCasePipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page" style="max-width:1060px"><div class="head"><div><h1>App and devices</h1><p>Put the panel on your phone or computer like an app. Calls and messages reach you there, also while it is closed.</p></div></div>
    @if (d(); as d) { <div class="g"><div class="stack">
      <section class="panel pad stack"><h2>This device</h2>
        @if (dev.installed()) { <p class="row"><sy-icon name="check" [size]="17" />You are using the app.</p> }
        @else if (dev.offered()) { <p class="muted">The app opens in its own window, with its own picture.</p><button class="btn main fit" (click)="dev.install()"><sy-icon name="download" [size]="16" />Install the app</button> }
        @else if (dev.apple) { <ol><li>Open this page in Safari and tap the share button.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Open the app from there, come back to this page and turn the notices on.</li></ol> }
        @else { <p class="muted">Open the menu of your browser and choose <b>Install app</b> or <b>Add to home screen</b>. In Firefox on a computer the panel stays a normal page.</p> }
        <hr>
        @if (mine(); as m) { <p class="row"><sy-icon name="bell" [size]="17" />Notices are on here.</p><div class="row wrap"><button class="btn small" [disabled]="busy()" (click)="test(m)">Send a test</button><button class="btn small" [disabled]="busy()" (click)="off(m)">Turn off</button></div> }
        @else if (!dev.able()) { <p class="note">{{ dev.apple ? 'On this device notices work after you put the app on the home screen.' : 'This browser cannot show notices while the page is closed. Use Chrome, Edge, Firefox or Safari.' }}</p> }
        @else if (dev.allowed() === 'denied') { <p class="note warn">The browser blocks notices for this page. Allow them next to its address, then open this page again.</p> }
        @else { <p class="muted">Turn them on, and this device tells you about calls and messages.</p><button class="btn main fit" [disabled]="busy()" (click)="on()"><sy-icon name="bell" [size]="16" />Turn notices on</button> }</section>
      <section class="panel pad stack"><h2>Your devices</h2>@for (x of d['devices']; track x['id']) { <div class="dv"><sy-icon [name]="phone(x) ? 'sms' : 'screen'" [size]="18" /><div class="grow"><b>{{ (x['device'] || 'device') | titlecase }}</b><small>{{ x['browser'] }}{{ x['installed'] ? ', app' : '' }}{{ x['mark'] === mark() ? ', this one' : '' }}</small>@if (x['error']) { <small class="bad">{{ x['error'] }}</small> }</div>
          <button class="btn small" [disabled]="busy()" (click)="test(x)" [attr.aria-label]="'Send a test to ' + x['device']">Test</button><button class="btn small" [disabled]="busy()" (click)="drop(x)" [attr.aria-label]="'Remove ' + x['device']">Remove</button></div> } @empty { <p class="muted">No device yet. Open this page on your phone too.</p> }
        <p class="faint">Signing out on a device ends its notices.</p></section></div>
      <form class="panel pad stack" (ngSubmit)="save()"><h2>What reaches your devices</h2><p class="muted">Only while you do not look at the panel. Everything is on the page Notices anyway.</p>
        @for (k of d['kinds']; track k['key']) { <label class="ck"><input type="checkbox" [name]="k['key']" [ngModel]="k['on']" (ngModelChange)="tick(k['key'], $event)"><span><b>{{ k['label'] }}</b><small>{{ k['about'] }}</small></span></label> }
        @if (d['queues']) { <hr><label class="ck"><input type="checkbox" name="stay" [ngModel]="d['stay']" (ngModelChange)="put('stay', $event)" [disabled]="!on1('calls')"><span><b>Stay in my queues when the app is closed</b><small>Callers of your queues ring here until you set yourself to offline.{{ d['devices'].length ? '' : ' For this one of your devices needs notices.' }}</small></span></label> }
        <hr><label class="ck"><input type="checkbox" name="quiet" [ngModel]="d['quiet']" (ngModelChange)="put('quiet', $event)"><span><b>Quiet hours</b><small>No notices then. Calls still ring; for them use do not disturb.</small></span></label>
        @if (d['quiet']) { <div class="row wrap hours"><label class="field"><span>From</span><input class="in" type="time" name="from" required [ngModel]="d['from']" (ngModelChange)="put('from', $event)"></label><label class="field"><span>To</span><input class="in" type="time" name="to" required [ngModel]="d['to']" (ngModelChange)="put('to', $event)"></label></div> }
        <label class="ck"><input type="checkbox" name="plain" [ngModel]="d['plain']" (ngModelChange)="put('plain', $event)"><span><b>Hide names and texts</b><small>The lock screen shows only that there is something.</small></span></label>
        <button class="btn main fit" [disabled]="!dirty() || busy()">Save</button></form></div> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:18px;align-items:start}h2{font-size:16px}.fit{justify-self:start}ol{margin:0;padding-left:20px;display:grid;gap:6px}hr{border:0;border-top:1px solid var(--line);margin:2px 0;width:100%}.dv{display:flex;gap:12px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}h2+.dv{border:0}.dv b,.dv small{display:block}small{color:var(--ink-2)}small.bad{color:var(--bad)}
    .ck{display:flex;gap:11px;align-items:flex-start}.ck input{margin-top:3px}.ck b,.ck small{display:block}.ck b{font-weight:560}.hours{padding-left:28px;gap:14px}.hours .in{width:130px}@media(max-width:860px){.g{grid-template-columns:1fr}}`,
})
export class AppDevices {
  private api = inject(Api); private ui = inject(Ui); dev = inject(Device); d = signal<Row | null>(null); dirty = signal(false); busy = signal(false); mark = signal('');
  mine = computed(() => (this.dev.here() ? this.d()?.['devices'].find((x: Row) => x['mark'] === this.mark()) : null)); phone = (x: Row) => /phone|android|ipad/i.test(x['device']);
  on1 = (k: string) => !!this.d()?.['kinds'].find((x: Row) => x['key'] === k)?.['on'];
  constructor() { effect(() => { this.dev.here(); untracked(() => { if (!this.dirty()) this.load(); }); }); }
  async load() { const r = await this.api.get('/app').catch(this.ui.err); if (!r) return; const h = this.dev.here(); this.mark.set(h ? r.devices.find((x: Row) => x['here'])?.mark ?? '' : ''); this.d.set(r); this.dirty.set(false); }
  put(k: string, v: any) { this.dirty.set(true); this.d.update((d) => ({ ...d!, [k]: v })); }
  tick(k: string, on: boolean) { this.put('kinds', this.d()!['kinds'].map((x: Row) => (x['key'] === k ? { ...x, on } : x))); }
  private async work(p: () => Promise<any>, ok = '') { this.busy.set(true); const r = await this.ui.run(p().then(() => true), ok); this.busy.set(false); return r; }
  async save() { const d = this.d()!; if (await this.work(() => this.api.put('/app', { tell: Object.fromEntries(d['kinds'].map((k: Row) => [k['key'], k['on']])), stay: d['stay'], plain: d['plain'], quiet: d['quiet'], from: d['from'], to: d['to'] }), 'Saved.')) this.dirty.set(false); }
  async on() { if (await this.work(() => this.dev.on(this.d()!['key']), 'Notices are on.')) this.load(); }
  async off(m: Row) { if (await this.work(() => this.api.del('/app/devices/' + m['id']).then(() => this.dev.off()), 'Notices are off on this device.')) this.load(); }
  test(x: Row) { return this.work(() => this.api.post(`/app/devices/${x['id']}/test`), 'Sent. It appears there in a moment.'); }
  async drop(x: Row) { if (x['id'] === this.mine()?.['id']) return this.off(x); if (await this.work(() => this.api.del('/app/devices/' + x['id']), 'Removed.')) this.load(); }
}
