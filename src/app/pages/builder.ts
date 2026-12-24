import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, input, numberAttribute, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Col, KIT, OPS } from '../kit';
import { FEdge, FNode, Graph, HEAD, LOOK, PORT, START, SUM, Spec, W, arrange, height, ports, summary } from './flowkit';

const VARS = ['caller', 'dialed', 'name', 'email', 'stage', 'city', 'tags', 'last_key', 'channel', 'wa_ref'];

@Component({
  selector: 'sy-builder', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a class="icon" routerLink="/flows" aria-label="All call flows"><sy-icon name="left" /></a>
      <input class="title" aria-label="Name" [ngModel]="flow()?.['name']" (change)="rename($any($event.target).value)" [readonly]="!edit">
      @if (saving() === 'saving') { <span class="faint">Saving</span> } @else if (saving() === 'failed') { <span class="tag bad">Not saved</span> } @else if (dirty()) { <span class="tag ring">Changes not live yet</span> } @else if (flow()?.['version']) { <span class="tag free">Live, version {{ flow()!['version'] }}</span> }
      <span class="grow"></span>
      @if (edit) { <button class="icon" (click)="undo()" [disabled]="!past.length || !tick()" title="Undo (Ctrl Z)" aria-label="Undo"><sy-icon name="undo" /></button><button class="icon" (click)="redo()" [disabled]="!next.length || !tick()" title="Redo (Ctrl Y)" aria-label="Redo"><sy-icon name="redo" /></button> }
      <button class="btn small quiet" (click)="history()">Versions</button>
      <button class="btn small" [class.main]="false" (click)="test()"><sy-icon name="play" [size]="15" />Test</button>
      @if (edit) { <button class="btn small main" [disabled]="busy()" (click)="publish()">Publish</button> }
    </header>
    @if (edit) { <aside class="pal"><input class="in" type="search" placeholder="Find a step" aria-label="Find a step" #ps (input)="pq.set(ps.value)">
      @for (gr of groups(); track gr[0]) { <h3>{{ gr[0] }}</h3>@for (s of gr[1]; track s.type) { <button [class]="look[s.type][1]" [title]="s.hint" (pointerdown)="grab($event, s)" (keydown.enter)="addAt(s.type)"><i><sy-icon [name]="look[s.type][0]" [size]="16" /></i>{{ s.label }}</button> } }</aside> }
    <section #cv class="canvas" [class.pan]="mode() === 'pan'" (pointerdown)="down($event)" (wheel)="wheel($event)" [style.background-position]="pan().x + 'px ' + pan().y + 'px'" [style.background-size]="24 * z() + 'px ' + 24 * z() + 'px'">
      <div class="world" [style.transform]="'translate(' + pan().x + 'px,' + pan().y + 'px) scale(' + z() + ')'">
        <svg class="wires" width="1" height="1">
          @for (l of wires(); track l.key) { <g [class.on]="sel().has(l.key)" [class.ran]="ran().has(l.e.from + '|' + l.e.port)" (pointerdown)="$event.stopPropagation(); choose(l.key, $event)"><path class="hit" [attr.d]="l.d" /><path class="w" [attr.d]="l.d" />@if (edit) { <g class="cut" [attr.transform]="'translate(' + l.mx + ',' + l.my + ')'" (pointerdown)="$event.stopPropagation(); unlink(l.e)"><circle r="11" /><path d="M-4-4l8 8M4-4l-8 8" /></g> }</g> }
          @if (rope(); as r) { <path class="w rope" [attr.d]="r" /> }
        </svg>
        @for (n of g().nodes; track n.id) {
          <article [class]="look[n.type]?.[1]" [attr.data-node]="n.id" tabindex="0" [style.left.px]="n.x" [style.top.px]="n.y" [style.height.px]="tall(n)" [class.on]="sel().has(n.id)" [class.over]="target() === n.id" [class.ran]="ran().has(n.id)" [class.bad]="trouble().has(n.id)" [class.off]="unreached().has(n.id)" (pointerdown)="downNode($event, n)" (focus)="$event.target === $event.currentTarget && !sel().has(n.id) && sel.set(set(n.id))" [attr.aria-label]="title(n)">
            @if (n.type !== 'start') { <i class="inp"></i> }
            <div class="h"><i class="ic"><sy-icon [name]="look[n.type]?.[0] ?? 'flow'" [size]="17" /></i><div><b class="cut">{{ title(n) }}</b>@if (n.name) { <small class="cut">{{ spec(n.type)?.label }}</small> }</div>@if (trouble().get(n.id); as t) { <span class="warn" [title]="t"><sy-icon name="warn" [size]="16" /></span> }@if (callers()[n.id]; as c) { <span class="live num" title="Callers here right now">{{ c }}</span> }</div>
            <p class="cut">{{ sum(n) || spec(n.type)?.hint }}</p>
            @for (p of ports(n); track p.id) { <div class="p"><span class="cut">{{ p.label }}</span><button class="port" [class.free]="!linked(n.id, p.id)" [attr.data-port]="p.id" (pointerdown)="downPort($event, n, p.id)" (keydown.enter)="$event.stopPropagation(); menu.set({ x: n.x + 250, y: n.y, from: n.id, port: p.id })" [attr.aria-label]="'Connect ' + p.label" [disabled]="!edit">@if (!linked(n.id, p.id) && edit) { <sy-icon name="plus" [size]="11" /> }</button></div> }
          </article> }
        @if (menu(); as m) { <div class="add" [style.left.px]="m.x" [style.top.px]="m.y" (pointerdown)="$event.stopPropagation()"><input class="in" placeholder="Next step" aria-label="Next step" #aq autofocus (input)="mq.set(aq.value)" (keydown.enter)="hits()[0] && addFrom(hits()[0].type)" (keydown.escape)="menu.set(null)"><div>@for (s of hits(); track s.type) { <button [class]="look[s.type][1]" (click)="addFrom(s.type)"><i><sy-icon [name]="look[s.type][0]" [size]="15" /></i>{{ s.label }}</button> }</div></div> }
      </div>
      @if (ghost(); as h) { <div class="ghost" [style.left.px]="h.x" [style.top.px]="h.y">{{ h.label }}</div> }
      <div class="zoom" (pointerdown)="$event.stopPropagation()"><button class="icon" (click)="zoom(1 / 1.2)" aria-label="Zoom out"><sy-icon name="minus" [size]="16" /></button><button class="num" (click)="fit()" title="Show everything">{{ (z() * 100).toFixed(0) }}%</button><button class="icon" (click)="zoom(1.2)" aria-label="Zoom in"><sy-icon name="plus" [size]="16" /></button>@if (edit) { <button class="btn small" (click)="tidy()">Arrange</button> }</div>
      @if (edit && g().nodes.length === 1) { <p class="hello">Drag a step from the left, or press the plus on “Call arrives”.</p> }
    </section>
    @if (panel() === 'test') { <aside class="side sim"><div class="sh"><h2>Test call</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
      <div class="opts"><label><input type="checkbox" [checked]="so()" (change)="so.set(!so()); again()"> We are open</label><label><input type="checkbox" [checked]="sk()" (change)="sk.set(!sk()); again()"> Known caller</label><label><input type="checkbox" [checked]="sa()" (change)="sa.set(!sa()); again()"> Someone answers</label></div>
      <div class="chat" #chat>@for (s of steps(); track $index) { @if (s['kind'] === 'say') { <p class="say">{{ s['text'] }}</p> } @else if (s['kind'] === 'key') { <p class="key">{{ s['text'] === 'nothing' ? 'pressed nothing' : 'pressed ' + s['text'] }}</p> } @else if (nm(s['node'])) { <button class="stp" (click)="sel.set(set(s['node']))">{{ nm(s['node']) }}@if (s['port'] && s['port'] !== 'next') { <em>{{ pl(s) }}</em> }</button> } }@if (simErr()) { <p class="note bad">{{ simErr() }}</p> }@if (!waiting() && steps().length) { <p class="end">The call ends.</p> }</div>
      <div class="kp">@for (k of ['1','2','3','4','5','6','7','8','9','*','0','#']; track k) { <button [disabled]="!waiting()" (click)="press(k)">{{ k }}</button> }</div><div class="row"><input class="in num" placeholder="Several digits" aria-label="Several digits" #dg [disabled]="!waiting()" (keydown.enter)="dg.value && press(dg.value); dg.value = ''"><button class="btn small" [disabled]="!waiting()" (click)="press('timeout')" style="white-space:nowrap;min-width:max-content">Say nothing</button></div><button class="btn" (click)="keys = []; run()">Call again</button></aside> }
    @else if (panel() === 'old') { <aside class="side"><div class="sh"><h2>Versions</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>@for (v of versions(); track v['version']) { <div class="ver"><div class="grow"><b>Version {{ v['version'] }}</b><small>{{ v['created_at'] | when }}, {{ v['by'] }}</small></div>@if (edit) { <button class="btn small" (click)="restore(v)">Use this</button> }</div> } @empty { <p class="faint">Nothing published yet.</p> }</aside> }
    @else if (cur(); as n) { <aside class="side"><div class="sh"><h2>{{ spec(n.type)?.label }}</h2>@if (edit && n.type !== 'start') { <button class="icon" (click)="copy(); paste()" title="Duplicate" aria-label="Duplicate"><sy-icon name="copy" [size]="16" /></button><button class="icon" (click)="drop()" title="Delete" aria-label="Delete"><sy-icon name="trash" [size]="16" /></button> }<button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
      <p class="muted">{{ spec(n.type)?.hint }}</p>@if (trouble().get(n.id); as t) { <p class="note bad">{{ t }}</p> }
      <fieldset [disabled]="!edit" class="stack">
        @let d = n.data;
        @if (n.type !== 'start') { <label class="field"><span>Name on the canvas</span><input class="in" [ngModel]="n.name" (ngModelChange)="name(n, $event)" [placeholder]="spec(n.type)?.label ?? ''"></label> }
        @if (['say', 'menu', 'input', 'voicemail'].includes(n.type)) {
          <div class="seg"><button type="button" [class.on]="!rec()" (click)="rec.set(false); put({ audio_id: null })">Text</button><button type="button" [class.on]="rec()" (click)="rec.set(true)">Recording</button></div>
          @if (rec()) { <sy-pick ref="audio_files" placeholder="Choose a recording" label="Recording" [value]="d['audio_id']" (valueChange)="put({ audio_id: $event })" /><p class="help">Upload recordings under Phone system, Audio.</p> } @else { <label class="field"><span>What the caller hears</span><textarea class="in" rows="4" [ngModel]="d['text']" (ngModelChange)="put({ text: $event })"></textarea></label><div class="vars">@for (v of known(); track v) { <button type="button" (click)="insert('text', v)">{{ v }}</button> }</div><label class="field"><span>Language</span><select class="in" [ngModel]="d['lang'] || 'en'" (ngModelChange)="put({ lang: $event })">@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></label> } }
        @switch (n.type) {
          @case ('menu') { <div><span class="label">Keys</span><sy-rows [value]="d['options']" (valueChange)="options($event)" [cols]="keyCols" [blank]="{ key: freeKey(), label: '' }" addLabel="Add key" /></div><div class="pair"><label class="field"><span>Wait for a key (seconds)</span><input class="in" type="number" min="1" max="30" [ngModel]="d['timeout']" (ngModelChange)="put({ timeout: +$event })"></label><label class="field"><span>Play how often</span><input class="in" type="number" min="1" max="9" [ngModel]="d['tries']" (ngModelChange)="put({ tries: +$event })"></label></div> }
          @case ('input') { <label class="field"><span>Store as</span><input class="in mono" [ngModel]="d['var']" (ngModelChange)="put({ var: $event })"></label><div class="pair"><label class="field"><span>Most digits</span><input class="in" type="number" min="1" max="30" [ngModel]="d['max_digits']" (ngModelChange)="put({ max_digits: +$event })"></label><label class="field"><span>Play how often</span><input class="in" type="number" min="1" max="9" [ngModel]="d['tries']" (ngModelChange)="put({ tries: +$event })"></label></div> }
          @case ('voicemail') { <div><span class="label">Mailbox of</span><sy-pick ref="extensions" placeholder="Shared mailbox" label="Mailbox" [value]="d['extension_id']" (valueChange)="put({ extension_id: $event })" /></div> }
          @case ('queue') { <div><span class="label">Queue</span><sy-pick ref="queues" label="Queue" [value]="d['queue_id']" (valueChange)="put({ queue_id: $event })" /></div><label class="field"><span>Priority</span><input class="in" type="number" min="0" max="100" [ngModel]="d['priority']" (ngModelChange)="put({ priority: +$event })"></label><p class="help">Callers with a higher number are answered first.</p> }
          @case ('group') { <div><span class="label">Ring group</span><sy-pick ref="ring_groups" label="Ring group" [value]="d['group_id']" (valueChange)="put({ group_id: $event })" /></div> }
          @case ('extension') { <div><span class="label">Extension</span><sy-pick ref="extensions" label="Extension" [value]="d['extension_id']" (valueChange)="put({ extension_id: $event })" /></div> }
          @case ('ai') { <div><span class="label">Phone agent</span><sy-pick ref="phone_agents" label="Phone agent" [value]="d['agent_id']" (valueChange)="put({ agent_id: $event })" /></div><p class="help">When a path is not connected, the caller goes to the person set up for this agent.</p> }
          @case ('dial') { <label class="field"><span>Number</span><input class="in" [ngModel]="d['number']" (ngModelChange)="put({ number: $event })"></label><label class="field"><span>Show this number (empty: standard)</span><input class="in" [ngModel]="d['caller_id']" (ngModelChange)="put({ caller_id: $event })"></label> }
          @case ('hours') { <div><span class="label">Opening hours</span><sy-pick ref="schedules" label="Opening hours" [value]="d['schedule_id']" (valueChange)="put({ schedule_id: $event })" /></div><p class="help">Change the hours under Phone system, Opening hours.</p> }
          @case ('condition') { <label class="field"><span>If</span><input class="in mono" list="vars" [ngModel]="d['var']" (ngModelChange)="put({ var: $event })"></label><select class="in" aria-label="Comparison" [ngModel]="d['op'] || 'eq'" (ngModelChange)="put({ op: $event })">@for (o of ops; track o[0]) { <option [value]="o[0]">{{ o[1] }}</option> }</select>@if (!['set', 'empty'].includes(d['op'])) { <label class="field"><span>Value</span><input class="in" [ngModel]="d['value']" (ngModelChange)="put({ value: $event })"></label> } }
          @case ('switch') { <label class="field"><span>Look at</span><input class="in mono" list="vars" [ngModel]="d['var']" (ngModelChange)="put({ var: $event })"></label><div><span class="label">A path for each value</span><sy-rows [value]="caseRows()" (valueChange)="cases($event)" [cols]="[{ key: 'v', label: 'Value' }]" addLabel="Add value" /></div> }
          @case ('split') { <label class="field"><span>First path gets {{ d['percent'] }}% of calls</span><input type="range" min="0" max="100" [ngModel]="d['percent']" (ngModelChange)="put({ percent: +$event })"></label> }
          @case ('goto') { <div><span class="label">Call flow</span><sy-pick ref="flows" label="Call flow" [value]="d['flow_id']" (valueChange)="put({ flow_id: $event })" /></div> }
          @case ('contact') { <label class="row"><input type="checkbox" [checked]="d['create']" (change)="put({ create: !d['create'] })"> Add new callers to the contacts</label><p class="help">Later steps can use name, email, stage, city and tags.</p> }
          @case ('set') { <label class="field"><span>Name</span><input class="in mono" [ngModel]="d['var']" (ngModelChange)="put({ var: $event })"></label><label class="field"><span>Value</span><input class="in" [ngModel]="d['value']" (ngModelChange)="put({ value: $event })"></label> }
          @case ('http') { <div class="pair m"><label class="field"><span>Method</span><select class="in" [ngModel]="d['method']" (ngModelChange)="put({ method: $event })"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option></select></label><label class="field"><span>Address</span><input class="in" [ngModel]="d['url']" (ngModelChange)="put({ url: $event })" placeholder="https://"></label></div><div><span class="label">Headers</span><sy-rows [value]="d['headers']" (valueChange)="put({ headers: $event })" [cols]="[{ key: 'Name', label: 'Name' }, { key: 'Value', label: 'Value' }]" addLabel="Add header" /></div>@if (d['method'] !== 'GET') { <label class="field"><span>Body</span><textarea class="in mono" rows="5" [ngModel]="d['body']" (ngModelChange)="put({ body: $event })"></textarea></label><div><label class="label" for="tk">Category</label><sy-pick ref="ticket_kinds" [id]="'tk'" placeholder="The rules decide" [value]="d['ticket_kind_id'] || null" (valueChange)="put({ ticket_kind_id: $event ?? 0 })" /></div> }<div><span class="label">Keep from the answer</span><sy-rows [value]="d['save']" (valueChange)="put({ save: $event })" [cols]="[{ key: 'var', label: 'Store as' }, { key: 'path', label: 'Path, such as order.status' }]" addLabel="Add value" /></div> }
          @case ('tag') { <label class="field"><span>Tag</span><input class="in" [ngModel]="d['tag']" (ngModelChange)="put({ tag: $event })"></label> }
          @case ('ticket') { <label class="field"><span>Subject</span><input class="in" [ngModel]="d['subject']" (ngModelChange)="put({ subject: $event })"></label><label class="field"><span>Details</span><textarea class="in" rows="4" [ngModel]="d['body']" (ngModelChange)="put({ body: $event })"></textarea></label> }
          @case ('whatsapp') { <div><span class="label">Template</span><sy-pick ref="wa_templates" label="Template" [value]="d['template_id']" (valueChange)="put({ template_id: $event })" /></div><div><span class="label">Values, in order</span><sy-words [value]="d['vars']" (valueChange)="put({ vars: $event })" /></div> }
          @case ('order') { <select class="in" aria-label="Result" [ngModel]="d['status']" (ngModelChange)="put({ status: $event })">@for (s of ['confirmed', 'cancelled', 'change_requested', 'agent']; track s) { <option [value]="s">{{ s | words }}</option> }</select> }
          @case ('wait') { <label class="field"><span>Seconds</span><input class="in" type="number" min="1" max="120" [ngModel]="d['seconds']" (ngModelChange)="put({ seconds: +$event })"></label> }
        }
        @if (n.type === 'dial' || n.type === 'set' || n.type === 'http' || n.type === 'ticket' || n.type === 'condition') { <p class="help">Use values from earlier steps in double curly brackets: {{ known().join(', ') }}</p> }
      </fieldset></aside> }
    <datalist id="vars">@for (v of known(); track v) { <option [value]="v"></option> }</datalist>`,
  styleUrl: './builder.css',
})
export class Builder {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router);
  id = input.required({ transform: numberAttribute }); edit = this.api.can('flows.edit'); look = LOOK; ops = OPS;
  langs = [['en', 'English'], ['ur', 'Urdu'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['bn', 'Bengali'], ['fa', 'Persian'], ['es', 'Spanish'], ['pt', 'Portuguese'], ['fr', 'French'], ['de', 'German'], ['tr', 'Turkish'], ['id', 'Indonesian']];
  keyCols: Col[] = [{ key: 'key', label: 'Key', kind: 'enum', width: '64px', options: '1234567890*#'.split('').map((k) => [k, k]) }, { key: 'label', label: 'Meaning' }];
  cv = viewChild.required<ElementRef<HTMLElement>>('cv'); chat = viewChild<ElementRef<HTMLElement>>('chat');
  flow = signal<Row | null>(null); g = signal<Graph>({ nodes: [], edges: [] }); past: string[] = []; next: string[] = []; tick = signal(1);
  pan = signal({ x: 40, y: 40 }); z = signal(1); sel = signal<Set<string>>(new Set()); mode = signal(''); target = signal(''); rope = signal(''); menu = signal<{ x: number; y: number; from: string; port: string } | null>(null); ghost = signal<{ x: number; y: number; label: string } | null>(null);
  pq = signal(''); mq = signal(''); rec = signal(false); saving = signal(''); dirty = signal(false); busy = signal(false); trouble = signal<Map<string, string>>(new Map()); panel = signal(''); versions = signal<Row[]>([]);
  private names = signal<Record<string, Map<any, string>>>({}); callers = signal<Record<string, number>>({}); private where = new Map<number, string>();
  private specs = new Map<string, Spec>((this.api.schema()?.flow_nodes ?? []).map((s: any) => [s.type, s])); spec = (t: string) => this.specs.get(t);
  ports = (n: FNode) => ports(n, this.spec(n.type)); tall = (n: FNode) => height(n, this.spec(n.type)); title = (n: FNode) => n.name || this.spec(n.type)?.label || n.type; sum = (n: FNode) => summary(n, (r, id) => (id ? this.names()[r]?.get(id) ?? '' : ''));
  set = (id: string) => new Set([id]);
  cur = computed(() => (this.sel().size === 1 ? this.g().nodes.find((n) => this.sel().has(n.id)) : undefined));
  groups = computed(() => { const m = new Map<string, Spec[]>(); for (const s of this.specs.values()) if (s.type !== 'start' && (s.label + s.hint).toLowerCase().includes(this.pq().toLowerCase())) m.set(s.group, [...(m.get(s.group) ?? []), s]); return [...m]; });
  hits = computed(() => [...this.specs.values()].filter((s) => s.type !== 'start' && (s.label + ' ' + s.hint).toLowerCase().includes(this.mq().toLowerCase())));
  linked = (id: string, p: string) => this.g().edges.some((e) => e.from === id && e.port === p);
  known = computed(() => [...new Set([...VARS, ...this.g().nodes.flatMap((n) => [...(n.type === 'input' || n.type === 'set' ? [n.data['var']] : []), ...(n.type === 'http' ? (n.data['save'] ?? []).map((s: Row) => s['var']) : [])]).filter(Boolean)])]);
  unreached = computed(() => { const seen = new Set<string>(), go = (id: string) => { if (seen.has(id)) return; seen.add(id); this.g().edges.filter((e) => e.from === id).forEach((e) => go(e.to)); }; const s = this.g().nodes.find((n) => n.type === 'start'); if (s) go(s.id); return new Set(this.g().nodes.filter((n) => !seen.has(n.id)).map((n) => n.id)); });
  private out(n: FNode, port: string) { return { x: n.x + W, y: n.y + HEAD + SUM + PORT * (this.ports(n).findIndex((p) => p.id === port) + 0.5) }; }
  private bend(x: number, y: number, X: number, Y: number) { const k = X > x + 30 ? Math.max(40, (X - x) / 2) : Math.min(220, 70 + Math.abs(X - x) / 3); return `M${x} ${y}C${x + k} ${y} ${X - k} ${Y} ${X} ${Y}`; }
  wires = computed(() => { const m = new Map(this.g().nodes.map((n) => [n.id, n])); return this.g().edges.flatMap((e) => { const a = m.get(e.from), b = m.get(e.to); if (!a || !b || !this.ports(a).some((p) => p.id === e.port)) return []; const o = this.out(a, e.port), X = b.x, Y = b.y + HEAD / 2; return [{ e, key: e.from + '|' + e.port, d: this.bend(o.x, o.y, X - 3, Y), mx: (o.x + X) / 2, my: (o.y + Y) / 2 }]; }); });

  constructor() {
    const live = inject(Live), ref = inject(DestroyRef);
    effect(() => { const id = this.id(); untracked(() => this.load(id)); });
    effect(() => { const n = this.cur(); untracked(() => this.rec.set(!!n?.data['audio_id'])); });
    for (const r of ['queues', 'extensions', 'schedules', 'flows', 'audio_files', 'wa_templates']) if (this.api.has(r)) this.api.get('/lookup/' + r).then((l: Row[]) => this.names.update((x) => ({ ...x, [r]: new Map(l.map((y) => [y['id'], y['label']])) }))).catch(() => 0);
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
  private async check() { const p = await this.api.post('/flows/check', this.g()).catch(() => null); if (p) this.problems(p.problems ?? p); }
  private problems(l: Row[]) { const m = new Map<string, string>(); for (const p of l) m.set(p['node'], [m.get(p['node']), p['message']].filter(Boolean).join(' ')); this.trouble.set(m); }
  undo() { const p = this.past.pop(); if (p) { this.next.push(JSON.stringify(this.g())); this.tag = ''; this.apply(JSON.parse(p)); } }
  redo() { const p = this.next.pop(); if (p) { this.past.push(JSON.stringify(this.g())); this.tag = ''; this.apply(JSON.parse(p)); } }
  put(d: Row) { const n = this.cur()!; this.change({ ...this.g(), nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, data: { ...x.data, ...d } } : x)) }, n.id + Object.keys(d)[0]); }
  insert(k: string, v: string) { this.put({ [k]: ((this.cur()!.data[k] ?? '') + ' {{' + v + '}}').trimStart() }); }
  name(n: FNode, v: string) { this.change({ ...this.g(), nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, name: v } : x)) }, n.id + 'name'); }
  freeKey = () => '1234567890*#'.split('').find((k) => !(this.cur()?.data['options'] ?? []).some((o: Row) => o['key'] === k)) ?? '1';
  /** Changes the rows that make the ports, and takes the connections along. */
  private relink(data: Row, was: string[], now: string[], moved: number) {
    const n = this.cur()!, edges = this.g().edges.flatMap((e) => { if (e.from !== n.id) return [e]; let i = was.indexOf(e.port); if (i < 0) return [e]; if (moved >= 0 && i === moved) return []; if (moved >= 0 && i > moved) i--; return now[i] ? [{ ...e, port: now[i] }] : []; });
    this.change({ nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, data: { ...x.data, ...data } } : x)), edges }, n.id + 'ports');
  }
  private gone = (a: any[], b: any[]) => (b.length < a.length ? a.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(b[i])) : -1);
  options(o: Row[]) { const a = this.cur()!.data['options'] ?? []; this.relink({ options: o }, a.map((x: Row) => 'key:' + x['key']), o.map((x) => 'key:' + x['key']), this.gone(a, o)); }
  caseRows = computed(() => (this.cur()?.data['cases'] ?? []).map((v: string) => ({ v })));
  cases(r: Row[]) { const a: string[] = this.cur()!.data['cases'] ?? [], b = r.map((x) => x['v'] ?? ''); this.relink({ cases: b }, a.map((x) => 'is:' + x), b.map((x) => 'is:' + x), this.gone(a, b)); }
  private fresh(type: string, x: number, y: number): FNode { let i = 1; while (this.g().nodes.some((n) => n.id === type + i)) i++; return { id: type + i, type, name: '', x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8, data: structuredClone(START[type] ?? {}) }; }
  addAt(type: string, x?: number, y?: number) { const r = this.cv().nativeElement.getBoundingClientRect(), p = this.world(r.left + r.width / 2, r.top + r.height / 2), n = this.fresh(type, x ?? p.x - W / 2, y ?? p.y - 40); this.change({ nodes: [...this.g().nodes, n], edges: this.g().edges }); this.sel.set(this.set(n.id)); this.panel.set(''); this.reveal(n.id); }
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
  keys: string[] = []; so = signal(true); sk = signal(true); sa = signal(true); steps = signal<Row[]>([]); waiting = signal(false); simErr = signal('');
  ran = computed(() => { const s = new Set<string>(); if (this.panel() === 'test') for (const x of this.steps()) if (x['kind'] === 'step') { s.add(x['node']); s.add(x['node'] + '|' + x['port']); } return s; });
  nm = (id: string) => { const n = this.g().nodes.find((x) => x.id === id); return n ? this.title(n) : ''; };
  pl = (s: Row) => { const n = this.g().nodes.find((x) => x.id === s['node']); return n ? this.ports(n).find((p) => p.id === s['port'])?.label ?? '' : ''; };
  test() { this.panel.set('test'); this.keys = []; this.run(); } again() { this.keys = []; this.run(); } press(k: string) { this.keys.push(k); this.run(); }
  close() { this.panel.set(''); this.sel.set(new Set()); }
  async run() { const r = await this.api.post('/flows/simulate', { graph: this.g(), keys: this.keys, open: this.so(), known: this.sk(), result: this.sa() ? '' : 'fail', vars: {} }).catch(this.ui.err); if (!r) return; this.simErr.set(r.error || (r.problems?.length ? 'Finish the steps marked in red first.' : '')); if (r.problems?.length) this.problems(r.problems); this.steps.set(r.steps ?? []); this.waiting.set(!!r.waiting); setTimeout(() => { const c = this.chat()?.nativeElement; if (c) c.scrollTop = c.scrollHeight; }); }
  async rename(v: string) { if (v.trim() && (await this.ui.run(this.api.patch('/r/flows/' + this.id(), { name: v.trim() }).then(() => true)))) this.flow.update((f) => ({ ...f, name: v.trim() })); }
  async publish() { this.busy.set(true); await this.save(); const r = await this.ui.run(this.api.post(`/flows/${this.id()}/publish`)); this.busy.set(false); if (!r) return; if (r.problems?.length) { this.problems(r.problems); this.ui.say('Not published. ' + r.problems.length + (r.problems.length === 1 ? ' step needs' : ' steps need') + ' your attention.', 'error'); this.sel.set(this.set(r.problems[0].node)); } else { this.trouble.set(new Map()); this.dirty.set(false); this.flow.update((f) => ({ ...f, version: r.version })); this.ui.say('Live. New calls use version ' + r.version + '.'); } }
  async history() { this.versions.set((await this.ui.run(this.api.get(`/flows/${this.id()}/versions`))) ?? []); this.panel.set('old'); }
  restore(v: Row) { this.change(this.clean(v['graph'])); this.panel.set(''); setTimeout(() => this.fit()); this.ui.say('Version ' + v['version'] + ' is on the canvas. Publish to make it live.'); }
}
