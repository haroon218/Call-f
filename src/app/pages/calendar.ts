import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, hhmm, moment, now, parts, plusDays } from '../core/util';
import { KIT } from '../kit';
import { MEET, Meeting, Slots } from '../kit/meeting';

const H = 48, dow = (k: string) => (new Date(k + 'T12:00:00Z').getUTCDay() + 6) % 7;
interface Ev { id: string; type: string; row: Row; key: string; a: number; b: number; col: number; of: number }

/** Meetings, tasks and busy times of one person or of everybody. */
@Component({
  selector: 'sy-calendar', imports: [...KIT, Meeting, Slots], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Calendar</h1><p>Meetings and tasks, with the busy times from your other calendars.</p></div>
      @if (edit) { <div class="row wrap"><button class="btn" (click)="slots.set(true)"><sy-icon name="search" [size]="16" />Find a free time</button><button class="btn main" (click)="add(today(), next())"><sy-icon name="plus" [size]="16" />Add meeting</button></div> }</div>
    <section class="panel"><header class="head-bar"><button class="btn small" (click)="go(today())">Today</button><button class="icon" aria-label="Earlier" (click)="step(-1)"><sy-icon name="left" [size]="17" /></button><button class="icon" aria-label="Later" (click)="step(1)"><sy-icon name="right" [size]="17" /></button><h2>{{ title() }}</h2>
        <select class="in who" aria-label="Whose calendar" [ngModel]="who()" (ngModelChange)="who.set($event)"><option value="me">My calendar</option><option value="all">Everyone</option>@for (p of people(); track p['id']) { <option [value]="p['id']">{{ p['label'] }}</option> }</select>
        <div class="seg">@for (v of views; track v[0]) { <button [class.on]="view() === v[0]" (click)="pick(v[0])">{{ v[1] }}</button> }</div></header>
      @if (view() === 'month') { <div class="month"><div class="wd">@for (d of days().slice(0, 7); track d) { <span>{{ label(d, { weekday: 'short' }) }}</span> }</div><div class="mg">@for (d of days(); track d) { <div class="cell" [class.off]="d.slice(0, 7) !== at().slice(0, 7)" [class.now]="d === today()" (click)="edit && add(d, 600)"><button class="n" (click)="$event.stopPropagation(); go(d); pick('day')" [attr.aria-label]="label(d, { day: 'numeric', month: 'long' })">{{ +d.slice(8) }}</button>
          @for (l of away(d).slice(0, 2); track l['id']) { <span class="aw cut" [title]="l['person'] + ': ' + l['title']">{{ who() === 'all' ? l['person'] : l['title'] }}</span> }
          @for (e of of(d).slice(0, 4); track e.id) { <button [class]="'m k-' + kind(e)" [class.gone]="gone(e)" (click)="$event.stopPropagation(); open(e)"><span class="num">{{ hm(e.a) }}</span> {{ text(e) }}</button> }@if (of(d).length > 4) { <button class="more" (click)="$event.stopPropagation(); go(d); pick('day')">{{ of(d).length - 4 }} more</button> }</div> }</div></div> }
      @else { <div class="scroll" #box><div class="grid" [style.--n]="days().length"><div class="corner"></div>@for (d of days(); track d) { <button class="dh" [class.now]="d === today()" (click)="go(d); pick('day')"><small>{{ label(d, { weekday: 'short' }) }}</small><b>{{ +d.slice(8) }}</b>@for (l of away(d); track l['id']) { <span class="aw cut" [title]="l['person'] + ': ' + l['title']">{{ who() === 'all' ? l['person'] : l['title'] }}</span> }</button> }
          <div class="hours">@for (h of hours; track h) { <span [style.top.px]="h * H">{{ h ? hm(h * 60) : '' }}</span> }</div>
          @for (d of days(); track d; let i = $index) { <div class="day" [class.plain]="!planned()" [attr.data-day]="d" [style.height.px]="24 * H" (click)="empty($event, d)">
            @for (s of shifts(d); track $index) { <i class="shift" [style.top.px]="s[0] / 60 * H" [style.height.px]="(s[1] - s[0]) / 60 * H" title="Working time"></i> }
            @for (h of hours; track h) { <i class="ln" [style.top.px]="h * H"></i> }
            @if (d === today()) { <i class="line" [style.top.px]="minute() / 60 * H"></i> }
            @for (e of of(d); track e.id) { <button [class]="'ev k-' + kind(e)" [class.gone]="gone(e)" [class.mine]="movable(e)" [class.lift]="drag()?.id === e.id" [style.top.px]="top(e)" [style.height.px]="Math.max(20, (e.b - e.a) / 60 * H - 2)" [style.left.%]="e.col / e.of * 100" [style.width.%]="100 / e.of" [style.transform]="drag()?.id === e.id ? 'translateX(' + drag()!.dx + 'px)' : null" (pointerdown)="grab($event, e)" (click)="$event.stopPropagation(); !moved && open(e)" [title]="hm(e.a) + ' ' + text(e)">
              <b>{{ text(e) }}</b>@if (e.b - e.a >= 40) { <small><span class="num">{{ hm(drag()?.id === e.id ? drag()!.a : e.a) }}</span>{{ who() === 'all' && e.row['person'] ? ', ' + e.row['person'] : e.row['place'] ? ', ' + e.row['place'] : '' }}</small> }</button> }</div> }</div></div> }
      <footer class="key"><span class="k-phone">Phone</span><span class="k-video">Video</span><span class="k-visit">In person</span><span class="k-whatsapp">WhatsApp</span><span class="k-task">Task</span><span class="k-busy">Not free</span></footer></section></div>
    @if (meet(); as m) { <sy-meeting [id]="m" (close)="meet.set(null)" (changed)="load()" /> }
    @if (slots()) { <sy-slots (close)="slots.set(false)" (booked)="load()" /> }
    @if (form(); as f) { <sy-record [res]="f['res']" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" [hide]="f['id'] ? [] : ['status']" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: `.head-bar{height:auto;flex-wrap:wrap;gap:6px}.head-bar h2{margin:0 auto 0 8px;min-width:150px}.who{width:180px}.scroll{height:calc(100dvh - 285px);min-height:420px;overflow:auto;scrollbar-gutter:stable}.grid{display:grid;grid-template-columns:54px repeat(var(--n),minmax(104px,1fr));min-width:min-content}
    .aw{display:block;font-size:11.5px;text-align:left;color:var(--ink-2);padding:1px 7px;margin:2px 4px 0;border-radius:5px;background:repeating-linear-gradient(135deg,var(--sunk) 0 6px,var(--line) 6px 7px)}.cell .aw{margin:0}.dh{min-width:0}
    .corner,.dh{position:sticky;top:0;z-index:5;background:var(--surface);border-bottom:1px solid var(--line)}.corner{left:0;z-index:6}.dh{padding:7px 0;text-align:center;border-left:1px solid var(--line)}.dh small{display:block;color:var(--ink-3)}.dh b{font-size:17px;font-weight:600;display:inline-grid;place-items:center;min-width:30px;height:28px}.dh.now b{background:var(--accent);color:var(--accent-ink);border-radius:14px}
    .hours{position:sticky;left:0;z-index:4;background:var(--surface)}.hours span{position:absolute;right:8px;translate:0 -50%;font-size:12px;color:var(--ink-3);font-variant-numeric:tabular-nums}.day{position:relative;border-left:1px solid var(--line);background:var(--sunk)}.day.plain{background:var(--surface)}.shift{position:absolute;left:0;right:0;background:var(--surface)}.ln{position:absolute;left:0;right:0;height:1px;background:var(--line)}.line{position:absolute;left:0;right:0;height:2px;background:var(--bad);z-index:3}.line::before{content:'';position:absolute;left:-4px;top:-3px;width:8px;height:8px;border-radius:50%;background:var(--bad)}
    .ev{position:absolute;z-index:2;padding:3px 7px;border-radius:6px;text-align:left;overflow:hidden;font-size:12.5px;line-height:1.35;border:1px solid var(--surface);border-left:4px solid var(--c);background:color-mix(in oklab,var(--c) 17%,var(--surface));color:var(--ink);display:flex;flex-direction:column;touch-action:pan-y}.ev b{font-weight:580;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:none}.ev small{color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ev.mine{cursor:grab}.lift{z-index:9;box-shadow:var(--pop);cursor:grabbing}.gone b,.gone.m{text-decoration:line-through;color:var(--ink-3)}
    .k-phone{--c:var(--s1)}.k-video{--c:var(--s3)}.k-visit{--c:var(--s2)}.k-whatsapp{--c:var(--s4)}.k-task{--c:var(--ink-3)}.ev.k-task{border-style:dashed;border-left-style:solid;background:var(--surface)}.k-busy{--c:var(--ink-3)}.ev.k-busy{background:repeating-linear-gradient(135deg,var(--sunk) 0 6px,var(--line) 6px 7px),var(--sunk);border-left-color:var(--ink-3)}
    .key{display:flex;gap:16px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);font-size:12.5px;color:var(--ink-2)}.key span::before{content:'';display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--c);margin-right:6px}
    .wd,.mg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.wd span{padding:7px 10px;color:var(--ink-3);font-size:13px}.cell{min-height:112px;border-top:1px solid var(--line);border-left:1px solid var(--line);padding:5px;display:flex;flex-direction:column;gap:3px;align-items:stretch}.cell:nth-child(7n+1){border-left:0}.off{background:var(--sunk)}.n{align-self:flex-start;min-width:26px;height:24px;border-radius:12px;font-weight:580;font-size:13px}.n:hover{background:var(--accent-soft)}.cell.now .n{background:var(--accent);color:var(--accent-ink)}.m{font-size:12px;text-align:left;border-left:3px solid var(--c);padding:1px 5px;border-radius:3px;background:color-mix(in oklab,var(--c) 14%,var(--surface));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:19px}.more{font-size:12px;color:var(--accent);text-align:left;padding:0 5px}
    @media(max-width:700px){.head-bar h2{flex:1 1 50%;margin:0}.who{flex:1 1 120px;width:auto}.cell{min-height:64px;padding:2px}.m{font-size:0;min-height:7px;height:7px;padding:0}.scroll{height:calc(100dvh - 330px)}}`,
})
export class Calendar {
  api = inject(Api); private ui = inject(Ui); private router = inject(Router); Math = Math; H = H; hm = hhmm; hours = Array.from({ length: 24 }, (_, i) => i); edit = this.api.can('contacts.edit');
  views: [string, string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']]; view = signal(matchMedia('(max-width:700px)').matches ? 'day' : localStorage.getItem('sy.cal') ?? 'week'); who = signal('me'); people = signal<Row[]>([]);
  minute = computed(() => parts(now()).min); today = computed(() => parts(Math.floor(now() / 60000) * 60000).key); at = signal(parts(Date.now()).key); d = signal<Row | null>(null); meet = signal<number | null>(null); slots = signal(false); form = signal<Row | null>(null); drag = signal<{ id: string; dx: number; a: number } | null>(null); moved = false;
  box = viewChild<ElementRef<HTMLElement>>('box'); private n = 0;
  days = computed(() => { const a = this.at(); if (this.view() === 'day') return [a]; if (this.view() === 'week') { const m = plusDays(a, -dow(a)); return Array.from({ length: 7 }, (_, i) => plusDays(m, i)); } const f = a.slice(0, 8) + '01', m = plusDays(f, -dow(f)), last = plusDays(plusDays(f, 32).slice(0, 8) + '01', -1); return Array.from({ length: Math.ceil((dow(f) + +last.slice(8)) / 7) * 7 }, (_, i) => plusDays(m, i)); });
  label = (k: string, o: Intl.DateTimeFormatOptions) => new Date(k + 'T12:00:00').toLocaleDateString(undefined, o);
  title = computed(() => { const d = this.days(); return this.view() === 'month' ? this.label(this.at(), { month: 'long', year: 'numeric' }) : d.length === 1 ? this.label(d[0], { weekday: 'long', day: 'numeric', month: 'long' }) : this.label(d[0], { day: 'numeric', month: 'short' }) + ' to ' + this.label(d[6], { day: 'numeric', month: 'short', year: 'numeric' }); });
  /** Everything, cut into days, and side by side where it overlaps. */
  private map = computed(() => {
    const d = this.d(), out = new Map<string, Ev[]>(); if (!d) return out;
    const put = (type: string, row: Row, a: string, b: string) => { let x = parts(a); const y = parts(b); for (let i = 0; i < 40; i++) { const last = x.key === y.key, end = last ? y.min : 1440; if (end > x.min || (i === 0 && last)) { if (!out.has(x.key)) out.set(x.key, []); out.get(x.key)!.push({ id: type + row['id'] + '-' + i, type, row, key: x.key, a: x.min, b: Math.max(end, x.min + 15), col: 0, of: 1 }); } if (last) break; x = { key: plusDays(x.key, 1), min: 0 }; } };
    for (const m of d['meetings']) put('meeting', m, m.starts_at, m.ends_at); for (const b of d['busy']) put('busy', b, b.starts_at, b.ends_at); for (const l of d['leaves'] ?? []) if (!l.whole) put('busy', { ...l, title: (this.who() === 'all' ? l.person + ', ' : '') + l.title }, l.starts_at, l.ends_at); for (const t of d['tasks']) put('task', t, t.due_at, new Date(Date.parse(t.due_at) + 1800000).toISOString());
    for (const l of out.values()) { l.sort((x, y) => x.a - y.a || y.b - x.b); let set: Ev[] = [], end = -1; const close = () => { const n = Math.max(1, ...set.map((e) => e.col + 1)); set.forEach((e) => (e.of = n)); set = []; }; for (const e of l) { if (e.a >= end) { close(); end = -1; } const used = set.filter((x) => x.b > e.a).map((x) => x.col); while (used.includes(e.col)) e.col++; set.push(e); end = Math.max(end, e.b); } close(); }
    return out;
  });
  of = (k: string) => this.map().get(k) ?? []; kind = (e: Ev) => (e.type === 'meeting' ? e.row['kind'] : e.type); gone = (e: Ev) => e.row['done'] || e.row['status'] === 'cancelled' || e.row['status'] === 'missed';
  text = (e: Ev) => (e.type === 'busy' ? e.row['title'] || (this.who() === 'all' && e.row['person'] ? e.row['person'] + ', not free' : 'Not free') : e.row['title'] || MEET[e.row['kind']]?.[1]);
  shifts = (k: string) => (this.d()?.['shifts'] ?? []).map((s: Row) => { const a = parts(s['starts_at']), b = parts(s['ends_at']); return a.key > k || b.key < k ? null : [a.key === k ? a.min : 0, b.key === k ? b.min : 1440]; }).filter(Boolean) as number[][];
  away = (k: string): Row[] => { const a = +moment(k, 0), b = +moment(plusDays(k, 1), 0); return (this.d()?.['leaves'] ?? []).filter((l: Row) => l['whole'] && Date.parse(l['starts_at']) < b && Date.parse(l['ends_at']) > a); };
  planned = computed(() => !!this.d()?.['shifts']?.length);
  constructor() {
    const q = inject(ActivatedRoute).snapshot.queryParamMap, open = Number(q.get('open')); if (open) this.meet.set(open); if (/^\d{4}-\d\d-\d\d$/.test(q.get('day') ?? '')) this.at.set(q.get('day')!);
    this.api.get('/lookup/users?q=').then((l) => this.people.set(l.filter((x: Row) => x['id'] !== this.api.me()?.['id'])), () => 0);
    effect(() => { this.days(); this.who(); untracked(() => this.load()); });
    effect(() => { const b = this.box()?.nativeElement; if (b) { const m = this.days().includes(untracked(this.today)) ? untracked(this.minute) : 0; b.scrollTop = ((m > 540 && m < 1260 ? m - 90 : 450) / 60) * H; } });
    const live = inject(Live), ref = inject(DestroyRef); live.on('changed', (e) => ['meetings', 'tasks', 'plan'].includes(e['res']) && !this.drag() && this.load(), ref);
  }
  async load() { const d = this.days(), n = ++this.n, r = await this.api.get('/calendar?' + new URLSearchParams({ from: moment(d[0], 0).toISOString(), to: moment(plusDays(d[d.length - 1], 1), 0).toISOString(), user: this.who() })).catch(this.ui.err); if (r && n === this.n) this.d.set(r); }
  pick(v: string) { this.view.set(v); localStorage.setItem('sy.cal', v); } go(k: string) { this.at.set(k); }
  step(by: number) { const a = this.at(); this.at.set(this.view() === 'day' ? plusDays(a, by) : this.view() === 'week' ? plusDays(a, 7 * by) : plusDays(a.slice(0, 8) + '15', 30 * by).slice(0, 8) + '01'); }
  next = () => Math.min(1380, Math.ceil((this.minute() + 1) / 30) * 30);
  add(k: string, min: number) { this.form.set({ res: 'meetings', pre: { starts_at: moment(k, min).toISOString(), ends_at: moment(k, min + 30).toISOString(), ...(/^\d+$/.test(this.who()) ? { user_id: +this.who() } : { user_id: this.api.me()?.['id'] }) } }); }
  empty(e: MouseEvent, k: string) { if (!this.edit || this.moved) return; const y = e.clientY - (e.currentTarget as HTMLElement).getBoundingClientRect().top; this.add(k, Math.floor((y / H) * 2) * 30); }
  open(e: Ev) { if (e.type === 'meeting') this.meet.set(e.row['id']); else if (e.type === 'task') this.form.set({ res: 'tasks', id: e.row['id'] }); }
  movable = (e: Ev) => this.edit && e.id.endsWith('-0') && (e.type === 'task' ? !e.row['done'] : e.type === 'meeting' && e.row['status'] === 'planned');
  top = (e: Ev) => ((this.drag()?.id === e.id ? this.drag()!.a : e.a) / 60) * H;
  /** Take a meeting with the mouse and put it somewhere else. */
  grab(p: PointerEvent, e: Ev) {
    this.moved = false; if (p.button || p.pointerType === 'touch' || !this.movable(e)) return; const el = p.currentTarget as HTMLElement, x0 = p.clientX, y0 = p.clientY, w = el.parentElement!.offsetWidth, i = this.days().indexOf(e.key), top = this.box()!.nativeElement.scrollTop; let day = e.key;
    const move = (m: PointerEvent) => { const dx = m.clientX - x0, dy = m.clientY - y0 + this.box()!.nativeElement.scrollTop - top; if (!this.moved && Math.hypot(dx, dy) < 6) return; this.moved = true; const n = Math.max(0, Math.min(this.days().length - 1, i + Math.round(dx / w))); day = this.days()[n]; this.drag.set({ id: e.id, dx: (n - i) * w, a: Math.max(0, Math.min(1425, Math.round((e.a + (dy / H) * 60) / 15) * 15)) }); };
    const up = async () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); const g = this.drag(); if (!g) return; const a = moment(day, g.a), by = a.getTime() - Date.parse(e.type === 'task' ? e.row['due_at'] : e.row['starts_at']);
      if (by && (e.type === 'task' || !(e.row['booked'] || e.row['contact_id']) || (await this.ui.confirm('Move this meeting?', `New time: ${this.label(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${hhmm(g.a)}. Invited guests get an email.`, 'Move')))) { await this.ui.run(this.api.patch(e.type === 'task' ? '/r/tasks/' + e.row['id'] : '/r/meetings/' + e.row['id'], e.type === 'task' ? { due_at: a.toISOString() } : { starts_at: a.toISOString(), ends_at: new Date(Date.parse(e.row['ends_at']) + by).toISOString() })); await this.load(); }
      this.drag.set(null); setTimeout(() => (this.moved = false)); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
}
