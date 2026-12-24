import { ChangeDetectionStrategy, Component, computed, model } from '@angular/core';
import { Icon } from '../core/icons';

interface Day { from: string; to: string; yearly: boolean; times: [string, string][]; name: string; raw?: string; }
const RE = /^((?:\d{4}-)?\d\d-\d\d)(?:\.\.((?:\d{4}-)?\d\d-\d\d))?(?: (\S+))?(?: # (.+))?$/;
const year = () => String(new Date().getFullYear());
function read(s: string): Day {
  const m = RE.exec(s); if (!m) return { from: '', to: '', yearly: false, times: [], name: '', raw: s };
  const yearly = m[1].length === 5, full = (d?: string) => (d ? (yearly ? year() + '-' + d : d) : '');
  return { from: full(m[1]), to: full(m[2]), yearly, times: (m[3] ?? '').split(',').filter(Boolean).map((t) => t.split('-') as [string, string]), name: m[4] ?? '' };
}
function write(d: Day): string {
  if (d.raw !== undefined) return d.raw;
  const cut = (x: string) => (d.yearly ? x.slice(5) : x), t = d.times.filter((x) => x[0] && x[1]).map((x) => x.join('-')).join(',');
  return cut(d.from) + (d.to && d.to !== d.from ? '..' + cut(d.to) : '') + (t ? ' ' + t : '') + (d.name.trim() ? ' # ' + d.name.trim() : '');
}

/** Holidays and days with other times. They win over the weekly hours. */
@Component({
  selector: 'sy-special', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (d of list(); track $index; let i = $index) { <div class="d">
      <input class="in nm" aria-label="Name of the day" placeholder="Name, for example Eid" [value]="d.name" #n (change)="put(i, { name: n.value })" maxlength="60">
      @if (d.raw !== undefined) { <input class="in" aria-label="Day" [value]="d.raw" disabled> } @else {
      <span class="row"><input class="in" type="date" aria-label="First day" [value]="d.from" #a (change)="a.value && put(i, { from: a.value })"><span class="faint">to</span><input class="in" type="date" aria-label="Last day" [min]="d.yearly ? '' : d.from" [value]="d.to || d.from" #b (change)="put(i, { to: b.value })"></span>
      <label class="row y"><input type="checkbox" [checked]="d.yearly" #y (change)="put(i, { yearly: y.checked })">Every year</label>
      <span class="t"><select class="in" aria-label="On this day" #o [value]="d.times.length ? 'times' : 'closed'" (change)="put(i, { times: o.value === 'times' ? [['10:00', '14:00']] : [] })"><option value="closed" [selected]="!d.times.length">Closed all day</option><option value="times" [selected]="!!d.times.length">Other times</option></select>
        @for (t of d.times; track $index; let k = $index) { <span class="row"><input class="in tm" type="time" aria-label="From" [value]="t[0]" #f (change)="time(i, k, 0, f.value)"><span class="faint">to</span><input class="in tm" type="time" aria-label="Until" [value]="t[1] === '24:00' ? '00:00' : t[1]" #u (change)="time(i, k, 1, u.value === '00:00' ? '24:00' : u.value)">@if (k === d.times.length - 1 && k < 2) { <button type="button" class="icon" aria-label="Add a second period" title="Add a second period" (click)="put(i, { times: [...d.times, ['15:00', '18:00']] })"><sy-icon name="plus" [size]="14" /></button> }</span> }</span> }
      <button type="button" class="icon x" aria-label="Remove" (click)="drop(i)"><sy-icon name="x" [size]="15" /></button></div> }
    <button type="button" class="btn small" (click)="add()"><sy-icon name="plus" [size]="14" />Add day</button>`,
  styles: `:host{display:block}.d{position:relative;display:grid;gap:8px;padding:12px 40px 12px 12px;border:1px solid var(--line);border-radius:10px;margin-bottom:8px;background:var(--surface)}.x{position:absolute;top:10px;right:6px}.d input[type=date]{width:150px}.tm{width:112px}.t{display:flex;flex-wrap:wrap;gap:8px}.t select{width:150px}.y{font-size:13.5px}`,
})
export class SpecialDays {
  value = model<any>([]);
  list = computed<Day[]>(() => (this.value() ?? []).map(read));
  put(i: number, v: Partial<Day>) { this.value.set(this.list().map((d, n) => write(n === i ? { ...d, ...v } : d))); }
  time(i: number, k: number, at: 0 | 1, v: string) { this.put(i, { times: this.list()[i].times.map((t, n) => (n === k ? ((at ? [t[0], v] : [v, t[1]]) as [string, string]) : t)) }); }
  drop(i: number) { this.value.set((this.value() as string[]).filter((_, n) => n !== i)); }
  add() { const l = this.list(), last = l[l.length - 1]?.from || new Date().toISOString().slice(0, 10); this.value.set([...(this.value() ?? []), new Date(Date.parse(last + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)]); }
}
