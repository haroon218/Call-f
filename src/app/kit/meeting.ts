import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row, day, hhmm, parts, zone } from '../core/util';
import { Drawer, Pick } from './basic';
import { Record_ } from './record';
import { Tel } from './tel';

export const MEET: Record<string, [string, string]> = { phone: ['phone', 'Phone call'], video: ['video', 'Video call'], visit: ['building', 'In person'], whatsapp: ['whatsapp', 'WhatsApp'], busy: ['lock', 'Not free'] };
export const period = (a: string, b: string) => { const x = parts(a), y = parts(b); return new Date(a).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone() }) + ', ' + hhmm(x.min) + ' to ' + (x.key === y.key ? '' : day(b) + ', ') + hhmm(y.min); };

/** One meeting: when, where, with whom, and what became of it. */
@Component({
  selector: 'sy-meeting', imports: [Drawer, Icon, Record_, RouterLink, Tel, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (!form()) { <sy-drawer [title]="m()?.['title'] || 'Meeting'" [width]="460" (close)="close.emit()">
      @if (m(); as m) { <div class="stack"><div class="row"><span class="face"><sy-icon [name]="how()[0]" [size]="17" /></span><div class="grow"><b>{{ span() }}</b><small>{{ how()[1] }}</small></div><span [class]="'tag ' + (m['status'] | tone)">{{ m['status'] | words }}</span></div>
        <dl><dt>Who</dt><dd>{{ m['user_id_label'] }}</dd>@if (m['contact_id']) { <dt>Contact</dt><dd class="row"><a [routerLink]="['/contacts', m['contact_id']]" (click)="close.emit()">{{ m['contact_id_label'] }}</a>@if (m['contact_phone']) { <sy-tel icon [n]="m['contact_phone']" [who]="m['contact_id_label']" /> }</dd> }
          @if (m['place']) { <dt>{{ link() ? 'Link' : 'Place' }}</dt><dd>@if (link()) { <a [href]="m['place']" target="_blank" rel="noopener noreferrer">{{ m['place'] }}</a> } @else { {{ m['place'] }} }</dd> }@if (m['deal_id']) { <dt>Deal</dt><dd>{{ m['deal_id_label'] }}</dd> }@if (m['page_id']) { <dt>Booked on</dt><dd>{{ m['page_id_label'] }}</dd> }
          @for (a of m['guest']?.answers ?? []; track $index) { <dt class="q">{{ a[0] }}</dt><dd>{{ a[1] }}</dd> }</dl>
        @if (m['notes']) { <p class="note tx">{{ m['notes'] }}</p> }
        @if (edit && m['kind'] !== 'busy') { @if (over()) { <div class="row wrap ask"><span class="grow">{{ m['status'] === 'planned' ? 'Did it take place?' : 'What became of it' }}</span><button class="btn small" [class.main]="m['status'] === 'held'" (click)="set('held')">It took place</button><button class="btn small" [class.main]="m['status'] === 'missed'" (click)="set('missed')">Guest did not come</button></div> } }
      </div> } @else { <div class="skeleton" style="height:180px"></div> }
      <ng-container foot>@if (m()?.['status'] === 'planned' && edit && !over()) { <button class="btn quiet danger" style="margin-right:auto" (click)="cancel()">Cancel meeting</button> }@if (link() && m()?.['status'] === 'planned' && ours()) { <button class="btn main" (click)="enter()">Go into the meeting</button> } @else if (link() && m()?.['status'] === 'planned') { <a class="btn main" [href]="m()!['place']" target="_blank" rel="noopener noreferrer">Join</a> }@if (edit) { <button class="btn" (click)="form.set(true)"><sy-icon name="edit" [size]="16" />Edit</button> }</ng-container></sy-drawer> }
    @else { <sy-record res="meetings" [id]="id()" (close)="form.set(false)" (saved)="after($event)" /> }`,
  styles: 'small{display:block;color:var(--ink-3)}dl{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;padding:14px 16px;background:var(--surface);border:1px solid var(--line);border-radius:10px}dt{color:var(--ink-3)}.q{max-width:16ch}dd{overflow-wrap:anywhere;font-weight:560}dd sy-tel{margin:-6px 0}.tx{white-space:pre-wrap}.ask{padding-top:4px}',
})
export class Meeting {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); id = input.required<number>(); close = output<void>(); changed = output<void>(); m = signal<Row | null>(null); form = signal(false); edit = this.api.can('contacts.edit');
  how = computed(() => MEET[this.m()?.['kind']] ?? MEET['phone']); link = computed(() => /^https?:\/\//.test(this.m()?.['place'] ?? '')); span = computed(() => period(this.m()!['starts_at'], this.m()!['ends_at'])); over = computed(() => !!this.m() && this.m()!['status'] !== 'cancelled' && Date.parse(this.m()!['starts_at']) < Date.now());
  constructor() { effect(() => { this.id(); untracked(() => this.load()); }); }
  async load() { try { this.m.set(await this.api.get('/r/meetings/' + this.id())); } catch (e) { this.ui.err(e); this.close.emit(); } }
  after(r: Row) { this.changed.emit(); if (r['deleted']) this.close.emit(); else this.load(); }
  ours = computed(() => !!this.m()?.['video'] && this.api.can('video.host')); async enter() { const r = await this.ui.run(this.api.get('/video-of-meeting/' + this.id())); if (r) { this.close.emit(); void this.router.navigateByUrl(`/video-rooms/${r['id']}/meet`); } }
  async set(status: string) { if (await this.ui.run(this.api.patch('/r/meetings/' + this.id(), { status }).then(() => true), 'Saved.')) { this.changed.emit(); this.load(); } }
  async cancel() { if (await this.ui.confirm('Cancel this meeting?', this.m()!['invite'] || this.m()!['page_id'] ? 'The guest gets an email about it.' : 'It stays in the history of the contact.', 'Cancel meeting')) { await this.set('cancelled'); this.close.emit(); } }
}

/** Finds a free time on a booking page and books it for a contact. */
@Component({
  selector: 'sy-slots', imports: [Drawer, Pick, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer title="Find a free time" [width]="520" (close)="close.emit()"><div class="stack">@if (!contact()) { <div><label class="label" for="sc">Contact</label><sy-pick ref="contacts" [id]="'sc'" (chosen)="who.set($event?.['id'] ?? null)" /></div> }
      @if (pages(); as l) { @if (!l.length) { <div class="empty"><h3>No booking page yet</h3><p>A booking page says who can be booked and when. An administrator adds it under Sales.</p></div> } @else { <label class="field"><span>What for</span><select class="in" (change)="load(+$any($event.target).value)">@for (p of l; track p['id']) { <option [value]="p['id']">{{ p['name'] }}, {{ p['minutes'] }} min</option> }</select></label>
        @if (days(); as d) { @for (x of d; track x[0]) { <section><h3>{{ name(x[0]) }}</h3><div class="t">@for (t of x[1]; track t.at) { <button class="btn small num" [disabled]="busy()" (click)="book(t)">{{ t.label }}</button> }</div></section> } @empty { <p class="faint">There is no free time.</p> } } @else { <div class="skeleton" style="height:220px"></div> } } }</div></sy-drawer>`,
  styles: 'h3{font-size:14px;margin-bottom:8px}.t{display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:7px}',
})
export class Slots {
  private api = inject(Api); private ui = inject(Ui); contact = input<number | null>(null); close = output<void>(); booked = output<void>(); who = signal<number | null>(null); pages = signal<Row[] | null>(null); page = 0; days = signal<[string, Row[]][] | null>(null); busy = signal(false);
  constructor() { this.api.get('/r/booking_pages?size=100&f.enabled=true').then((r) => { this.pages.set(r.rows); if (r.rows[0]) this.load(r.rows[0].id); }, this.ui.err); }
  name = (k: string) => new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  async load(id: number) { this.page = id; this.days.set(null); const r = await this.ui.run(this.api.get(`/booking-pages/${id}/times`)); if (!r || this.page !== id) return; const m = new Map<string, Row[]>(); for (const t of r.times) { const p = parts(t.at); if (!m.has(p.key)) { if (m.size === 14) break; m.set(p.key, []); } m.get(p.key)!.push({ at: t.at, label: hhmm(p.min) }); } this.days.set([...m]); }
  async book(t: Row) { const c = this.contact() ?? this.who(); if (!c) { this.ui.say('Choose a contact first.', 'error'); return; } this.busy.set(true); const r = await this.ui.run(this.api.post(`/booking-pages/${this.page}/book`, { at: t['at'], contact_id: c })); this.busy.set(false); if (r) { this.ui.say(`Booked with ${r.user}.`); this.booked.emit(); this.close.emit(); } else this.load(this.page); }
}
