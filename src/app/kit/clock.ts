import { ChangeDetectionStrategy, Component, DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row, since } from '../core/util';

/** Minutes as hours: 7:45. */
export const hm = (min?: number | null) => { const m = Math.round(Math.abs(min || 0)); return ((min || 0) < 0 && m ? '−' : '') + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };

/** My own time clock, the same for the button at the top and the page. */
@Injectable({ providedIn: 'root' })
export class TimeClock {
  private api = inject(Api); private ui = inject(Ui);
  d = signal<Row | null>(null); busy = signal(false); private at = 0;
  on = computed(() => !!this.api.me()?.['clock'] && !this.api.me()?.['client'] && !this.api.acting());
  entry = computed<Row | null>(() => this.d()?.['entry'] ?? null); rest = computed<Row | null>(() => this.entry()?.['rest'] ?? null);
  /** Seconds at work without breaks, and of the break that goes on. */
  worked = computed(() => { const e = this.entry(); return e ? Math.max(0, since(e['starts_at']) - e['rested'] - (this.rest() ? (since(this.rest()!['starts_at']) - this.first()) : 0)) : 0; });
  resting = computed(() => (this.rest() ? Math.max(0, since(this.rest()!['starts_at'])) : 0));
  private first = signal(0);
  constructor() { effect(() => { const on = this.on(); untracked(() => { if (on) this.load(); else this.d.set(null); }); }); }
  async load() { const n = ++this.at; const d = await this.api.get('/clock').catch(() => null); if (n === this.at && d) this.take(d); }
  private take(d: Row) { this.first.set(d['entry']?.['rest'] ? since(d['entry']['rest']['starts_at']) : 0); this.d.set(d); }
  async act(what: string, reason = 0) {
    this.busy.set(true); this.at++;
    try { this.take(await this.api.post('/clock', { do: what, reason_id: reason })); } catch (e) { this.ui.err(e); }
    this.busy.set(false);
  }
}

/** Clock in and out, at the top of every page. */
@Component({
  selector: 'sy-clock', imports: [Icon, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'out($event)', '(keydown.escape)': 'open.set(false)', '(document:click)': 'away($event)' },
  template: `@if (t.on() && t.d(); as d) { @if (d['clocks']) {
    @if (t.entry(); as e) { <button class="pill" [class.rest]="t.rest()" (click)="open.set(!open())" [attr.aria-expanded]="open()" [attr.aria-label]="t.rest() ? 'Time clock, on a break: ' + t.rest()!['name'] : 'Time clock, at work'"><sy-icon name="clock" [size]="16" /><span class="lb">{{ t.rest() ? t.rest()!['name'] : 'At work' }}</span><span class="num">{{ (t.rest() ? t.resting() : t.worked()) | clock }}</span></button>
      @if (open()) { <div class="menu" tabindex="-1"><dl><div><dt>Today</dt><dd class="num">{{ hm(d['day']?.paid) }}</dd></div><div><dt>This week</dt><dd class="num">{{ hm(d['week']?.paid) }}</dd></div></dl>
        @if (t.rest()) { <button [disabled]="t.busy()" (click)="act('back')"><sy-icon name="play" [size]="16" />Back to work</button> } @else { @for (b of d['reasons']; track b['id']) { <button [disabled]="t.busy()" (click)="act('break', b['id'])"><sy-icon name="pause" [size]="16" />{{ b['name'] }}<small>{{ b['paid'] ? 'paid' : 'not paid' }}</small></button> } @empty { <button [disabled]="t.busy()" (click)="act('break')"><sy-icon name="pause" [size]="16" />Break</button> } }
        <button [disabled]="t.busy()" (click)="act('out')"><sy-icon name="out" [size]="16" />Clock out</button><hr><a routerLink="/my-hours" (click)="open.set(false)">My hours</a></div> } }
    @else { <button class="in1" [class.must]="d['must']" [disabled]="t.busy()" (click)="t.act('in')"><sy-icon name="clock" [size]="16" /><span class="lb">Clock in</span></button> } } }`,
  styles: `:host{position:relative;display:block}.pill,.in1{display:flex;align-items:center;gap:8px;height:34px;padding:0 11px;border-radius:6px;font-weight:600;border:1px solid var(--edge);background:var(--raised);white-space:nowrap}.pill .num{font-weight:500;color:var(--ink-2)}.pill.rest{background:var(--ring-bg);border-color:transparent}.in1:hover,.pill:hover{border-color:var(--accent)}.in1.must{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
    .menu{position:absolute;z-index:50;right:0;top:44px;width:250px;padding:7px;background:var(--raised);border:1px solid var(--line);border-radius:8px;box-shadow:var(--pop);display:grid}.menu>button,.menu>a{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:7px;text-align:left;font-weight:540;color:inherit}.menu>button:hover,.menu>a:hover{background:var(--sunk)}small{margin-left:auto;color:var(--ink-3)}hr{border:0;border-top:1px solid var(--line);margin:6px 0;width:100%}dl{display:grid;grid-template-columns:1fr 1fr;margin:0;padding:5px 10px 9px}dt{font-size:12px;color:var(--ink-3)}dd{margin:0;font-weight:640;font-size:16px}@media(max-width:760px){.lb{display:none}}`,
})
export class ClockButton {
  t = inject(TimeClock); open = signal(false); hm = hm;
  constructor() { inject(Live).soon(['clock', 'plan'], () => this.t.on() && this.t.load(), inject(DestroyRef), 500); }
  act(what: string, reason = 0) { this.open.set(false); this.t.act(what, reason); }
  out(e: FocusEvent) { if (e.relatedTarget && !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) this.open.set(false); }
  away(e: MouseEvent) { if (this.open() && !(e.target as HTMLElement).closest('sy-clock')) this.open.set(false); }
}
