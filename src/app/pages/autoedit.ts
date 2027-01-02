import { ChangeDetectionStrategy, Component, HostListener, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, day } from '../core/util';
import { KIT } from '../kit';
import { AUTO, AutoEd, AutoKit, START, STEP, eventName } from '../kit/autokit';
import { AutoStart } from '../kit/autostart';
import { AutoCanvas, cleanGraph, toGraph } from './autocanvas';
import { AutoLogSteps } from './autolog';
import { EXAMPLES } from './automations';
import { READY } from './autoready';

const OLD: Row = { eq: 'is', ne: 'not', contains: 'has', gt: 'gt', lt: 'lt', set: 'set', empty: 'empty' };

/** One automation: what starts it, when it goes on, and its steps with branches. */
@Component({
  selector: 'sy-auto-edit', imports: [...KIT, ...AUTO, AutoCanvas, AutoStart, AutoLogSteps], changeDetection: ChangeDetectionStrategy.Eager,
  template: `@if (ed?.a?.['graph']) { <sy-auto-canvas [page]="this_" /> } @else { <div class="page"><p style="margin-bottom:12px"><a routerLink="/automations">Automations</a></p>
    @if (ed; as e) { @let a = e.a;
      <div class="head"><div class="nm"><input class="in name" aria-label="Name of the automation" placeholder="Name of the automation" maxlength="120" [(ngModel)]="a['name']"><input class="in ab" aria-label="What it is for" placeholder="What it is for" [(ngModel)]="a['about']"></div><div class="row wrap"><label class="row on"><button type="button" class="sw" role="switch" [attr.aria-checked]="a['enabled']" aria-label="It is on" (click)="a['enabled'] = !a['enabled']"><i></i></button>{{ a['enabled'] ? 'On' : 'Off' }}</label><button class="btn" (click)="draw()"><sy-icon name="flow" [size]="15" />Open as a canvas</button><button class="btn" (click)="testing.set(true); res.set(null)"><sy-icon name="play" [size]="15" />Test</button><button class="btn main" [disabled]="busy()" (click)="save()">Save</button></div></div>
      <div class="cols"><div class="flow">
        <article class="card start"><header><span class="ic"><sy-icon [name]="start(a['event'])[2]" [size]="16" /></span><div class="grow"><small>Starts when</small><b>{{ start(a['event'])[0] }}</b></div><button class="btn small" (click)="picking.set(true)">Change</button></header><div class="body">
          <sy-auto-start [ed]="e" [web]="web()" (edited)="soon()" (moved)="row = null" (look)="look()" />
          @if (count(); as c) { <p class="faint">Next time {{ c['next_at'] | when }}@if (c['records'] !== undefined) {, for {{ c['records'] }} {{ c['records'] === 1 ? 'record' : 'records' }} as things are now}.</p> }
        </div></article><i class="line"></i>
        <article class="card"><header><span class="ic"><sy-icon name="filter" [size]="16" /></span><div class="grow"><small>Only if</small><b>{{ a['conditions'].length ? (a['match'] === 'any' ? 'One of these is true' : 'All of these are true') : 'Always' }}</b></div>@if (a['conditions'].length > 1) { <select class="in w" aria-label="How many" [(ngModel)]="a['match']"><option value="all">All are true</option><option value="any">One is true</option></select> }</header><div class="body"><sy-filters res="" [more]="e.conds()" [conds]="a['conditions']" (condsChange)="a['conditions'] = $event" />@if (e.entity) { <label class="row"><input type="checkbox" [(ngModel)]="a['once']"> Only once for each record</label> }</div></article>
        <sy-auto-steps [ed]="e" [list]="a['actions']" />
      </div><aside class="stack"><section class="panel pad stack"><h2>How it runs</h2><p class="muted">Steps are done one after the other. A step that waits keeps its place for days or months, also when the server restarts.</p><p class="muted">When you change the steps, runs that wait go on with the steps they started with.</p>@if (a['id']) { <dl><dt>Starts</dt><dd>{{ a['runs'] | money }}</dd><dt>Waiting</dt><dd>{{ a['waiting'] }}</dd><dt>Failed in 7 days</dt><dd>{{ a['failed'] }}</dd></dl>@if (a['last_error']) { <p class="note bad">{{ a['last_error'] }}</p> }<a class="btn" routerLink="/automation-log" [queryParams]="{ automation: a['id'] }"><sy-icon name="history" [size]="16" />See its log</a><button class="btn quiet danger" (click)="drop()"><sy-icon name="trash" [size]="16" />Delete</button> }</section></aside></div>
    } @else { <div class="skeleton" style="height:240px"></div> }</div> }
    @if (ed; as e) { @let a = e.a;
      @if (e.add(); as p) { <sy-auto-menu [kit]="e.kit" (close)="e.add.set(null)" (chosen)="insert(p, $event)" /> }
      @if (picking()) { <sy-auto-menu title="What starts it" [kit]="e.kit" [start]="true" (close)="picking.set(false)" (chosen)="begin($event)" /> }
      @if (testing()) { <sy-drawer title="Test without changing anything" [width]="560" (close)="testing.set(false)"><div class="stack"><p class="muted">Nothing is sent, changed or saved. You see what every step would do.</p>
          @if (e.entity) { @for (k of [e.entity]; track k) { <div class="field"><span class="label">With this {{ e.kinds.get(k)?.def?.one }}</span><sy-pick [ref]="k" label="Record" placeholder="Search" [(value)]="row" /></div> } } @else if (e.kinds.has('contacts')) { <div class="field"><span class="label">With this contact</span><sy-pick ref="contacts" label="Contact" placeholder="Search" [(value)]="person" /></div> }
          @if (waits(a['actions'])) { <label class="row"><input type="checkbox" [(ngModel)]="late"> As if nothing happens in time</label> }<button class="btn main" style="justify-self:start" [disabled]="busy() || (!!e.entity && !row)" (click)="test()">Run the test</button>
          @if (res(); as r) { <p [class]="'note ' + (r['starts'] ? '' : 'warn')">{{ r['starts'] ? 'It would start.' : 'It would not start: the conditions are not met. If they were:' }}</p><sy-auto-steps-log [log]="r['log']" /> }</div></sy-drawer> } }`,
  styles: `:host:has(> sy-auto-canvas){display:block;height:100%}.nm{flex:1;min-width:min(100%,320px);display:grid;gap:2px}.name{font-size:20px;font-weight:620;height:40px;border-color:transparent;background:transparent;margin-left:-10px}.ab{border-color:transparent;background:transparent;margin-left:-10px;color:var(--ink-2);height:30px}.name:hover,.ab:hover{border-color:var(--edge)}.on{gap:8px;font-weight:560}.cols{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:20px;align-items:start}.flow{max-width:860px;width:100%;margin:0 auto;display:grid}.line{width:2px;height:20px;background:var(--line);justify-self:center}.card{background:var(--surface);border:1px solid var(--line);border-radius:10px}.card header{display:flex;gap:12px;align-items:center;padding:11px 14px}.card header small{display:block;color:var(--ink-3);font-size:12.5px}.card b{font-weight:580}.ic{width:34px;height:34px;border-radius:8px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;flex:none}.start .ic{background:var(--accent);color:var(--accent-ink)}.body{display:grid;gap:13px;padding:14px 16px 16px;border-top:1px solid var(--line)}.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.w{width:auto}.n{width:80px}.t{width:116px}pre{background:var(--sunk);padding:10px;border-radius:8px;overflow:auto;max-height:240px;margin-top:8px}summary{cursor:pointer;font-weight:560}dl{display:grid;grid-template-columns:1fr auto;gap:5px}dt{color:var(--ink-2)}dd{font-weight:580;font-variant-numeric:tabular-nums}@media(max-width:1000px){.cols{grid-template-columns:minmax(0,1fr)}}@media(max-width:560px){.two{grid-template-columns:1fr}}`,
})
export class AutoEdit {
  private api = inject(Api); ui = inject(Ui); private router = inject(Router); id = input.required<string>(); from = input<string>(); entity = input<string>();
  this_ = this; /** Shown at once: a run on the canvas. */ run = input<string>(); canvas = input<string>(); ed_ = signal<AutoEd | null>(null); get ed() { return this.ed_(); } set ed(e: AutoEd | null) { this.ed_.set(e); } busy = signal(false); picking = signal(false); testing = signal(false); res = signal<Row | null>(null); web = signal<Row | null>(null); count = signal<Row | null>(null); row: number | null = null; person: number | null = null; late = false; saved = ''; private t: any; private asked = '';
  constructor() { effect(() => { this.id(); untracked(() => this.load()); }); }
  async load() {
    try {
      const kit: AutoKit = await this.api.get('/automations/kit'), old = this.id() !== 'new'; let a: Row;
      if (old) { const r = await this.api.get('/r/automations/' + this.id()); a = { ...r, trigger: r.trigger ?? {}, conditions: (r.conditions ?? []).map((c: Row) => (c['f'] ? c : { f: 'var:' + c['field'], o: OLD[c['op']] ?? 'is', v: c['value'] || undefined })), actions: r.actions ?? [], ...(r.graph ? { graph: cleanGraph(r.graph) } : {}) }; }
      else {
        const file = history.state?.['file'] as Row | undefined, x = EXAMPLES.find((y) => y['name'] === this.from()) ?? READY.find((y) => y['name'] === this.from()), { need, icon, uses, graph, ...rest } = x ?? ({} as Row), drawn = file ? file['graph'] : graph ? graph() : this.canvas() ? { nodes: [{ id: 'start', type: 'start', name: '', x: 80, y: 160, data: {} }], edges: [] } : null;
        a = structuredClone({ name: '', about: '', event: 'record.changed', entity: this.entity() ?? (kit.kinds.some((k) => k.key === 'contacts') ? 'contacts' : kit.kinds[0]?.key ?? ''), trigger: {}, match: 'all', conditions: [], actions: [], once: false, enabled: !drawn, ...rest, ...(file ?? {}), ...(drawn ? { graph: drawn } : {}) }); if (x && !drawn) a['about'] = '';
      }
      const fix = (l: Row[]) => { for (const s of l) if (s['type'] === 'if' || s['type'] === 'wait_for') { fix((s['then'] ??= [])); fix((s['else'] ??= [])); } }; fix(a['actions']);
      this.web.set(null); this.ed = new AutoEd(kit, a, () => this.web()?.['last'] ?? null); this.saved = this.text(); if (old && a['event'] === 'web') await this.look(); this.res.set(null); this.soon();
    } catch (e) { this.ui.err(e); this.router.navigateByUrl('/automations'); }
  }
  async look() { const w = await this.ui.run(this.api.get(`/automations/${this.id()}/web`)); if (w) this.web.set(w); }
  start = (e: string) => START[e] ?? [eventName(e), '', 'bolt', '']; 
  begin(e: string) { const a = this.ed!.a, was = this.ed!.entity; a['event'] = e; a['trigger'] = e === 'date' ? { days: 7, side: 'before', at: '09:00' } : e === 'schedule' ? { every: 'day', at: '09:00' } : {}; a['conditions'] = a['conditions'].filter((c: Row) => !c['f'].startsWith('var:') && (!c['f'].startsWith('record:') || this.ed!.entity === was)); if (e === 'schedule') a['entity'] = ''; else if (START[e] && e !== 'web' && !a['entity']) a['entity'] = this.ed!.kit.kinds[0]?.key ?? ''; this.picking.set(false); this.soon(); }
  insert(p: { list: Row[]; at: number }, type: string) { const s = this.ed!.fresh(type); p.list.splice(p.at, 0, s); this.ed!.open = s; this.ed!.add.set(null); setTimeout(() => document.querySelector('.card.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60); }
  waits = (l: Row[]): boolean => l.some((s) => s['type'] === 'wait_for' || this.waits(s['then'] ?? []) || this.waits(s['else'] ?? []));
  /** How many records a date or a schedule is about, a moment after the last change. */
  soon() { clearTimeout(this.t); const a = this.ed!.a; if (a['event'] !== 'date' && a['event'] !== 'schedule') return this.count.set(null); this.t = setTimeout(() => { if (a['event'] === 'date' && !a['trigger']['field']) return this.count.set(null); this.api.post('/automations/count', this.body()).then((c) => this.count.set(c), () => this.count.set(null)); }, 350); return; }
  @HostListener('change') changed() { if (this.ed && this.count()) { const s = JSON.stringify(this.ed.a['conditions']); if (s !== this.asked) { this.asked = s; this.soon(); } } }
  text = () => JSON.stringify(this.body()); unsaved = () => this.text() !== this.saved;
  /** The same steps as boxes with lines. */
  async draw() { if (!(await this.ui.confirm('Open as a canvas?', 'Your steps become boxes with lines. On a canvas there are more kinds of steps, for example questions with several answers. It stays a canvas once you save it.', 'Open'))) return; const a = this.ed!.a; this.ed = new AutoEd(this.ed!.kit, { ...a, graph: toGraph(this.body()['actions']) }, () => this.web()?.['last'] ?? null); }
  body(): Row { const a = this.ed!.a, clean = (l: Row[]): Row[] => l.map((s) => { const o: Row = {}; for (const [k, v] of Object.entries(s)) if (v !== null && v !== '' && v !== undefined && v !== false && !(Array.isArray(v) && !v.length && k !== 'then' && k !== 'else')) o[k] = k === 'then' || k === 'else' ? clean(v as Row[]) : k === 'send' || k === 'headers' || k === 'save' ? (v as Row[]).filter((x) => x['name']) : v; return o; }); return { name: a['name'], about: a['about'], event: a['event'], entity: this.ed!.entity, trigger: a['trigger'], match: a['match'], conditions: a['conditions'], actions: clean(a['actions']), once: !!a['once'], enabled: !!a['enabled'], ...(a['graph'] ? { graph: { nodes: a['graph'].nodes.map((n: Row) => ({ id: n['id'], type: n['type'], name: n['name'] ?? '', x: n['x'], y: n['y'], data: clean([n['data']])[0] })), edges: a['graph'].edges } } : {}) }; }
  async save(): Promise<boolean> {
    const b = this.body(), n = this.id(); if (!b['name']?.trim()) { this.ui.say('Give the automation a name.', 'error'); return false; } this.busy.set(true); const r = await this.ui.run(n === 'new' ? this.api.post('/r/automations', b) : this.api.patch('/r/automations/' + n, b), 'Saved.'); this.busy.set(false); if (!r) return false; this.saved = this.text();
    if (n === 'new') this.router.navigate(['/automations', r.id], { replaceUrl: true }); else { Object.assign(this.ed!.a, { runs: r.runs, waiting: r.waiting, failed: r.failed, last_error: r.last_error, version: r.version }); if (b['event'] === 'web') this.look(); } return true;
  }
  async test() { this.busy.set(true); const r = await this.ui.run(this.api.post('/automations/try', { ...this.body(), id: +this.id() || 0, row_id: this.row ?? 0, contact_id: this.person ?? 0, late: this.late, values: this.web()?.['last'] ?? undefined })); this.busy.set(false); if (r) this.res.set(r); }
  async drop() { const a = this.ed!.a; if (await this.ui.confirm(`Delete “${a['name']}”?`, 'It stops at once, also for records that wait. Its log goes too.', 'Delete')) if (await this.ui.run(this.api.del('/r/automations/' + a['id']).then(() => true), 'Deleted.')) this.router.navigateByUrl('/automations'); }
  /** Asked by the router before the page is left. */
  canLeave(): boolean | Promise<boolean> { return !this.ed || !this.unsaved() || this.busy() || this.ui.confirm('Leave without saving?', 'Your changes to this automation are lost.', 'Leave'); }
}
