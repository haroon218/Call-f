import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, clock, hhmm, money, now, parts, plusDays, since } from '../core/util';
import { KIT } from '../kit';
import { CHARTS, Series } from '../kit/charts';
import { hm } from '../kit/clock';
import { WeekHours } from './hours';

const label = (k: string, o: Intl.DateTimeFormatOptions) => new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { ...o, timeZone: 'UTC' });
const today = () => parts(now()).key;
const time = (t?: string | null) => (t ? hhmm(parts(t).min) : '');
const dayOf = (t: string) => label(parts(t).key, { weekday: 'long', day: 'numeric', month: 'long' });
const weekName = (k: string) => label(k, { day: 'numeric', month: 'short' }) + ' to ' + label(plusDays(k, 6), { day: 'numeric', month: 'short', year: 'numeric' });
const extra = (s: Row) => (s['over'] || 0) + (s['double'] || 0) + (s['week'] || 0);
const WEEK: Row = { '': ['Open', ''], sent: ['Sent', 'ring'], approved: ['Approved', 'accent'] };
const HERE: string[][] = [['here', 'At work', 'accent'], ['break', 'On a break', 'ring'], ['late', 'Late', 'bad'], ['soon', 'Comes later', ''], ['leave', 'On leave', ''], ['away', 'Not here', '']];
const PHONE: Row = { available: 'ready for calls', busy: 'in a call', ringing: 'phone rings', wrapup: 'wraps up', break: 'phone on a break', offline: 'phone off' };

/** Everybody of the team, right now. */
@Component({
  selector: 'sy-who-is-here', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Who is here</h1><p>Who is at work now, who has a break and who should have come.</p></div></div>
    @if (d(); as p) { <div class="ts">@for (k of HERE; track k[0]) { <button class="panel" [class.on]="pick() === k[0]" [class.bad]="k[0] === 'late' && n(k[0])" [attr.aria-pressed]="pick() === k[0]" (click)="pick.set(pick() === k[0] ? '' : k[0])"><span>{{ k[1] }}</span><b class="num">{{ n(k[0]) }}</b></button> }</div>
      <section class="panel"><header class="tool"><h2>{{ pick() ? name(pick()) : 'The whole team' }}</h2><span class="grow"></span><input class="in find" type="search" placeholder="Find a person" aria-label="Find a person" [ngModel]="q()" (ngModelChange)="q.set($event)"></header>
        @for (r of rows(); track r['id']) { <div class="p" [attr.data-person]="r['id']"><span class="face">{{ r['name'] | initials }}</span><div class="nm"><b class="cut">{{ r['name'] }}</b><small class="cut">{{ r['role'] }}</small></div><span [class]="'tag ' + tone(r['state'])">{{ r['state'] === 'break' ? r['rest'] : r['state'] === 'leave' ? r['leave'] : name(r['state']) }}</span>
            <div class="ab"><span [class.over]="long(r)">{{ about(r) }}</span><small>{{ more(r) }}</small></div>
            <div class="bt">@if (r['entry_id']) { @if (r['state'] === 'break') { <button class="btn small" (click)="press(r, 'back')">Back to work</button> }<button class="btn small quiet" (click)="press(r, 'out')">Clock out</button> } @else { <button class="btn small quiet" (click)="press(r, 'in')">Clock in</button> }</div></div> } @empty { <p class="none">{{ q() ? 'Nobody has this name.' : 'Nobody.' }}</p> }</section>
    } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.ts{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-bottom:16px}.ts button{padding:12px 16px;display:grid;text-align:left}.ts span{color:var(--ink-2);font-size:13px}.ts b{font-size:26px;font-weight:660;letter-spacing:-.02em}.ts .on{box-shadow:inset 0 0 0 2px var(--accent)}.ts .bad b{color:var(--bad)}.find{width:220px}
    .p{display:grid;grid-template-columns:34px minmax(130px,1.2fr) 130px minmax(160px,2fr) auto;gap:12px;align-items:center;padding:10px 16px;border-top:1px solid var(--line)}.p .tag{justify-self:start}.face{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);font-size:12px;font-weight:650}.nm,.ab{min-width:0;display:grid}.nm b{font-weight:600}small{color:var(--ink-3);font-size:12.5px}.over{color:var(--bad);font-weight:600}.bt{display:flex;gap:6px}.none{padding:20px 16px;color:var(--ink-2)}@media(max-width:820px){.p{grid-template-columns:34px 1fr auto}.ab,.bt{grid-column:2/-1}}`,
})
export class WhoIsHere {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); pick = signal(''); q = signal(''); HERE = HERE;
  constructor() { const ref = inject(DestroyRef), live = inject(Live); this.load(); live.soon(['clock', 'plan', 'users'], () => this.load(), ref); const t = setInterval(() => this.load(), 60000); ref.onDestroy(() => clearInterval(t)); }
  load() { this.api.get('/clock/now').then((d) => this.d.set(d)).catch(this.ui.err); }
  n = (k: string) => this.d()!['rows'].filter((r: Row) => r['state'] === k).length;
  name = (k: string) => HERE.find((x) => x[0] === k)![1]; tone = (k: string) => HERE.find((x) => x[0] === k)![2];
  rows = computed<Row[]>(() => { const q = this.q().trim().toLowerCase(), at = (r: Row) => HERE.findIndex((x) => x[0] === r['state']); return (this.d()?.['rows'] ?? []).filter((r: Row) => (!this.pick() || r['state'] === this.pick()) && r['name'].toLowerCase().includes(q)).sort((a: Row, b: Row) => at(a) - at(b)); });
  long = (r: Row) => r['state'] === 'break' && r['most'] > 0 && since(r['rest_at']) > r['most'] * 60;
  about(r: Row) {
    if (r['state'] === 'break') return `for ${clock(since(r['rest_at']))}${r['most'] ? `, ${r['most']} minutes are paid` : ''}`;
    if (r['state'] === 'here') return `since ${time(r['starts_at'])}${PHONE[r['phone']] ? ', ' + PHONE[r['phone']] : ''}`;
    if (r['state'] === 'late') return `should be here since ${time(r['shift_from'])}`;
    if (r['state'] === 'soon') return `comes at ${time(r['shift_from'])}`;
    return r['left_at'] ? `left at ${time(r['left_at'])}` : '';
  }
  more = (r: Row) => (r['shift_from'] && !['late', 'soon'].includes(r['state']) ? `Shift ${time(r['shift_from'])} to ${time(r['shift_to'])}` : r['state'] === 'break' ? 'At work since ' + time(r['starts_at']) : '');
  async press(r: Row, what: string) {
    if (what === 'out' && !(await this.ui.confirm(`Clock ${r['name']} out?`, 'The time at work ends now.', 'Clock out'))) return;
    if (await this.ui.run(this.api.post(`/clock/people/${r['id']}/press`, { do: what }), { in: 'Clocked in.', out: 'Clocked out.', back: 'Back to work.' }[what]!)) this.load();
  }
}

/** The weeks of everybody: look, correct, approve, and take them to the payroll. */
@Component({
  selector: 'sy-time-sheets', imports: [...KIT, WeekHours], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Time sheets</h1><p>The hours of every week. Approve them when they are right, and take them to your payroll.</p></div><button class="btn" (click)="file.set({ from: from(), to: to(), day: false })"><sy-icon name="download" [size]="16" />File for the payroll</button></div>
    <section class="panel"><header class="tool"><button class="btn small" (click)="go(today())">This week</button><button class="icon" aria-label="Earlier" (click)="go(add(from(), -7))"><sy-icon name="left" [size]="17" /></button><button class="icon" aria-label="Later" [disabled]="!d()?.['over']" (click)="go(add(from(), 7))"><sy-icon name="right" [size]="17" /></button><h2>{{ weekName(from()) }}</h2><span class="grow"></span>
        @if (d()?.['over'] && ready().length) { <button class="btn main small" [disabled]="busy()" (click)="approve(chosen().length ? chosen() : ready())">{{ chosen().length ? 'Approve ' + chosen().length : 'Approve all ' + ready().length }}</button> }</header>
      @if (d(); as p) { @if (p['rows'].length) { <div class="grid-table"><table><thead><tr><th class="ck"></th><th>Person</th>@for (k of keys(); track k) { <th class="r" [class.free]="off(k)" [title]="off(k) ?? ''">{{ label(k, { weekday: 'short' }) }} <span class="num">{{ label(k, { day: 'numeric' }) }}</span></th> }<th class="r">Hours</th><th class="r">Overtime</th><th class="r">Planned</th>@if (p['money']) { <th class="r">Pay</th> }<th>State</th></tr></thead>
          <tbody>@for (r of p['rows']; track r['user_id']) { <tr class="go" [attr.data-sheet]="r['user_id']" (click)="open.set(r)"><td class="ck" (click)="$event.stopPropagation()">@if (p['over'] && ok(r)) { <input type="checkbox" [attr.aria-label]="'Choose ' + r['name']" [checked]="chosen().includes(r['user_id'])" (change)="flip(r['user_id'])"> }</td><td><button class="lk">{{ r['name'] }}</button></td>
            @for (k of keys(); track k) { <td class="r num" [class.faint]="!at(r, k)">{{ at(r, k) ? hm(at(r, k)!['paid']) : '–' }}</td> }<td class="r num"><b>{{ hm(r['sum'].paid) }}</b></td><td class="r num">{{ extra(r['sum']) ? hm(extra(r['sum'])) : '–' }}</td><td class="r num">{{ r['planned'] ? hm(r['planned']) : '–' }}</td>@if (p['money']) { <td class="r num">{{ r['pay'] ? money(r['pay'], p['currency']) : '–' }}</td> }
            <td>@if (why(r); as w) { <span class="tag bad">{{ w }}</span> } @else { <span [class]="'tag ' + WEEK[r['state']][1]">{{ WEEK[r['state']][0] }}</span> }</td></tr> }</tbody>
          <tfoot><tr><td class="ck"></td><td>Together</td>@for (k of keys(); track k) { <td class="r num">{{ sum(k) ? hm(sum(k)) : '–' }}</td> }<td class="r num"><b>{{ hm(all('paid')) }}</b></td><td class="r num">{{ hm(over()) }}</td><td></td>@if (p['money']) { <td class="r num">{{ money(pay(), p['currency']) }}</td> }<td></td></tr></tfoot></table></div>
        @if (!p['over']) { <p class="foot">This week is not over yet. You can approve it when it is.</p> }@if (p['free'].length) { <p class="foot">Holidays: {{ holidays() }}.</p> } } @else { <p class="foot">Nobody has hours that are counted. Look at Contracts and pay.</p> } } @else { <div class="skeleton" style="height:360px;border-radius:0"></div> }</section>
    @if (open(); as r) { <sy-drawer [title]="r['name']" [width]="760" (close)="open.set(null)"><div class="wk"><div class="row wrap"><b>{{ weekName(from()) }}</b><span [class]="'tag ' + WEEK[row(r)['state']][1]">{{ WEEK[row(r)['state']][0] }}{{ row(r)['by'] ? ' by ' + row(r)['by'] : '' }}</span></div><div class="panel"><sy-week-hours [day]="from()" [user]="r['user_id']" (changed)="load()" /></div></div>
      <ng-container foot><button class="btn" (click)="next(-1)" [disabled]="place(r) === 0">Previous person</button><button class="btn" (click)="next(1)" [disabled]="place(r) === d()!['rows'].length - 1">Next person</button><span class="grow"></span>@if (row(r)['state'] === 'approved') { <button class="btn" [disabled]="busy()" (click)="approve([r['user_id']], true)">Open again</button> } @else if (d()!['over']) { <button class="btn main" [disabled]="busy() || !ok(row(r))" (click)="approve([r['user_id']])">Approve</button> }</ng-container></sy-drawer> }
    @if (file(); as f) { <sy-drawer title="File for the payroll" [mid]="true" [width]="460" (close)="file.set(null)"><div class="stack"><p class="muted">A CSV file with normal hours, each kind of overtime, nights and holidays. The numbers are hours with two decimals.</p>
        <div class="two"><label class="field"><span>First day</span><input class="in" type="date" [ngModel]="f['from']" (ngModelChange)="file.set({ from: $event, to: f['to'], day: f['day'] })"></label><label class="field"><span>Last day</span><input class="in" type="date" [ngModel]="f['to']" (ngModelChange)="file.set({ from: f['from'], to: $event, day: f['day'] })"></label></div>
        <div class="seg"><button [class.on]="!f['day']" (click)="file.set({ from: f['from'], to: f['to'], day: false })">A line for each person</button><button [class.on]="f['day']" (click)="file.set({ from: f['from'], to: f['to'], day: true })">A line for each day</button></div></div>
      <ng-container foot><button class="btn" (click)="file.set(null)">Cancel</button><button class="btn main" [disabled]="busy()" (click)="save()">Download</button></ng-container></sy-drawer> }</div>`,
  styles: `.tool{gap:8px;flex-wrap:wrap}.tool h2{margin-left:6px}.r{text-align:right}td,th{white-space:nowrap}.ck{width:34px;padding-right:0}.ck input{display:block}.go{cursor:pointer}.lk{font-weight:600}.lk:hover{color:var(--accent)}th.free{color:var(--accent)}tfoot td{border-top:1px solid var(--edge);color:var(--ink-2);font-weight:550}.foot{padding:12px 16px;color:var(--ink-2);font-size:13.5px}.wk{display:grid;gap:14px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.stack{gap:15px}`,
})
export class TimeSheets {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); open = signal<Row | null>(null); file = signal<Row | null>(null); chosen = signal<number[]>([]); busy = signal(false);
  private day = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('day') || today()); private n = 0; hm = hm; extra = extra; label = label; weekName = weekName; WEEK = WEEK; today = today; add = plusDays; money = money;
  from = computed(() => this.d()?.['from'] ?? this.day()); to = computed(() => plusDays(this.from(), 6)); keys = computed(() => [0, 1, 2, 3, 4, 5, 6].map((i) => plusDays(this.from(), i)));
  constructor() { this.load(); inject(Live).soon(['clock', 'plan'], () => this.load(), inject(DestroyRef)); }
  async load() { const n = ++this.n; try { const d = await this.api.get('/clock/sheets?day=' + this.day()); if (n === this.n) this.d.set(d); } catch (e) { this.ui.err(e); } }
  go(k: string) { this.day.set(k); this.chosen.set([]); this.load(); }
  at = (r: Row, k: string): Row | undefined => r['days'].find((x: Row) => x['day'] === k); off = (k: string) => this.d()!['free'].find((x: Row) => x['day'] === k)?.['name'];
  holidays = () => this.d()!['free'].map((x: Row) => x['name'] + ', ' + label(x['day'], { weekday: 'long' })).join('; ');
  why = (r: Row) => (r['state'] === 'approved' ? '' : r['check'] ? 'Did not clock out' : r['asks'] ? (r['asks'] === 1 ? 'Asks for a correction' : r['asks'] + ' corrections') : '');
  ok = (r: Row) => r['state'] !== 'approved' && !r['check'] && !r['asks'] && !r['open'] && r['sum'].here > 0;
  ready = computed<number[]>(() => (this.d()?.['rows'] ?? []).filter(this.ok).map((r: Row) => r['user_id']));
  sum = (k: string) => this.d()!['rows'].reduce((a: number, r: Row) => a + (this.at(r, k)?.['paid'] ?? 0), 0); all = (k: string) => this.d()!['rows'].reduce((a: number, r: Row) => a + r['sum'][k], 0);
  over = () => this.d()!['rows'].reduce((a: number, r: Row) => a + extra(r['sum']), 0); pay = () => this.d()!['rows'].reduce((a: number, r: Row) => a + r['pay'], 0);
  flip(id: number) { this.chosen.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); }
  row = (r: Row): Row => this.d()!['rows'].find((x: Row) => x['user_id'] === r['user_id']) ?? r; place = (r: Row) => this.d()!['rows'].findIndex((x: Row) => x['user_id'] === r['user_id']);
  next(n: number) { this.open.set(this.d()!['rows'][this.place(this.open()!) + n] ?? this.open()); }
  async approve(users: number[], open = false) {
    this.busy.set(true); const x = await this.ui.run(this.api.post(`/clock/weeks/${this.from()}/approve`, { users, open })); this.busy.set(false); if (!x) return;
    this.chosen.set([]); this.load();
    if (x.left.length) this.ui.say(`${x.done ? x.done + ' approved. ' : ''}${x.left.map((l: Row) => l['name'] + ': ' + l['why']).join('. ')}.`, 'error'); else this.ui.say(open ? 'The week is open again.' : x.done === 1 ? 'Approved.' : x.done + ' weeks are approved.');
  }
  async save() { const f = this.file()!; this.busy.set(true); try { await this.api.save(`/clock/file?from=${f['from']}&to=${f['to']}${f['day'] ? '&by=day' : ''}`, `working-hours-${f['from']}.csv`); this.file.set(null); } catch (e) { this.ui.err(e); } this.busy.set(false); }
}

/** Corrections that people ask for. */
@Component({
  selector: 'sy-time-fixes', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page mid"><div class="head"><div><h1>Corrections</h1><p>People ask when their hours are wrong. Your answer changes the hours at once.</p></div></div>
    @if (d(); as p) { @for (a of p['asked']; track a['id']) { <section class="panel ask" [attr.data-ask]="a['id']"><div class="top"><span class="face">{{ a['person'] | initials }}</span><div class="grow"><b>{{ a['person'] }}</b><small>{{ dayOf(a['starts_at']) }}, asked {{ a['created_at'] | ago }}</small></div></div>
          <div class="cmp"><div><span>{{ a['was'] ? 'Now' : 'Nothing recorded' }}</span>@if (a['was']; as w) { <b class="num">{{ time(w.starts_at) }} to {{ w.ends_at ? time(w.ends_at) : 'open' }}</b><small>{{ w.forgotten ? 'Did not clock out' : rests(w.breaks) }}</small> }</div><sy-icon name="right" [size]="18" /><div class="new"><span>{{ a['remove'] ? 'Delete it' : 'Asked for' }}</span>@if (!a['remove']) { <b class="num">{{ time(a['starts_at']) }} to {{ time(a['ends_at']) }}</b><small>{{ rests(a['breaks']) }}</small> }</div>@if (a['shifts']; as s) { <div class="sh"><span>Shift</span><b class="num">{{ time(s[0].starts_at) }} to {{ time(s[0].ends_at) }}</b></div> }</div>
          <p class="q">“{{ a['note'] }}”</p>
          <div class="row wrap"><input class="in grow" maxlength="500" placeholder="Answer, if you want" [attr.aria-label]="'Answer to ' + a['person']" #t><button class="btn" [disabled]="busy()" (click)="answer(a, false, t.value)">Refuse</button><button class="btn main" [disabled]="busy()" (click)="answer(a, true, t.value)">Accept</button></div></section> } @empty { <section class="panel none"><sy-icon name="check" [size]="22" /><b>Nobody waits for an answer</b><p>When somebody asks for a correction, you see it here and get a notice.</p></section> }
      @if (p['done'].length) { <section class="panel"><header><h2>Decided</h2></header>@for (a of p['done']; track a['id']) { <div class="o"><div class="grow"><b>{{ a['person'] }}</b><small>{{ dayOf(a['starts_at']) }}, {{ a['remove'] ? 'delete' : time(a['starts_at']) + ' to ' + time(a['ends_at']) }}. {{ a['note'] }}{{ a['answer'] ? ' Answer: ' + a['answer'] : '' }}</small></div><div class="en"><span [class]="'tag ' + (a['state'] === 'approved' ? 'accent' : 'bad')">{{ a['state'] === 'approved' ? 'Accepted' : 'Refused' }}</span><small>{{ a['decided_by'] }}, {{ a['decided_at'] | ago }}</small></div></div> }</section> }
    } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.mid{max-width:860px;margin:0}section{margin-bottom:16px}.ask{padding:16px 18px;display:grid;gap:13px}.top{display:flex;gap:12px;align-items:center}.top b,.o b{font-weight:620}small{display:block;color:var(--ink-3);font-size:12.5px}.face{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);font-size:12.5px;font-weight:650}.cmp{display:flex;gap:18px;align-items:center;flex-wrap:wrap;padding:12px 15px;border-radius:8px;background:var(--sunk)}.cmp span{font-size:12.5px;color:var(--ink-2)}.cmp b{display:block;font-size:17px;font-weight:640}.new b,.new span{color:var(--accent)}.sh{margin-left:auto}.q{color:var(--ink-2)}.none{padding:34px 20px;text-align:center;display:grid;justify-items:center;gap:5px;color:var(--ink-2)}.none b{color:var(--ink)}.o{display:flex;gap:16px;padding:11px 16px;border-top:1px solid var(--line);align-items:center}.en{text-align:right;flex:none}`,
})
export class TimeFixes {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); busy = signal(false); time = time; dayOf = dayOf;
  constructor() { this.load(); inject(Live).soon(['clock'], () => this.load(), inject(DestroyRef)); }
  load() { this.api.get('/clock/asks').then((d) => this.d.set(d)).catch(this.ui.err); }
  rests = (l: Row[]) => (l.length ? l.map((b) => `${b['name']} ${time(b['starts_at'])} to ${time(b['ends_at'])}`).join(', ') : 'No break');
  async answer(a: Row, ok: boolean, text: string) { this.busy.set(true); const x = await this.ui.run(this.api.post(`/clock/asks/${a['id']}/answer`, { ok, text }), ok ? 'Accepted. The hours are changed.' : 'Refused.'); this.busy.set(false); if (x) this.load(); }
}

/** Whose hours count, how many a week, and what they cost. */
@Component({
  selector: 'sy-time-people', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Contracts and pay</h1><p>Whose hours are counted, how many hours a week are normal, and what an hour costs.</p></div></div>
    @if (l(); as l) { <section class="panel"><div class="grid-table"><table><thead><tr><th>Person</th><th>Role</th><th>Hours are counted</th><th class="r">Hours a week</th><th class="r">Pay for an hour</th><th>Payroll number</th><th></th></tr></thead><tbody>
      @for (r of l; track r['id']) { <tr [attr.data-person]="r['id']"><td><b>{{ r['name'] }}</b></td><td>{{ r['role'] }}</td><td>{{ r['clocks'] ? 'Yes' : 'No' }}</td><td class="r num">{{ r['week_min'] === null ? 'As in the settings' : hm(r['week_min']) }}</td><td class="r num">{{ r['hour_pay'] ? money(r['hour_pay'], cur()) : '–' }}</td><td>{{ r['number'] || '–' }}</td><td class="r"><button class="btn small quiet" [attr.aria-label]="'Change ' + r['name']" (click)="edit(r)">Change</button></td></tr> }</tbody></table></div></section> } @else { <div class="skeleton" style="height:360px"></div> }
    @if (f(); as f) { <sy-drawer [title]="f['name']" [mid]="true" [width]="440" (close)="this.f.set(null)"><div class="stack"><label class="row between"><span>Count the hours of this person</span><button class="sw" role="switch" aria-label="Count the hours of this person" [attr.aria-checked]="f['clocks']" (click)="put('clocks', !f['clocks'])"><i></i></button></label>
        @if (f['clocks']) { <label class="field"><span>Hours a week</span><input class="in num" type="number" min="0" max="168" step="0.25" placeholder="As in the settings" [ngModel]="f['hours']" (ngModelChange)="put('hours', $event)"><small class="help">More than this is overtime, if you count overtime by the week.</small></label><label class="field"><span>Pay for an hour, {{ cur() }}</span><input class="in num" type="number" min="0" step="0.01" [ngModel]="f['hour_pay']" (ngModelChange)="put('hour_pay', $event)"><small class="help">Only people who see this page see it.</small></label><label class="field"><span>Payroll number</span><input class="in" maxlength="60" [ngModel]="f['number']" (ngModelChange)="put('number', $event)"><small class="help">Goes into the file for the payroll. Other systems can clock people in with it.</small></label> }
        @if (err()) { <p class="note bad" role="alert">{{ err() }}</p> }</div>
      <ng-container foot><button class="btn" (click)="this.f.set(null)">Cancel</button><button class="btn main" [disabled]="busy()" (click)="save()">Save</button></ng-container></sy-drawer> }</div>`,
  styles: '.r{text-align:right}td b{font-weight:600}.stack{gap:16px}.between{justify-content:space-between}',
})
export class TimePeople {
  private api = inject(Api); private ui = inject(Ui); l = signal<Row[] | null>(null); f = signal<Row | null>(null); cur = signal(''); busy = signal(false); err = signal(''); hm = hm; money = money;
  constructor() { this.load(); this.api.get('/clock/setup').then((d) => this.cur.set(d.currency)).catch(() => 0); }
  load() { this.api.get('/clock/people').then((l) => this.l.set(l)).catch(this.ui.err); }
  edit(r: Row) { this.err.set(''); this.f.set({ ...r, hours: r['week_min'] === null ? null : r['week_min'] / 60, hour_pay: r['hour_pay'] || null }); }
  put(k: string, v: any) { this.f.update((f) => ({ ...f, [k]: v })); }
  async save() { const f = this.f()!; this.busy.set(true); this.err.set(''); try { await this.api.put('/clock/people/' + f['id'], { clocks: f['clocks'], week_min: f['hours'] === null || f['hours'] === '' ? null : Math.round(f['hours'] * 60), hour_pay: +f['hour_pay'] || 0, number: f['number'] }); this.ui.say('Saved.'); this.f.set(null); this.load(); } catch (e) { this.err.set((e as ApiError).message); } this.busy.set(false); }
}

const LAWS: [string, string, Row][] = [
  ['week', '40 hours a week', { day_min: 0, double_min: 0, week_min: 2400, day_rate: 150, week_rate: 150 }],
  ['day', '8 hours a day and 40 a week', { day_min: 480, double_min: 0, week_min: 2400, day_rate: 150, week_rate: 150 }],
  ['steps', '8 hours a day, more pay after 12', { day_min: 480, double_min: 720, week_min: 2400, day_rate: 150, double_rate: 200, week_rate: 150 }],
  ['nine', '9 hours a day and 48 a week, double pay', { day_min: 540, double_min: 0, week_min: 2880, day_rate: 200, week_rate: 200 }],
  ['none', 'No overtime', { day_min: 0, double_min: 0, week_min: 0 }],
];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** How the clock works, and how hours are counted. */
@Component({
  selector: 'sy-time-setup', imports: KIT, changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div class="page mid"><div class="head"><div><h1>Time clock settings</h1><p>How people clock in, and how their hours are counted.</p></div><button class="btn main" [disabled]="!s() || busy()" (click)="save()">{{ busy() ? 'Saving' : 'Save' }}</button></div>
    @if (s(); as s) { @if (err()) { <p class="note bad" role="alert">{{ err() }}</p> }
      <section class="panel pad"><div class="top"><div><h2>Use the time clock</h2><p>Everybody gets a button at the top to clock in and out, and the page My hours.</p></div><button class="sw" role="switch" aria-label="Use the time clock" [attr.aria-checked]="s['active']" (click)="s['active'] = !s['active']"><i></i></button></div></section>
      @if (s['active']) {
        @if (d()!['phones']) { <section class="panel pad"><div><h2>Together with the phone</h2><p>People who take calls do not have to press two buttons.</p></div>
          <div class="top"><div><b>Breaks count for both</b><small>A break on the phone is a break of the clock, and the other way round. Clocking out turns the phone off.</small></div><button class="sw" role="switch" aria-label="Breaks count for both" [attr.aria-checked]="s['link_phone']" (click)="s['link_phone'] = !s['link_phone']"><i></i></button></div>
          <div class="top"><div><b>The phone clocks people in</b><small>The first time that somebody is ready for calls is the start of work.</small></div><button class="sw" role="switch" aria-label="The phone clocks people in" [attr.aria-checked]="s['phone_on']" (click)="s['phone_on'] = !s['phone_on']"><i></i></button></div>
          @if (s['phone_on']) { <div class="line"><span>Work ends when the phone is off for</span><input class="in num" type="number" min="1" max="240" aria-label="Minutes until work ends" [(ngModel)]="s['phone_gap']"><span>minutes</span></div> }
          <div class="top"><div><b>Calls only after clocking in</b><small>Nobody gets ready for calls without the clock.</small></div><button class="sw" role="switch" aria-label="Calls only after clocking in" [attr.aria-checked]="s['must']" (click)="s['must'] = !s['must']"><i></i></button></div></section> }
        <section class="panel pad"><div><h2>Coming and going</h2></div>
          <div class="top"><div><b>Only from the office</b><small>People clock in from the networks that you named under Sign-in rules.@if (!d()!['nets']) { You have none yet. <a routerLink="/sign-in-rules">Add one</a>. }</small></div><button class="sw" role="switch" aria-label="Only from the office" [disabled]="!d()!['nets'] && !s['office_only']" [attr.aria-checked]="s['office_only']" (click)="s['office_only'] = !s['office_only']"><i></i></button></div>
          <div class="two"><label class="field"><span>Clocking in before a shift</span><select class="in" [(ngModel)]="s['early_min']">@for (o of opts([0, 5, 10, 15, 30, 60], s['early_min']); track o) { <option [ngValue]="o">{{ o ? 'At most ' + o + ' minutes before' : 'At any time' }}</option> }</select></label>
            <label class="field"><span>Remind people after the start of a shift</span><select class="in" [(ngModel)]="s['remind_min']">@for (o of opts([0, 5, 10, 15, 30], s['remind_min']); track o) { <option [ngValue]="o">{{ o ? 'After ' + o + ' minutes' : 'Do not remind' }}</option> }</select></label>
            <label class="field"><span>Somebody forgot to clock out</span><select class="in" [(ngModel)]="s['max_hours']">@for (o of opts([10, 12, 14, 16, 24], s['max_hours']); track o) { <option [ngValue]="o">End the work after {{ o }} hours</option> }</select><small class="help">With a shift, its end is written down. Somebody has to check it.</small></label>
            <label class="field"><span>People may ask for corrections</span><select class="in" [(ngModel)]="s['fix_days']">@for (o of opts([0, 3, 7, 14, 31, 60], s['fix_days']); track o) { <option [ngValue]="o">{{ o ? 'For the last ' + o + ' days' : 'Never, a supervisor does it' }}</option> }</select></label></div></section>
        <section class="panel pad"><div><h2>Overtime</h2><p>Choose what is near to your rules, then change it. Ask somebody who knows the law of your country.</p></div>
          <div class="laws">@for (l of LAWS; track l[0]) { <button class="btn small" [class.on]="same(l[2])" (click)="use(l[2])">{{ l[1] }}</button> }</div>
          <div class="rates"><span class="hd">More than</span><span class="hd"></span><span class="hd">is paid with</span>
            <input class="in num" type="number" min="0" max="24" step="0.25" aria-label="Normal hours in a day" [ngModel]="s['day_min'] / 60" (ngModelChange)="s['day_min'] = mins($event)"><span>hours in a day</span><div class="pc"><input class="in num" type="number" min="100" max="500" aria-label="Rate for overtime of a day" [disabled]="!s['day_min']" [(ngModel)]="s['day_rate']"><span>%</span></div>
            <input class="in num" type="number" min="0" max="24" step="0.25" aria-label="Hours in a day for the second step" [ngModel]="s['double_min'] / 60" (ngModelChange)="s['double_min'] = mins($event)"><span>hours in a day, second step</span><div class="pc"><input class="in num" type="number" min="100" max="500" aria-label="Rate for the second step" [disabled]="!s['double_min']" [(ngModel)]="s['double_rate']"><span>%</span></div>
            <input class="in num" type="number" min="0" max="168" step="0.25" aria-label="Normal hours in a week" [ngModel]="s['week_min'] / 60" (ngModelChange)="s['week_min'] = mins($event)"><span>hours in a week</span><div class="pc"><input class="in num" type="number" min="100" max="500" aria-label="Rate for overtime of a week" [disabled]="!s['week_min']" [(ngModel)]="s['week_rate']"><span>%</span></div></div>
          <p class="help">0 turns a rule off. An hour never counts twice. The contract of a person can say other hours for the week.</p>
          <label class="row"><input type="checkbox" [(ngModel)]="s['tell_over']"><span>Tell supervisors when somebody has worked more than the hours of a week</span></label></section>
        <section class="panel pad"><div><h2>Nights and holidays</h2><p>On top of the normal pay. Holidays are the days that you marked as such under <a routerLink="/special-days">Special days</a>.</p></div>
          <div class="line"><span>At night, from</span><input class="in" type="time" aria-label="Start of the night" [ngModel]="hhmm(s['night_from'])" (ngModelChange)="s['night_from'] = clockMin($event)"><span>to</span><input class="in" type="time" aria-label="End of the night" [ngModel]="hhmm(s['night_to'])" (ngModelChange)="s['night_to'] = clockMin($event)"><span>pay</span><input class="in num" type="number" min="0" max="300" aria-label="Extra pay at night" [(ngModel)]="s['night_extra']"><span>% more</span></div>
          <div class="line"><span>On holidays pay</span><input class="in num" type="number" min="0" max="300" aria-label="Extra pay on holidays" [(ngModel)]="s['free_extra']"><span>% more</span></div></section>
        <section class="panel pad"><div><h2>Counting</h2></div>
          <div class="line"><span>After</span><input class="in num" type="number" min="0" max="24" step="0.25" aria-label="Hours until a break is needed" [ngModel]="s['rest_after'] / 60" (ngModelChange)="s['rest_after'] = mins($event)"><span>hours of work, take off at least</span><input class="in num" type="number" min="0" max="240" aria-label="Minutes of the break" [(ngModel)]="s['rest']"><span>minutes for a break. 0 turns it off.</span></div>
          <div class="two"><label class="field"><span>Round coming and going</span><select class="in" [(ngModel)]="s['round']">@for (o of [0, 5, 6, 10, 15, 30]; track o) { <option [ngValue]="o">{{ o ? 'To ' + o + ' minutes' : 'Do not round' }}</option> }</select></label>
            @if (s['round']) { <label class="field"><span>How</span><select class="in" [(ngModel)]="s['round_how']"><option value="near">To the nearest step</option><option value="person">For the person</option><option value="company">For the company</option></select>@if (s['round_how'] === 'company') { <small class="help">Many countries do not allow this.</small> }</label> }
            <label class="field"><span>The week begins on</span><select class="in" [(ngModel)]="s['first_day']">@for (n of DAYS; track n; let i = $index) { <option [ngValue]="i + 1">{{ n }}</option> }</select></label></div></section> }
    } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.mid{max-width:900px;margin:0}section{display:grid;gap:16px;margin-bottom:16px}section p{color:var(--ink-2);margin-top:3px}.note{margin:0 0 16px}.top{display:flex;gap:18px;align-items:flex-start}.top>div{flex:1}.top b{font-weight:580}.top small{display:block;color:var(--ink-2);font-size:13px}.line{display:flex;gap:9px;align-items:center;flex-wrap:wrap}.line .num{width:78px}.line [type=time]{width:112px}.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.laws{display:flex;gap:8px;flex-wrap:wrap}.laws .on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent)}.rates{display:grid;grid-template-columns:90px minmax(0,1fr) 130px;gap:9px 12px;align-items:center;max-width:560px}.hd{font-size:12.5px;color:var(--ink-3)}.pc{display:flex;gap:8px;align-items:center}section .help{margin:0;color:var(--ink-3)}@media(max-width:640px){.two{grid-template-columns:1fr}}`,
})
export class TimeSetup {
  private api = inject(Api); private ui = inject(Ui); d = signal<Row | null>(null); s = signal<Row | null>(null); busy = signal(false); err = signal(''); LAWS = LAWS; DAYS = DAYS; hhmm = hhmm;
  constructor() { this.api.get('/clock/setup').then((d) => this.fill(d)).catch(this.ui.err); }
  private fill(d: Row) { this.d.set(d); this.s.set({ ...d['setup'] }); }
  mins = (v: any) => Math.round((+v || 0) * 60); clockMin = (v: string) => +v.slice(0, 2) * 60 + +v.slice(3, 5) || 0; opts = (l: number[], v: number) => [...new Set([...l, v])].sort((a, b) => a - b);
  same = (l: Row) => Object.keys(l).every((k) => (k.endsWith('rate') && !this.s()![k.replace('rate', 'min')] ? true : this.s()![k] === l[k])); use(l: Row) { Object.assign(this.s()!, l); }
  async save() {
    this.busy.set(true); this.err.set('');
    try { this.fill(await this.api.put('/clock/setup', this.s())); this.ui.say('Saved.'); } catch (e) { this.err.set((e as Error).message); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }); }
    this.busy.set(false);
  }
}

/** The report about working hours. */
@Component({
  selector: 'sy-hours-report', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="tiles">@for (x of tiles(); track x[0]) { <div class="panel"><span>{{ x[0] }}</span><b class="num">{{ x[1] }}</b><small>{{ x[2] }}</small></div> }</div>
    <section class="panel"><header><h2>Hours</h2></header><div class="pad"><sy-chart [rows]="hours()" [series]="series" label="Normal hours and overtime" [height]="220" /></div></section>
    <section class="panel"><header><h2>People</h2></header>@if (d()['rows'].length) { <div class="grid-table"><table><thead><tr><th>Person</th><th class="r">Days</th><th class="r">Hours</th><th class="r">Planned</th><th class="r">Overtime</th><th class="r">Night</th><th class="r">Holiday</th><th class="r">Breaks</th>@if (d()['money']) { <th class="r">Pay</th> }<th class="r">Weeks not approved</th></tr></thead><tbody>
      @for (r of d()['rows']; track r.id) { <tr><td><b>{{ r.name }}</b></td><td class="r num">{{ r.days }}</td><td class="r num"><b>{{ hm(r.paid) }}</b></td><td class="r num">{{ hm(r.planned) }}</td><td class="r num">{{ hm(extra(r)) }}</td><td class="r num">{{ hm(r.night) }}</td><td class="r num">{{ hm(r.free) }}</td><td class="r num">{{ hm(r.rest) }}</td>@if (d()['money']) { <td class="r num">{{ r.pay ? money(r.pay, d()['currency']) : '–' }}</td> }<td class="r num">{{ r.weeks_open || '–' }}</td></tr> }</tbody></table></div> } @else { <p class="pad faint">Nobody worked in this time.</p> }</section>
    <section class="panel"><header><h2>Breaks</h2></header>@if (d()['rests'].length) { <div class="grid-table"><table><thead><tr><th>Break</th><th class="r">How often</th><th class="r">Hours</th><th>Paid</th></tr></thead><tbody>@for (r of d()['rests']; track r.name) { <tr><td>{{ r.name }}</td><td class="r num">{{ r.times }}</td><td class="r num">{{ hm(r.n) }}</td><td>{{ r.paid ? 'Yes' : 'No' }}</td></tr> }</tbody></table></div> } @else { <p class="pad faint">No breaks in this time.</p> }</section>`,
  styles: ':host{display:grid;gap:16px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.tiles .panel{padding:14px 16px;display:grid;gap:2px;align-content:start}.tiles span{color:var(--ink-2);font-size:13px}.tiles b{white-space:nowrap;font-size:23px;font-weight:640;letter-spacing:-.02em}small{color:var(--ink-3);font-size:12.5px}.r{text-align:right}td b{font-weight:600}',
})
export class HoursReport {
  d = input.required<Row>(); hm = hm; extra = extra; money = money; series: Series[] = [{ key: 'normal', label: 'Normal hours', color: 'var(--s1)' }, { key: 'over', label: 'Overtime', color: 'var(--s2)' }];
  hours = computed(() => this.d()['series'].map((x: Row) => ({ ...x, normal: Math.round(x['normal'] / 6) / 10, over: Math.round(x['over'] / 6) / 10 })));
  tiles = computed(() => { const t = this.d()['totals'], l = [['Hours', hm(t.paid), `${t.people} ${t.people === 1 ? 'person' : 'people'}, ${t.days} ${t.days === 1 ? 'day' : 'days'}`], ['Planned', hm(t.planned), t.planned ? hm(t.paid - t.planned) + ' against the plan' : 'no shifts'], ['Overtime', hm(t.over), t.paid ? Math.round((100 * t.over) / t.paid) + '% of the hours' : ''], ['Nights', hm(t.night), 'and ' + hm(t.free) + ' on holidays'], ['Not approved', String(t.open), t.open === 1 ? 'week' : 'weeks']]; if (this.d()['money']) l.push(['Pay', money(Math.round(t.pay), this.d()['currency']), 'without taxes and fees']); return l; });
}
