import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row, since } from '../core/util';
import { Drawer } from './basic';

/** Seconds as people say them: 45 min, 1 h 30 min. */
export const spent = (s?: number | null) => { const m = Math.max(s ? 1 : 0, Math.round((s || 0) / 60)), h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** The time that people spent on one ticket. */
@Component({
  selector: 'sy-ticket-time', imports: [Drawer, FormsModule, Icon, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (time()?.['on']) { <section class="panel pad"><div class="row"><h2 class="grow">Time spent</h2>@if (total()) { <b class="num">{{ spent(total()) }}</b> }</div>
      @if (mine(); as m) { <div class="run"><span class="dot busy"></span><b class="num">{{ since(m['started_at']) | clock }}</b><input class="in" maxlength="1000" placeholder="What did you do?" aria-label="What did you do?" [ngModel]="note()" (ngModelChange)="note.set($event)" (keydown.enter)="clock(false)"><button class="btn small main" [disabled]="busy()" (click)="clock(false)">Stop</button></div> }
      @else if (edit()) { <div class="row two"><button class="btn small" [disabled]="busy()" (click)="clock(true)"><sy-icon name="play" [size]="14" />Start the clock</button><button class="btn small" (click)="write()"><sy-icon name="edit" [size]="14" />Write it down</button></div> }
      @if (done().length || others().length) { <ul>@for (x of others(); track x['id']) { <li><span class="dot busy"></span><div class="grow"><b class="cut">{{ x['who'] }}</b><small>works on it since {{ x['started_at'] | when }}</small></div></li> }
        @for (x of all() ? done() : done().slice(0, 4); track x['id']) { <li><div class="grow"><b class="cut">{{ x['note'] || 'Work on this ticket' }}</b><small>{{ x['who'] }}, {{ x['started_at'] | when }}</small>@if (x['bill_id']) { <small>@if (bills) { <a [routerLink]="['/customer-invoices', x['bill_id']]">{{ x['bill'] ? 'On invoice ' + x['bill'] : 'On a draft invoice' }}</a> } @else { On an invoice }</small> } @else if (x['billable']) { <small class="pay">Can be charged</small> }</div>
          <span class="num">{{ spent(x['seconds']) }}</span>@if (may(x)) { <button class="icon" [attr.aria-label]="'Change ' + spent(x['seconds']) + ' of ' + x['who']" (click)="write(x)"><sy-icon name="edit" [size]="14" /></button> }</li> }</ul>
        @if (done().length > 4 && !all()) { <button class="btn small quiet" (click)="all.set(true)">Show all {{ done().length }}</button> } }
      @if (open() && bills && contact()) { <button class="btn small wide" [disabled]="busy()" (click)="bill()"><sy-icon name="file" [size]="14" />Make an invoice for {{ spent(open()) }}</button> }</section> }
    @if (form(); as f) { <sy-drawer [title]="f['id'] ? 'Change the time' : 'Write down time'" [mid]="true" [width]="440" (close)="form.set(null)"><form class="stack" id="ttf" (ngSubmit)="save()">
        <div class="row"><label class="field grow"><span>Hours</span><input class="in" type="number" min="0" max="24" name="h" [(ngModel)]="f['h']"></label><label class="field grow"><span>Minutes</span><input class="in" type="number" min="0" max="59" name="m" [(ngModel)]="f['m']" autofocus></label></div>
        <label class="field"><span>Day</span><input class="in" type="date" name="d" [max]="today()" [(ngModel)]="f['day']"></label>
        <label class="field"><span>What was done</span><textarea class="in" rows="3" name="n" maxlength="1000" [(ngModel)]="f['note']"></textarea></label>
        <label class="row"><input type="checkbox" name="b" [(ngModel)]="f['billable']"><span>The customer pays for it</span></label>
        @if (bad()) { <p class="err" role="alert">{{ bad() }}</p> }</form>
      <ng-container foot>@if (f['id']) { <button class="btn danger" [disabled]="busy()" (click)="drop(f)">Delete</button><span class="grow"></span> }<button class="btn" (click)="form.set(null)">Cancel</button><button class="btn main" form="ttf" [disabled]="busy()">Save</button></ng-container></sy-drawer> }`,
  styles: `.run{display:grid;grid-template-columns:auto 1fr auto;gap:8px 10px;align-items:center;margin-top:10px;padding:10px 12px;border-radius:8px;background:var(--busy-bg)}.run b{font-size:17px}.run .in{grid-column:1/-1;grid-row:2}.run .btn{grid-column:3;grid-row:1}.two{margin-top:10px;gap:8px}.two .btn{flex:1}ul{margin-top:6px}li{display:flex;gap:9px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li b{display:block;font-weight:560}small{display:block;color:var(--ink-3);font-size:12.5px}small.pay{color:var(--accent)}li .num{white-space:nowrap}li .dot{margin-top:7px}li>.grow{min-width:0}.icon{margin-top:-4px}.wide{width:100%;margin-top:8px}`,
})
export class TicketTime {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router);
  id = input.required<number>(); time = input<Row | null>(null); edit = input(false); contact = input<number | null>(null); changed = output();
  busy = signal(false); all = signal(false); note = signal(''); form = signal<Row | null>(null); bad = signal(''); since = since; spent = spent; today = today;
  private me = this.api.me()?.['id']; bills = this.api.can('bills.edit') && !!this.api.def('bills');
  private rows = computed<Row[]>(() => this.time()?.['rows'] ?? []);
  mine = computed(() => this.rows().find((x) => x['seconds'] === null && x['user_id'] === this.me));
  others = computed(() => this.rows().filter((x) => x['seconds'] === null && x['user_id'] !== this.me)); done = computed(() => this.rows().filter((x) => x['seconds'] !== null));
  total = computed(() => this.done().reduce((s, x) => s + x['seconds'], 0)); open = computed(() => this.done().filter((x) => x['billable'] && !x['bill_id']).reduce((s, x) => s + x['seconds'], 0));
  may = (x: Row) => this.edit() && !x['bill_id'] && (x['user_id'] === this.me || this.api.can('time.edit'));
  private async go(p: Promise<any>, ok = '') { this.busy.set(true); const r = await this.ui.run(p.then((x) => x ?? true), ok); this.busy.set(false); this.changed.emit(); return r; }
  async clock(on: boolean) { const r = await this.go(this.api.post(`/tickets/${this.id()}/clock`, { on, note: on || !this.note().trim() ? null : this.note().trim() })); if (r) { this.note.set(''); if (r['stopped']) this.ui.say('Your clock on the other ticket was stopped.', 'info'); } }
  write(x?: Row) { this.bad.set(''); const m = x ? Math.max(1, Math.round(x['seconds'] / 60)) : 0, d = x ? new Date(x['started_at']) : new Date(); this.form.set({ id: x?.['id'], h: Math.floor(m / 60), m: x ? m % 60 : 15, day: x ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : today(), was: x, note: x?.['note'] ?? '', billable: x ? x['billable'] : !!this.time()?.['bill'] }); }
  async save() {
    const f = this.form()!, day = f['was'] && new Date(new Date(f['was']['started_at']).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) === f['day'] ? '' : f['day'], v = { minutes: (+f['h'] || 0) * 60 + (+f['m'] || 0), note: f['note'], billable: f['billable'], day };
    this.busy.set(true); try { await (f['id'] ? this.api.put('/ticket-times/' + f['id'], v) : this.api.post(`/tickets/${this.id()}/time`, v)); this.form.set(null); this.changed.emit(); } catch (e) { if (e instanceof ApiError) this.bad.set(e.message); else this.ui.err(e); } this.busy.set(false);
  }
  async drop(f: Row) { if (await this.go(this.api.del('/ticket-times/' + f['id']), 'Deleted.')) this.form.set(null); }
  async bill() { const r = await this.go(this.api.post(`/tickets/${this.id()}/bill`, {})); if (r) this.router.navigate(['/customer-invoices', r['id']]); }
}

/** The clock that runs, at the top of every page, so that nobody forgets it. */
@Component({
  selector: 'sy-ticket-clock', imports: [Icon, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (c(); as c) { <a class="pill" [routerLink]="['/tickets', c['ticket_id']]" [title]="'Your clock runs on ' + c['ref'] + ' ' + c['subject']"><sy-icon name="ticket" [size]="16" /><span class="lb">{{ c['ref'] }}</span><span class="num">{{ since(c['started_at']) | clock }}</span></a> }`,
  styles: `.pill{display:flex;align-items:center;gap:8px;height:34px;padding:0 11px;border-radius:6px;font-weight:600;background:var(--busy-bg);color:var(--busy);white-space:nowrap}@media(max-width:900px){.lb,.pill .num{display:none}.pill{padding:0 9px}}`,
})
export class TicketClock {
  private api = inject(Api); c = signal<Row | null>(null); since = since;
  constructor() { const live = inject(Live), ref = inject(DestroyRef); live.on('ticket_clock', () => this.load(), ref); live.on('hello', () => this.load(), ref); effect(() => { this.api.me(); this.load(); }); }
  private async load() { if (!this.api.can('tickets.edit') || !this.api.def('tickets') || this.api.acting()) return this.c.set(null); this.c.set((await this.api.get('/me/ticket-clock').catch(() => null))?.['clock'] ?? null); }
}
