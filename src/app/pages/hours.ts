import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, clock, fromLocal, hhmm, money, now, parts, plusDays, toLocal } from '../core/util';
import { KIT } from '../kit';
import { TimeClock, hm } from '../kit/clock';

const label = (k: string, o: Intl.DateTimeFormatOptions) => new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { ...o, timeZone: 'UTC' });
const today = () => parts(now()).key;
const time = (t?: string | null) => (t ? hhmm(parts(t).min) : '');
const dayOf = (t: string) => label(parts(t).key, { weekday: 'long', day: 'numeric', month: 'long' });
const weekName = (k: string) => label(k, { day: 'numeric', month: 'short' }) + ' to ' + label(plusDays(k, 6), { day: 'numeric', month: 'short', year: 'numeric' });
const extra = (s: Row) => (s['over'] || 0) + (s['double'] || 0) + (s['week'] || 0);
const WEEK: Row = { '': ['Open', ''], sent: ['Sent', 'ring'], approved: ['Approved', 'accent'] };
const CAME: Row = { button: 'time clock', phone: 'phone', api: 'another system', team: 'entered by hand', forgotten: 'not clocked out' };

/** One stay at work: times and breaks. People ask for it, supervisors write it. */
@Component({
  selector: 'sy-stay-form', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="line() ? (ask() ? 'Ask for a correction' : 'Correct working time') : ask() ? 'Ask to add time' : 'Add working time'" [width]="540" (close)="close.emit()"><div class="stack">
      <p class="muted">{{ ask() ? 'Your supervisor sees the old and the new times and decides. Nothing changes until then.' : 'The person gets a note about the change. It is kept who changed it.' }}</p>
      @if (err() && !['starts_at', 'ends_at', 'note', 'breaks'].includes(field())) { <p class="note bad" role="alert">{{ err() }}</p> }
      <label class="field"><span>Came</span><input class="in" type="datetime-local" [ngModel]="f()['a']" (ngModelChange)="put('a', $event)">@if (field() === 'starts_at') { <small class="err" role="alert">{{ err() }}</small> }</label>
      <label class="field"><span>Went</span><input class="in" type="datetime-local" [ngModel]="f()['b']" (ngModelChange)="put('b', $event)">@if (field() === 'ends_at') { <small class="err" role="alert">{{ err() }}</small> }</label>
      <div><span class="label">Breaks</span>@for (b of f()['breaks']; track $index; let i = $index) { <div class="br"><select class="in" aria-label="Kind of break" [ngModel]="b.name" (ngModelChange)="kind(i, $event)">@for (r of names(b.name); track r) { <option [ngValue]="r">{{ r }}</option> }</select><input class="in" type="time" aria-label="Start of the break" [ngModel]="b.a" (ngModelChange)="rest(i, 'a', $event)"><input class="in" type="time" aria-label="End of the break" [ngModel]="b.b" (ngModelChange)="rest(i, 'b', $event)"><button class="icon" aria-label="Remove this break" (click)="less(i)"><sy-icon name="trash" [size]="15" /></button></div> } @empty { <p class="faint">No break.</p> }
        @if (field() === 'breaks') { <p class="err" role="alert">{{ err() }}</p> }<button class="btn small" (click)="more()"><sy-icon name="plus" [size]="14" />Add a break</button></div>
      @if (length(); as l) { <p class="sum">At work <b class="num">{{ hm(l) }}</b> hours, breaks included</p> }
      <label class="field"><span>{{ ask() ? 'What happened?' : 'Note' }}</span><textarea class="in" rows="2" maxlength="500" [ngModel]="f()['note']" (ngModelChange)="put('note', $event)" [placeholder]="ask() ? 'For example: I forgot to clock out' : ''"></textarea>@if (field() === 'note') { <small class="err" role="alert">{{ err() }}</small> }</label></div>
    <ng-container foot>@if (line()) { <button class="btn quiet danger" [disabled]="busy()" (click)="save(true)">{{ ask() ? 'Ask to delete it' : 'Delete' }}</button> }<span class="grow"></span><button class="btn" (click)="close.emit()">Cancel</button><button class="btn main" [disabled]="busy()" (click)="save()">{{ ask() ? 'Send' : 'Save' }}</button></ng-container></sy-drawer>`,
  styles: '.stack{gap:15px}.br{display:grid;grid-template-columns:minmax(0,1fr) 124px 124px 34px;gap:8px;margin-bottom:8px}.sum{color:var(--ink-2);font-size:13.5px}.err{color:var(--bad);font-size:13px}@media(max-width:480px){.br{grid-template-columns:1fr 1fr 34px}.br select{grid-column:1/-1}}',
})
export class StayForm {
  private api = inject(Api); private ui = inject(Ui);
  ask = input(false); user = input(0); day = input(''); line = input<Row | null>(null); reasons = input<Row[]>([]); close = output(); saved = output();
  f = signal<Row>({ a: '', b: '', breaks: [], note: '' }); busy = signal(false); err = signal(''); field = signal(''); hm = hm;
  length = computed(() => { const { a, b } = this.f(); return a && b ? Math.max(0, (Date.parse(fromLocal(b)) - Date.parse(fromLocal(a))) / 6e4) : 0; });
  names = (n: string) => [...new Set(['Break', ...this.reasons().map((r) => r['name']), n])];
  ngOnInit() {
    const l = this.line(), k = this.day() || today();
    this.f.set(l ? { a: toLocal(l['starts_at']), b: l['ends_at'] ? toLocal(l['ends_at']) : '', note: this.ask() ? '' : l['note'] ?? '', breaks: (l['breaks'] ?? []).map((b: Row) => ({ name: b['name'], paid: b['paid'], a: time(b['starts_at']), b: time(b['ends_at']) })) } : { a: k + 'T09:00', b: k + 'T17:00', note: '', breaks: [] });
  }
  put(k: string, v: any) { this.f.update((f) => ({ ...f, [k]: v })); }
  private list(fn: (l: Row[]) => Row[]) { this.put('breaks', fn(this.f()['breaks'])); }
  rest(i: number, k: string, v: any) { this.list((l) => l.map((b, j) => (i === j ? { ...b, [k]: v } : b))); }
  kind(i: number, name: string) { this.list((l) => l.map((b, j) => (i === j ? { ...b, name, paid: this.reasons().find((r) => r['name'] === name)?.['paid'] ?? false } : b))); }
  more() { this.list((l) => [...l, { name: 'Break', paid: false, a: '', b: '' }]); }
  less(i: number) { this.list((l) => l.filter((_, j) => j !== i)); }
  /** A time of the day, on the day that lies after the start of work. */
  private at(v: string, after: string) { const t = after.slice(0, 11) + v; return fromLocal(t < after ? plusDays(after.slice(0, 10), 1) + 'T' + v : t); }
  async save(remove = false) {
    const f = this.f(), l = this.line(); this.err.set(''); this.field.set('');
    if (!remove && !f['a']) { this.field.set('starts_at'); this.err.set('Say when the work began.'); return; }
    if (!remove && !f['b']) { this.field.set('ends_at'); this.err.set('Say when the work ended.'); return; }
    if (!remove && f['breaks'].some((b: Row) => !b['a'] || !b['b'])) { this.field.set('breaks'); this.err.set('Every break needs a start and an end.'); return; }
    if (remove && !this.ask() && !(await this.ui.confirm('Delete this time?', 'The time from ' + time(l!['starts_at']) + ' to ' + (time(l!['ends_at']) || 'now') + ' does not count anymore.', 'Delete'))) return;
    const body: Row = { note: f['note'], user_id: this.user(), remove };
    if (!remove) Object.assign(body, { starts_at: fromLocal(f['a']), ends_at: fromLocal(f['b']), breaks: f['breaks'].map((b: Row) => { const a = this.at(b['a'], f['a']); return { name: b['name'], paid: !!b['paid'], starts_at: a, ends_at: this.at(b['b'], toLocal(a)) }; }) });
    this.busy.set(true);
    try {
      if (this.ask()) await this.api.post('/clock/asks', { ...body, entry_id: l?.['id'] ?? 0 });
      else if (remove) await this.api.del('/clock/entries/' + l!['id']);
      else if (l) await this.api.put('/clock/entries/' + l['id'], body);
      else await this.api.post('/clock/entries', body);
      this.ui.say(this.ask() ? 'Sent. You get a notice when it is decided.' : remove ? 'Deleted.' : 'Saved.'); this.saved.emit(); this.close.emit();
    } catch (e) { this.err.set((e as Error).message); this.field.set((e as ApiError).field ?? ''); }
    this.busy.set(false);
  }
}

/** The week of one person, day by day: what was planned and what was worked. */
@Component({
  selector: 'sy-week-hours', imports: [...KIT, StayForm], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as p) { @if (p['sheet']; as s) {
      <div class="sums"><div><span>Worked</span><b class="num">{{ hm(s['sum'].paid) }}</b><small>{{ s['target'] ? 'of ' + hm(s['target']) : 'hours' }}</small></div><div><span>Overtime</span><b class="num">{{ hm(extra(s['sum'])) }}</b><small>{{ s['sum'].double ? hm(s['sum'].double) + ' at the higher rate' : 'hours' }}</small></div><div><span>Breaks</span><b class="num">{{ hm(s['sum'].rest) }}</b><small>{{ s['sum'].taken ? hm(s['sum'].taken) + ' more taken off' : 'hours' }}</small></div><div><span>Planned</span><b class="num">{{ hm(s['planned']) }}</b><small>{{ s['away'] ? s['away'] + (s['away'] === 1 ? ' day' : ' days') + ' of leave' : 'hours' }}</small></div>
        @if (s['sum'].night || s['sum'].free) { <div><span>{{ s['sum'].free ? 'Holiday' : 'Night' }}</span><b class="num">{{ hm(s['sum'].free || s['sum'].night) }}</b><small>{{ s['sum'].free && s['sum'].night ? 'and ' + hm(s['sum'].night) + ' at night' : 'hours' }}</small></div> }@if (s['pay']) { <div><span>Pay</span><b class="num">{{ s['pay'] | money }}</b><small>{{ s['hour_pay'] | money }} an hour</small></div> }</div>
      @if (s['check'] && s['state'] !== 'approved') { <p class="note warn">{{ s['check'] === 1 ? 'Once nobody clocked out.' : s['check'] + ' times nobody clocked out.' }} The end is only a guess, so {{ mine() ? 'ask for a correction' : 'correct it' }} first.</p> }
      @for (x of days(); track x.key) { <div class="d" [class.now]="x.key === today()" [class.future]="x.key > today()"><div class="dt"><small>{{ label(x.key, { weekday: 'short' }) }}</small><b class="num">{{ label(x.key, { day: 'numeric' }) }}</b></div>
          <div class="grow">@if (x.shifts.length || x.lines.length) { <div class="tl" aria-hidden="true">@for (h of ticks(); track h) { <i class="k" [style.left.%]="pos(h * 60)"><em class="num">{{ hhmm(h * 60) }}</em></i> }@for (v of x.shifts; track v['id']) { <i class="plan" [style.left.%]="place(x.key, v)[0]" [style.width.%]="place(x.key, v)[1]"></i> }@for (l of x.lines; track l['id']) { <i class="did" [class.ck]="l['forgotten']" [style.left.%]="place(x.key, l)[0]" [style.width.%]="place(x.key, l)[1]"></i>@for (b of l['breaks']; track b['id']) { <i class="rest" [style.left.%]="place(x.key, b)[0]" [style.width.%]="place(x.key, b)[1]"></i> } }</div> }
            @for (l of x.lines; track l['id']) { <div class="l" [attr.data-line]="l['id']"><b class="num">{{ time(l['starts_at']) }} to {{ l['ends_at'] ? time(l['ends_at']) : 'now' }}</b><span class="tx">{{ about(l) }}</span>@if (l['forgotten']) { <span class="tag bad">Check the end</span> }@if (asked(l['id']); as a) { <span class="tag ring">Correction asked</span>@if (mine()) { <button class="btn small quiet" (click)="back(a)">Take back</button> } } @else if (can(x.key) && l['ends_at']) { <button class="btn small quiet" (click)="form.set({ line: l, day: x.key })"><sy-icon name="edit" [size]="14" />Correct</button> }</div> }
            @for (a of x.asks; track a['id']) { <div class="l"><b class="num">{{ time(a['starts_at']) }} to {{ time(a['ends_at']) }}</b><span class="tx">{{ a['note'] }}{{ a['answer'] ? ' Answer: ' + a['answer'] : '' }}</span><span [class]="'tag ' + (a['state'] === 'asked' ? 'ring' : 'bad')">{{ a['state'] === 'asked' ? 'Asked for' : 'Refused' }}</span>@if (mine() && a['state'] === 'asked') { <button class="btn small quiet" (click)="back(a)">Take back</button> }</div> }
            @if (!x.lines.length && !x.asks.length) { <span class="faint">{{ x.shifts.length ? (x.key < today() ? 'Nothing recorded. Planned: ' : 'Planned: ') + time(x.shifts[0]['starts_at']) + ' to ' + time(x.shifts[0]['ends_at']) : x.key > today() ? '' : 'Free' }}</span> }</div>
          <div class="tot">@if (x.sum) { <b class="num">{{ hm(x.sum['paid']) }}</b>@if (extra(x.sum); as e) { <small class="num">{{ hm(e) }} over</small> } } @if (can(x.key)) { <button class="icon" [attr.aria-label]="'Add time on ' + label(x.key, { weekday: 'long' })" title="Add time" (click)="form.set({ line: null, day: x.key })"><sy-icon name="plus" [size]="15" /></button> }</div></div> }
    } } @else { <div class="skeleton" style="height:420px;border-radius:0"></div> }
    @if (form(); as f) { <sy-stay-form [ask]="mine()" [user]="user()" [day]="f['day']" [line]="f['line']" [reasons]="d()!['reasons']" (close)="form.set(null)" (saved)="changed.emit(); load()" /> }`,
  styles: `:host{display:block}.sums{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:12px 18px;padding:14px 16px;border-bottom:1px solid var(--line)}.sums div{display:grid;align-content:start}.sums span,.sums small{font-size:12.5px;color:var(--ink-3)}.sums b{font-size:22px;font-weight:640;letter-spacing:-.02em}.note{margin:14px 16px}
    .d{display:flex;gap:16px;padding:11px 16px;border-top:1px solid var(--line);align-items:center;min-height:62px}.d:first-of-type{border-top:0}.dt{width:40px;text-align:center;flex:none}.dt small{display:block;font-size:12px;color:var(--ink-3)}.dt b{font-size:17px;font-weight:600}.now{background:color-mix(in oklab,var(--accent) 5%,transparent)}.now .dt b{color:var(--accent)}.future .dt{opacity:.6}.grow{min-width:0}
    .tl{position:relative;height:30px;margin-bottom:5px}.tl i{position:absolute;top:0;height:16px}.k{width:1px;background:var(--line)}.k em{position:absolute;top:17px;left:-14px;font-style:normal;font-size:10.5px;color:var(--ink-3)}.plan{border:1px dashed var(--edge);border-radius:4px;background:var(--sunk)}.did{top:3px!important;height:10px!important;border-radius:3px;background:var(--accent)}.did.ck{background:repeating-linear-gradient(135deg,var(--accent) 0 5px,color-mix(in oklab,var(--accent) 45%,transparent) 5px 9px)}.rest{top:3px!important;height:10px!important;background:color-mix(in oklab,var(--accent) 25%,var(--raised))}
    .l{display:flex;gap:10px;align-items:center;flex-wrap:wrap;min-height:30px;font-size:13.5px}.l b{font-weight:600}.tx{color:var(--ink-2);flex:1;min-width:120px}.tot{flex:none;width:92px;display:grid;justify-items:end;align-items:center;grid-template-columns:1fr auto;gap:0 6px}.tot b{font-weight:640}.tot small{grid-row:2;color:var(--ink-3);font-size:12px;white-space:nowrap}.tot .icon{grid-column:2;grid-row:1/3}@media(max-width:620px){.d{gap:10px;padding:10px 12px}.tot{width:70px}}`,
})
export class WeekHours {
  private api = inject(Api); private ui = inject(Ui); day = input(''); user = input(0); mine = input(false); d = signal<Row | null>(null); loaded = output<Row>(); changed = output(); form = signal<Row | null>(null);
  hm = hm; extra = extra; label = label; time = time; today = today; hhmm = hhmm; private n = 0;
  constructor() { effect(() => { this.day(); this.user(); untracked(() => { this.d.set(null); this.load(); }); }); inject(Live).soon(['clock', 'plan'], () => this.load(), inject(DestroyRef)); }
  async load() { const n = ++this.n; try { const d = await this.api.get(`/clock/week?day=${this.day()}${this.user() ? '&user=' + this.user() : ''}`); if (n === this.n) { this.d.set(d); this.loaded.emit(d); } } catch (e) { this.ui.err(e); } }
  days = computed(() => {
    const p = this.d(); if (!p) return [];
    return [0, 1, 2, 3, 4, 5, 6].map((i) => { const key = plusDays(p['from'], i), on = (r: Row) => parts(r['starts_at']).key === key; return { key, lines: p['entries'].filter(on) as Row[], shifts: p['shifts'].filter(on) as Row[], asks: p['asks'].filter((a: Row) => on(a) && !a['entry_id'] && a['state'] !== 'approved') as Row[], sum: p['sheet'].days.find((x: Row) => x['day'] === key) as Row | undefined }; });
  });
  private mins(key: string, t: string | null) { const p = parts(t ?? now()); return p.min + (p.key > key ? 1440 : p.key < key ? -1440 : 0); }
  win = computed(() => { let a = 480, b = 1080; for (const x of this.days()) for (const s of [...x.lines, ...x.shifts]) { a = Math.min(a, this.mins(x.key, s['starts_at'])); b = Math.max(b, this.mins(x.key, s['ends_at'])); } return [Math.floor(a / 60) * 60, Math.ceil(b / 60) * 60]; });
  ticks = computed(() => { const [a, b] = this.win(), step = b - a > 840 ? 4 : 2, l = []; for (let h = Math.ceil(a / 60 / step) * step; h * 60 <= b; h += step) l.push(h); return l; });
  pos = (m: number) => ((m - this.win()[0]) / (this.win()[1] - this.win()[0])) * 100;
  place = (key: string, s: Row) => { const a = this.pos(this.mins(key, s['starts_at'])), b = this.pos(this.mins(key, s['ends_at'])); return [a, Math.max(0.4, b - a)]; };
  asked = (id: number) => this.d()!['asks'].find((a: Row) => a['entry_id'] === id && a['state'] === 'asked');
  can = (key: string) => { const p = this.d()!; return key <= today() && p['sheet'].state !== 'approved' && (!this.mine() || (p['fix_days'] > 0 && key >= plusDays(today(), -p['fix_days']))); };
  about(l: Row) {
    const w = l['breaks'].map((b: Row) => `${b['name']} ${time(b['starts_at'])}${b['ends_at'] ? ' to ' + time(b['ends_at']) : ', still going'}`);
    if (l['came'] !== 'button' || l['went'] === 'phone') w.push(l['came'] === 'team' ? CAME['team'] : 'By ' + CAME[l['came'] === 'button' ? l['went'] : l['came']]);
    if (l['changed_by'] && l['came'] !== 'team') w.push('corrected by ' + l['changed_by']); if (l['note']) w.push('“' + l['note'] + '”'); return w.join(', ');
  }
  async back(a: Row) { if (await this.ui.run(this.api.post(`/clock/asks/${a['id']}/cancel`), 'Taken back.')) this.load(); }
}

/** My own hours. */
@Component({
  selector: 'sy-my-hours', imports: [...KIT, WeekHours], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>My hours</h1><p>When you came and went, your breaks, and what counts.</p></div></div>
    @if (t.d(); as d) { @if (d['clocks']) { <section class="panel me"><div class="big"><span class="st" [class.on]="t.entry() && !t.rest()" [class.rest]="t.rest()"><i></i>{{ t.rest() ? 'On a break: ' + t.rest()!['name'] : t.entry() ? 'At work' : 'Not clocked in' }}</span><b class="num">{{ clock(t.rest() ? t.resting() : t.worked()) }}</b><small>{{ t.entry() ? 'Since ' + time(t.entry()!['starts_at']) + (t.entry()!['came'] === 'phone' ? ', with your phone' : '') : d['shift'] ? 'Your shift: ' + time(d['shift'].starts_at) + ' to ' + time(d['shift'].ends_at) : 'No shift is planned now' }}</small></div>
        <div class="row wrap">@if (!t.entry()) { <button class="btn main big1" [disabled]="t.busy()" (click)="t.act('in')"><sy-icon name="clock" [size]="18" />Clock in</button> } @else { @if (t.rest()) { <button class="btn main big1" [disabled]="t.busy()" (click)="t.act('back')"><sy-icon name="play" [size]="18" />Back to work</button> } @else { @for (b of d['reasons']; track b['id']) { <button class="btn" [disabled]="t.busy()" (click)="t.act('break', b['id'])">{{ b['name'] }}</button> } @empty { <button class="btn" [disabled]="t.busy()" (click)="t.act('break')">Break</button> } }<button class="btn" [class.big1]="t.rest()" [disabled]="t.busy()" (click)="t.act('out')"><sy-icon name="out" [size]="16" />Clock out</button> }</div>
        @if (d['phone_on'] && !t.entry()) { <p class="faint">You are clocked in by itself when you are ready for calls.</p> } @else if (d['must'] && !t.entry()) { <p class="faint">Calls come to you after you clocked in.</p> }</section> } @else { <p class="note">Your company does not count your hours.</p> } }
    <section class="panel"><header class="tool"><button class="btn small" (click)="day.set(today())">This week</button><button class="icon" aria-label="Earlier" (click)="step(-7)"><sy-icon name="left" [size]="17" /></button><button class="icon" aria-label="Later" [disabled]="from() >= start()" (click)="step(7)"><sy-icon name="right" [size]="17" /></button><h2>{{ weekName(from()) }}</h2>
        @if (week(); as w) { <span [class]="'tag ' + WEEK[w['sheet'].state][1]">{{ WEEK[w['sheet'].state][0] }}{{ w['sheet'].state === 'approved' && w['sheet'].by ? ' by ' + w['sheet'].by : '' }}</span><span class="grow"></span>@if (over() && !w['sheet'].state && w['entries'].length) { <button class="btn main small" (click)="send()">My week is right</button> } }</header>
      <sy-week-hours [day]="day()" [mine]="true" (loaded)="week.set($event)" (changed)="t.load()" /></section></div>`,
  styles: `.me{display:grid;grid-template-columns:auto 1fr;gap:10px 34px;align-items:center;padding:18px 20px;margin-bottom:16px}.me .wrap{gap:9px;justify-content:flex-end}.me>p{grid-column:1/-1}.big{display:grid}.big b{font-size:36px;font-weight:660;letter-spacing:-.03em;line-height:1.15}.big small{color:var(--ink-2)}.st{display:flex;gap:8px;align-items:center;font-weight:600;color:var(--ink-2)}.st i{width:9px;height:9px;border-radius:50%;background:var(--ink-3)}.st.on i{background:var(--accent)}.st.rest i{background:var(--ring)}.big1{height:44px;padding:0 20px;font-size:15px}.tool{gap:8px}.tool h2{margin-left:6px}@media(max-width:700px){.me{grid-template-columns:1fr}.me .wrap{justify-content:flex-start}}`,
})
export class MyHours {
  private api = inject(Api); private ui = inject(Ui); t = inject(TimeClock); clock = clock; time = time; today = today; weekName = weekName; WEEK = WEEK;
  day = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('day') || today()); week = signal<Row | null>(null);
  start = computed(() => { const f = (this.t.d()?.['first_day'] ?? 1) - 1, k = today(), dow = (new Date(k + 'T12:00:00Z').getUTCDay() + 6) % 7; return plusDays(k, -((dow - f + 7) % 7)); });
  from = computed(() => this.week()?.['from'] ?? this.start()); over = computed(() => this.from() < this.start());
  step(n: number) { this.day.set(plusDays(this.from(), n)); }
  async send() { const w = this.from(); if (await this.ui.run(this.api.post(`/clock/weeks/${w}/send`), 'Sent. Your supervisor approves it.')) { this.week.update((d) => d && { ...d, sheet: { ...d['sheet'], state: 'sent' } }); } }
}
