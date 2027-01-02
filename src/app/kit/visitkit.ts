import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';
import { Drawer, Pick } from './basic';
import { Many } from './many';

const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), SHORT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
/** A day like 2026-06-01 in words. It has no time zone. */
export const dayWords = (d: string, short = false) => (d ? (short ? SHORT : LONG).format(new Date(d.slice(0, 10) + 'T12:00:00')) : '');
export const dayPlus = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const VISIT: Row = { planned: 'Planned', there: 'There now', done: 'Done', nobody: 'Nobody there', missed: 'Did not happen', cancelled: 'Cancelled' };
export const WENT: Row = { good: 'Went well', later: 'Not yet', no: 'Not interested' };
/** One word for the state, and how it went. */
export const visitSays = (v: Row) => (v['status'] === 'done' ? WENT[v['result']] ?? 'Done' : VISIT[v['status']]);
export const visitTag = (v: Row) => (v['status'] === 'there' ? 'tag ring' : v['status'] === 'done' && v['result'] === 'good' ? 'tag free' : ['nobody', 'missed'].includes(v['status']) || v['result'] === 'no' ? 'tag bad' : 'tag');
/** The way to a customer in the map program of the phone. */
export const mapTo = (v: Row) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(v['lat'] !== null && v['lat'] !== undefined ? v['lat'] + ',' + v['lng'] : [v['address'], v['city']].filter(Boolean).join(', ') || v['name']);
/** Several stops in a row. The map takes nine between the start and the end. */
export const mapAll = (l: Row[]) => { const at = (v: Row) => (v['lat'] !== null ? v['lat'] + ',' + v['lng'] : [v['address'], v['city']].filter(Boolean).join(', ')), o = l.filter((v) => v['lat'] !== null || v['address']).slice(0, 10); return o.length < 2 ? '' : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(at(o[o.length - 1])) + '&waypoints=' + encodeURIComponent(o.slice(0, -1).map(at).join('|')); };
/** Where this phone is. Nothing when it does not know, or when the person does not want to say. */
export const whereNow = () => new Promise<Row | null>((ok) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }), () => ok(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }) : ok(null)));

/** The stops of a day as a drawing: where they lie to each other, and the way between them. */
@Component({
  selector: 'sy-way', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (p().length) { <svg viewBox="0 0 320 220" role="img" [attr.aria-label]="'The way through ' + p().length + ' stops'"><path class="done" [attr.d]="line(true)" /><path [attr.d]="line(false)" />@for (s of p(); track s.id) { <g [attr.class]="s.status" [attr.transform]="'translate(' + s.x + ' ' + s.y + ')'" (click)="go.emit(s.id)"><title>{{ s.n + '. ' + s.name }}</title><circle r="11" /><text dy="4">{{ s.n }}</text></g> }</svg>
      <p class="faint">{{ 'North is up. ' + wide() + ' km from side to side.' }}</p> }`,
  styles: ':host{display:block}svg{width:100%;height:auto;display:block;background:radial-gradient(circle,var(--line) 1px,transparent 1.2px) 0 0/16px 16px;border-radius:10px}path{fill:none;stroke:var(--accent);stroke-width:2.2;stroke-linejoin:round}path.done{stroke:var(--ink-3);stroke-dasharray:3 4}g{cursor:pointer}circle{fill:var(--accent);stroke:var(--panel);stroke-width:2.5}text{fill:#fff;font-size:11.5px;font-weight:640;text-anchor:middle}.done circle,.nobody circle,.missed circle{fill:var(--ink-3)}.there circle{fill:var(--panel);stroke:var(--accent)}.there text{fill:var(--accent)}p{margin:8px 0 0;font-size:12.5px}',
})
export class Way {
  stops = input.required<Row[]>(); go = output<number>();
  private box = computed(() => { const l = this.stops().filter((s) => s['lat'] !== null && s['lat'] !== undefined); if (!l.length) return null; const a = l.map((s) => s['lat']), b = l.map((s) => s['lng']), mid = (Math.max(...a) + Math.min(...a)) / 2, k = Math.cos((mid * Math.PI) / 180), h = Math.max(...a) - Math.min(...a), w = (Math.max(...b) - Math.min(...b)) * k; return { mid, lng: (Math.max(...b) + Math.min(...b)) / 2, k, s: Math.min(180 / Math.max(h, 0.002), 280 / Math.max(w, 0.002)), w }; });
  p = computed(() => { const b = this.box(); if (!b) return []; const l = this.stops().map((s, i) => ({ n: i + 1, id: s['id'], name: s['name'], status: s['status'], lat: s['lat'], x: 0, y: 0, lng: s['lng'] })).filter((s) => s.lat !== null && s.lat !== undefined).map((s) => ({ ...s, x: Math.round(160 + (s.lng - b.lng) * b.k * b.s), y: Math.round(110 - (s.lat - b.mid) * b.s) }));
    for (let t = 0; t < 30; t++) for (const a of l) for (const c of l) if (a !== c) { const dx = c.x - a.x || 0.5, dy = c.y - a.y || 0.5, d = Math.hypot(dx, dy); if (d < 23) { const m = (23 - d) / 2 / d; c.x = Math.min(308, Math.max(12, c.x + dx * m)); c.y = Math.min(208, Math.max(12, c.y + dy * m)); a.x = Math.min(308, Math.max(12, a.x - dx * m)); a.y = Math.min(208, Math.max(12, a.y - dy * m)); } } return l; });
  wide = computed(() => { const b = this.box()!, km = (320 / b.s) * 111.3; return km < 10 ? km.toFixed(1) : Math.round(km); });
  line(done: boolean) { const l = this.p(), n = l.findIndex((s) => s.status === 'planned'), cut = n < 0 ? l.length : Math.max(n, 1); return (done ? l.slice(0, cut) : l.slice(cut - 1)).map((s, i) => (i ? 'L' : 'M') + s.x + ' ' + s.y).join(''); }
}

/** Plan one visit or several. */
@Component({
  selector: 'sy-visit-new', imports: [Drawer, FormsModule, Icon, Many, Pick, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="contact() ? 'Plan a visit' : 'Plan visits'" [width]="480" (close)="close.emit()"><form id="vn" class="stack" (ngSubmit)="save()">
      @if (!contact()) { <div class="field"><span class="label">Customers</span><sy-many ref="contacts" label="Customer" [value]="who()" (valueChange)="who.set($event)" />@if (bad('contact_id') || bad('contact_ids'); as e) { <p class="err" role="alert">{{ e }}</p> }</div>
        @if (ideas().length) { <div class="ideas"><span class="label">Worth a visit</span>@for (i of ideas(); track i['id']) { <button type="button" (click)="take(i)"><sy-icon name="plus" [size]="14" /><span><b>{{ i['name'] }}</b><small>{{ hint(i) }}</small></span></button> }</div> } }
      <div class="two"><label class="field"><span>Day</span><input class="in" type="date" name="day" required [min]="today()" [(ngModel)]="day" (ngModelChange)="suggest()">@if (bad('day'); as e) { <p class="err" role="alert">{{ e }}</p> }</label>
        @if (who().length < 2) { <label class="field"><span>Time</span><input class="in" type="time" name="at" [(ngModel)]="at"><small class="help">Only if you agreed on one.</small>@if (bad('at'); as e) { <p class="err" role="alert">{{ e }}</p> }</label> }</div>
      @if (others) { <div class="field"><span class="label">Who goes</span><sy-pick ref="users" label="Who goes" [value]="user" (valueChange)="user = $event; suggest()" />@if (bad('user_id'); as e) { <p class="err" role="alert">{{ e }}</p> }</div> }
      <div class="field"><span class="label">Kind of visit</span><sy-pick ref="visit_kinds" label="Kind of visit" placeholder="None" [value]="kind" (valueChange)="kind = $event" />@if (bad('kind_id'); as e) { <p class="err" role="alert">{{ e }}</p> }</div>
      <label class="field"><span>What for</span><input class="in" name="aim" maxlength="300" placeholder="Show the new colours" [(ngModel)]="aim"></label></form>
    <ng-container foot><button class="btn" (click)="close.emit()">Cancel</button><button class="btn main" form="vn" [disabled]="busy() || !who().length">{{ who().length > 1 ? 'Plan ' + who().length + ' visits' : 'Plan the visit' }}</button></ng-container></sy-drawer>`,
  styles: '.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ideas{display:grid;gap:2px}.ideas button{display:flex;gap:9px;align-items:center;padding:7px 9px;border:0;background:none;border-radius:8px;font:inherit;color:var(--ink);text-align:start;cursor:pointer;min-width:0}.ideas button:hover{background:var(--hover)}.ideas sy-icon{color:var(--accent);flex:none}.ideas b{font-weight:560;font-size:14px}.ideas small{display:block;color:var(--ink-3);font-size:12.5px}',
})
export class VisitNew {
  private api = inject(Api); private ui = inject(Ui); contact = input(0); deal = input(0); ids = input<number[]>([]); on = input(''); by = input(0); close = output<void>(); done = output<number[]>();
  who = signal<number[]>([]); ideas = signal<Row[]>([]); busy = signal(false); why = signal<ApiError | null>(null); others = this.api.can('visits.edit'); today = signal(new Date().toLocaleDateString('en-CA'));
  day = ''; at = ''; aim = ''; kind: number | null = null; user: number | null = null;
  constructor() { effect(() => { const c = this.contact(), l = this.ids(); untracked(() => { this.who.set(c ? [c] : [...l]); this.day = this.on() || this.today(); this.user = this.by() || this.api.me()?.id || null; this.suggest(); }); }); }
  bad = (f: string) => (this.why()?.field === f ? this.why()!.message : '');
  hint = (i: Row) => [i['km'] !== null && i['km'] <= 20 ? `${i['km']} km from ${i['near']}` : i['area'] || i['city'], i['last'] ? 'last visit ' + dayWords(i['last'], true) : 'never visited'].filter(Boolean).join(', ');
  async suggest() { if (this.contact() || this.ids().length || !this.day) return; const r = await this.api.get(`/visit-ideas?day=${this.day}${this.user ? '&user=' + this.user : ''}`).catch(() => null); if (r) this.ideas.set(r.rows.filter((x: Row) => !this.who().includes(x['id'])).slice(0, 6)); }
  take(i: Row) { this.who.update((l) => [...l, i['id']]); this.ideas.update((l) => l.filter((x) => x !== i)); }
  async save() { this.busy.set(true); this.why.set(null); try { const r = await this.api.post('/visits', { contact_ids: this.who(), day: this.day, at: this.who().length === 1 ? this.at : '', user_id: this.user ?? 0, kind_id: this.kind ?? 0, deal_id: this.deal() || 0, aim: this.aim }); const n = r.ids.length, left = this.who().length - n; this.ui.say((n === 1 ? 'The visit is planned' : n + ' visits are planned') + ' for ' + dayWords(this.day) + '.' + (left ? ` ${left} had one on this day already.` : '')); this.done.emit(r.ids); this.close.emit(); } catch (e) { if (e instanceof ApiError && e.field) this.why.set(e); else this.ui.err(e); } finally { this.busy.set(false); } }
}

/** Visits, area and place of a customer, on their page. */
@Component({
  selector: 'sy-visit-box', imports: [FormsModule, Icon, Pick, RouterLink, VisitNew, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @let p = d['place']; <section class="panel pad"><div class="row wrap"><h2 class="grow">Visits</h2>@if (p.lat !== null || p.address || p.city) { <a class="btn small" [href]="map(p)" target="_blank" rel="noopener"><sy-icon name="route" [size]="14" />Way there</a> }<button class="btn small" (click)="plan.set(true)"><sy-icon name="plus" [size]="14" />Plan a visit</button></div>
      @for (v of d['next']; track v.id) { <a class="v" [routerLink]="['/visits', v.id]"><b>{{ v.status === 'there' ? 'There now' : say(v.day) + (v.at ? ', ' + v.at : '') }}</b><span>{{ v.person || 'Nobody yet' }}</span></a> }
      @for (v of d['last']; track v.id) { <a class="v old" [routerLink]="['/visits', v.id]"><b>{{ say(v.day) }}</b><span>{{ (v.person ? v.person + ': ' : '') + (v.notes || says(v)) }}</span><span [class]="tag(v)">{{ says(v) }}</span></a> } @empty { @if (!d['next'].length) { <p>Nobody of your team was here yet.</p> } }
      <dl><dt>Area</dt><dd>@if (edit && p.areas) { @if (area()) { <div class="row wrap"><sy-pick ref="areas" label="Area" placeholder="No area" [value]="p.area_id" (valueChange)="put({ area_id: $event, auto: !$event })" /><button class="lnk" (click)="put({ auto: true })">By the address</button></div> } @else { <button class="lnk" (click)="area.set(true)">{{ p.area || 'In no area' }}</button>@if (p.area_by_hand) { <small>chosen by hand</small> } } } @else { {{ p.area || 'In no area' }} }</dd>
        <dt>Place on the map</dt><dd>@if (spot()) { <form class="row wrap" (ngSubmit)="put({ text: text })"><input class="in grow" name="t" aria-label="Place on the map" placeholder="31.5204, 74.3587 or the address of a map" [(ngModel)]="text"><button class="btn small">Save</button><button type="button" class="btn small quiet" (click)="here()">I am there now</button></form>@if (err()) { <p class="err" role="alert">{{ err() }}</p> } } @else if (edit) { <button class="lnk" (click)="text = p.lat === null ? '' : p.lat + ', ' + p.lng; spot.set(true)">{{ p.lat === null ? 'Not known yet' : 'Known' }}</button><small>{{ p.lat === null ? 'The first visit fills it in.' : from[p.place_from] }}</small> } @else { {{ p.lat === null ? 'Not known yet' : 'Known' }} }</dd></dl></section> }
    @if (plan()) { <sy-visit-new [contact]="id()" (close)="plan.set(false)" (done)="load()" /> }`,
  styles: ':host{display:block}section{display:grid;gap:9px}h2{font-size:15px;margin:0}p{margin:0;color:var(--ink-2);font-size:14px}.v{display:flex;gap:12px;align-items:baseline;padding:9px 11px;border-radius:9px;background:var(--accent-soft);color:var(--ink);font-size:14px;text-decoration:none;min-width:0}.v.old{background:none;border-top:1px solid var(--line);border-radius:0;padding:9px 0 0}.v b{font-weight:600;white-space:nowrap}.v>span:not(.tag){flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-2)}dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:4px 0 0;font-size:14px;border-top:1px solid var(--line);padding-top:11px}dt{color:var(--ink-3)}dd{margin:0;min-width:0}.lnk{border:0;background:none;padding:0;font:inherit;color:var(--accent);cursor:pointer}small{color:var(--ink-3);font-size:12.5px;margin-left:8px}.err{margin-top:6px}',
})
export class VisitBox {
  private api = inject(Api); private ui = inject(Ui); id = input.required<number>(); d = signal<Row | null>(null); plan = signal(false); area = signal(false); spot = signal(false); err = signal(''); text = ''; edit = this.api.can('contacts.edit'); map = mapTo; says = visitSays; tag = visitTag; say = (d: string) => dayWords(d, true);
  from: Row = { hand: 'Written by hand.', visit: 'From the first visit.', chat: 'The customer sent it in a chat.', address: 'From the address.' };
  constructor() { effect(() => { this.id(); untracked(() => { this.d.set(null); this.area.set(false); this.spot.set(false); this.load(); }); }); inject(Live).soon(['field_visits'], () => this.load(), inject(DestroyRef), 500); }
  load() { const n = this.id(); if (+n && this.api.mod('crm') && this.api.can('visits.view')) this.api.get(`/contacts/${n}/place`).then((d) => n === this.id() && this.d.set(d)).catch(() => null); }
  async put(v: Row) { this.err.set(''); try { this.d.set(await this.api.put(`/contacts/${this.id()}/place`, v)); this.area.set(false); this.spot.set(false); } catch (e) { if (e instanceof ApiError && e.field === 'text') this.err.set(e.message); else this.ui.err(e); } }
  async here() { const p = await whereNow(); if (p) this.put({ text: `${p['lat'].toFixed(6)}, ${p['lng'].toFixed(6)}` }); else this.err.set('This device does not say where it is. Allow it in your browser.'); }
}

/** Sign with a finger or the mouse. */
@Component({
  selector: 'sy-sign', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (value()) { <img [src]="value()" alt="Signature">@if (!off()) { <button type="button" class="lnk" (click)="put.emit('')">Sign again</button> } } @else if (!off()) { <canvas #c width="640" height="220" role="img" [attr.aria-label]="label()" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointercancel)="up()"></canvas><div class="row"><small class="grow">Sign in the field above.</small><button type="button" class="btn small quiet" [disabled]="!ink()" (click)="wipe()">Clear</button><button type="button" class="btn small" [disabled]="!ink()" (click)="take()">Keep the signature</button></div> } @else { <small>Not signed</small> }`,
  styles: ':host{display:grid;gap:7px;justify-items:start}canvas{width:100%;max-width:480px;aspect-ratio:640/220;border:1px solid var(--line-2,var(--line));border-radius:10px;background:#fff;touch-action:none;cursor:crosshair}img{max-width:320px;width:100%;border:1px solid var(--line);border-radius:10px;background:#fff}.row{width:100%;max-width:480px}small{color:var(--ink-3);font-size:12.5px}.lnk{border:0;background:none;padding:0;font:inherit;color:var(--accent);cursor:pointer}',
})
export class Sign {
  value = input(''); label = input('Signature'); off = input(false); put = output<string>(); ink = signal(false); private on = false; private c = viewChild<ElementRef<HTMLCanvasElement>>('c');
  private at(e: PointerEvent) { const c = this.c()!.nativeElement, r = c.getBoundingClientRect(); return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height] as const; }
  down(e: PointerEvent) { const x = this.c()!.nativeElement.getContext('2d')!; (e.target as Element).setPointerCapture?.(e.pointerId); this.on = true; x.lineWidth = 3.4; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#16213a'; x.beginPath(); x.moveTo(...this.at(e)); }
  move(e: PointerEvent) { if (!this.on) return; const x = this.c()!.nativeElement.getContext('2d')!; x.lineTo(...this.at(e)); x.stroke(); this.ink.set(true); }
  up() { this.on = false; }
  wipe() { const c = this.c()!.nativeElement; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); this.ink.set(false); }
  take() { this.put.emit(this.c()!.nativeElement.toDataURL('image/png')); this.ink.set(false); }
}
