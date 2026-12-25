import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Graph } from './flowkit';

/** A call flow on trial: who calls, when, and what they do. Nothing is sent or changed. A test can be kept and played again. */
@Component({
  selector: 'sy-flow-try', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sh"><h2>Test call</h2><button class="icon" (click)="close.emit()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
    <details class="who"><summary><span class="grow cut">{{ who() }}, {{ when() }}</span><small>Change</small></summary><div class="stack">
      <div class="seg"><button [class.on]="!known()" (click)="known.set(false); set({ contact_id: 0 })">Any number</button>@if (api.has('contacts')) { <button [class.on]="known()" (click)="known.set(true)">A contact</button> }</div>
      @if (known()) { <sy-pick ref="contacts" label="Contact" placeholder="Choose a contact" [value]="setup()['contact_id'] || null" [(text)]="name" (valueChange)="set({ contact_id: $event ?? 0 })" /> } @else { <input class="in num" aria-label="Number of the caller" placeholder="923001234567" [value]="setup()['phone'] ?? ''" (change)="set({ phone: $any($event.target).value })"> }
      <select class="in" aria-label="When" [ngModel]="mode()" (ngModelChange)="time($event)"><option value="">Now</option><option value="open">While you are open</option><option value="closed">While you are closed</option><option value="at">At a date and time</option></select>
      @if (mode() === 'at') { <input class="in" type="datetime-local" aria-label="Date and time" [value]="setup()['at'] ?? ''" (change)="set({ at: $any($event.target).value })"> }</div></details>
    <div class="chat" #chat aria-live="polite">@for (s of steps(); track $index) {
        @switch (s['kind']) {
          @case ('say') { <p class="say">{{ s['text'] }}</p> }
          @case ('key') { <p class="key num">{{ s['text'] || 'Nothing' }}</p> }
          @case ('said') { <p class="key">{{ s['text'] }}</p> }
          @case ('note') { <p class="did"><sy-icon name="info" [size]="14" />{{ s['text'] }}</p> }
          @case ('left') { <p class="did"><sy-icon name="hangup" [size]="14" />The caller hangs up.</p> }
          @default { @if (title()(s['node']); as t) { <button class="stp" (click)="show.emit(s['node'])">{{ t }}@if (s['port'] && s['port'] !== 'next') { <em>{{ port()(s['node'], s['port']) }}</em> }</button> } } } }
      @if (error()) { <p class="note bad">{{ error() }}</p> }
      @if (!wait() && steps().length) { <p class="end">The call ends.</p> }</div>
    @if (wait(); as w) {
      @if (w['kind'] === 'port') { <div class="ask"><span class="label">What happens at “{{ title()(w['node']) }}”?</span><div class="ways">@for (p of w['ports']; track p) { <button class="btn small" (click)="send('port:' + p)">{{ port()(w['node'], p) || p }}</button> }</div></div> }
      @else {
        @if (w['kind'] === 'speech') { <form class="row" (submit)="$event.preventDefault(); say.value.trim() && send('say:' + say.value.trim()); say.value = ''"><input class="in grow" placeholder="What the caller says" aria-label="What the caller says" #say><button class="btn small main">Say</button></form> }
        <div class="kp">@for (k of keys; track k) { <button (click)="send(k)">{{ k }}</button> }</div>
        <div class="row"><input class="in num grow" placeholder="Several digits" aria-label="Several digits" #dg (keydown.enter)="dg.value && send(dg.value); dg.value = ''"><button class="btn small nw" (click)="send('timeout')">Say nothing</button></div> }
      <button class="btn small quiet" (click)="send('leave')"><sy-icon name="hangup" [size]="15" />The caller hangs up</button> }
    <div class="row"><button class="btn small grow" [disabled]="!inputs.length" (click)="back()"><sy-icon name="undo" [size]="15" />One step back</button><button class="btn small grow" (click)="again()"><sy-icon name="refresh" [size]="15" />Call again</button></div>
    @if (vals().length) { <details><summary>Values of this call</summary><dl>@for (v of vals(); track v[0]) { <div><dt>{{ v[0] }}</dt><dd class="cut" [title]="v[1]">{{ v[1] }}</dd></div> }</dl></details> }
    <section class="kept"><div class="row"><h3 class="grow">Kept tests</h3>@if (tests().length) { <button class="btn small" [disabled]="busy()" (click)="runAll()"><sy-icon name="play" [size]="14" />Run all</button> }</div>
      @if (edit()) { @if (!wait() && steps().length && !error()) { <form class="row" (submit)="$event.preventDefault(); keep(kn.value); kn.value = ''"><input class="in grow" maxlength="120" placeholder="Name, for example Closed on Sunday" aria-label="Name of the test" #kn><button class="btn small">Keep</button></form> } @else { <p class="help">Finish a test call, then keep it here. Kept tests run before you publish.</p> } }
      @for (t of tests(); track t['id']) { <div class="t"><button class="stp grow cut" [title]="t['result']?.why ?? ''" (click)="load(t)">@if (t['result']; as r) { <span class="tag" [class.free]="r.ok" [class.bad]="!r.ok">{{ r.ok ? 'As before' : 'Different' }}</span> } {{ t['name'] }}</button>@if (edit()) { <button class="icon" aria-label="Delete this test" (click)="drop(t)"><sy-icon name="trash" [size]="14" /></button> }</div>@if (t['result']?.why) { <p class="why">{{ t['result'].why }}</p> } }</section>`,
  styles: `:host{display:flex;flex-direction:column;gap:12px}.sh{display:flex;align-items:center}.sh h2{margin-right:auto}summary{cursor:pointer;font-weight:560;color:var(--ink-2);font-size:13.5px}.who{border:1px solid var(--line);border-radius:10px;padding:9px 12px}.who summary{display:flex;gap:8px;list-style:none}.who summary small{color:var(--accent);font-weight:560}.who .stack{gap:9px;margin-top:10px}
    .chat{min-height:190px;max-height:46vh;flex:none;overflow-y:auto;display:flex;flex-direction:column;gap:6px;align-items:flex-start;background:var(--ground);border-radius:12px;padding:12px}.say{background:var(--surface);border-radius:4px 13px 13px;padding:8px 12px;box-shadow:var(--shadow);max-width:92%;overflow-wrap:anywhere}.key{align-self:flex-end;background:var(--accent);color:var(--accent-ink);border-radius:13px 4px 13px 13px;padding:6px 12px;max-width:92%}.stp{font-size:12.5px;color:var(--ink-3);text-align:left}.stp:hover{color:var(--accent)}.stp em{font-style:normal;font-weight:580;margin-left:6px}.did{display:flex;gap:6px;align-items:flex-start;font-size:12.5px;color:var(--ink-2)}.did sy-icon{margin-top:2px;flex:none}.end{font-size:12.5px;color:var(--ink-3)}
    .ways{display:flex;flex-wrap:wrap;gap:6px}.kp{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.kp button{height:36px;border-radius:9px;background:var(--sunk);font-size:16px;font-weight:580}.kp button:hover{background:var(--accent-soft)}.nw{white-space:nowrap}
    dl{display:grid;gap:4px;margin:8px 0 0;font-size:13px}dl div{display:grid;grid-template-columns:42% 1fr;gap:8px}dt{color:var(--ink-3);overflow-wrap:anywhere}dd{margin:0}.kept{display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px}.kept h3{font-size:14px}.t{display:flex;align-items:center;gap:6px}.t .stp{font-size:13.5px;color:var(--ink);min-width:0}.why{font-size:12.5px;color:var(--bad);margin-top:-5px}`,
})
export class FlowTry {
  api = inject(Api); private ui = inject(Ui);
  id = input.required<number>(); graph = input.required<Graph>(); edit = input(false); title = input.required<(id: string) => string>(); port = input.required<(id: string, port: string) => string>();
  close = output<void>(); show = output<string>(); ran = output<Set<string>>(); problems = output<Row[]>();
  keys = '123456789*0#'.split(''); inputs: string[] = []; private understood: Row = {};
  setup = signal<Row>({}); known = signal(false); name = signal(''); mode = signal(''); steps = signal<Row[]>([]); wait = signal<Row | null>(null); error = signal(''); vars = signal<Row>({}); at = signal(''); tests = signal<Row[]>([]); busy = signal(false);
  chat = viewChild.required<ElementRef<HTMLElement>>('chat');
  who = computed(() => (this.setup()['contact_id'] ? this.name() || 'A contact' : this.setup()['phone'] || 'Any number'));
  when = computed(() => ({ open: 'while you are open', closed: 'while you are closed', at: this.setup()['at']?.replace('T', ' ') || 'at a chosen time' })[this.mode()] ?? 'now');
  vals = computed(() => Object.entries(this.vars()).filter(([k, v]) => v !== '' && k !== 'call_id').sort((a, b) => a[0].localeCompare(b[0])) as [string, string][]);
  ngOnInit() { this.run(); this.list(); }
  set(d: Row) { this.setup.update((s) => ({ ...s, ...d })); this.again(); }
  time(m: string) { this.mode.set(m); this.set({ open: m === 'open' || m === 'closed' ? m : '', at: m === 'at' ? this.at() : '' }); }
  send(k: string) { this.inputs.push(k); this.run(); }
  back() { this.inputs.pop(); this.run(); }
  again() { this.inputs = []; this.run(); }
  private turn = 0;
  async run() {
    const n = ++this.turn, r = await this.api.post('/flows/simulate', { graph: this.graph(), setup: { ...this.setup(), understood: this.understood }, inputs: this.inputs }).catch(this.ui.err);
    if (!r || n !== this.turn) return;
    this.understood = r.understood ?? {}; this.at.set(r.at ?? ''); this.error.set(r.error || (r.problems?.length ? 'Finish the steps marked in red first.' : '')); if (r.problems?.length) this.problems.emit(r.problems);
    this.steps.set(r.steps ?? []); this.wait.set(r.wait ?? null); this.vars.set(r.vars ?? {}); this.path = r.path ?? [];
    const on = new Set<string>(); for (const s of this.steps()) if (s['kind'] === 'step') { on.add(s['node']); on.add(s['node'] + '|' + s['port']); } if (r.wait) on.add(r.wait.node); this.ran.emit(on);
    setTimeout(() => { const c = this.chat().nativeElement; c.scrollTop = c.scrollHeight; });
  }
  private path: string[] = [];
  async list() { this.tests.set((await this.api.get(`/flows/${this.id()}/tests`).catch(() => [])) ?? []); }
  async keep(name: string) { if (await this.ui.run(this.api.post(`/flows/${this.id()}/tests`, { name, setup: { ...this.setup(), at: this.setup()['at'] || this.at(), understood: this.understood }, inputs: this.inputs, path: this.path }), 'Kept. It runs before you publish.')) this.list(); }
  async drop(t: Row) { if (await this.ui.run(this.api.del('/flow-tests/' + t['id']).then(() => true))) this.list(); }
  load(t: Row) { const s = t['setup'] ?? {}; this.understood = s.understood ?? {}; this.known.set(!!s.contact_id); this.mode.set(s.open || (s.at ? 'at' : '')); this.setup.set({ contact_id: s.contact_id, phone: s.phone, at: s.at, open: s.open }); this.inputs = [...(t['inputs'] ?? [])]; this.run(); }
  async runAll() { this.busy.set(true); const r = await this.ui.run(this.api.post(`/flows/${this.id()}/tests/run`, this.graph())); this.busy.set(false); if (!r) return; if (r.problems?.length) { this.problems.emit(r.problems); this.ui.say('Finish the steps marked in red first.', 'error'); return; } this.tests.set(r.tests); }
}
