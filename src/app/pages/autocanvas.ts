import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { AUTO, AutoEd, GROUP_ORDER, groupOf, lookOf, portsOf, usable } from '../kit/autokit';
import { AutoStart } from '../kit/autostart';
import { Canvas, FNode, Graph, Item, Look, Mark, layout } from '../kit/canvas';
import { bareHeads, download, fileName, fromFile, toFile } from '../kit/canvasfile';
import type { AutoEdit } from './autoedit';
import { AutoLogSteps, STATE } from './autolog';
import { ChatTalk } from './autotalk';

/** What a workflow points to in this company, by the name of the setting. */
export const AUTO_REFS: Record<string, string> = { queue_id: 'queues', template_id: 'wa_templates', schedule_id: 'schedules', flow_id: 'flows', audio_id: 'audio_files', agent_id: 'ai_agents', service_id: 'chat_services', automation_id: 'automations', user_id: 'users', campaign_id: 'campaigns', sequence_id: 'sequences', stage_id: 'stages', outreach_id: 'outreach', kind_id: 'ticket_kinds', fax_line_id: 'fax_lines', paper_id: 'paper_templates', page_id: 'booking_pages', file_id: 'media_files' };

/** When a chat flow begins, in words. */
export const CHAT_WHEN = (t: Row) => ({ new: 'First message of somebody new', quiet: `After ${t['quiet'] || 24} quiet hours`, words: 'Words: ' + (t['words'] ?? []).slice(0, 4).join(', '), any: 'Every other message' } as Row)[t['when']] + (t['hours'] ? `, while you are ${t['hours']}` : '');

/** Turns steps in a list into boxes with lines. */
export function toGraph(list: Row[]): Graph {
  const g: Graph = { nodes: [{ id: 'start', type: 'start', name: '', x: 0, y: 0, data: {} }], edges: [] }, n = new Map<string, number>(); type Tail = [string, string];
  const walk = (l: Row[], heads: Tail[]): Tail[] => {
    for (const s of l) {
      const { type, then, else: other, go_on, ...data } = s, i = (n.get(type) ?? 0) + 1, id = type + i; n.set(type, i); g.nodes.push({ id, type, name: '', x: 0, y: 0, data: structuredClone(go_on ? { ...data, on_error: 'on' } : data) });
      for (const [from, port] of heads) g.edges.push({ from, port, to: id });
      heads = type === 'stop' ? [] : type === 'if' ? [...walk(then ?? [], [[id, 'yes']]), ...walk(other ?? [], [[id, 'no']])] : type === 'wait_for' ? [...walk(then ?? [], [[id, 'ok']]), ...walk(other ?? [], [[id, 'late']])] : [[id, 'ok']];
    }
    return heads;
  };
  walk(list, [['start', 'ok']]); return layout(g, (x) => portsOf(x.type, x.data));
}
/** The server keeps the kind of a step in its settings too. */
export const cleanGraph = (g: Row): Graph => ({ nodes: (g['nodes'] ?? []).map((n: any) => { const { type, ...data } = n.data ?? {}; return { ...n, name: n.name ?? '', data }; }), edges: g['edges'] ?? [] });
export const fromWorkflowFile = (f: any, api: Api) => fromFile('workflow', 'This file is not a workflow.', f, AUTO_REFS, async (res, name) => (api.has(res) ? ((await api.get('/lookup/' + res + '?q=' + encodeURIComponent(name))) as Row[]).find((y) => y['label'].toLowerCase() === name.toLowerCase())?.['id'] : undefined));

/** An automation on a canvas: every step is a box, every way out of it a line. */
@Component({
  selector: 'sy-auto-canvas', imports: [...KIT, ...AUTO, AutoStart, AutoLogSteps, Canvas, ChatTalk], changeDetection: ChangeDetectionStrategy.Eager, styleUrl: './autocanvas.css',
  template: `@let p = page(); @let e = p.ed!; @let a = e.a;
    <header><a class="icon" [routerLink]="p.home()" [attr.aria-label]="p.home() === '/chat-flows' ? 'All chat flows' : 'All automations'"><sy-icon name="left" /></a>
      <input class="title" aria-label="Name of the automation" placeholder="Name of the workflow" maxlength="120" [(ngModel)]="a['name']">
      @if (run(); as r) { <span class="tag">Run {{ r['id'] }}, {{ st(r)[0].toLowerCase() }}</span> } @else if (dirty()) { <span class="tag ring">Not saved</span> } @else if (trouble().size) { <span class="tag bad">{{ trouble().size }} to finish</span> } @else if (a['version']) { <span class="tag">Version {{ a['version'] }}</span> }<span class="grow"></span>
      @if (run()) { <button class="btn small main" (click)="leave()">Back to the workflow</button> } @else {
        <button class="icon" (click)="cv.undo()" [disabled]="!cv.past.length || !cv.tick()" title="Undo (Ctrl Z)" aria-label="Undo"><sy-icon name="undo" /></button><button class="icon" (click)="cv.redo()" [disabled]="!cv.next.length || !cv.tick()" title="Redo (Ctrl Y)" aria-label="Redo"><sy-icon name="redo" /></button>
        @if (a['id']) { <button class="btn small quiet" [attr.aria-pressed]="!!days()" [class.on]="!!days()" (click)="traffic(days() ? 0 : 30)"><sy-icon name="chart" [size]="15" />Traffic</button><button class="btn small quiet" [class.on]="panel() === 'runs'" (click)="runs()"><sy-icon name="history" [size]="15" />Runs</button><button class="btn small quiet" [class.on]="panel() === 'old'" (click)="history()">Versions</button> }
        <button class="icon" (click)="panel.set('about')" title="About this workflow" aria-label="About this workflow"><sy-icon name="dots" /></button><button class="btn small" (click)="panel.set(talks() ? 'talk' : 'test')"><sy-icon [name]="talks() ? 'chat' : 'play'" [size]="15" />{{ talks() ? 'Try the chat' : 'Test' }}</button>
        <label class="row on"><button type="button" class="sw" role="switch" [attr.aria-checked]="a['enabled']" aria-label="It is on" (click)="a['enabled'] = !a['enabled']"><i></i></button>{{ a['enabled'] ? 'On' : 'Off' }}</label><button class="btn small main" [disabled]="p.busy()" (click)="save()">Save</button> }</header>
    <sy-canvas #cv [(g)]="g" [(sel)]="sel" [edit]="!run()" hello="Drag a step from the left, or press the plus on the start." [items]="items()" [group]="group" [look]="look()" [ports]="ports" [sum]="sum()" [blank]="blank" [trouble]="trouble()" [ran]="ran()" [marks]="marks()" [counting]="!!days()" [went]="went" [seen]="seen" [lost]="lost" [most]="most()" (touched)="touched()">
      @if (days()) { <div class="traffic" (pointerdown)="$event.stopPropagation()"><b>Where the runs went</b><select class="in" aria-label="Period" [ngModel]="days()" (ngModelChange)="traffic(+$event)"><option [ngValue]="1">Last 24 hours</option><option [ngValue]="7">Last 7 days</option><option [ngValue]="30">Last 30 days</option><option [ngValue]="60">Last 60 days</option></select>@if (counts()?.['runs']; as t) { <span class="muted">{{ t.all | money }} {{ t.all === 1 ? 'run' : 'runs' }}, {{ t.done | money }} done, {{ t.failed | money }} failed</span> }<button class="icon" (click)="traffic(0)" aria-label="Close"><sy-icon name="x" [size]="15" /></button></div> }
    </sy-canvas>
    @if (run(); as r) { <aside class="side" aria-label="Run"><div class="sh"><h2>{{ boxLog() ? nm(box()) : 'What happened' }}</h2>@if (boxLog()) { <button class="btn small quiet" (click)="sel.set(none)">All steps</button> }</div>
        <div class="row wrap"><span [class]="'tag ' + st(r)[1]">{{ st(r)[0] }}</span><span class="muted">{{ r['started_at'] | when }}</span>@if (r['contact_id']) { <a [routerLink]="['/contacts', r['contact_id']]">{{ r['contact'] || r['title'] }}</a> } @else if (r['title']) { <span>{{ r['title'] }}</span> }</div>
        @if (r['error']) { <p class="note bad">{{ r['error'] }}</p> }@if (r['status'] === 'waiting' && r['wake_at']) { <p class="note">Waits, at most until {{ r['wake_at'] | when }}.</p> }
        @if (r['version'] && a['version'] !== r['version']) { <p class="help">This run used version {{ r['version'] }}.</p> }
        <sy-auto-steps-log [log]="boxLog() ?? r['log']" [names]="nm" (show)="look_($event)" />
        @if (boxLog(); as l) { @if (vals(l).length) { <div><h3>Values of this step</h3><dl>@for (v of vals(l); track v[0]) { <dt>{{ v[0] }}</dt><dd>{{ v[1] }}</dd> }</dl></div> } } @else { <details><summary>All values at the end</summary><dl>@for (v of all(r); track v[0]) { <dt>{{ v[0] }}</dt><dd>{{ v[1] }}</dd> }</dl></details> }
        <div class="stack" style="gap:8px">@if (r['status'] === 'waiting') { <button class="btn" (click)="act('now')">Go on now</button><button class="btn danger" (click)="act('stop')">Stop it</button> }@if (r['status'] === 'failed') { <button class="btn main" (click)="act('again')">Try the step again</button> }
          @if (boxLog()) { <button class="btn" (click)="from(box())"><sy-icon name="play" [size]="15" />Run again from here</button> } @else { <button class="btn" (click)="from('')"><sy-icon name="refresh" [size]="15" />Run again from the start</button> }<p class="help">A new run with the same values. It uses the workflow as it is saved now.</p></div></aside> }
    @else if (panel() === 'test') { <aside class="side" aria-label="Test"><div class="sh"><h2>Test</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div><p class="muted">Nothing is sent, changed or saved. You see what every step would do.</p>
        @if (e.entity) { @for (k of [e.entity]; track k) { <div class="field"><span class="label">With this {{ e.kinds.get(k)?.def?.one }}</span><sy-pick [ref]="k" label="Record" placeholder="Search" [value]="p.row" (valueChange)="p.row = $event" /></div> } } @else if (e.kinds.has('contacts')) { <div class="field"><span class="label">With this contact</span><sy-pick ref="contacts" label="Contact" placeholder="Search" [value]="p.person" (valueChange)="p.person = $event" /></div> }
        <label class="row"><input type="checkbox" [(ngModel)]="p.late"> As if nobody answers in time</label><button class="btn main" [disabled]="p.busy() || (!!e.entity && !p.row)" (click)="test()">Run the test</button>
        @if (p.res(); as r) { <p [class]="'note ' + (r['starts'] ? '' : 'warn')">{{ r['starts'] ? 'It would start.' : 'It would not start: the conditions are not met. If they were:' }}</p><sy-auto-steps-log [log]="r['log']" [names]="nm" (show)="look_($event)" /> }</aside> }
    @else if (panel() === 'talk') { <aside class="side talk" aria-label="Try the chat"><div class="sh"><h2>Try the chat</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div><sy-chat-talk [page]="p" [names]="nm" (log)="ran.set(trail($event, g()))" (show)="look_($event)" /></aside> }
    @else if (panel() === 'runs') { <aside class="side" aria-label="Runs"><div class="sh"><h2>Runs</h2><button class="icon" (click)="runs()" aria-label="Refresh"><sy-icon name="refresh" [size]="16" /></button><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
        <select class="in" aria-label="State" [ngModel]="state()" (ngModelChange)="state.set($event); runs()"><option value="">All states</option><option value="going">Not finished</option><option value="waiting">Waits</option><option value="failed">Failed</option><option value="done">Done</option></select>
        @for (r of list(); track r['id']) { <button class="use" (click)="open(r['id'])"><span class="row"><b class="cut grow">{{ r['title'] || r['contact'] || 'Run ' + r['id'] }}</b><span [class]="'tag ' + st(r)[1]">{{ st(r)[0] }}</span></span><small>{{ r['started_at'] | when }}, {{ r['steps'] }} {{ r['steps'] === 1 ? 'step' : 'steps' }}</small>@if (r['error']) { <small class="err">{{ r['error'] }}</small> }</button> } @empty { <p class="faint">No runs.</p> }<a routerLink="/automation-log" [queryParams]="{ automation: a['id'] }">The whole log</a></aside> }
    @else if (panel() === 'old') { <aside class="side" aria-label="Versions"><div class="sh"><h2>Versions</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div><p class="help">Every time you save changed steps, the workflow gets a new version. Runs that wait go on with theirs.</p>@for (v of versions(); track v['version']) { <div class="ver"><div class="grow"><b>Version {{ v['version'] }}</b><small>{{ v['at'] | when }}{{ v['by'] ? ', ' + v['by'] : '' }}</small></div>@if (v['version'] !== a['version']) { <button class="btn small" (click)="restore(v['version'])">Use this</button> } @else { <span class="tag">Now</span> }</div> } @empty { <p class="faint">Nothing saved yet.</p> }</aside> }
    @else if (panel() === 'about') { <aside class="side" aria-label="About"><div class="sh"><h2>About this workflow</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div><label class="field"><span>What it is for</span><textarea class="in" rows="3" [(ngModel)]="a['about']"></textarea></label>
        @if (a['id']) { <dl><dt>Starts</dt><dd>{{ a['runs'] | money }}</dd><dt>Waiting</dt><dd>{{ a['waiting'] }}</dd><dt>Failed in 7 days</dt><dd>{{ a['failed'] }}</dd></dl> }@if (a['last_error']) { <p class="note bad">{{ a['last_error'] }}</p> }
        <div class="stack" style="gap:8px">@if (a['id']) { <button class="btn" (click)="twin()"><sy-icon name="copy" [size]="15" />Make a copy</button> }<button class="btn" (click)="file()"><sy-icon name="download" [size]="15" />Save as a file</button>@if (a['id']) { <button class="btn quiet danger" (click)="p.drop()"><sy-icon name="trash" [size]="15" />Delete</button> }<p class="help">The file works in another company too. Keys in web requests are left out.</p></div></aside> }
    @else if (cur(); as n) { <aside class="side card" aria-label="Settings of the step">
        @if (n.type === 'start') { <div class="sh"><h2>Starts when</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div><div class="row"><b class="grow">{{ p.start(a['event'])[0] }}</b><button class="btn small" (click)="p.picking.set(true)">Change</button></div>
          @if (trouble().get('start'); as t) { <p class="note bad">{{ t }}</p> }<sy-auto-start [ed]="e" [web]="p.web()" (edited)="p.soon()" (moved)="p.row = null" (look)="p.look()" />@if (p.count(); as c) { <p class="faint">Next time {{ c['next_at'] | when }}@if (c['records'] !== undefined) {, for {{ c['records'] }} {{ c['records'] === 1 ? 'record' : 'records' }} as things are now}.</p> }
          <h3>Only if</h3>@if (a['conditions'].length > 1) { <select class="in" aria-label="How many" [(ngModel)]="a['match']"><option value="all">All of these are true</option><option value="any">One of these is true</option></select> }<sy-filters res="" [more]="e.conds()" [conds]="a['conditions']" (condsChange)="a['conditions'] = $event" />@if (e.entity) { <label class="row"><input type="checkbox" [(ngModel)]="a['once']"> Only once for each record</label> } }
        @else { <div class="sh"><h2>{{ face(n.type).label }}</h2><button class="icon" (click)="cv.copy(); cv.paste()" title="Duplicate" aria-label="Duplicate"><sy-icon name="copy" [size]="16" /></button><button class="icon" (click)="cv.drop()" title="Delete" aria-label="Delete"><sy-icon name="trash" [size]="16" /></button><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div><p class="muted">{{ face(n.type).hint }}</p>
          @if (trouble().get(n.id); as t) { <p class="note bad">{{ t }}</p> }@if (oops().get(n.id); as t) { <p class="note bad">Failed {{ t['n'] }} times lately. {{ t['error'] }}</p> }<label class="field"><span>Own name for this step</span><input class="in" type="text" maxlength="120" [placeholder]="face(n.type).label" [ngModel]="n.name" (ngModelChange)="cv.name(n.id, $event)"></label>
          @if (work; as w) { @for (k of [w.s]; track k) { <sy-auto-step [ed]="e" [s]="k" [canvas]="true" /> } } }</aside> }`,
})
export class AutoCanvas {
  private api = inject(Api); ui = inject(Ui); private router = inject(Router); page = input.required<AutoEdit>(); cv = viewChild.required(Canvas);
  g = signal<Graph>({ nodes: [], edges: [] }); sel = signal<Set<string>>(new Set()); none = new Set<string>(); panel = signal(''); trouble = signal<Map<string, string>>(new Map()); dirty = signal(false); work: { id: string; s: Row; was: string } | null = null;
  st = (r: Row) => STATE[r['status']] ?? ['', '']; nm = (id: string) => { const n = this.g().nodes.find((x) => x.id === id); return n ? n.name || this.look()(n.type).label : ''; };
  cur = computed(() => (this.sel().size === 1 ? this.g().nodes.find((n) => this.sel().has(n.id)) : undefined));

  /** The settings open beside the canvas: the chosen step must stay in view. */
  private show = effect(() => { const n = this.cur()?.id; if (n) untracked(() => setTimeout(() => this.cv().mode() || this.cv().reveal(n), 160)); });

  // ── what the canvas asks ──
  private names = signal<Record<string, Map<any, string>>>({}); private asked = new Set<string>(); private turn = signal(0);
  private name = (res: string, id: any): string => {
    if (!id || !(res === 'users' || this.api.has(res))) return ''; const m = this.names()[res], had = m?.get(id); if (had !== undefined) return had; const key = res + '|' + id;
    if (!this.asked.has(key)) { this.asked.add(key); this.api.get('/lookup/' + res + '?q=' + id).then((l: Row[]) => this.names.update((x) => ({ ...x, [res]: new Map([...(x[res] ?? []), ...l.map((y): [any, string] => [y['id'], y['label']])]) })), () => 0); } return '';
  };
  items = computed<Item[]>(() => { const l = usable(this.page().ed!.kit, this.api, true); return l.sort((a, b) => GROUP_ORDER.indexOf(groupOf(a)) - GROUP_ORDER.indexOf(groupOf(b))).map((type) => ({ type, ...lookOf(type) })); });
  group = groupOf; face = lookOf; blank = (t: string): Row => { const { type, ...data } = this.page().ed!.fresh(t); return data; }; ports = (n: FNode) => portsOf(n.type, n.data);
  look = computed(() => { this.turn(); const s = this.page().start(this.page().ed!.a['event']); return (t: string): Look => (t === 'start' ? { icon: s[2], tone: 'start', label: s[0], hint: s[3] || 'This starts the workflow' } : lookOf(t)); });
  sum = computed(() => { this.names(); this.turn(); const e = this.page().ed!; return (n: FNode) => (n.type === 'start' ? this.starts(e) : e.sum({ type: n.type, ...n.data })); });
  private starts(e: AutoEd) { const a = e.a, t = a['trigger'] ?? {}, k = e.entity ? e.one(e.entity) : ''; return [a['event'] === 'schedule' ? 'Every ' + (t['every'] ?? 'day') + (t['at'] && t['every'] !== 'hour' ? ' at ' + t['at'] : '') : k, a['event'] === 'chat' ? CHAT_WHEN(t) : '', a['conditions'].length ? a['conditions'].length + (a['conditions'].length === 1 ? ' condition' : ' conditions') : ''].filter(Boolean).join(', '); }
  counts = signal<Row | null>(null); days = signal(0); oops = computed(() => new Map<string, Row>((this.counts()?.['failed'] ?? []).map((x: Row) => [x['node'], x])));
  private tally = computed(() => { const m = new Map<string, number>(); for (const x of this.counts()?.['ways'] ?? []) { m.set(x.node + '|' + (x.port || 'ok'), x.n); m.set(x.node, (m.get(x.node) ?? 0) + x.n); } for (const [k, x] of this.oops()) m.set(k, (m.get(k) ?? 0) + x['n']); const r = this.counts()?.['runs']; if (r) { m.set('start', r.all); m.set('start|ok', r.all); } return m; });
  went = (id: string, port: string) => this.tally().get(id + '|' + port) ?? 0; seen = (id: string) => this.tally().get(id) ?? 0; lost = (id: string) => (this.oops().has(id) ? this.oops().get(id)!['n'] + ' failed here' : ''); most = computed(() => Math.max(1, ...this.tally().values()));
  marks = computed(() => { const wait = new Map<string, number>((this.counts()?.['waiting'] ?? []).map((x: Row) => [x['node'], x['n']])), on = !!this.days(), r = this.run(); return (n: FNode): Mark[] => (r ? [] : [...(on && this.seen(n.id) ? [{ text: this.seen(n.id).toLocaleString(), tone: 'cnt' as const, title: 'Runs at this step' }] : []), ...(wait.get(n.id) ? [{ text: wait.get(n.id)! + ' wait', tone: 'wait' as const, title: 'Runs that wait here now' }] : [])]); });

  private timer: any; private look2: any; private last = '';
  constructor() {
    effect(() => { const e = this.page().ed_(); untracked(() => { if (!e) return; e.name = (r, id) => this.name(r, id); const was = this.page().unsaved(); this.leave(false); this.cv().reset(this.clean(e.a['graph'])); this.work = null; this.trouble.set(new Map()); this.sync(); if (!was) this.page().saved = this.page().text(); this.last = ''; this.names.set({}); this.asked.clear(); this.numbers(30); const first = this.page().run(); if (first && e.a['id']) this.open(+first); }); });
    effect(() => { const n = this.cur(); untracked(() => this.take(n)); });
    effect(() => { this.g(); untracked(() => this.sync()); });
    inject(DestroyRef).onDestroy(() => { clearTimeout(this.timer); clearTimeout(this.look2); });
  }
  private clean = cleanGraph;
  /** The editor of the list knows its steps from here. */
  private sync() { if (this.run()) return; const a = this.page().ed!.a, g = this.g(); if (!g.nodes.length) return; a['graph'] = { nodes: g.nodes, edges: g.edges.filter((e) => { const n = g.nodes.find((x) => x.id === e.from); return n && this.ports(n).some((p) => p.id === e.port); }) }; a['actions'] = g.nodes.filter((n) => n.type !== 'start').map((n) => ({ ...n.data, type: n.type })); }
  /** A copy of the step that is open. The form changes the copy, and the canvas takes it over, so that undo works. */
  private take(n?: FNode) { if (!n || n.type === 'start' || this.run()) { this.work = null; return; } const was = JSON.stringify(n.data); if (this.work?.id === n.id && this.work.was === was) return; this.work = { id: n.id, s: { ...structuredClone(n.data), type: n.type }, was }; }
  ngDoCheck() {
    const w = this.work, p = this.page(); if (!p.ed || this.run()) return;
    if (w) { const { type, ...data } = w.s, j = JSON.stringify(data); if (j !== w.was) { w.was = j; queueMicrotask(() => { const n = this.g().nodes.find((x) => x.id === w.id); if (n) this.cv().change({ ...this.g(), nodes: this.g().nodes.map((x) => (x === n ? { ...x, data: JSON.parse(j) } : x)) }, w.id + 'data'); }); } }
    const b = p.text(); if (b !== this.last) { this.last = b; queueMicrotask(() => { this.turn.update((t) => t + 1); this.dirty.set(p.unsaved()); }); clearTimeout(this.timer); this.timer = setTimeout(() => this.check(), 450); }
  }
  async check() { const r = await this.api.post('/automations/check', this.page().body()).catch(() => null); if (!r || this.run()) return false; const m = new Map<string, string>(); for (const x of r.problems) m.set(x.node, [m.get(x.node), x.message].filter(Boolean).join(' ')); this.trouble.set(m); return !m.size; }
  async save() {
    const p = this.page(), a = p.ed!.a; clearTimeout(this.timer); if (a['enabled'] && !(await this.check()) && this.trouble().size) { const first = [...this.trouble().keys()][0]; this.ui.say((this.trouble().size === 1 ? 'One step needs' : this.trouble().size + ' steps need') + ' your attention. To save it unfinished, turn it off.', 'error'); this.look_(first); return; }
    if (await p.save()) { this.dirty.set(false); this.numbers(30); }
  }
  touched() { if (['old', 'runs', 'about'].includes(this.panel())) this.panel.set(''); }
  look_(id: string) { if (!this.g().nodes.some((n) => n.id === id)) return; this.sel.set(new Set([id])); if (this.panel() !== 'test' && this.panel() !== 'talk') this.panel.set(''); this.cv().reveal(id); }
  close() { this.panel.set(''); this.sel.set(new Set()); this.ran.set(new Set()); }

  // ── tests and runs ──
  ran = signal<Set<string>>(new Set()); run = signal<Row | null>(null); list = signal<Row[]>([]); state = signal(''); versions = signal<Row[]>([]); private mine: Graph | null = null;
  talks = () => this.page().ed?.a['event'] === 'chat'; trail(log: Row[], g: Graph) { const s = new Set<string>(log.length ? ['start', 'start|ok'] : []); for (const x of log) { s.add(x['p']); const port = x['o'] || 'ok'; if (x['ok'] && g.edges.some((e) => e.from === x['p'] && e.port === port)) s.add(x['p'] + '|' + port); } return s; }
  async test() { await this.page().test(); const r = this.page().res(); if (r) this.ran.set(this.trail(r['log'] ?? [], this.g())); }
  async runs() { this.panel.set('runs'); const r = await this.ui.run(this.api.get('/automation-runs?automation=' + this.page().ed!.a['id'] + (this.state() ? '&status=' + this.state() : ''))); if (r) this.list.set(r.rows); }
  async open(id: number, again = false) {
    const r = await this.ui.run(this.api.get('/automation-runs/' + id)); if (!r || (again && this.run()?.['id'] !== id)) return; if (!this.run()) this.mine = this.g(); const g = this.clean(r.graph ?? this.mine);
    this.run.set(r); this.work = null; if (!again) { this.sel.set(new Set()); this.days.set(0); this.g.set(g); setTimeout(() => this.cv().fit(0.45)); } this.ran.set(this.trail(r.log, g));
    clearTimeout(this.look2); if (['ready', 'running', 'waiting'].includes(r.status)) this.look2 = setTimeout(() => this.open(id, true), r.status === 'waiting' ? 4000 : 900);
  }
  leave(back = true) { clearTimeout(this.look2); this.run.set(null); this.ran.set(new Set()); this.sel.set(new Set()); if (this.mine && back) { this.g.set(this.mine); setTimeout(() => this.cv().fit(0.45)); this.runs(); this.numbers(30); } this.mine = null; }
  box = computed(() => (this.run() && this.sel().size === 1 ? [...this.sel()][0] : '')); boxLog = computed<Row[] | null>(() => { const b = this.box(), l = b ? this.run()!['log'].filter((x: Row) => x['p'] === b) : null; return l?.length ? l : null; });
  vals = (l: Row[]): [string, string][] => Object.entries<string>(l[l.length - 1]['v'] ?? {}).filter(([k]) => !k.startsWith('_')); all = (r: Row): [string, string][] => Object.entries<string>(r['vars'] ?? {}).filter(([k, v]) => v !== '' && !k.startsWith('_')).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  async act(what: string) { const id = this.run()!['id']; if (await this.ui.run(this.api.post(`/automation-runs/${id}/${what}`).then(() => true), what === 'stop' ? 'Stopped.' : 'It goes on.')) setTimeout(() => this.open(id, true), 700); }
  async from(node: string) { const r = await this.ui.run(this.api.post(`/automation-runs/${this.run()!['id']}/from`, { node }), 'A new run.'); if (r) { this.leave(); setTimeout(() => this.open(r.id), 500); } }
  private async numbers(days: number) { const id = this.page().ed!.a['id']; this.counts.set(id ? await this.api.get(`/automations/${id}/traffic?days=${days}`).catch(() => null) : null); }
  async traffic(days: number) { this.days.set(days); if (days) await this.numbers(days); }

  // ── versions, files, copies ──
  async history() { this.panel.set('old'); const r = await this.ui.run(this.api.get(`/automations/${this.page().ed!.a['id']}/versions`)); if (r) this.versions.set(r.rows ?? r); }
  async restore(n: number) { const v = await this.ui.run(this.api.get(`/automations/${this.page().ed!.a['id']}/versions/${n}`)); if (!v) return; this.cv().change(this.clean(v.graph)); setTimeout(() => this.cv().fit()); this.ui.say('Version ' + n + ' is on the canvas. Save to use it.'); }
  async twin() { const b = this.page().body(), r = await this.ui.run(this.api.post('/r/automations', { ...b, name: ('Copy of ' + b['name']).slice(0, 120), enabled: false }), 'This is the copy. It is off.'); if (r) { this.panel.set(''); this.router.navigate([this.page().home(), r.id]); } }
  async file() {
    const b = this.page().body(), g = structuredClone(b['graph']) as Graph; for (const n of g.nodes) for (const [k, res] of Object.entries(AUTO_REFS)) if (n.data[k] && !this.names()[res]?.has(n.data[k])) this.name(res, n.data[k]); await new Promise((f) => setTimeout(f, 600));
    download(fileName(b['name'] || 'workflow') + '.workflow.json', toFile('workflow', b['name'], b['about'], g, AUTO_REFS, (r, id) => this.names()[r]?.get(id) ?? '', (n) => { if (n.type === 'web_request') n.data['headers'] = bareHeads(n.data['headers'], 'name', 'value'); delete n.data['users']; }, { start: { event: b['event'], entity: b['entity'], trigger: b['trigger'], match: b['match'], conditions: b['conditions'], once: b['once'] } }));
  }
}
