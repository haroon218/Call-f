import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, input, numberAttribute, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, words } from '../core/util';
import { KIT } from '../kit';
import { FEdge, FNode, Graph, HEAD, LOOK, PORT, REFS, START, SUM, Spec, W, arrange, height, pack, ports, summary } from './flowkit';
import { Known, Relink, StepForm } from './flowstep';
import { FlowTry } from './flowtry';

const VARS: Known[] = [['caller', 'Number of the caller', 'This call'], ['dialed', 'Number they called', 'This call'], ['last_key', 'Last key or answer', 'This call'], ['date', 'Date', 'This call'], ['time', 'Time', 'This call'], ['weekday', 'Day of the week', 'This call'], ['hour', 'Hour', 'This call'], ['channel', 'Phone or WhatsApp', 'This call'], ['wa_ref', 'Words after a WhatsApp link', 'This call'],
  ...['name', 'organization', 'city', 'address', 'email', 'stage', 'tags', 'score', 'owner', 'open_tickets', 'open_deals'].map((k): Known => [k, words(k), 'The contact'])];
const ORDER = ['order_number', 'order_status', 'order_total', 'order_currency', 'order_items', 'order_date', 'parcel_status', 'parcel_number', 'parcel_place', 'parcel_expected'], BUSY = ['queue_minutes', 'queue_waiting', 'queue_free'];

@Component({
  selector: 'sy-builder', imports: [...KIT, StepForm, FlowTry], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a class="icon" routerLink="/flows" aria-label="All call flows"><sy-icon name="left" /></a>
      <input class="title" aria-label="Name" [ngModel]="flow()?.['name']" (change)="rename($any($event.target).value)" [readonly]="!edit">
      @if (saving() === 'saving') { <span class="faint">Saving</span> } @else if (saving() === 'failed') { <span class="tag bad">Not saved</span> } @else if (dirty()) { <span class="tag ring">Changes not live yet</span> } @else if (flow()?.['version']) { <span class="tag free">Live, version {{ flow()!['version'] }}</span> }
      <span class="grow"></span>
      @if (edit) { <button class="icon" (click)="undo()" [disabled]="!past.length || !tick()" title="Undo (Ctrl Z)" aria-label="Undo"><sy-icon name="undo" /></button><button class="icon" (click)="redo()" [disabled]="!next.length || !tick()" title="Redo (Ctrl Y)" aria-label="Redo"><sy-icon name="redo" /></button> }
      <button class="btn small quiet" [attr.aria-pressed]="!!days()" [class.on]="!!days()" (click)="paths(days() ? 0 : 7)"><sy-icon name="chart" [size]="15" />Traffic</button>
      <button class="btn small quiet" (click)="history()">Versions</button><button class="icon" (click)="facts()" title="About this call flow" aria-label="About this call flow"><sy-icon name="dots" /></button>
      <button class="btn small" (click)="panel.set('test')"><sy-icon name="play" [size]="15" />Test</button>
      @if (edit) { <button class="btn small main" [disabled]="busy()" (click)="publish()">Publish</button> }
    </header>
    @if (edit) { <aside class="pal"><input class="in" type="search" placeholder="Find a step" aria-label="Find a step" #ps (input)="pq.set(ps.value)">
      @for (gr of groups(); track gr[0]) { <h3>{{ gr[0] }}</h3>@for (s of gr[1]; track s.type) { <button [class]="look[s.type][1]" [title]="s.hint" (pointerdown)="grab($event, s)" (keydown.enter)="addAt(s.type)"><i><sy-icon [name]="look[s.type][0]" [size]="16" /></i>{{ s.label }}</button> } }</aside> }
    <section #cv class="canvas" [class.pan]="mode() === 'pan'" (pointerdown)="down($event)" (wheel)="wheel($event)" [style.background-position]="pan().x + 'px ' + pan().y + 'px'" [style.background-size]="24 * z() + 'px ' + 24 * z() + 'px'">
      <div class="world" [style.transform]="'translate(' + pan().x + 'px,' + pan().y + 'px) scale(' + z() + ')'">
        <svg class="wires" width="1" height="1">
          @for (l of wires(); track l.key) { <g [class.on]="sel().has(l.key)" [class.ran]="ran().has(l.e.from + '|' + l.e.port)" (pointerdown)="$event.stopPropagation(); choose(l.key, $event)"><path class="hit" [attr.d]="l.d" /><path class="w" [attr.d]="l.d" [style.stroke-width]="days() ? heavy(l.e.from, l.e.port) : null" [class.dry]="days() && !went(l.e.from, l.e.port)" />@if (edit) { <g class="cut" [attr.transform]="'translate(' + l.mx + ',' + l.my + ')'" (pointerdown)="$event.stopPropagation(); unlink(l.e)"><circle r="11" /><path d="M-4-4l8 8M4-4l-8 8" /></g> }</g> }
          @if (rope(); as r) { <path class="w rope" [attr.d]="r" /> }
        </svg>
        @for (n of g().nodes; track n.id) {
          <article [class]="look[n.type]?.[1]" [attr.data-node]="n.id" tabindex="0" [style.left.px]="n.x" [style.top.px]="n.y" [style.height.px]="tall(n)" [class.on]="sel().has(n.id)" [class.over]="target() === n.id" [class.ran]="ran().has(n.id)" [class.bad]="trouble().has(n.id)" [class.off]="unreached().has(n.id)" (pointerdown)="downNode($event, n)" (focus)="$event.target === $event.currentTarget && !sel().has(n.id) && sel.set(set(n.id))" [attr.aria-label]="title(n)">
            @if (n.type !== 'start') { <i class="inp"></i> }
            <div class="h"><i class="ic"><sy-icon [name]="look[n.type]?.[0] ?? 'flow'" [size]="17" /></i><div><b class="cut">{{ title(n) }}</b>@if (n.name) { <small class="cut">{{ spec(n.type)?.label }}</small> }</div>@if (trouble().get(n.id); as t) { <span class="warn" [title]="t"><sy-icon name="warn" [size]="16" /></span> } @else if (hints().get(n.id); as t) { <span class="hint" [title]="t"><sy-icon name="info" [size]="16" /></span> }@if (days() && seen(n.id); as c) { <span class="cnt num" title="Calls at this step">{{ c | money }}</span> }@if (callers()[n.id]; as c) { <span class="live num" title="Callers here right now">{{ c }}</span> }</div>
            <p class="cut">@if (days() && went(n.id, ''); as q) { <span class="lost">{{ q | money }} hung up here</span> } @else { {{ sum(n) || spec(n.type)?.hint }} }</p>
            @for (p of ports(n); track p.id) { <div class="p">@if (days()) { <span class="pc num">{{ went(n.id, p.id) ? (went(n.id, p.id) | money) + ' · ' + share(n.id, p.id) + '%' : '' }}</span> }<span class="cut">{{ p.label }}</span><button class="port" [class.free]="!linked(n.id, p.id)" [attr.data-port]="p.id" (pointerdown)="downPort($event, n, p.id)" (keydown.enter)="$event.stopPropagation(); menu.set({ x: n.x + 250, y: n.y, from: n.id, port: p.id })" [attr.aria-label]="'Connect ' + p.label" [disabled]="!edit">@if (!linked(n.id, p.id) && edit) { <sy-icon name="plus" [size]="11" /> }</button></div> }
          </article> }
        @if (menu(); as m) { <div class="add" [style.left.px]="m.x" [style.top.px]="m.y" (pointerdown)="$event.stopPropagation()"><input class="in" placeholder="Next step" aria-label="Next step" #aq autofocus (input)="mq.set(aq.value)" (keydown.enter)="hits()[0] && addFrom(hits()[0].type)" (keydown.escape)="menu.set(null)"><div>@for (s of hits(); track s.type) { <button [class]="look[s.type][1]" (click)="addFrom(s.type)"><i><sy-icon [name]="look[s.type][0]" [size]="15" /></i>{{ s.label }}</button> }</div></div> }
      </div>
      @if (days()) { <div class="traffic" (pointerdown)="$event.stopPropagation()"><b>Where callers went</b><select class="in" aria-label="Period" [ngModel]="days()" (ngModelChange)="paths(+$event)"><option [ngValue]="1">Last 24 hours</option><option [ngValue]="7">Last 7 days</option><option [ngValue]="30">Last 30 days</option><option [ngValue]="90">Last 90 days</option></select>@if (flows()?.['totals']; as t) { <span class="muted">{{ t.calls | money }} {{ t.calls === 1 ? 'call' : 'calls' }}, {{ t.reached | money }} spoke to somebody</span> }<button class="icon" (click)="paths(0)" aria-label="Close"><sy-icon name="x" [size]="15" /></button></div> }
      @if (ghost(); as h) { <div class="ghost" [style.left.px]="h.x" [style.top.px]="h.y">{{ h.label }}</div> }
      <div class="zoom" (pointerdown)="$event.stopPropagation()"><button class="icon" (click)="zoom(1 / 1.2)" aria-label="Zoom out"><sy-icon name="minus" [size]="16" /></button><button class="num" (click)="fit()" title="Show everything">{{ (z() * 100).toFixed(0) }}%</button><button class="icon" (click)="zoom(1.2)" aria-label="Zoom in"><sy-icon name="plus" [size]="16" /></button>@if (edit) { <button class="btn small" (click)="tidy()">Arrange</button> }</div>
      @if (edit && g().nodes.length === 1) { <p class="hello">Drag a step from the left, or press the plus on “Call arrives”.</p> }
    </section>
    @if (panel() === 'test') { <sy-flow-try class="side" [id]="id()" [graph]="g()" [edit]="edit" [title]="nm" [port]="pl" (close)="close()" (show)="look_($event)" (ran)="ran.set($event)" (problems)="problems($event)" /> }
    @else if (panel() === 'old') { <aside class="side"><div class="sh"><h2>Versions</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>@for (v of versions(); track v['version']) { <div class="ver"><div class="grow"><b>Version {{ v['version'] }}</b><small>{{ v['created_at'] | when }}, {{ v['by'] }}</small></div>@if (edit) { <button class="btn small" (click)="restore(v)">Use this</button> }</div> } @empty { <p class="faint">Nothing published yet.</p> }</aside> }
    @else if (panel() === 'about') { <aside class="side"><div class="sh"><h2>About this call flow</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
      <label class="field"><span>What it is for</span><textarea class="in" rows="3" maxlength="500" [readonly]="!edit" [value]="flow()?.['description'] ?? ''" (change)="describe($any($event.target).value)"></textarea></label>
      <div><h3>Used by</h3>@for (u of uses(); track $index) { <a class="use" [routerLink]="u['link']"><small>{{ u['kind'] }}</small>{{ u['name'] }}</a> } @empty { <p class="faint">Nothing yet. Choose this flow for a number under Numbers.</p> }</div>
      @if (hints().size) { <div><h3>Worth a look</h3>@for (h of hints(); track h[0]) { <button class="use" (click)="look_(h[0])"><small>{{ nm(h[0]) || 'A step' }}</small>{{ h[1] }}</button> }</div> }
      <div class="stack" style="gap:8px">@if (edit) { <button class="btn" (click)="twin()"><sy-icon name="copy" [size]="15" />Make a copy</button> }<button class="btn" (click)="file()"><sy-icon name="download" [size]="15" />Save as a file</button><p class="help">The file works in another company too. Passwords in web requests and fixed codes are left out.</p></div></aside> }
    @else if (cur(); as n) { <aside class="side"><div class="sh"><h2>{{ spec(n.type)?.label }}</h2>@if (edit && n.type !== 'start') { <button class="icon" (click)="copy(); paste()" title="Duplicate" aria-label="Duplicate"><sy-icon name="copy" [size]="16" /></button><button class="icon" (click)="drop()" title="Delete" aria-label="Delete"><sy-icon name="trash" [size]="16" /></button> }<button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
      <p class="muted">{{ spec(n.type)?.hint }}</p>@if (trouble().get(n.id); as t) { <p class="note bad">{{ t }}</p> }
      @if (hints().get(n.id); as t) { <p class="note">{{ t }}</p> }
      <sy-step [node]="n" [spec]="spec(n.type)" [edit]="edit" [known]="known()" (edited)="put($event)" (name)="name(n, $event)" (relink)="relinked($event)" (toCopy)="ui.copy($event)" /></aside> }
    <datalist id="vars">@for (v of known(); track v[0]) { <option [value]="v[0]">{{ v[1] }}</option> }</datalist>`,
  styleUrl: './builder.css',
})
export class Builder {
  private api = inject(Api); ui = inject(Ui); private router = inject(Router);
  id = input.required({ transform: numberAttribute }); edit = this.api.can('flows.edit'); look = LOOK;
  cv = viewChild.required<ElementRef<HTMLElement>>('cv');
  flow = signal<Row | null>(null); g = signal<Graph>({ nodes: [], edges: [] }); past: string[] = []; next: string[] = []; tick = signal(1);
  pan = signal({ x: 40, y: 40 }); z = signal(1); sel = signal<Set<string>>(new Set()); mode = signal(''); target = signal(''); rope = signal(''); menu = signal<{ x: number; y: number; from: string; port: string } | null>(null); ghost = signal<{ x: number; y: number; label: string } | null>(null);
  pq = signal(''); mq = signal(''); saving = signal(''); dirty = signal(false); busy = signal(false); trouble = signal<Map<string, string>>(new Map()); panel = signal(''); versions = signal<Row[]>([]); hints = signal<Map<string, string>>(new Map()); uses = signal<Row[]>([]); private shared = signal<Row[]>([]);
  private names = signal<Record<string, Map<any, string>>>({}); callers = signal<Record<string, number>>({}); private where = new Map<number, string>();
  private specs = new Map<string, Spec>((this.api.schema()?.flow_nodes ?? []).map((s: any) => [s.type, s])); spec = (t: string) => this.specs.get(t);
  ports = (n: FNode) => ports(n, this.spec(n.type)); tall = (n: FNode) => height(n, this.spec(n.type)); title = (n: FNode) => n.name || this.spec(n.type)?.label || n.type; sum = (n: FNode) => summary(n, (r, id) => (id ? this.names()[r]?.get(id) ?? '' : ''));
  set = (id: string) => new Set([id]);
  cur = computed(() => (this.sel().size === 1 ? this.g().nodes.find((n) => this.sel().has(n.id)) : undefined));
  groups = computed(() => { const m = new Map<string, Spec[]>(); for (const s of this.specs.values()) if (s.type !== 'start' && !s.off && (s.label + s.hint).toLowerCase().includes(this.pq().toLowerCase())) m.set(s.group, [...(m.get(s.group) ?? []), s]); return [...m]; });
  hits = computed(() => [...this.specs.values()].filter((s) => s.type !== 'start' && !s.off && (s.label + ' ' + s.hint).toLowerCase().includes(this.mq().toLowerCase())));
  linked = (id: string, p: string) => this.g().edges.some((e) => e.from === id && e.port === p);
  known = computed<Known[]>(() => {
    const l: Known[] = [...VARS, ...this.api.own('contacts').map((f): Known => ['own_' + f.name.slice(7), f.label, 'The contact']), ...this.shared().map((v): Known => ['shared.' + v['name'], v['name'], 'Shared values'])], seen = new Set(l.map((x) => x[0])), add = (k: string, g: string, label = k) => { if (k && !seen.has(k)) { seen.add(k); l.push([k, label, g]); } };
    for (const n of this.g().nodes) { if (['input', 'set', 'listen'].includes(n.type)) add(n.data['var'], 'From this flow'); if (n.type === 'http') for (const x of n.data['save'] ?? []) add(x['var'], 'From this flow'); if (n.type === 'rating') add('rating', 'From this flow', 'Rating'); if (n.type === 'pay') add('pay_link', 'From this flow', 'Payment link'); if (n.type === 'find_order') for (const k of ORDER) add(k, 'The order', words(k)); if (n.type === 'load') for (const k of BUSY) add(k, 'The queue', words(k)); }
    return l;
  });
  unreached = computed(() => { const seen = new Set<string>(), go = (id: string) => { if (seen.has(id)) return; seen.add(id); this.g().edges.filter((e) => e.from === id).forEach((e) => go(e.to)); }; const s = this.g().nodes.find((n) => n.type === 'start'); if (s) go(s.id); return new Set(this.g().nodes.filter((n) => !seen.has(n.id)).map((n) => n.id)); });
  private out(n: FNode, port: string) { return { x: n.x + W, y: n.y + HEAD + SUM + PORT * (this.ports(n).findIndex((p) => p.id === port) + 0.5) }; }
  private bend(x: number, y: number, X: number, Y: number) { const k = X > x + 30 ? Math.max(40, (X - x) / 2) : Math.min(220, 70 + Math.abs(X - x) / 3); return `M${x} ${y}C${x + k} ${y} ${X - k} ${Y} ${X} ${Y}`; }
  wires = computed(() => { const m = new Map(this.g().nodes.map((n) => [n.id, n])); return this.g().edges.flatMap((e) => { const a = m.get(e.from), b = m.get(e.to); if (!a || !b || !this.ports(a).some((p) => p.id === e.port)) return []; const o = this.out(a, e.port), X = b.x, Y = b.y + HEAD / 2; return [{ e, key: e.from + '|' + e.port, d: this.bend(o.x, o.y, X - 3, Y), mx: (o.x + X) / 2, my: (o.y + Y) / 2 }]; }); });

  constructor() {
    const live = inject(Live), ref = inject(DestroyRef);
    effect(() => { const id = this.id(); untracked(() => this.load(id)); });
    if (this.api.has('flow_values')) this.api.get('/r/flow_values?size=500').then((r: any) => this.shared.set(r.rows)).catch(() => 0);
    for (const r of ['queues', 'extensions', 'ring_groups', 'phone_agents', 'schedules', 'flows', 'audio_files', 'wa_templates']) if (this.api.has(r)) this.api.get('/lookup/' + r).then((l: Row[]) => this.names.update((x) => ({ ...x, [r]: new Map(l.map((y) => [y['id'], y['label']])) }))).catch(() => 0);
    live.on('flow_step', (e) => { if (e.flow_id === this.id()) { this.where.set(e.call_id, e.node); this.count(); } }, ref);
    live.on('floor', (f) => { const on = new Set(f.calls.map((c: Row) => c['id'])); let ch = false; for (const k of this.where.keys()) if (!on.has(k)) { this.where.delete(k); ch = true; } if (ch) this.count(); }, ref);
    ref.onDestroy(() => { if (this.timer) { clearTimeout(this.timer); this.save(); } });
  }
  private count() { const c: Record<string, number> = {}; for (const n of this.where.values()) c[n] = (c[n] ?? 0) + 1; this.callers.set(c); }
  async load(id: number) {
    try { const f = await this.api.get('/r/flows/' + id); this.flow.set(f); this.dirty.set(!!f.version && !f.up_to_date); this.g.set(this.clean(f.draft)); this.past = []; this.next = []; setTimeout(() => this.fit(0.62)); this.check(); } catch (e) { this.ui.err(e); this.router.navigateByUrl('/flows'); }
  }
  private clean = (g: any): Graph => ({ nodes: (g.nodes ?? []).map((n: any) => ({ name: '', ...n, data: n.data ?? {} })), edges: g.edges ?? [] });

  // ── changes ──
  private tag = ''; private tagAt = 0; private timer: any;
  private change(g: Graph, tag = '') {
    if (!this.edit) return;
    if (!tag || tag !== this.tag || Date.now() - this.tagAt > 900) { this.past.push(JSON.stringify(this.g())); if (this.past.length > 100) this.past.shift(); }
    this.tag = tag; this.tagAt = Date.now(); this.next = []; this.apply(g);
  }
  private apply(g: Graph) { this.g.set(g); this.tick.update((t) => t + 1); this.dirty.set(true); this.saving.set('saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 700); }
  async save() { clearTimeout(this.timer); this.timer = 0; const g = this.g(); try { await this.api.patch('/r/flows/' + this.id(), { draft: g }); if (!this.timer) this.saving.set(''); this.check(); } catch (e) { this.saving.set('failed'); this.ui.err(e); } }
  private async check() { const p = await this.api.post('/flows/check', this.g()).catch(() => null); if (p) { this.problems(p.problems ?? p); this.hints.set(this.group(p.hints ?? [])); } }
  private group(l: Row[]) { const m = new Map<string, string>(); for (const p of l) m.set(p['node'], [m.get(p['node']), p['message']].filter(Boolean).join(' ')); return m; }
  problems(l: Row[]) { this.trouble.set(this.group(l)); }
  undo() { const p = this.past.pop(); if (p) { this.next.push(JSON.stringify(this.g())); this.tag = ''; this.apply(JSON.parse(p)); } }
  redo() { const p = this.next.pop(); if (p) { this.past.push(JSON.stringify(this.g())); this.tag = ''; this.apply(JSON.parse(p)); } }
  put(d: Row) { const n = this.cur()!; this.change({ ...this.g(), nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, data: { ...x.data, ...d } } : x)) }, n.id + Object.keys(d)[0]); }
  name(n: FNode, v: string) { this.change({ ...this.g(), nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, name: v } : x)) }, n.id + 'name'); }
  /** Changes the rows that make the ports, and takes the connections along. */
  relinked({ data, was, now, moved }: Relink) {
    const n = this.cur()!, edges = this.g().edges.flatMap((e) => { if (e.from !== n.id) return [e]; let i = was.indexOf(e.port); if (i < 0) return [e]; if (moved >= 0 && i === moved) return []; if (moved >= 0 && i > moved) i--; return now[i] ? [{ ...e, port: now[i] }] : []; });
    this.change({ nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, data: { ...x.data, ...data } } : x)), edges }, n.id + 'ports');
  }
  private fresh(type: string, x: number, y: number): FNode { let i = 1; while (this.g().nodes.some((n) => n.id === type + i)) i++; return { id: type + i, type, name: '', x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8, data: structuredClone(START[type] ?? {}) }; }
  addAt(type: string, x?: number, y?: number) { const r = this.cv().nativeElement.getBoundingClientRect(), p = this.world(r.left + r.width / 2, r.top + r.height / 2), n = this.fresh(type, x ?? p.x - W / 2, y ?? p.y - 40); if (x === undefined) for (let i = 0, o; i < 40 && (o = this.g().nodes.find((a) => Math.abs(a.x - n.x) < W + 24 && n.y < a.y + this.tall(a) + 16 && a.y < n.y + this.tall(n) + 16)); i++) n.x = Math.round((o.x + W + 84) / 8) * 8; this.change({ nodes: [...this.g().nodes, n], edges: this.g().edges }); this.sel.set(this.set(n.id)); this.panel.set(''); this.reveal(n.id); }
  addFrom(type: string) { const m = this.menu()!, n = this.fresh(type, m.x, m.y - HEAD / 2); this.menu.set(null); this.change({ nodes: [...this.g().nodes, n], edges: [...this.g().edges.filter((e) => e.from !== m.from || e.port !== m.port), { from: m.from, port: m.port, to: n.id }] }); this.sel.set(this.set(n.id)); this.panel.set(''); this.reveal(n.id); }
  /** Moves the canvas so that a step is not under the settings or outside the window. */
  private reveal(id: string) { setTimeout(() => { const n = this.g().nodes.find((x) => x.id === id), r = this.cv().nativeElement.getBoundingClientRect(), z = this.z(); if (!n) return; this.pan.update((p) => { const x = n.x * z + p.x, y = n.y * z + p.y, w = (W + 24) * z, h = this.tall(n) * z; return { x: p.x + (x < 20 ? 20 - x : Math.min(0, r.width - 20 - w - x)), y: p.y + (y < 20 ? 20 - y : Math.min(0, r.height - 70 - h - y)) }; }); }, 40); }
  link(from: string, port: string, to: string) { if (this.g().nodes.find((n) => n.id === to)?.type === 'start') return; this.change({ nodes: this.g().nodes, edges: [...this.g().edges.filter((e) => e.from !== from || e.port !== port), { from, port, to }] }); }
  unlink(e: FEdge) { this.change({ nodes: this.g().nodes, edges: this.g().edges.filter((x) => x !== e) }); }
  drop() { const s = this.sel(); if (!s.size) return; const dead = new Set(this.g().nodes.filter((n) => s.has(n.id) && n.type !== 'start').map((n) => n.id)); this.change({ nodes: this.g().nodes.filter((n) => !dead.has(n.id)), edges: this.g().edges.filter((e) => !dead.has(e.from) && !dead.has(e.to) && !s.has(e.from + '|' + e.port)) }); this.sel.set(new Set()); }
  private clip: Graph | null = null;
  copy() { const s = this.sel(), nodes = this.g().nodes.filter((n) => s.has(n.id) && n.type !== 'start'); if (nodes.length) this.clip = structuredClone({ nodes, edges: this.g().edges.filter((e) => s.has(e.from) && s.has(e.to)) }); }
  paste() { const c = this.clip; if (!c) return; const m = new Map<string, string>(), g = structuredClone(this.g()), add: FNode[] = []; for (const n of c.nodes) { let i = 1; while ([...g.nodes, ...add].some((x) => x.id === n.type + i)) i++; m.set(n.id, n.type + i); add.push({ ...structuredClone(n), id: n.type + i, x: n.x + 32, y: n.y + 32 }); } this.change({ nodes: [...g.nodes, ...add], edges: [...g.edges, ...c.edges.map((e) => ({ ...e, from: m.get(e.from)!, to: m.get(e.to)! }))] }); this.sel.set(new Set(m.values())); this.clip = { nodes: add, edges: c.edges.map((e) => ({ ...e, from: m.get(e.from)!, to: m.get(e.to)! })) }; }
  tidy() { this.change(arrange(this.g(), this.spec)); setTimeout(() => this.fit()); }

  // ── pointer ──
  world(x: number, y: number) { const r = this.cv().nativeElement.getBoundingClientRect(), p = this.pan(), z = this.z(); return { x: (x - r.left - p.x) / z, y: (y - r.top - p.y) / z }; }
  private track(move: (e: PointerEvent) => void, up: (e: PointerEvent) => void) { const stop = (e: PointerEvent) => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); up(e); }; addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop); }
  private nodeAt(e: PointerEvent) { return (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]') as HTMLElement)?.dataset['node'] ?? ''; }
  down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('.zoom,.add') || (e.target !== e.currentTarget && !(e.target as HTMLElement).matches('.world,.wires,.hello'))) return;
    this.menu.set(null); if (!e.shiftKey) this.sel.set(new Set()); if (this.panel() === 'old') this.panel.set('');
    const s = { x: e.clientX, y: e.clientY }, p = this.pan(); this.mode.set('pan'); this.track((m) => this.pan.set({ x: p.x + m.clientX - s.x, y: p.y + m.clientY - s.y }), () => this.mode.set(''));
  }
  choose(id: string, e: PointerEvent) { if (e.shiftKey) this.sel.update((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); else this.sel.set(this.set(id)); }
  downNode(e: PointerEvent, n: FNode) {
    e.stopPropagation(); if (e.button) return; this.menu.set(null); if (!this.sel().has(n.id) || e.shiftKey) this.choose(n.id, e); if (this.panel() === 'old') this.panel.set(''); if (!this.edit) return;
    const s = { x: e.clientX, y: e.clientY }, ids = new Set(this.sel()), start = this.g(), at = new Map(start.nodes.map((x) => [x.id, { x: x.x, y: x.y }])); let moved = false;
    this.track((m) => { const dx = (m.clientX - s.x) / this.z(), dy = (m.clientY - s.y) / this.z(); if (!moved && Math.hypot(m.clientX - s.x, m.clientY - s.y) < 4) return; moved = true; this.g.set({ ...start, nodes: this.g().nodes.map((x) => (ids.has(x.id) ? { ...x, x: Math.round((at.get(x.id)!.x + dx) / 8) * 8, y: Math.round((at.get(x.id)!.y + dy) / 8) * 8 } : x)) }); }, () => { if (moved) { const end = this.g(); this.g.set(start); this.change(end); } });
  }
  downPort(e: PointerEvent, n: FNode, port: string) {
    e.stopPropagation(); e.preventDefault(); if (!this.edit) return; const o = this.out(n, port); let moved = false; const s = { x: e.clientX, y: e.clientY }; this.menu.set(null);
    this.track((m) => { if (!moved && Math.hypot(m.clientX - s.x, m.clientY - s.y) < 5) return; moved = true; const w = this.world(m.clientX, m.clientY), t = this.nodeAt(m), tn = t && t !== n.id ? this.g().nodes.find((x) => x.id === t && x.type !== 'start') : undefined; this.target.set(tn?.id ?? ''); this.rope.set(tn ? this.bend(o.x, o.y, tn.x - 3, tn.y + HEAD / 2) : this.bend(o.x, o.y, w.x, w.y)); }, (u) => {
      const t = this.target(); this.target.set(''); this.rope.set('');
      if (t) this.link(n.id, port, t); else if (!moved) this.offer({ x: o.x + 84, y: o.y - 20, from: n.id, port }); else if (this.cv().nativeElement.contains(document.elementFromPoint(u.clientX, u.clientY)) && !this.nodeAt(u)) { const w = this.world(u.clientX, u.clientY); this.offer({ ...w, from: n.id, port }); } });
  }
  private offer(m: { x: number; y: number; from: string; port: string }) { this.mq.set(''); this.menu.set(m); setTimeout(() => (this.cv().nativeElement.querySelector('.add input') as HTMLElement)?.focus({ preventScroll: true })); }
  grab(e: PointerEvent, s: Spec) {
    if (e.button) return; e.preventDefault(); const c = this.cv().nativeElement, r = c.getBoundingClientRect(), b = { x: e.clientX, y: e.clientY }; let moved = false;
    this.track((m) => { if (!moved && Math.hypot(m.clientX - b.x, m.clientY - b.y) < 5) return; moved = true; this.ghost.set({ x: m.clientX - r.left, y: m.clientY - r.top, label: s.label }); }, (u) => { this.ghost.set(null); if (!moved) this.addAt(s.type); else if (u.clientX > r.left && u.clientX < r.right && u.clientY > r.top && u.clientY < r.bottom) { const w = this.world(u.clientX, u.clientY); this.addAt(s.type, w.x - 40, w.y - 24); } });
  }
  wheel(e: WheelEvent) { e.preventDefault(); if (e.ctrlKey || e.metaKey) this.zoom(Math.exp(-e.deltaY / 300), e.clientX, e.clientY); else this.pan.update((p) => ({ x: p.x - (e.shiftKey ? e.deltaY : e.deltaX), y: p.y - (e.shiftKey ? 0 : e.deltaY) })); }
  zoom(f: number, cx?: number, cy?: number) { const r = this.cv().nativeElement.getBoundingClientRect(), x = (cx ?? r.left + r.width / 2) - r.left, y = (cy ?? r.top + r.height / 2) - r.top, z = Math.min(1.8, Math.max(0.25, this.z() * f)), k = z / this.z(); this.pan.update((p) => ({ x: x - (x - p.x) * k, y: y - (y - p.y) * k })); this.z.set(z); }
  fit(least = 0.25) { const ns = this.g().nodes; if (!ns.length) return; const r = this.cv().nativeElement.getBoundingClientRect(), x = Math.min(...ns.map((n) => n.x)), y = Math.min(...ns.map((n) => n.y)), w = Math.max(...ns.map((n) => n.x)) + W - x, h = Math.max(...ns.map((n) => n.y + this.tall(n))) - y, z = Math.min(1, Math.max(least, Math.min((r.width - 70) / w, (r.height - 110) / h))); this.z.set(z); this.pan.set({ x: Math.max(30, (r.width - w * z) / 2) - x * z, y: (r.height - 40 - h * z) / 2 - y * z }); }
  @HostListener('document:keydown', ['$event']) hot(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input,textarea,select,dialog')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (c && k === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); } else if (c && k === 'y') { e.preventDefault(); this.redo(); } else if (c && k === 'c') this.copy(); else if (c && k === 'v') this.paste(); else if (c && k === 'a') { e.preventDefault(); this.sel.set(new Set(this.g().nodes.map((n) => n.id))); }
    else if (k === 'delete' || k === 'backspace') this.drop(); else if (k === 'escape') { this.menu.set(null); this.sel.set(new Set()); }
    else if (k.startsWith('arrow') && this.sel().size && this.edit) { e.preventDefault(); const dx = k === 'arrowleft' ? -8 : k === 'arrowright' ? 8 : 0, dy = k === 'arrowup' ? -8 : k === 'arrowdown' ? 8 : 0, s = this.sel(); this.change({ ...this.g(), nodes: this.g().nodes.map((n) => (s.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)) }, 'nudge'); }
  }

  // ── test, publish, versions ──
  ran = signal<Set<string>>(new Set());
  nm = (id: string) => { const n = this.g().nodes.find((x) => x.id === id); return n ? this.title(n) : ''; };
  pl = (id: string, port: string) => { const n = this.g().nodes.find((x) => x.id === id); return n ? this.ports(n).find((p) => p.id === port)?.label ?? '' : ''; };
  look_(id: string) { this.sel.set(this.set(id)); if (this.panel() === 'about') this.panel.set(''); this.reveal(id); }
  close() { this.panel.set(''); this.sel.set(new Set()); this.ran.set(new Set()); }
  async rename(v: string) { if (v.trim() && (await this.ui.run(this.api.patch('/r/flows/' + this.id(), { name: v.trim() }).then(() => true)))) this.flow.update((f) => ({ ...f, name: v.trim() })); }
  async publish(anyway = false) {
    this.busy.set(true); await this.save(); const r = await this.ui.run(this.api.post(`/flows/${this.id()}/publish`, { anyway })); this.busy.set(false); if (!r) return;
    if (r.problems?.length) { this.problems(r.problems); this.ui.say('Not published. ' + r.problems.length + (r.problems.length === 1 ? ' step needs' : ' steps need') + ' your attention.', 'error'); this.sel.set(this.set(r.problems[0].node)); return; }
    if (r.failed) { const l = r.tests.filter((t: Row) => !t['result'].ok); if (await this.ui.confirm(l.length === 1 ? 'One kept test goes another way now' : l.length + ' kept tests go another way now', l.slice(0, 5).map((t: Row) => t['name'] + '. ' + t['result'].why).join('\n'), 'Publish anyway')) this.publish(true); else this.panel.set('test'); return; }
    this.trouble.set(new Map()); this.dirty.set(false); this.flow.update((f) => ({ ...f, version: r.version })); this.ui.say('Live. New calls use version ' + r.version + '.');
  }
  async history() { this.versions.set((await this.ui.run(this.api.get(`/flows/${this.id()}/versions`))) ?? []); this.panel.set('old'); }
  restore(v: Row) { this.change(this.clean(v['graph'])); this.panel.set(''); setTimeout(() => this.fit()); this.ui.say('Version ' + v['version'] + ' is on the canvas. Publish to make it live.'); }

  // ── what callers did, and what belongs to the flow ──
  days = signal(0); flows = signal<Row | null>(null);
  private count_ = computed(() => { const m = new Map<string, number>(); for (const x of this.flows()?.['steps'] ?? []) { m.set(x.node + '|' + x.port, x.calls); m.set(x.node, (m.get(x.node) ?? 0) + x.calls); } return m; });
  went = (id: string, port: string) => this.count_().get(id + '|' + port) ?? 0; seen = (id: string) => this.count_().get(id) ?? 0; share = (id: string, port: string) => Math.round((this.went(id, port) / Math.max(1, this.seen(id))) * 100);
  heavy = (id: string, port: string) => { const most = Math.max(1, ...(this.flows()?.['steps'] ?? []).map((x: Row) => x['calls'])); return 1.6 + 7 * Math.sqrt(this.went(id, port) / most); };
  async paths(days: number) { if (!days) { this.days.set(0); return; } const r = await this.ui.run(this.api.get(`/flows/${this.id()}/traffic?days=${days}`)); if (r) { this.flows.set(r); this.days.set(days); } }
  async facts() { this.panel.set('about'); this.uses.set((await this.api.get(`/flows/${this.id()}/uses`).catch(() => [])) ?? []); }
  async describe(v: string) { const was = this.flow()?.['description'] ?? ''; v = v.trim(); this.flow.update((f) => ({ ...f, description: v })); if (!(await this.ui.run(this.api.patch('/r/flows/' + this.id(), { description: v }).then(() => true)))) this.flow.update((f) => ({ ...f, description: was })); }
  async twin() { const f = this.flow()!, r = await this.ui.run(this.api.post('/r/flows', { name: ('Copy of ' + f['name']).slice(0, 120), description: f['description'] ?? '', draft: this.g() }), 'This is the copy.'); if (r) { this.panel.set(''); this.router.navigate(['/flows', r.id]); } }
  async file() {
    const g = this.g(), names: Record<string, Map<any, string>> = { ...this.names() };
    for (const n of g.nodes) for (const o of [n.data, n.data['action'] ?? {}]) for (const [k, res] of Object.entries(REFS)) if (o[k] && !names[res]?.has(o[k])) { const l: Row[] = await this.api.get('/lookup/' + res + '?q=' + o[k]).catch(() => []); names[res] = new Map([...(names[res] ?? []), ...l.map((x): [any, string] => [x['id'], x['label']])]); }
    const f = this.flow()!, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(pack(f['name'], f['description'] ?? '', g, (r, id) => names[r]?.get(id) ?? ''), null, 1)], { type: 'application/json' })); a.download = f['name'].replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() + '.callflow.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
