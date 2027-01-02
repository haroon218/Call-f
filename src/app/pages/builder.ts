import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, numberAttribute, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, words } from '../core/util';
import { KIT } from '../kit';
import { Canvas, FNode, Graph, Item, Look, Mark } from '../kit/canvas';
import { download, fileName } from '../kit/canvasfile';
import { LOOK, REFS, START, Spec, pack, ports, summary } from './flowkit';
import { Known, Relink, StepForm } from './flowstep';
import { FlowTry } from './flowtry';

const VARS: Known[] = [['caller', 'Number of the caller', 'This call'], ['dialed', 'Number they called', 'This call'], ['last_key', 'Last key or answer', 'This call'], ['date', 'Date', 'This call'], ['time', 'Time', 'This call'], ['weekday', 'Day of the week', 'This call'], ['hour', 'Hour', 'This call'], ['channel', 'Phone or WhatsApp', 'This call'], ['wa_ref', 'Words after a WhatsApp link', 'This call'],
  ...['name', 'organization', 'city', 'address', 'email', 'stage', 'tags', 'score', 'owner', 'open_tickets', 'open_deals'].map((k): Known => [k, words(k), 'The contact'])];
const ORDER = ['order_number', 'order_status', 'order_total', 'order_currency', 'order_items', 'order_date', 'parcel_status', 'parcel_number', 'parcel_place', 'parcel_expected'], BUSY = ['queue_minutes', 'queue_waiting', 'queue_free'];

@Component({
  selector: 'sy-builder', imports: [...KIT, Canvas, StepForm, FlowTry], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <a class="icon" routerLink="/flows" aria-label="All call flows"><sy-icon name="left" /></a>
      <input class="title" aria-label="Name" [ngModel]="flow()?.['name']" (change)="rename($any($event.target).value)" [readonly]="!edit">
      @if (saving() === 'saving') { <span class="faint">Saving</span> } @else if (saving() === 'failed') { <span class="tag bad">Not saved</span> } @else if (dirty()) { <span class="tag ring">Changes not live yet</span> } @else if (flow()?.['version']) { <span class="tag free">Live, version {{ flow()!['version'] }}</span> }
      <span class="grow"></span>
      @if (edit) { <button class="icon" (click)="cv.undo()" [disabled]="!cv.past.length || !cv.tick()" title="Undo (Ctrl Z)" aria-label="Undo"><sy-icon name="undo" /></button><button class="icon" (click)="cv.redo()" [disabled]="!cv.next.length || !cv.tick()" title="Redo (Ctrl Y)" aria-label="Redo"><sy-icon name="redo" /></button> }
      <button class="btn small quiet" [attr.aria-pressed]="!!days()" [class.on]="!!days()" (click)="paths(days() ? 0 : 7)"><sy-icon name="chart" [size]="15" />Traffic</button>
      <button class="btn small quiet" (click)="history()">Versions</button><button class="icon" (click)="facts()" title="About this call flow" aria-label="About this call flow"><sy-icon name="dots" /></button>
      <button class="btn small" (click)="panel.set('test')"><sy-icon name="play" [size]="15" />Test</button>
      @if (edit) { <button class="btn small main" [disabled]="busy()" (click)="publish()">Publish</button> }
    </header>
    <sy-canvas #cv [(g)]="g" [(sel)]="sel" [edit]="edit" hello="Drag a step from the left, or press the plus on “Call arrives”." [items]="items" [group]="group" [look]="face" [ports]="ports" [sum]="sum()" [blank]="blank" [trouble]="trouble()" [hints]="hints()" [ran]="ran()" [marks]="marks()" [counting]="!!days()" [went]="went" [seen]="seen" [lost]="lost" [most]="most()" (edited)="edited()" (touched)="panel() === 'old' && panel.set('')">
      @if (days()) { <div class="traffic" (pointerdown)="$event.stopPropagation()"><b>Where callers went</b><select class="in" aria-label="Period" [ngModel]="days()" (ngModelChange)="paths(+$event)"><option [ngValue]="1">Last 24 hours</option><option [ngValue]="7">Last 7 days</option><option [ngValue]="30">Last 30 days</option><option [ngValue]="90">Last 90 days</option></select>@if (flows()?.['totals']; as t) { <span class="muted">{{ t.calls | money }} {{ t.calls === 1 ? 'call' : 'calls' }}, {{ t.reached | money }} spoke to somebody</span> }<button class="icon" (click)="paths(0)" aria-label="Close"><sy-icon name="x" [size]="15" /></button></div> }
    </sy-canvas>
    @if (panel() === 'test') { <sy-flow-try class="side" [id]="id()" [graph]="g()" [edit]="edit" [title]="nm" [port]="pl" (close)="close()" (show)="look_($event)" (ran)="ran.set($event)" (problems)="problems($event)" /> }
    @else if (panel() === 'old') { <aside class="side"><div class="sh"><h2>Versions</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>@for (v of versions(); track v['version']) { <div class="ver"><div class="grow"><b>Version {{ v['version'] }}</b><small>{{ v['created_at'] | when }}, {{ v['by'] }}</small></div>@if (edit) { <button class="btn small" (click)="restore(v)">Use this</button> }</div> } @empty { <p class="faint">Nothing published yet.</p> }</aside> }
    @else if (panel() === 'about') { <aside class="side"><div class="sh"><h2>About this call flow</h2><button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
      <label class="field"><span>What it is for</span><textarea class="in" rows="3" maxlength="500" [readonly]="!edit" [value]="flow()?.['description'] ?? ''" (change)="describe($any($event.target).value)"></textarea></label>
      <div><h3>Used by</h3>@for (u of uses(); track $index) { <a class="use" [routerLink]="u['link']"><small>{{ u['kind'] }}</small>{{ u['name'] }}</a> } @empty { <p class="faint">Nothing yet. Choose this flow for a number under Numbers.</p> }</div>
      @if (hints().size) { <div><h3>Worth a look</h3>@for (h of hints(); track h[0]) { <button class="use" (click)="look_(h[0])"><small>{{ nm(h[0]) || 'A step' }}</small>{{ h[1] }}</button> }</div> }
      <div class="stack" style="gap:8px">@if (edit) { <button class="btn" (click)="twin()"><sy-icon name="copy" [size]="15" />Make a copy</button> }<button class="btn" (click)="file()"><sy-icon name="download" [size]="15" />Save as a file</button><p class="help">The file works in another company too. Passwords in web requests and fixed codes are left out.</p></div></aside> }
    @else if (cur(); as n) { <aside class="side"><div class="sh"><h2>{{ spec(n.type)?.label }}</h2>@if (edit && n.type !== 'start') { <button class="icon" (click)="cv.copy(); cv.paste()" title="Duplicate" aria-label="Duplicate"><sy-icon name="copy" [size]="16" /></button><button class="icon" (click)="cv.drop()" title="Delete" aria-label="Delete"><sy-icon name="trash" [size]="16" /></button> }<button class="icon" (click)="close()" aria-label="Close"><sy-icon name="x" [size]="16" /></button></div>
      <p class="muted">{{ spec(n.type)?.hint }}</p>@if (trouble().get(n.id); as t) { <p class="note bad">{{ t }}</p> }
      @if (hints().get(n.id); as t) { <p class="note">{{ t }}</p> }
      <sy-step [node]="n" [spec]="spec(n.type)" [edit]="edit" [known]="known()" (edited)="cv.put(n.id, $event)" (name)="cv.name(n.id, $event)" (relink)="relinked($event)" (toCopy)="ui.copy($event)" /></aside> }
    <datalist id="vars">@for (v of known(); track v[0]) { <option [value]="v[0]">{{ v[1] }}</option> }</datalist>`,
  styleUrl: './builder.css',
})
export class Builder {
  private api = inject(Api); ui = inject(Ui); private router = inject(Router);
  id = input.required({ transform: numberAttribute }); edit = this.api.can('flows.edit'); cv = viewChild.required(Canvas);
  flow = signal<Row | null>(null); g = signal<Graph>({ nodes: [], edges: [] }); sel = signal<Set<string>>(new Set());
  saving = signal(''); dirty = signal(false); busy = signal(false); trouble = signal<Map<string, string>>(new Map()); panel = signal(''); versions = signal<Row[]>([]); hints = signal<Map<string, string>>(new Map()); uses = signal<Row[]>([]); private shared = signal<Row[]>([]);
  private names = signal<Record<string, Map<any, string>>>({}); callers = signal<Record<string, number>>({}); private where = new Map<number, string>();
  private specs = new Map<string, Spec>((this.api.schema()?.flow_nodes ?? []).map((s: any) => [s.type, s])); spec = (t: string) => this.specs.get(t);
  /** What the canvas asks about a step. */
  ports = (n: FNode) => ports(n, this.spec(n.type)); title = (n: FNode) => n.name || this.spec(n.type)?.label || n.type; sum = computed(() => { const names = this.names(); return (n: FNode) => summary(n, (r, id) => (id ? names[r]?.get(id) ?? '' : '')); });
  face = (t: string): Look => ({ icon: LOOK[t]?.[0] ?? 'flow', tone: LOOK[t]?.[1] ?? 'data', label: this.spec(t)?.label ?? t, hint: this.spec(t)?.hint ?? '' }); blank = (t: string): Row => START[t] ?? {}; group = (t: string) => this.spec(t)?.group ?? '';
  items: Item[] = [...this.specs.values()].filter((s) => s.type !== 'start' && !s.off).map((s) => ({ type: s.type, ...this.face(s.type) }));
  marks = computed(() => { const live = this.callers(), on = !!this.days(); return (n: FNode): Mark[] => [...(on && this.seen(n.id) ? [{ text: this.seen(n.id).toLocaleString(), tone: 'cnt' as const, title: 'Calls at this step' }] : []), ...(live[n.id] ? [{ text: live[n.id], tone: 'live' as const, title: 'Callers here right now' }] : [])]; });
  cur = computed(() => (this.sel().size === 1 ? this.g().nodes.find((n) => this.sel().has(n.id)) : undefined));
  known = computed<Known[]>(() => {
    const l: Known[] = [...VARS, ...this.api.own('contacts').map((f): Known => ['own_' + f.name.slice(7), f.label, 'The contact']), ...this.shared().map((v): Known => ['shared.' + v['name'], v['name'], 'Shared values'])], seen = new Set(l.map((x) => x[0])), add = (k: string, g: string, label = k) => { if (k && !seen.has(k)) { seen.add(k); l.push([k, label, g]); } };
    for (const n of this.g().nodes) { if (['input', 'set', 'listen'].includes(n.type)) add(n.data['var'], 'From this flow'); if (n.type === 'http') for (const x of n.data['save'] ?? []) add(x['var'], 'From this flow'); if (n.type === 'rating') add('rating', 'From this flow', 'Rating'); if (n.type === 'pay') add('pay_link', 'From this flow', 'Payment link'); if (n.type === 'find_order') for (const k of ORDER) add(k, 'The order', words(k)); if (n.type === 'load') for (const k of BUSY) add(k, 'The queue', words(k)); }
    return l;
  });

  constructor() {
    const live = inject(Live), ref = inject(DestroyRef);
    effect(() => { const id = this.id(); untracked(() => this.load(id)); });
    if (this.api.has('flow_values')) this.api.get('/r/flow_values?size=500').then((r: any) => this.shared.set(r.rows)).catch(() => 0);
    for (const r of ['queues', 'extensions', 'ring_groups', 'phone_agents', 'schedules', 'flows', 'audio_files', 'wa_templates', 'automations']) if (this.api.has(r)) this.api.get('/lookup/' + r).then((l: Row[]) => this.names.update((x) => ({ ...x, [r]: new Map(l.map((y) => [y['id'], y['label']])) }))).catch(() => 0);
    live.on('flow_step', (e) => { if (e.flow_id === this.id()) { this.where.set(e.call_id, e.node); this.count(); } }, ref);
    live.on('floor', (f) => { const on = new Set(f.calls.map((c: Row) => c['id'])); let ch = false; for (const k of this.where.keys()) if (!on.has(k)) { this.where.delete(k); ch = true; } if (ch) this.count(); }, ref);
    ref.onDestroy(() => { if (this.timer) { clearTimeout(this.timer); this.save(); } });
  }
  private count() { const c: Record<string, number> = {}; for (const n of this.where.values()) c[n] = (c[n] ?? 0) + 1; this.callers.set(c); }
  async load(id: number) {
    try { const f = await this.api.get('/r/flows/' + id); this.flow.set(f); this.dirty.set(!!f.version && !f.up_to_date); this.cv().reset(this.clean(f.draft)); this.check(); } catch (e) { this.ui.err(e); this.router.navigateByUrl('/flows'); }
  }
  private clean = (g: any): Graph => ({ nodes: (g.nodes ?? []).map((n: any) => ({ name: '', ...n, data: n.data ?? {} })), edges: g.edges ?? [] });

  // ── changes ──
  private timer: any;
  edited() { this.dirty.set(true); this.saving.set('saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 700); }
  async save() { clearTimeout(this.timer); this.timer = 0; const g = this.g(); try { await this.api.patch('/r/flows/' + this.id(), { draft: g }); if (!this.timer) this.saving.set(''); this.check(); } catch (e) { this.saving.set('failed'); this.ui.err(e); } }
  private async check() { const p = await this.api.post('/flows/check', this.g()).catch(() => null); if (p) { this.problems(p.problems ?? p); this.hints.set(this.byStep(p.hints ?? [])); } }
  private byStep(l: Row[]) { const m = new Map<string, string>(); for (const p of l) m.set(p['node'], [m.get(p['node']), p['message']].filter(Boolean).join(' ')); return m; }
  problems(l: Row[]) { this.trouble.set(this.byStep(l)); }
  /** Changes the rows that make the ports, and takes the connections along. */
  relinked({ data, was, now, moved }: Relink) {
    const n = this.cur()!, edges = this.g().edges.flatMap((e) => { if (e.from !== n.id) return [e]; let i = was.indexOf(e.port); if (i < 0) return [e]; if (moved >= 0 && i === moved) return []; if (moved >= 0 && i > moved) i--; return now[i] ? [{ ...e, port: now[i] }] : []; });
    this.cv().change({ nodes: this.g().nodes.map((x) => (x.id === n.id ? { ...x, data: { ...x.data, ...data } } : x)), edges }, n.id + 'ports');
  }

  // ── test, publish, versions ──
  ran = signal<Set<string>>(new Set());
  nm = (id: string) => { const n = this.g().nodes.find((x) => x.id === id); return n ? this.title(n) : ''; };
  pl = (id: string, port: string) => { const n = this.g().nodes.find((x) => x.id === id); return n ? this.ports(n).find((p) => p.id === port)?.label ?? '' : ''; };
  look_(id: string) { this.sel.set(new Set([id])); if (this.panel() === 'about') this.panel.set(''); this.cv().reveal(id); }
  close() { this.panel.set(''); this.sel.set(new Set()); this.ran.set(new Set()); }
  async rename(v: string) { if (v.trim() && (await this.ui.run(this.api.patch('/r/flows/' + this.id(), { name: v.trim() }).then(() => true)))) this.flow.update((f) => ({ ...f, name: v.trim() })); }
  async publish(anyway = false) {
    this.busy.set(true); await this.save(); const r = await this.ui.run(this.api.post(`/flows/${this.id()}/publish`, { anyway })); this.busy.set(false); if (!r) return;
    if (r.problems?.length) { this.problems(r.problems); this.ui.say('Not published. ' + r.problems.length + (r.problems.length === 1 ? ' step needs' : ' steps need') + ' your attention.', 'error'); this.sel.set(new Set([r.problems[0].node])); return; }
    if (r.failed) { const l = r.tests.filter((t: Row) => !t['result'].ok); if (await this.ui.confirm(l.length === 1 ? 'One kept test goes another way now' : l.length + ' kept tests go another way now', l.slice(0, 5).map((t: Row) => t['name'] + '. ' + t['result'].why).join('\n'), 'Publish anyway')) this.publish(true); else this.panel.set('test'); return; }
    this.trouble.set(new Map()); this.dirty.set(false); this.flow.update((f) => ({ ...f, version: r.version })); this.ui.say('Live. New calls use version ' + r.version + '.');
  }
  async history() { this.versions.set((await this.ui.run(this.api.get(`/flows/${this.id()}/versions`))) ?? []); this.panel.set('old'); }
  restore(v: Row) { this.cv().change(this.clean(v['graph'])); this.panel.set(''); setTimeout(() => this.cv().fit()); this.ui.say('Version ' + v['version'] + ' is on the canvas. Publish to make it live.'); }

  // ── what callers did, and what belongs to the flow ──
  days = signal(0); flows = signal<Row | null>(null);
  private count_ = computed(() => { const m = new Map<string, number>(); for (const x of this.flows()?.['steps'] ?? []) { m.set(x.node + '|' + x.port, x.calls); m.set(x.node, (m.get(x.node) ?? 0) + x.calls); } return m; });
  went = (id: string, port: string) => this.count_().get(id + '|' + port) ?? 0; seen = (id: string) => this.count_().get(id) ?? 0; share = (id: string, port: string) => Math.round((this.went(id, port) / Math.max(1, this.seen(id))) * 100);
  most = computed(() => Math.max(1, ...(this.flows()?.['steps'] ?? []).map((x: Row) => x['calls']))); lost = (id: string) => (this.went(id, '') ? this.went(id, '').toLocaleString() + ' hung up here' : '');
  async paths(days: number) { if (!days) { this.days.set(0); return; } const r = await this.ui.run(this.api.get(`/flows/${this.id()}/traffic?days=${days}`)); if (r) { this.flows.set(r); this.days.set(days); } }
  async facts() { this.panel.set('about'); this.uses.set((await this.api.get(`/flows/${this.id()}/uses`).catch(() => [])) ?? []); }
  async describe(v: string) { const was = this.flow()?.['description'] ?? ''; v = v.trim(); this.flow.update((f) => ({ ...f, description: v })); if (!(await this.ui.run(this.api.patch('/r/flows/' + this.id(), { description: v }).then(() => true)))) this.flow.update((f) => ({ ...f, description: was })); }
  async twin() { const f = this.flow()!, r = await this.ui.run(this.api.post('/r/flows', { name: ('Copy of ' + f['name']).slice(0, 120), description: f['description'] ?? '', draft: this.g() }), 'This is the copy.'); if (r) { this.panel.set(''); this.router.navigate(['/flows', r.id]); } }
  async file() {
    const g = this.g(), names: Record<string, Map<any, string>> = { ...this.names() };
    for (const n of g.nodes) for (const o of [n.data, n.data['action'] ?? {}]) for (const [k, res] of Object.entries(REFS)) if (o[k] && !names[res]?.has(o[k])) { const l: Row[] = await this.api.get('/lookup/' + res + '?q=' + o[k]).catch(() => []); names[res] = new Map([...(names[res] ?? []), ...l.map((x): [any, string] => [x['id'], x['label']])]); }
    const f = this.flow()!; download(fileName(f['name']) + '.callflow.json', pack(f['name'], f['description'] ?? '', g, (r, id) => names[r]?.get(id) ?? ''));
  }
}
