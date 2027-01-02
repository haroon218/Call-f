import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, input, model, output, signal, viewChild } from '@angular/core';
import { Icon } from '../core/icons';
import { MoneyPipe, Row } from '../core/util';

export interface FNode { id: string; type: string; name: string; x: number; y: number; data: Row; }
export interface FEdge { from: string; port: string; to: string; }
export interface Graph { nodes: FNode[]; edges: FEdge[]; }
export interface Port { id: string; label: string; }
/** How a kind of step looks: its icon, its colour, its name, what it does. */
export interface Look { icon: string; tone: string; label: string; hint: string; }
export interface Item extends Look { type: string; }
/** A small number on a step. */
export interface Mark { text: string | number; tone: 'cnt' | 'live' | 'wait'; title: string; }

export const W = 224, HEAD = 52, SUM = 24, PORT = 25;
export const tall = (ports: Port[]) => HEAD + SUM + ports.length * PORT + 8;

/** Puts the steps in columns by their distance from the start. */
export function layout(g: Graph, ports: (n: FNode) => Port[]): Graph {
  const level = new Map<string, number>(), root = g.nodes.find((n) => n.type === 'start') ?? g.nodes[0];
  const walk = (id: string, l: number, seen: Set<string>) => { if (seen.has(id) || (level.get(id) ?? -1) >= l) return; level.set(id, l); seen.add(id); for (const e of g.edges.filter((x) => x.from === id)) walk(e.to, l + 1, seen); seen.delete(id); };
  if (root) walk(root.id, 0, new Set());
  const last = Math.max(0, ...level.values()); g.nodes.forEach((n) => level.has(n.id) || level.set(n.id, last + 1));
  const cols: FNode[][] = []; g.nodes.forEach((n) => (cols[level.get(n.id)!] ??= []).push(n));
  const order = new Map<string, number>(), at = new Map<string, { x: number; y: number }>(), byId = new Map(g.nodes.map((n) => [n.id, n]));
  cols.forEach((c, i) => {
    if (!c) return;
    const want = (n: FNode) => { const es = g.edges.filter((e) => e.to === n.id && order.has(e.from)); return es.length ? es.reduce((a, e) => a + order.get(e.from)! + ports(byId.get(e.from)!).findIndex((p) => p.id === e.port) / 10, 0) / es.length : 99; };
    c.sort((a, b) => want(a) - want(b)); c.forEach((n, k) => order.set(n.id, k));
    const total = c.reduce((a, n) => a + tall(ports(n)) + 34, -34); let y = 300 - total / 2;
    c.forEach((n) => { at.set(n.id, { x: 60 + i * (W + 84), y: Math.round(y) }); y += tall(ports(n)) + 34; });
  });
  return { nodes: g.nodes.map((n) => ({ ...n, ...at.get(n.id)! })), edges: g.edges };
}

/** Steps as boxes, and lines between them: the same canvas for call flows and workflows. It sits in the grid of its page, with the palette left of it. */
@Component({
  selector: 'sy-canvas', imports: [Icon, MoneyPipe], changeDetection: ChangeDetectionStrategy.OnPush, styleUrl: './canvas.css',
  template: `@if (edit() && !bare()) { <aside class="pal"><input class="in" type="search" placeholder="Find a step" aria-label="Find a step" #ps (input)="pq.set(ps.value)">
      @for (gr of groups(); track gr[0]) { <h3>{{ gr[0] }}</h3>@for (s of gr[1]; track s.type) { <button [class]="s.tone" [title]="s.hint" [attr.data-type]="s.type" (pointerdown)="grab($event, s)" (keydown.enter)="addAt(s.type)"><i><sy-icon [name]="s.icon" [size]="16" /></i>{{ s.label }}</button> } }</aside> }
    <section #cv class="canvas" [class.pan]="mode() === 'pan'" (pointerdown)="down($event)" (wheel)="wheel($event)" [style.background-position]="pan().x + 'px ' + pan().y + 'px'" [style.background-size]="24 * z() + 'px ' + 24 * z() + 'px'">
      <div class="world" [style.transform]="'translate(' + pan().x + 'px,' + pan().y + 'px) scale(' + z() + ')'">
        <svg class="wires" width="1" height="1">
          @for (l of wires(); track l.key) { <g [class.on]="sel().has(l.key)" [class.ran]="ran().has(l.key)" (pointerdown)="$event.stopPropagation(); choose(l.key, $event)"><path class="hit" [attr.d]="l.d" /><path class="w" [attr.d]="l.d" [style.stroke-width]="counting() ? heavy(l.e.from, l.e.port) : null" [class.dry]="counting() && !went()(l.e.from, l.e.port)" />@if (edit()) { <g class="cut" [attr.transform]="'translate(' + l.mx + ',' + l.my + ')'" (pointerdown)="$event.stopPropagation(); unlink(l.e)"><circle r="11" /><path d="M-4-4l8 8M4-4l-8 8" /></g> }</g> }
          @if (rope(); as r) { <path class="w rope" [attr.d]="r" /> }
        </svg>
        @for (n of g().nodes; track n.id) { @let k = look()(n.type);
          <article [class]="k.tone" [attr.data-node]="n.id" tabindex="0" [style.left.px]="n.x" [style.top.px]="n.y" [style.height.px]="tall(ports()(n))" [class.on]="sel().has(n.id)" [class.over]="target() === n.id" [class.ran]="ran().has(n.id)" [class.bad]="trouble().has(n.id)" [class.off]="unreached().has(n.id)" (pointerdown)="downNode($event, n)" (focus)="$event.target === $event.currentTarget && !sel().has(n.id) && sel.set(set(n.id))" [attr.aria-label]="title(n)">
            @if (n.type !== 'start') { <i class="inp"></i> }
            <div class="h"><i class="ic"><sy-icon [name]="k.icon" [size]="17" /></i><div><b class="cut">{{ title(n) }}</b>@if (n.name) { <small class="cut">{{ k.label }}</small> }</div>@if (trouble().get(n.id); as t) { <span class="warn" [title]="t"><sy-icon name="warn" [size]="16" /></span> } @else if (hints().get(n.id); as t) { <span class="hint" [title]="t"><sy-icon name="info" [size]="16" /></span> }@for (m of marks()(n); track m.tone) { <span [class]="m.tone + ' num'" [title]="m.title">{{ m.text }}</span> }</div>
            <p class="cut">@if (counting() && lost()(n.id); as q) { <span class="lost">{{ q }}</span> } @else { {{ sum()(n) || k.hint }} }</p>
            @for (p of ports()(n); track p.id) { <div class="p">@if (counting()) { <span class="pc num">{{ went()(n.id, p.id) ? (went()(n.id, p.id) | money) + ' · ' + share(n, p.id) + '%' : '' }}</span> }<span class="cut">{{ p.label }}</span><button class="port" [class.free]="!linked(n.id, p.id)" [attr.data-port]="p.id" (pointerdown)="downPort($event, n, p.id)" (keydown.enter)="$event.stopPropagation(); offer({ x: n.x + 310, y: n.y + 26, from: n.id, port: p.id })" [attr.aria-label]="'Connect ' + p.label" [disabled]="!edit()">@if (!linked(n.id, p.id) && edit()) { <sy-icon name="plus" [size]="11" /> }</button></div> }
          </article> }
        @if (menu(); as m) { <div class="add" [style.left.px]="m.x" [style.top.px]="m.y" (pointerdown)="$event.stopPropagation()"><input class="in" placeholder="Next step" aria-label="Next step" #aq autofocus (input)="mq.set(aq.value)" (keydown.enter)="hits()[0] && addFrom(hits()[0].type)" (keydown.escape)="menu.set(null)"><div>@for (s of hits(); track s.type) { <button [class]="s.tone" (click)="addFrom(s.type)"><i><sy-icon [name]="s.icon" [size]="15" /></i>{{ s.label }}</button> }</div></div> }
      </div>
      <ng-content />
      @if (ghost(); as h) { <div class="ghost" [style.left.px]="h.x" [style.top.px]="h.y">{{ h.label }}</div> }
      <div class="zoom" (pointerdown)="$event.stopPropagation()"><button class="icon" (click)="zoom(1 / 1.2)" aria-label="Zoom out"><sy-icon name="minus" [size]="16" /></button><button class="num" (click)="fit()" title="Show everything">{{ (z() * 100).toFixed(0) }}%</button><button class="icon" (click)="zoom(1.2)" aria-label="Zoom in"><sy-icon name="plus" [size]="16" /></button>@if (edit()) { <button class="btn small" (click)="tidy()">Arrange</button> }</div>
      @if (edit() && g().nodes.length === 1) { <p class="hello">{{ hello() }}</p> }
    </section>`,
})
export class Canvas {
  g = model.required<Graph>(); sel = model<Set<string>>(new Set()); edit = input(true); bare = input(false); hello = input('');
  /** Kinds of steps to choose from, in groups. */
  items = input.required<Item[]>(); group = input.required<(type: string) => string>(); look = input.required<(type: string) => Look>(); ports = input.required<(n: FNode) => Port[]>(); sum = input.required<(n: FNode) => string>(); blank = input.required<(type: string) => Row>();
  trouble = input<Map<string, string>>(new Map()); hints = input<Map<string, string>>(new Map()); ran = input<Set<string>>(new Set()); marks = input<(n: FNode) => Mark[]>(() => []);
  /** How many went each way, when the traffic is shown. */
  counting = input(false); went = input<(id: string, port: string) => number>(() => 0); seen = input<(id: string) => number>(() => 1); lost = input<(id: string) => string>(() => ''); most = input(1);
  /** After every change by a person. */
  edited = output<void>();
  /** A press on the canvas or a step, so that the page can close what is open. */
  touched = output<void>();

  cv = viewChild.required<ElementRef<HTMLElement>>('cv'); past: string[] = []; next: string[] = []; tick = signal(1); tall = tall;
  pan = signal({ x: 40, y: 40 }); z = signal(1); mode = signal(''); target = signal(''); rope = signal(''); menu = signal<{ x: number; y: number; from: string; port: string } | null>(null); ghost = signal<{ x: number; y: number; label: string } | null>(null); pq = signal(''); mq = signal('');
  set = (id: string) => new Set([id]); title = (n: FNode) => n.name || this.look()(n.type).label;
  cur = computed(() => (this.sel().size === 1 ? this.g().nodes.find((n) => this.sel().has(n.id)) : undefined));
  private like = (s: Item, q: string) => { const t = (s.label + ' ' + s.hint).toLowerCase(); return q.toLowerCase().split(/\s+/).every((w) => t.includes(w)); };
  groups = computed(() => { const m = new Map<string, Item[]>(); for (const s of this.items()) if (this.like(s, this.pq())) { const k = this.group()(s.type); m.set(k, [...(m.get(k) ?? []), s]); } return [...m]; }); hits = computed(() => this.items().filter((s) => this.like(s, this.mq())));
  linked = (id: string, p: string) => this.g().edges.some((e) => e.from === id && e.port === p);
  share = (n: FNode, port: string) => Math.round((this.went()(n.id, port) / Math.max(1, this.seen()(n.id))) * 100); heavy = (id: string, port: string) => 1.6 + 7 * Math.sqrt(this.went()(id, port) / Math.max(1, this.most()));
  unreached = computed(() => { const seen = new Set<string>(), go = (id: string) => { if (seen.has(id)) return; seen.add(id); this.g().edges.filter((e) => e.from === id).forEach((e) => go(e.to)); }; const s = this.g().nodes.find((n) => n.type === 'start'); if (s) go(s.id); return new Set(this.g().nodes.filter((n) => !seen.has(n.id)).map((n) => n.id)); });
  private out(n: FNode, port: string) { return { x: n.x + W, y: n.y + HEAD + SUM + PORT * (this.ports()(n).findIndex((p) => p.id === port) + 0.5) }; }
  private bend(x: number, y: number, X: number, Y: number) { const k = X > x + 30 ? Math.max(40, (X - x) / 2) : Math.min(220, 70 + Math.abs(X - x) / 3); return `M${x} ${y}C${x + k} ${y} ${X - k} ${Y} ${X} ${Y}`; }
  wires = computed(() => { const m = new Map(this.g().nodes.map((n) => [n.id, n])); return this.g().edges.flatMap((e) => { const a = m.get(e.from), b = m.get(e.to); if (!a || !b || !this.ports()(a).some((p) => p.id === e.port)) return []; const o = this.out(a, e.port), X = b.x, Y = b.y + HEAD / 2; return [{ e, key: e.from + '|' + e.port, d: this.bend(o.x, o.y, X - 3, Y), mx: (o.x + X) / 2, my: (o.y + Y) / 2 }]; }); });

  // ── changes ──
  private tag = ''; private tagAt = 0;
  /** Another graph from outside: nothing to undo any more. */
  reset(g: Graph, least = 0.62) { this.past = []; this.next = []; this.tag = ''; this.tick.update((t) => t + 1); this.g.set(g); setTimeout(() => this.fit(least)); }
  change(g: Graph, tag = '') {
    if (!this.edit()) return;
    if (!tag || tag !== this.tag || Date.now() - this.tagAt > 900) { this.past.push(JSON.stringify(this.g())); if (this.past.length > 100) this.past.shift(); }
    this.tag = tag; this.tagAt = Date.now(); this.next = []; this.apply(g);
  }
  private apply(g: Graph) { this.g.set(g); this.tick.update((t) => t + 1); this.edited.emit(); }
  undo() { const p = this.past.pop(); if (p) { this.next.push(JSON.stringify(this.g())); this.tag = ''; this.apply(JSON.parse(p)); } }
  redo() { const p = this.next.pop(); if (p) { this.past.push(JSON.stringify(this.g())); this.tag = ''; this.apply(JSON.parse(p)); } }
  put(id: string, d: Row) { this.change({ ...this.g(), nodes: this.g().nodes.map((x) => (x.id === id ? { ...x, data: { ...x.data, ...d } } : x)) }, id + Object.keys(d)[0]); }
  name(id: string, v: string) { this.change({ ...this.g(), nodes: this.g().nodes.map((x) => (x.id === id ? { ...x, name: v } : x)) }, id + 'name'); }
  private fresh(type: string, x: number, y: number): FNode { let i = 1; while (this.g().nodes.some((n) => n.id === type + i)) i++; return { id: type + i, type, name: '', x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8, data: structuredClone(this.blank()(type)) }; }
  private high = (n: FNode) => tall(this.ports()(n));
  addAt(type: string, x?: number, y?: number) { const r = this.cv().nativeElement.getBoundingClientRect(), p = this.world(r.left + r.width / 2, r.top + r.height / 2), n = this.fresh(type, x ?? p.x - W / 2, y ?? p.y - 40); if (x === undefined) for (let i = 0, o; i < 40 && (o = this.g().nodes.find((a) => Math.abs(a.x - n.x) < W + 24 && n.y < a.y + this.high(a) + 16 && a.y < n.y + this.high(n) + 16)); i++) n.x = Math.round((o.x + W + 84) / 8) * 8; this.change({ nodes: [...this.g().nodes, n], edges: this.g().edges }); this.sel.set(this.set(n.id)); this.touched.emit(); this.reveal(n.id); }
  addFrom(type: string) { const m = this.menu()!, n = this.fresh(type, m.x, m.y - HEAD / 2); this.menu.set(null); this.change({ nodes: [...this.g().nodes, n], edges: [...this.g().edges.filter((e) => e.from !== m.from || e.port !== m.port), { from: m.from, port: m.port, to: n.id }] }); this.sel.set(this.set(n.id)); this.touched.emit(); this.reveal(n.id); }
  /** Moves the canvas so that a step is not under the settings or outside the window. */
  reveal(id: string) { setTimeout(() => { const n = this.g().nodes.find((x) => x.id === id), r = this.cv().nativeElement.getBoundingClientRect(), z = this.z(); if (!n) return; this.pan.update((p) => { const x = n.x * z + p.x, y = n.y * z + p.y, w = (W + 24) * z, h = this.high(n) * z; return { x: p.x + (x < 20 ? 20 - x : Math.min(0, r.width - 20 - w - x)), y: p.y + (y < 20 ? 20 - y : Math.min(0, r.height - 70 - h - y)) }; }); }, 40); }
  link(from: string, port: string, to: string) { if (this.g().nodes.find((n) => n.id === to)?.type === 'start') return; this.change({ nodes: this.g().nodes, edges: [...this.g().edges.filter((e) => e.from !== from || e.port !== port), { from, port, to }] }); }
  unlink(e: FEdge) { this.change({ nodes: this.g().nodes, edges: this.g().edges.filter((x) => x !== e) }); }
  drop() { const s = this.sel(); if (!s.size || !this.edit()) return; const dead = new Set(this.g().nodes.filter((n) => s.has(n.id) && n.type !== 'start').map((n) => n.id)); this.change({ nodes: this.g().nodes.filter((n) => !dead.has(n.id)), edges: this.g().edges.filter((e) => !dead.has(e.from) && !dead.has(e.to) && !s.has(e.from + '|' + e.port)) }); this.sel.set(new Set()); }
  private clip: Graph | null = null;
  copy() { const s = this.sel(), nodes = this.g().nodes.filter((n) => s.has(n.id) && n.type !== 'start'); if (nodes.length) this.clip = structuredClone({ nodes, edges: this.g().edges.filter((e) => s.has(e.from) && s.has(e.to)) }); }
  paste() { const c = this.clip; if (!c || !this.edit()) return; const m = new Map<string, string>(), g = structuredClone(this.g()), add: FNode[] = []; for (const n of c.nodes) { let i = 1; while ([...g.nodes, ...add].some((x) => x.id === n.type + i)) i++; m.set(n.id, n.type + i); add.push({ ...structuredClone(n), id: n.type + i, x: n.x + 32, y: n.y + 32 }); } const edges = c.edges.map((e) => ({ ...e, from: m.get(e.from)!, to: m.get(e.to)! })); this.change({ nodes: [...g.nodes, ...add], edges: [...g.edges, ...edges] }); this.sel.set(new Set(m.values())); this.clip = { nodes: add, edges }; }
  tidy() { this.change(layout(this.g(), this.ports())); setTimeout(() => this.fit()); }

  // ── pointer ──
  world(x: number, y: number) { const r = this.cv().nativeElement.getBoundingClientRect(), p = this.pan(), z = this.z(); return { x: (x - r.left - p.x) / z, y: (y - r.top - p.y) / z }; }
  private track(move: (e: PointerEvent) => void, up: (e: PointerEvent) => void) { const stop = (e: PointerEvent) => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); up(e); }; addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop); }
  private nodeAt(e: PointerEvent) { return (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]') as HTMLElement)?.dataset['node'] ?? ''; }
  down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('.zoom,.add') || (e.target !== e.currentTarget && !(e.target as HTMLElement).matches('.world,.wires,.hello'))) return;
    this.menu.set(null); if (!e.shiftKey) this.sel.set(new Set()); this.touched.emit();
    const s = { x: e.clientX, y: e.clientY }, p = this.pan(); this.mode.set('pan'); this.track((m) => this.pan.set({ x: p.x + m.clientX - s.x, y: p.y + m.clientY - s.y }), () => this.mode.set(''));
  }
  choose(id: string, e: PointerEvent) { if (e.shiftKey) this.sel.update((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); else this.sel.set(this.set(id)); }
  downNode(e: PointerEvent, n: FNode) {
    e.stopPropagation(); if (e.button) return; this.menu.set(null); if (!this.sel().has(n.id) || e.shiftKey) this.choose(n.id, e); this.touched.emit(); if (!this.edit()) return;
    const s = { x: e.clientX, y: e.clientY }, ids = new Set(this.sel()), start = this.g(), at = new Map(start.nodes.map((x) => [x.id, { x: x.x, y: x.y }])); let moved = false;
    this.track((m) => { const dx = (m.clientX - s.x) / this.z(), dy = (m.clientY - s.y) / this.z(); if (!moved && Math.hypot(m.clientX - s.x, m.clientY - s.y) < 4) return; moved = true; this.g.set({ ...start, nodes: this.g().nodes.map((x) => (ids.has(x.id) ? { ...x, x: Math.round((at.get(x.id)!.x + dx) / 8) * 8, y: Math.round((at.get(x.id)!.y + dy) / 8) * 8 } : x)) }); }, () => { if (moved) { const end = this.g(); this.g.set(start); this.change(end); } });
  }
  downPort(e: PointerEvent, n: FNode, port: string) {
    e.stopPropagation(); e.preventDefault(); if (!this.edit()) return; const o = this.out(n, port); let moved = false; const s = { x: e.clientX, y: e.clientY }; this.menu.set(null);
    this.track((m) => { if (!moved && Math.hypot(m.clientX - s.x, m.clientY - s.y) < 5) return; moved = true; const w = this.world(m.clientX, m.clientY), t = this.nodeAt(m), tn = t && t !== n.id ? this.g().nodes.find((x) => x.id === t && x.type !== 'start') : undefined; this.target.set(tn?.id ?? ''); this.rope.set(tn ? this.bend(o.x, o.y, tn.x - 3, tn.y + HEAD / 2) : this.bend(o.x, o.y, w.x, w.y)); }, (u) => {
      const t = this.target(); this.target.set(''); this.rope.set('');
      if (t) this.link(n.id, port, t); else if (!moved) this.offer({ x: o.x + 84, y: o.y - 20, from: n.id, port }); else if (this.cv().nativeElement.contains(document.elementFromPoint(u.clientX, u.clientY)) && !this.nodeAt(u)) { const w = this.world(u.clientX, u.clientY); this.offer({ ...w, from: n.id, port }); } });
  }
  offer(m: { x: number; y: number; from: string; port: string }) {
    this.mq.set(''); this.menu.set(m); const r = this.cv().nativeElement.getBoundingClientRect(), z = this.z(); // move the canvas when the list would be outside
    this.pan.update((p) => ({ x: Math.max(20 - m.x * z, Math.min(p.x, r.width - 20 - (m.x + 236) * z)), y: Math.max(20 - m.y * z, Math.min(p.y, r.height - 20 - (m.y + 340) * z)) }));
    setTimeout(() => (this.cv().nativeElement.querySelector('.add input') as HTMLElement)?.focus({ preventScroll: true })); }
  grab(e: PointerEvent, s: Item) {
    if (e.button) return; e.preventDefault(); const c = this.cv().nativeElement, r = c.getBoundingClientRect(), b = { x: e.clientX, y: e.clientY }; let moved = false;
    this.track((m) => { if (!moved && Math.hypot(m.clientX - b.x, m.clientY - b.y) < 5) return; moved = true; this.ghost.set({ x: m.clientX - r.left, y: m.clientY - r.top, label: s.label }); }, (u) => { this.ghost.set(null); if (!moved) this.addAt(s.type); else if (u.clientX > r.left && u.clientX < r.right && u.clientY > r.top && u.clientY < r.bottom) { const w = this.world(u.clientX, u.clientY); this.addAt(s.type, w.x - 40, w.y - 24); } });
  }
  wheel(e: WheelEvent) { if ((e.target as HTMLElement).closest('.add')) return; e.preventDefault(); if (e.ctrlKey || e.metaKey) this.zoom(Math.exp(-e.deltaY / 300), e.clientX, e.clientY); else this.pan.update((p) => ({ x: p.x - (e.shiftKey ? e.deltaY : e.deltaX), y: p.y - (e.shiftKey ? 0 : e.deltaY) })); }
  zoom(f: number, cx?: number, cy?: number) { const r = this.cv().nativeElement.getBoundingClientRect(), x = (cx ?? r.left + r.width / 2) - r.left, y = (cy ?? r.top + r.height / 2) - r.top, z = Math.min(1.8, Math.max(0.25, this.z() * f)), k = z / this.z(); this.pan.update((p) => ({ x: x - (x - p.x) * k, y: y - (y - p.y) * k })); this.z.set(z); }
  fit(least = 0.25) { const ns = this.g().nodes; if (!ns.length) return; const r = this.cv().nativeElement.getBoundingClientRect(), x = Math.min(...ns.map((n) => n.x)), y = Math.min(...ns.map((n) => n.y)), w = Math.max(...ns.map((n) => n.x)) + W - x, h = Math.max(...ns.map((n) => n.y + this.high(n))) - y, z = Math.min(1, Math.max(least, Math.min((r.width - 70) / w, (r.height - 110) / h))); this.z.set(z); this.pan.set({ x: Math.max(30, (r.width - w * z) / 2) - x * z, y: Math.max(w * z > r.width ? 24 : -1e9, (r.height - 40 - h * z) / 2) - y * z }); }
  @HostListener('document:keydown', ['$event']) hot(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest?.('input,textarea,select,dialog')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (c && k === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); } else if (c && k === 'y') { e.preventDefault(); this.redo(); } else if (c && k === 'c') this.copy(); else if (c && k === 'v') this.paste(); else if (c && k === 'a') { e.preventDefault(); this.sel.set(new Set(this.g().nodes.map((n) => n.id))); }
    else if (k === 'delete' || k === 'backspace') this.drop(); else if (k === 'escape') { this.menu.set(null); this.sel.set(new Set()); }
    else if (k.startsWith('arrow') && this.sel().size && this.edit()) { e.preventDefault(); const dx = k === 'arrowleft' ? -8 : k === 'arrowright' ? 8 : 0, dy = k === 'arrowup' ? -8 : k === 'arrowdown' ? 8 : 0, s = this.sel(); this.change({ ...this.g(), nodes: this.g().nodes.map((n) => (s.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)) }, 'nudge'); }
  }
}
