import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row, STATE } from '../core/util';

const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
const RULES: [string, string, string][] = [
  ['fwd_always', 'Always', 'Your phone does not ring'], ['fwd_busy', 'When I am busy', 'Also while do not disturb is on'], ['fwd_no_answer', 'When I do not answer', 'After your phone has rung'],
  ['fwd_offline', 'When my phone is not connected', 'For example after work'], ['also_ring', 'Ring my mobile as well', 'Press 1 there to take the call'],
];

/** The phone: keypad with search, colleagues and phone book, last calls, callbacks and forwarding. */
@Component({
  selector: 'sy-dialer', imports: [Icon, FormsModule, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(paste)': 'paste($event)' },
  template: `
    <header><i [class]="'dot ' + st()[1]"></i><div class="grow"><b>{{ st()[0] || 'Phone' }}</b><small>Extension {{ api.me()?.['extension']?.number }}{{ line() }}</small></div>
      <button class="dnd" [class.on]="fw()['dnd']" (click)="set({ dnd: !fw()['dnd'] })" [attr.aria-pressed]="!!fw()['dnd']" title="Do not disturb"><sy-icon name="moon" [size]="16" /><span>{{ fw()['dnd'] ? 'Do not disturb is on' : 'Do not disturb' }}</span></button>
      @if (closable()) { <button class="x" (click)="close.emit()" aria-label="Close"><sy-icon name="x" [size]="17" /></button> }</header>
    @if (fw()['fwd_always']) { <button class="ban" (click)="view.set('fwd')"><sy-icon name="split" [size]="15" />All calls go to {{ fw()['fwd_always'] }}</button> }
    <section>
      @switch (view()) {
        @case ('keys') {
          <form (ngSubmit)="go()"><input name="n" class="num" [class.long]="num().length > 14" placeholder="Name or number" aria-label="Name or number" autocomplete="off" [ngModel]="num()" (ngModelChange)="type($event)">@if (num()) { <button type="button" class="back" (click)="type(num().slice(0, -1))" aria-label="Delete the last digit"><sy-icon name="left" [size]="18" /></button> }</form>
          @if (hits().length) { <ul class="hits">@for (h of hits(); track $index) { <li><button (click)="call(h['number'])"><span class="face">{{ h['label'] | initials }}</span><span class="grow"><b class="cut">{{ h['label'] }}</b><small class="num">{{ h['hint'] }}</small></span><sy-icon name="phone" [size]="16" /></button></li> }</ul> }
          @else { <div class="keys">@for (k of keys; track k[0]) { <button type="button" (click)="type(num() + k[0])" (contextmenu)="plus($event, k[0])">{{ k[0] }}<small>{{ k[1] }}</small></button> }</div> }
          <button class="call" [disabled]="!dialable() || desk.dialing()" (click)="call(num())"><sy-icon name="phone" [size]="20" />{{ desk.dialing() ? 'Calling' : 'Call' }}</button> }
        @case ('people') { <input class="find" type="search" placeholder="Find a colleague, group or supplier" aria-label="Find" [ngModel]="q()" (ngModelChange)="q.set($event)">
          <ul class="list">@for (g of book(); track g[0]) { @if (g[1].length) { <li class="h">{{ g[0] }}</li> }@for (p of g[1]; track $index) { <li><button (click)="call(p['dial'])"><span class="face">{{ p['name'] | initials }}<i [class]="'dot ' + (p['tone'] ?? 'none')"></i></span><span class="grow"><b class="cut">{{ p['name'] }}</b><small class="cut">{{ p['sub'] }}</small></span><sy-icon name="phone" [size]="16" /></button></li> } } @empty { <li class="none">Loading</li> }</ul> }
        @case ('recent') { <ul class="list">@for (c of desk.data()?.['recent'] ?? []; track c.id) { <li><button (click)="call(other(c))"><span class="face way" [class.bad]="!c.talk_seconds && c.direction === 'inbound'"><sy-icon [name]="c.direction === 'inbound' ? (c.talk_seconds ? 'in' : 'missed') : c.direction === 'outbound' ? 'outgoing' : 'swap'" [size]="16" /></span><span class="grow"><b class="cut">{{ c.name || other(c) }}</b><small>{{ c.started_at | ago }}{{ c.talk_seconds ? ', ' : '' }}{{ c.talk_seconds ? (c.talk_seconds | span) : '' }}</small></span><sy-icon name="phone" [size]="16" /></button></li> } @empty { <li class="none">Your calls appear here.</li> }</ul> }
        @case ('later') { <ul class="list">@for (c of later(); track c['id']) { <li class="cb"><button (click)="call(c['phone'])"><span class="face way" [class.due]="c['due']"><sy-icon name="callback" [size]="16" /></span><span class="grow"><b class="cut">{{ c['name'] || c['phone'] }}</b><small [class.late]="c['due']">{{ c['due_at'] | when }}{{ c['note'] ? ', ' + c['note'] : '' }}</small></span><sy-icon name="phone" [size]="16" /></button><button class="ok" (click)="done(c)" aria-label="Mark as done" title="Mark as done"><sy-icon name="check" [size]="16" /></button></li> } @empty { <li class="none">No callbacks planned. Choose “Callback” after a call, and it appears here with a reminder.</li> }</ul> }
        @case ('fwd') { <div class="rules"><p>Send your calls to an extension, a queue, a ring group or any phone number.</p>@for (r of rules; track r[0]) { <label><span>{{ r[1] }}<small>{{ r[2] }}</small></span><span class="v"><input inputmode="tel" placeholder="Off" [attr.aria-label]="r[1]" [ngModel]="draft()[r[0]] ?? fw()[r[0]]" (ngModelChange)="put(r[0], $event)" (keydown.enter)="save()"></span></label> }
          @if (error()) { <p class="err" role="alert">{{ error() }}</p> }<button class="call" [disabled]="!dirty()" (click)="save()">Save</button><p class="tip">From a desk phone: *72 and a number forwards your calls, *73 stops it. *78 and *79 turn do not disturb on and off. *8 and an extension takes a colleague’s ringing call.</p></div> }
      }
    </section>
    <nav aria-label="Phone">@for (v of views; track v[0]) { <button [class.on]="view() === v[0]" (click)="open(v[0])" [attr.aria-current]="view() === v[0]"><sy-icon [name]="v[2]" [size]="19" /><span>{{ v[1] }}</span>@if (v[0] === 'later' && due()) { <em>{{ due() }}</em> }@if (v[0] === 'fwd' && anyFwd()) { <em class="d"></em> }</button> }</nav>`,
  styles: `
    :host { display: grid; grid-template-rows: auto auto 1fr auto; width: 100%; height: 566px; border-radius: 20px; overflow: hidden; background: var(--rail); color: #eef5f3; --q: #a4c1bc; --h: #16403f; --f: #113839; }
    header { grid-row: 1; display: flex; align-items: center; gap: 10px; padding: 14px 14px 10px 18px; } header b { display: block; font-weight: 620; line-height: 1.25; } small { display: block; color: var(--q); font-size: 12.5px; font-weight: 450; }
    .dot { width: 10px; height: 10px; } .dot.free { background: #4cc484; } .dot.ring { background: #f3b14b; } .dot.busy { background: #74a9f5; } .dot.wrapup { background: #bd95e6; }
    .dnd { display: flex; align-items: center; gap: 7px; height: 32px; padding: 0 9px; border-radius: 16px; color: var(--q); } .dnd span { display: none; } .dnd:hover { background: var(--h); color: #fff; } .dnd.on { background: #f3b14b; color: #2a1a00; font-weight: 600; font-size: 12.5px; } .dnd.on span { display: inline; } .x { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 50%; color: var(--q); } .x:hover { background: var(--h); color: #fff; }
    .ban { grid-row: 2; display: flex; gap: 8px; align-items: center; margin: 0 14px 4px; padding: 7px 12px; border-radius: 10px; background: #3d2b0f; color: #f3b14b; font-weight: 560; font-size: 13px; text-align: left; }
    section { grid-row: 3; min-height: 0; display: flex; flex-direction: column; padding: 0 18px 12px; } form { position: relative; display: flex; align-items: center; }
    form input { width: 100%; height: 62px; border: 0; outline: 0; background: none; color: #fff; font-size: 28px; font-weight: 560; text-align: center; letter-spacing: -.01em; padding: 0 34px; } form input::placeholder { color: #6f938e; font-weight: 450; font-size: 20px; } form input.long { font-size: 20px; } .back { position: absolute; right: 0; width: 34px; height: 34px; display: grid; place-items: center; color: var(--q); border-radius: 50%; } .back:hover { background: var(--h); }
    .keys { flex: 1; display: grid; grid-template-columns: repeat(3, 66px); justify-content: center; gap: 9px 26px; align-content: center; } .keys button { width: 66px; height: 66px; border-radius: 50%; background: var(--f); font-size: 24px; font-weight: 520; line-height: 1; display: grid; place-content: center; justify-items: center; transition: background .1s, transform .08s; } .keys button:hover { background: var(--h); } .keys button:active { transform: scale(.93); background: #1f5654; } .keys small { font-size: 9.5px; letter-spacing: .09em; height: 11px; margin-top: 2px; }
    .call { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; height: 50px; flex: none; margin-top: 12px; border-radius: 25px; background: #2aa568; color: #fff; font-size: 16px; font-weight: 640; } .call:hover:not(:disabled) { background: #33b976; } .call:disabled { background: var(--f); color: #6f938e; opacity: 1; }
    .hits, .list { flex: 1; overflow-y: auto; margin: 0 -8px; scrollbar-color: #24494a transparent; } li { display: flex; align-items: center; } li > button:first-child { display: flex; gap: 11px; align-items: center; flex: 1; padding: 7px 8px; border-radius: 12px; text-align: left; } li > button:hover { background: var(--h); } li b { display: block; font-weight: 570; } li > button > sy-icon { color: #4cc484; opacity: 0; } li > button:hover > sy-icon, li > button:focus-visible > sy-icon { opacity: 1; }
    .face { background: var(--h); color: #9be3d7; width: 38px; height: 38px; position: relative; } .face .dot { position: absolute; right: -1px; bottom: -1px; border: 2px solid var(--rail); width: 13px; height: 13px; } .face .none { display: none; } .way.bad { color: #f0857c; background: #421d1a; } .way.due { color: #f3b14b; background: #3d2b0f; } .late { color: #f3b14b; }
    .h { padding: 12px 8px 3px; color: var(--q); font-size: 12.5px; font-weight: 580; } .none { color: var(--q); padding: 30px 20px; text-align: center; justify-content: center; } .ok { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: var(--q); } .ok:hover { color: #fff; }
    .find, .rules input { width: 100%; height: 38px; border-radius: 19px; border: 1px solid #245150; background: var(--f); color: #fff; padding: 0 15px; outline-color: #7fd6c8; } .find { margin: 4px 0 6px; flex: none; } .find::placeholder, .rules input::placeholder { color: #7ea19c; }
    .rules { overflow-y: auto; margin-right: -8px; padding-right: 8px; } .rules > p { color: var(--q); font-size: 13px; padding: 2px 0 6px; } .rules label { display: grid; grid-template-columns: 1fr 132px; gap: 10px; align-items: center; padding: 8px 0; border-bottom: 1px solid #1a4443; font-weight: 560; } .rules .tip { margin-top: 10px; font-size: 12.5px; } .rules .err { color: #f0857c; }
    nav { grid-row: 4; display: grid; grid-template-columns: repeat(5, 1fr); background: #0a2627; padding: 6px 8px 8px; } nav button { position: relative; display: grid; justify-items: center; gap: 2px; padding: 7px 0 5px; border-radius: 11px; font-size: 11.5px; font-weight: 560; color: #86a7a2; } nav button:hover { color: #fff; } nav .on { color: #9be3d7; background: var(--h); }
    em { position: absolute; top: 3px; left: calc(50% + 7px); min-width: 17px; height: 17px; border-radius: 9px; background: #f3b14b; color: #2a1a00; font: 650 11px/17px var(--font); text-align: center; padding: 0 4px; } em.d { min-width: 9px; width: 9px; height: 9px; padding: 0; }
    :focus-visible { outline-color: #7fd6c8; }`,
})
export class Dialer {
  api = inject(Api); desk = inject(Desk); private ui = inject(Ui);
  closable = input(false); close = output<void>();
  keys = KEYS; rules = RULES; views = [['keys', 'Keypad', 'keypad'], ['people', 'People', 'users'], ['recent', 'Recent', 'history'], ['later', 'Callbacks', 'callback'], ['fwd', 'Forwarding', 'split']];
  view = signal('keys'); num = signal(''); hits = signal<Row[]>([]); q = signal(''); dir = signal<Row | null>(null); draft = signal<Row>({}); error = signal('');
  st = computed(() => STATE[this.desk.agent()?.['state']] ?? ['', '']);
  line = computed(() => ({ connecting: ', connecting', failed: ', connecting again', elsewhere: ', open in another tab', desk: ', desk phone' } as Row)[this.desk.phone.status()] ?? '');
  fw = computed<Row>(() => this.desk.data()?.['forwarding']?.[0] ?? {});
  anyFwd = computed(() => RULES.some((r) => this.fw()[r[0]]));
  later = computed<Row[]>(() => this.desk.data()?.['callbacks'] ?? []);
  due = computed(() => this.later().filter((c) => c['due']).length);
  dirty = computed(() => Object.entries(this.draft()).some(([k, v]) => (v ?? '') !== (this.fw()[k] ?? '')));
  dialable = computed(() => /^[+*#]?[\d\s()*#-]{2,}$/.test(this.num().trim()));
  book = computed<[string, Row[]][]>(() => {
    const d = this.dir(); if (!d) return []; const q = this.q().toLowerCase(), hit = (r: Row) => (r['name'] + ' ' + r['sub'] + ' ' + r['dial']).toLowerCase().includes(q);
    return [['Colleagues', d['people'].map((p: Row) => ({ name: p['name'], dial: p['extension'], sub: (p['registered'] ? STATE[p['state']]?.[0] ?? '' : 'Phone not connected') + ', ' + p['extension'], tone: p['registered'] ? STATE[p['state']]?.[1] : '', free: p['registered'] && p['state'] === 'available' })).sort((a: Row, b: Row) => Number(b['free']) - Number(a['free']))],
      ['Ring groups', (d['groups'] ?? []).filter((g: Row) => g['number']).map((g: Row) => ({ name: g['name'], dial: g['number'], sub: g['number'] }))], ['Phone book', (d['phonebook'] ?? []).map((p: Row) => ({ name: p['name'], dial: p['phone'], sub: p['phone'] + (p['code'] ? ', short code *' + p['code'] : '') + (p['note'] ? ', ' + p['note'] : '') }))]].map(([k, l]) => [k, l.filter(hit)] as [string, Row[]]);
  });
  other = (c: Row) => (c['direction'] === 'inbound' ? c['from_number'] : c['to_number']);
  private t: any; private n = 0;
  constructor() { inject(DestroyRef).onDestroy(() => clearTimeout(this.t)); effect(() => { if (this.view() === 'people') untracked(() => this.load()); }); inject(Live); }
  load() { this.api.get('/desk/directory').then((d) => this.dir.set(d)).catch(() => 0); }
  open(v: string) { this.view.set(v); this.draft.set({}); this.error.set(''); if (v === 'recent' || v === 'later') this.desk.refresh(); }
  type(v: string) {
    this.num.set(v); clearTimeout(this.t); const n = ++this.n, q = v.trim();
    if (q.length < 3 || /^[*#]/.test(q)) { this.hits.set([]); return; }
    this.t = setTimeout(async () => {
      if (!this.dir()) await this.api.get('/desk/directory').then((d) => this.dir.set(d)).catch(() => 0);
      const low = q.toLowerCase(), dig = q.replace(/\D/g, ''), near: Row[] = [];
      for (const p of this.dir()?.['people'] ?? []) if (p.name.toLowerCase().includes(low) || p.extension === dig) near.push({ label: p.name, hint: p.extension, number: p.extension });
      for (const p of this.dir()?.['phonebook'] ?? []) if (p.name.toLowerCase().includes(low) || (dig.length > 3 && p.phone.includes(dig))) near.push({ label: p.name, hint: p.phone, number: p.phone });
      const found: Row[] = this.api.can('contacts.view') && !/^\d{3}$/.test(q) ? await this.api.get('/r/contacts?size=5&q=' + encodeURIComponent(q)).then((r) => r.rows).catch(() => []) : [];
      if (n === this.n) this.hits.set([...near, ...found.filter((c) => c['phone']).map((c) => ({ label: c['name'] || c['phone'], hint: c['phone'], number: c['phone'] }))].slice(0, 5));
    }, 220);
  }
  paste(e: ClipboardEvent) { if (this.view() !== 'keys' || (e.target as HTMLElement).tagName === 'INPUT') return; const v = e.clipboardData?.getData('text') ?? ''; if (v) this.type(v.trim().slice(0, 40)); }
  plus(e: Event, k: string) { if (k === '0') { e.preventDefault(); this.type(this.num() + '+'); } }
  go() { if (this.dialable()) this.call(this.num()); else if (this.hits()[0]) this.call(this.hits()[0]['number']); }
  call(n: string) { if (!n) return; this.desk.dial(n); this.num.set(''); this.hits.set([]); }
  put(k: string, v: string) { this.draft.update((d) => ({ ...d, [k]: v })); this.error.set(''); }
  async set(b: Row) { if (await this.ui.run(this.api.put('/desk/forwarding', b).then(() => true))) this.desk.refresh(); }
  async save() { try { await this.api.put('/desk/forwarding', this.draft()); await this.desk.refresh(); this.draft.set({}); this.ui.say(this.anyFwd() ? 'Saved. Your calls follow these rules now.' : 'Saved. Your calls are not forwarded.', 'info'); } catch (e) { this.error.set((e as Error).message); } }
  async done(c: Row) { if (await this.ui.run(this.api.patch('/r/callbacks/' + c['id'], { status: 'done' }).then(() => true), 'Done.')) this.desk.refresh(); }
}
