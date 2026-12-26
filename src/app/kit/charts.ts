import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { Row, money, short } from '../core/util';

export interface Series { key: string; label: string; color: string; }

/** Rounds up to a scale people can read. */
function ticks(max: number, whole = false): number[] {
  if (max <= 0) return [0, 1];
  const p = 10 ** Math.floor(Math.log10(max / 3 || 1)), step = Math.max([1, 2, 2.5, 5, 10].find((m) => m * p * 4 >= max)! * p, whole ? 1 : 0);
  if (whole && step % 1) return [0, 1, 2, 3, 4].map((i) => i * Math.ceil(max / 4));
  const out = [0]; while (out[out.length - 1] < max) out.push(+(out[out.length - 1] + step).toPrecision(12));
  return out;
}

/** Stacked columns or lines over time, with a tooltip for each point and a table for those who prefer numbers. */
@Component({
  selector: 'sy-chart', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="top">@if (series().length > 1) { <ul>@for (s of series(); track s.key) { <li><i [style.background]="s.color" [class.line]="mode() === 'line'"></i>{{ s.label }}</li> }</ul> }<button type="button" (click)="table.set(!table())">{{ table() ? 'Show chart' : 'Show numbers' }}</button></div>
    @if (table()) {
      <div class="tbl"><table><thead><tr><th></th>@for (s of series(); track s.key) { <th>{{ s.label }}</th> }</tr></thead><tbody>@for (r of rows(); track $index) { <tr><td>{{ name(r, true) }}</td>@for (s of series(); track s.key) { <td class="num">{{ fmt(r[s.key] == null ? NaN : +r[s.key]) }}</td> }</tr> }</tbody></table></div>
    }
    <div class="plot" #box [hidden]="table()" [style.height.px]="height()" (pointermove)="move($event)" (pointerleave)="at.set(-1)" [class.hit]="pickable()" (click)="pickable() && at() >= 0 && pick.emit(at())">
      @if (g(); as g) {
        <svg [attr.width]="w()" [attr.height]="height()" role="img" [attr.aria-label]="label()">
          @for (t of g.ticks; track t) { <line [attr.x1]="L" [attr.x2]="w()" [attr.y1]="g.y(t)" [attr.y2]="g.y(t)" class="grid" /><text [attr.x]="L - 8" [attr.y]="g.y(t) + 4" text-anchor="end">{{ sh(t) }}</text> }
          @if (at() >= 0) { <rect class="band" [attr.x]="g.x(at()) - g.step / 2" y="0" [attr.width]="g.step" [attr.height]="height() - B" /> }
          @if (mode() === 'line') {
            @for (s of g.lines; track s.color) { @if (series().length === 1) { <path [attr.d]="s.area" [attr.fill]="s.color" opacity=".1" /> }<path [attr.d]="s.d" fill="none" [attr.stroke]="s.color" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
              @if (at() >= 0) { <circle [attr.cx]="g.x(at())" [attr.cy]="s.y[at()]" r="5" [attr.fill]="s.color" stroke="var(--surface)" stroke-width="2" /> } }
          } @else { @for (b of g.bars; track $index) { <path [attr.d]="b.d" [attr.fill]="b.color" /> } }
          @if (goal()) { <line [attr.x1]="L" [attr.x2]="w()" [attr.y1]="g.y(goal())" [attr.y2]="g.y(goal())" class="goal" /><text [attr.x]="w()" [attr.y]="g.y(goal()) - 5" text-anchor="end">Goal {{ sh(goal()) }}</text> }
          @for (l of g.labels; track l.i) { <text [attr.x]="g.x(l.i)" [attr.y]="height() - 6" text-anchor="middle">{{ l.t }}</text> }
        </svg>
        @if (at() >= 0 && rows()[at()]; as r) { <div class="tip" [class.flip]="g.x(at()) > w() * .6" [style.left.px]="g.x(at())"><b>{{ name(r, true) }}</b>@for (s of series(); track s.key) { <span><i [style.background]="s.color"></i>{{ s.label }}<em class="num">{{ fmt(r[s.key] == null ? NaN : +r[s.key]) }}</em></span> }</div> }
      }
    </div>`,
  styles: `:host{display:block}.top{display:flex;gap:12px;align-items:center;margin-bottom:10px;min-height:20px}.top ul{display:flex;gap:14px;flex-wrap:wrap}.top li{display:flex;gap:6px;align-items:center;font-size:13px;color:var(--ink-2)}i{width:10px;height:10px;border-radius:3px;flex:none}i.line{height:3px;width:14px}.top button{margin-left:auto;font-size:12.500px;color:var(--ink-3)}.top button:hover{color:var(--accent)}.plot{position:relative;touch-action:pan-y}[hidden]{display:none}svg{display:block;overflow:visible}text{font-size:11.500px;fill:var(--ink-3)}.grid{stroke:var(--line)}.band{fill:var(--ink);opacity:.05}.goal{stroke:var(--ink-2);stroke-dasharray:4 4}.hit{cursor:pointer}
    .tip{position:absolute;top:0;margin-left:14px;background:var(--raised);border:1px solid var(--line);border-radius:9px;box-shadow:var(--shadow);padding:8px 11px;font-size:13px;pointer-events:none;z-index:5;display:grid;gap:3px;min-width:140px}.tip.flip{translate:calc(-100% - 28px)}.tip span{display:flex;gap:7px;align-items:center;color:var(--ink-2)}.tip em{font-style:normal;margin-left:auto;padding-left:14px;color:var(--ink);font-weight:600}.tbl{max-height:260px;overflow:auto}th,td{text-align:right;padding:5px 10px;border-bottom:1px solid var(--line);font-size:13px}td:first-child{text-align:left}`,
})
export class Chart {
  rows = input.required<Row[]>(); series = input.required<Series[]>(); mode = input<'bar' | 'line'>('bar'); height = input(220); label = input('Chart'); x = input('t'); hours = input(false); unit = input('');
  /** Own words for numbers and for the names of the points, and whether a point opens something. */
  say = input<((n: number) => string) | null>(null); names = input<((r: Row, long: boolean) => string) | null>(null); pickable = input(false); pick = output<number>(); goal = input(0);
  NaN = NaN; L = 42; B = 24; sh = (n: number) => (this.say() ? this.say()!(n) : short(n));
  box = viewChild.required<ElementRef<HTMLElement>>('box');
  w = signal(0); at = signal(-1); table = signal(false);
  constructor() {
    const ro = new ResizeObserver((e) => this.w.set(Math.floor(e[0].contentRect.width))), r = inject(DestroyRef);
    effect(() => ro.observe(this.box().nativeElement)); r.onDestroy(() => ro.disconnect());
  }
  fmt = (n: number) => (Number.isNaN(n) ? '–' : this.say() ? this.say()!(n) : money(n, this.unit()));
  name(r: Row, long = false): string {
    if (this.names()) return this.names()!(r, long);
    const v = String(r[this.x()]);
    if (this.x() === 'hour') return v.padStart(2, '0') + ':00';
    if (/^\d{4}-\d\d$/.test(v)) return new Date(v + '-15T12:00').toLocaleDateString(undefined, { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined });
    if (/^\d{4}-\d\d-\d\d[T ]\d\d/.test(v)) return v.slice(11, 16);
    if (/^\d{4}-/.test(v)) return new Date(v.slice(0, 10) + 'T12:00').toLocaleDateString(undefined, long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });
    return v;
  }
  g = computed(() => {
    const w = this.w(), rows = this.rows(), ss = this.series(), h = this.height() - this.B, L = this.L;
    if (w < 60 || !rows.length) return null;
    const line = this.mode() === 'line';
    const max = Math.max(...rows.map((r) => (line ? Math.max(...ss.map((s) => +r[s.key] || 0)) : ss.reduce((a, s) => a + (+r[s.key] || 0), 0))), this.goal(), 0), tk = ticks(max, rows.every((r) => ss.every((s) => !((+r[s.key] || 0) % 1)))), top = tk[tk.length - 1];
    // a line may go below zero: the steps go on downwards
    const low = line ? Math.min(...rows.flatMap((r) => ss.map((s) => +r[s.key] || 0)), 0) : 0, gap = tk[1] - tk[0]; let floor = 0; while (floor > low) { floor = +(floor - gap).toPrecision(12); tk.unshift(floor); }
    const step = (w - L) / rows.length, x = (i: number) => L + step * (i + 0.5), y = (v: number) => h - ((v - floor) / (top - floor)) * (h - 8);
    const bw = Math.min(24, Math.max(2, step * 0.68)), bars: { d: string; color: string }[] = [];
    if (!line) rows.forEach((r, i) => {
      let base = 0; const on = ss.filter((s) => +r[s.key] > 0);
      on.forEach((s, k) => {
        const a = y(base), b = y((base += +r[s.key])), last = k === on.length - 1, bot = a - (k ? 2 : 0), H = Math.max(bot - b, 1), q = last ? Math.min(4, bw / 2, H) : 0, X = x(i) - bw / 2;
        bars.push({ color: s.color, d: `M${X} ${bot}V${b + q}q0 ${-q} ${q} ${-q}h${bw - 2 * q}q${q} 0 ${q} ${q}V${bot}z` });
      });
    });
    const lines = line ? ss.map((s) => { const ys = rows.map((r) => y(+r[s.key] || 0)), d = 'M' + ys.map((v, i) => x(i).toFixed(1) + ' ' + v.toFixed(1)).join('L'); return { color: s.color, y: ys, d, area: `${d}L${x(rows.length - 1)} ${y(0)}L${x(0)} ${y(0)}z` }; }) : [];
    const every = Math.ceil(rows.length / Math.max(1, Math.floor((w - L) / 62)));
    return { ticks: tk, x, y, step, bars, lines, labels: rows.map((r, i) => ({ i, t: this.name(r) })).filter((l) => l.i % every === 0) };
  });
  move(e: PointerEvent) { const g = this.g(); if (!g) return; const r = this.box().nativeElement.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - this.L) / g.step); this.at.set(i >= 0 && i < this.rows().length ? i : -1); }
}

/** One bar per name, longest first. The number stands at the end. */
@Component({
  selector: 'sy-hbars', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (r of rows(); track r['name']) { <div class="h" [class.hit]="pickable()" [attr.role]="pickable() ? 'button' : null" [attr.tabindex]="pickable() ? 0 : null" (click)="pickable() && pick.emit($index)" (keydown.enter)="pickable() && pick.emit($index)" [title]="r['name'] + ': ' + fmt(+r[key()])"><span class="cut">{{ r['name'] }}</span><div><i [style.width.%]="(+r[key()] / max()) * 100" [style.background]="r['color'] || color()"></i></div><b class="num">{{ fmt(+r[key()]) }}</b></div> } @empty { <p class="faint">Nothing in this period.</p> }`,
  styles: ':host{display:grid;gap:9px}.h{display:grid;grid-template-columns:minmax(90px,30%) 1fr minmax(44px,auto);gap:10px;align-items:center;font-size:13.500px}.hit{cursor:pointer;border-radius:6px}.hit:hover{background:var(--sunk);box-shadow:0 0 0 4px var(--sunk)}i{display:block;height:14px;border-radius:0 4px 4px 0;min-width:2px}b{font-weight:580;text-align:right}',
})
export class HBars {
  rows = input.required<Row[]>(); key = input('n'); color = input('var(--s1)'); unit = input(''); say = input<((n: number) => string) | null>(null); pickable = input(false); pick = output<number>();
  max = computed(() => Math.max(...this.rows().map((r) => +r[this.key()]), 1));
  fmt = (n: number) => (this.say() ? this.say()!(n) : this.unit() === '%' ? short(n) + '%' : (this.unit() ? this.unit() + ' ' : '') + short(n));
}

/** Weekday by hour. Darker means more calls. */
@Component({
  selector: 'sy-heat', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="g" role="img" aria-label="Calls by weekday and hour"><span></span>@for (h of hours; track h) { <small>{{ h % 3 ? '' : h }}</small> }
    @for (d of days; track d; let i = $index) { <small class="d">{{ d }}</small>@for (h of hours; track h) { <i [style.--p]="val(i + 1, h) / max()" [title]="d + ' ' + h + ':00, ' + val(i + 1, h) + ' calls'"></i> } }</div>`,
  styles: '.g{display:grid;grid-template-columns:34px repeat(24,1fr);gap:2px}i{aspect-ratio:1;max-height:26px;width:100%;border-radius:3px;background:color-mix(in oklab,var(--s1) calc(var(--p)*100%),var(--sunk))}i:hover{outline:2px solid var(--ink)}small{font-size:11px;color:var(--ink-3);text-align:center}.d{text-align:left;align-self:center}',
})
export class Heat {
  rows = input.required<Row[]>(); days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; hours = Array.from({ length: 24 }, (_, i) => i);
  private m = computed(() => new Map(this.rows().map((r) => [r['day'] * 100 + r['hour'], +r['n']])));
  max = computed(() => Math.max(...this.rows().map((r) => +r['n']), 1));
  val = (d: number, h: number) => this.m().get(d * 100 + h) ?? 0;
}

/** A share as a ring, for one number that matters. */
@Component({
  selector: 'sy-ring', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 100 100" role="img" [attr.aria-label]="label() + ' ' + value() + ' percent'"><circle cx="50" cy="50" r="42" /><circle class="v" cx="50" cy="50" r="42" pathLength="100" [attr.stroke-dasharray]="clamp() + ' 100'" [style.stroke]="color()" /></svg><div><b class="num">{{ value() }}%</b><small>{{ label() }}</small></div>`,
  styles: ':host{display:grid;place-items:center;position:relative;width:112px}svg{width:100%;rotate:-90deg}circle{fill:none;stroke:var(--sunk);stroke-width:9}.v{stroke-linecap:round;transition:stroke-dasharray .5s}div{position:absolute;text-align:center;line-height:1.15}b{font-size:22px;font-weight:650;display:block}small{font-size:11.500px;color:var(--ink-2)}',
})
export class Ring { value = input(0); label = input(''); color = input('var(--accent)'); clamp = computed(() => Math.max(0.01, Math.min(100, this.value()))); }
export const CHARTS = [Chart, HBars, Heat, Ring];
