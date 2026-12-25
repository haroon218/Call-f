import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Graph, LOOK, Spec, W, arrange, height, unpack } from './flowkit';
import { MODELS, Model, fill, usable } from './flowmodels';

@Component({
  selector: 'sy-flows', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Call flows</h1><p>Draw what happens when someone calls. Then point a number at the flow.</p></div>@if (edit) { <div class="row"><input #file type="file" accept=".json,application/json" class="sr" tabindex="-1" aria-label="Call flow file" (change)="read(file)"><button class="btn" (click)="file.click()"><sy-icon name="upload" [size]="16" />From a file</button><button class="btn main" (click)="open()"><sy-icon name="plus" [size]="16" />New call flow</button></div> }</div>
      <div class="cards">@for (f of rows(); track f['id']) { <a class="panel" [routerLink]="['/flows', f['id']]"><svg [attr.viewBox]="box(f['draft'])" preserveAspectRatio="xMidYMid meet" aria-hidden="true">@for (l of f['draft'].edges; track $index) { <path [attr.d]="line(f['draft'], l)" /> }@for (x of f['draft'].nodes; track x.id) { <rect [attr.x]="x.x" [attr.y]="x.y" [attr.width]="W" [attr.height]="h(x)" rx="22" [attr.class]="look[x.type]?.[1]" /> }</svg>
        <div class="b"><div class="row"><b class="cut grow">{{ f['name'] }}</b>@if (!f['version']) { <span class="tag">Draft</span> } @else if (!f['up_to_date']) { <span class="tag ring">Changes not live</span> } @else { <span class="tag free">Live, version {{ f['version'] }}</span> }</div><small>{{ f['description'] || f['draft'].nodes.length + ' steps' }}</small><small>{{ f['numbers'] ? f['numbers'] + (f['numbers'] === 1 ? ' number uses it' : ' numbers use it') : 'No number uses it yet' }}</small></div></a> }
        @empty { @if (rows()) { <div class="panel empty wide"><h3>No call flows yet</h3><p>A call flow greets callers, asks what they need and brings them to the right person.</p></div> } }</div></div>
    @if (fresh()) { <sy-drawer [mid]="true" [width]="pick() ? 560 : 1040" [title]="pick() ? pick()!.name : 'New call flow'" (close)="fresh.set(false)">
      @if (pick(); as m) { <form class="stack" id="nf" (submit)="$event.preventDefault(); make()"><svg class="big" [attr.viewBox]="box(drawn().get(m)!)" preserveAspectRatio="xMidYMid meet" aria-hidden="true">@for (l of drawn().get(m)!.edges; track $index) { <path [attr.d]="line(drawn().get(m)!, l)" /> }@for (x of drawn().get(m)!.nodes; track x.id) { <rect [attr.x]="x.x" [attr.y]="x.y" [attr.width]="W" [attr.height]="h(x)" rx="22" [attr.class]="look[x.type]?.[1]" /> }</svg><p class="muted">{{ m.hint }}</p>
        <label class="field"><span>Name</span><input class="in" name="name" [(ngModel)]="name" placeholder="For example Main line"></label>
        @for (a of m.ask; track a.key) { <div><span class="label">{{ a.label }}</span><sy-pick [ref]="a.res" [label]="a.label" placeholder="Choose, or do it later" [value]="chosen()[a.key] ?? null" (valueChange)="choose(a.key, $event)" /></div> }
        @if (m.ask.length) { <p class="help">You can change every step afterwards.</p> }</form> }
      @else { <div class="stack">@for (gr of groups(); track gr[0]) { <section><h3>{{ gr[0] }}</h3><div class="ms">@for (m of gr[1]; track m.name) { <button (click)="take(m)"><svg [attr.viewBox]="box(drawn().get(m)!)" preserveAspectRatio="xMidYMid meet" aria-hidden="true">@for (l of drawn().get(m)!.edges; track $index) { <path [attr.d]="line(drawn().get(m)!, l)" /> }@for (x of drawn().get(m)!.nodes; track x.id) { <rect [attr.x]="x.x" [attr.y]="x.y" [attr.width]="W" [attr.height]="h(x)" rx="22" [attr.class]="look[x.type]?.[1]" /> }</svg><b>{{ m.name }}</b><small>{{ m.hint }}</small></button> }</div></section> }</div> }
      <ng-container foot>@if (pick()) { <button class="btn" (click)="pick.set(null)">Other examples</button><button class="btn main" type="submit" form="nf" [disabled]="!name.trim()">Create</button> }</ng-container></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}.wide{grid-column:1/-1}a.panel{color:inherit;overflow:hidden;transition:border-color .12s}a.panel:hover{text-decoration:none;border-color:var(--accent)}svg{width:100%;height:170px;background:var(--sunk);padding:16px;display:block}path{fill:none;stroke:var(--ink-3);stroke-width:5}rect{fill:var(--away)}rect.start{fill:var(--accent)}rect.talk{fill:var(--s3)}rect.connect{fill:var(--s1)}rect.decide{fill:var(--s2)}rect.data{fill:var(--s4)}.b{padding:14px 16px;display:grid;gap:3px}b{font-size:15.500px;font-weight:620}small{color:var(--ink-2)}.ms{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}.ms button{text-align:left;padding:0 0 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);display:grid;gap:3px;align-content:start;overflow:hidden}.ms button:hover,.ms button:focus-visible{border-color:var(--accent)}.ms svg{height:104px;padding:12px;margin-bottom:8px}.ms b,.ms small{padding:0 14px}h3{font-size:14px;margin:4px 0 8px}svg.big{border-radius:12px;height:190px}@media(max-width:600px){.ms,.cards{grid-template-columns:1fr}}`,
})
export class Flows {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); edit = this.api.can('flows.edit'); W = W; look = LOOK;
  rows = signal<Row[] | null>(null); fresh = signal(false); pick = signal<Model | null>(null); chosen = signal<Row>({}); name = '';
  private specs = new Map<string, Spec>((this.api.schema()?.flow_nodes ?? []).map((s: any) => [s.type, s])); h = (x: any) => height({ data: {}, ...x }, this.specs.get(x.type));
  private models = MODELS.filter((m) => usable(m, (t) => this.specs.get(t), (r) => this.api.has(r)));
  groups = computed(() => { const m = new Map<string, Model[]>(); for (const x of this.models) m.set(x.group, [...(m.get(x.group) ?? []), x]); return [...m]; });
  drawn = computed(() => new Map(this.models.map((m) => [m, arrange(m.g, (t) => this.specs.get(t))])));
  constructor() { this.api.get('/r/flows?size=200').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  box(g: Graph) { const xs = g.nodes.map((q) => q.x), ys = g.nodes.map((q) => q.y), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) + W - x, h = Math.max(...g.nodes.map((q) => q.y + this.h(q))) - y; return `${x - 10} ${y - 10} ${Math.max(w, 700) + 20} ${Math.max(h, 320) + 20}`; }
  line(g: Graph, l: Row) { const a = g.nodes.find((q) => q.id === l['from']), b = g.nodes.find((q) => q.id === l['to']); if (!a || !b) return ''; const x = a.x + W, y = a.y + this.h(a) / 2, X = b.x, Y = b.y + 26; return `M${x} ${y}C${x + 60} ${y} ${X - 60} ${Y} ${X} ${Y}`; }
  open() { this.pick.set(null); this.fresh.set(true); }
  /** Chooses an example, and what the company has only one of or what has a fitting name. */
  async take(m: Model) {
    this.name = m.name === 'Empty' ? '' : m.name; this.chosen.set({}); this.pick.set(m);
    for (const a of m.ask) this.api.get('/lookup/' + a.res).then((l: Row[]) => { const x = l.length === 1 ? l[0] : (a.guess && l.find((y) => a.guess!.test(y['label']))) || (['queues', 'schedules', 'phone_agents'].includes(a.res) ? l[0] : undefined); if (x && this.pick() === m && !this.chosen()[a.key]) this.choose(a.key, x['id']); }).catch(() => 0);
  }
  choose(k: string, v: any) { this.chosen.update((c) => ({ ...c, [k]: v })); }
  private async add(name: string, about: string, g: Graph) { const r = await this.ui.run(this.api.post('/r/flows', { name, description: about, draft: g })); if (r) this.router.navigate(['/flows', r.id]); return r; }
  async make() { const m = this.pick(); if (m && this.name.trim()) await this.add(this.name.trim(), '', arrange(fill(m, this.chosen()), (t) => this.specs.get(t))); }
  async read(i: HTMLInputElement) {
    const f = i.files?.[0]; i.value = ''; if (!f) return;
    try {
      if (f.size > 2e6) throw new Error('This file is too large.');
      let j: any; try { j = JSON.parse(await f.text()); } catch { throw new Error('This file is not a call flow.'); }
      const x = await unpack(j, async (res, name) => (this.api.has(res) ? ((await this.api.get('/lookup/' + res + '?q=' + encodeURIComponent(name))) as Row[]).find((y) => y['label'].toLowerCase() === name.toLowerCase())?.['id'] : undefined));
      if (await this.add(x.name, x.about, x.g)) this.ui.say(x.open ? `Added. ${x.open} ${x.open === 1 ? 'setting has' : 'settings have'} to be chosen again. These steps are marked in red.` : 'Added. Look at it, then publish.');
    } catch (e) { this.ui.say((e as Error).message, 'error'); }
  }
}
