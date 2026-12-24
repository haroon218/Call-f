import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Graph, LOOK, Spec, W, arrange, height } from './flowkit';

const n = (id: string, type: string, name: string, data: Row = {}) => ({ id, type, name, data, x: 0, y: 0 });
const e = (from: string, port: string, to: string) => ({ from, port, to });
const MODELS: { name: string; hint: string; g: Graph }[] = [
  { name: 'Empty', hint: 'Start with nothing and draw it yourself.', g: { nodes: [n('start', 'start', '')], edges: [] } },
  { name: 'Reception', hint: 'Greeting, key menu, two teams and a mailbox.', g: { nodes: [n('start', 'start', ''), n('hours', 'hours', 'Open now?'), n('menu', 'menu', 'Main menu', { text: 'Welcome. For sales press 1. For support press 2.', tries: 2, timeout: 6, options: [{ key: '1', label: 'Sales' }, { key: '2', label: 'Support' }] }), n('q1', 'queue', 'Sales'), n('q2', 'queue', 'Support'), n('vm', 'voicemail', 'Take a message', { text: 'Please leave a message after the tone.' })], edges: [e('start', 'next', 'hours'), e('hours', 'open', 'menu'), e('hours', 'closed', 'vm'), e('menu', 'key:1', 'q1'), e('menu', 'key:2', 'q2'), e('menu', 'none', 'q1'), e('q1', 'timeout', 'vm'), e('q2', 'timeout', 'vm')] } },
  { name: 'Order status', hint: 'Asks for the order number, looks it up in your system and says it.', g: { nodes: [n('start', 'start', ''), n('ask', 'input', 'Order number', { text: 'Please enter your order number, then press the hash key.', var: 'order', max_digits: 10, tries: 2, timeout: 8 }), n('get', 'http', 'Ask the shop', { method: 'GET', url: 'https://shop.example.com/api/orders/{{order}}', headers: [], save: [{ var: 'status', path: 'status' }] }), n('tell', 'say', 'Say the status', { text: 'Your order is {{status}}.' }), n('q', 'queue', 'Support'), n('bye', 'hangup', 'Goodbye')], edges: [e('start', 'next', 'ask'), e('ask', 'ok', 'get'), e('ask', 'none', 'q'), e('get', 'ok', 'tell'), e('get', 'error', 'q'), e('tell', 'next', 'bye')] } },
];

@Component({
  selector: 'sy-flows', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Call flows</h1><p>Draw what happens when someone calls. Then point a number at the flow.</p></div>@if (edit) { <button class="btn main" (click)="fresh.set(true)"><sy-icon name="plus" [size]="16" />New call flow</button> }</div>
      <div class="cards">@for (f of rows(); track f['id']) { <a class="panel" [routerLink]="['/flows', f['id']]"><svg [attr.viewBox]="box(f['draft'])" preserveAspectRatio="xMidYMid meet" aria-hidden="true">@for (l of f['draft'].edges; track $index) { <path [attr.d]="line(f['draft'], l)" /> }@for (x of f['draft'].nodes; track x.id) { <rect [attr.x]="x.x" [attr.y]="x.y" [attr.width]="W" [attr.height]="h(x)" rx="22" [attr.class]="look[x.type]?.[1]" /> }</svg>
        <div class="b"><div class="row"><b class="cut grow">{{ f['name'] }}</b>@if (!f['version']) { <span class="tag">Draft</span> } @else if (!f['up_to_date']) { <span class="tag ring">Changes not live</span> } @else { <span class="tag free">Live, version {{ f['version'] }}</span> }</div><small>{{ f['description'] || f['draft'].nodes.length + ' steps' }}</small><small>{{ f['numbers'] ? f['numbers'] + (f['numbers'] === 1 ? ' number uses it' : ' numbers use it') : 'No number uses it yet' }}</small></div></a> }
        @empty { @if (rows()) { <div class="panel empty wide"><h3>No call flows yet</h3><p>A call flow greets callers, asks what they need and brings them to the right person.</p></div> } }</div></div>
    @if (fresh()) { <sy-drawer [mid]="true" [width]="620" title="New call flow" (close)="fresh.set(false)"><div class="stack"><label class="field"><span>Name</span><input class="in" [(ngModel)]="name" placeholder="For example Main line"></label><div class="ms">@for (m of models; track m.name) { <button [class.on]="pick() === m" (click)="pick.set(m)"><b>{{ m.name }}</b><small>{{ m.hint }}</small></button> }</div></div><ng-container foot><button class="btn main" [disabled]="!name.trim()" (click)="make()">Create</button></ng-container></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}.wide{grid-column:1/-1}a.panel{color:inherit;overflow:hidden;transition:border-color .12s}a.panel:hover{text-decoration:none;border-color:var(--accent)}svg{width:100%;height:170px;background:var(--sunk);padding:16px;display:block}path{fill:none;stroke:var(--ink-3);stroke-width:5}rect{fill:var(--away)}rect.start{fill:var(--accent)}rect.talk{fill:var(--s3)}rect.connect{fill:var(--s1)}rect.decide{fill:var(--s2)}rect.data{fill:var(--s4)}.b{padding:14px 16px;display:grid;gap:3px}b{font-size:15.500px;font-weight:620}small{color:var(--ink-2)}.ms{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.ms button{text-align:left;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);display:grid;gap:4px;align-content:start}.ms .on{outline:2px solid var(--accent)}@media(max-width:600px){.ms,.cards{grid-template-columns:1fr}}`,
})
export class Flows {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); edit = this.api.can('flows.edit'); W = W; look = LOOK; models = MODELS;
  rows = signal<Row[] | null>(null); fresh = signal(false); pick = signal(MODELS[1]); name = '';
  private specs = new Map<string, Spec>((this.api.schema()?.flow_nodes ?? []).map((s: any) => [s.type, s])); h = (x: any) => height({ data: {}, ...x }, this.specs.get(x.type));
  constructor() { this.api.get('/r/flows?size=200').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  box(g: Graph) { const xs = g.nodes.map((q) => q.x), ys = g.nodes.map((q) => q.y), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) + W - x, h = Math.max(...g.nodes.map((q) => q.y + this.h(q))) - y; return `${x - 10} ${y - 10} ${Math.max(w, 700) + 20} ${Math.max(h, 320) + 20}`; }
  line(g: Graph, l: Row) { const a = g.nodes.find((q) => q.id === l['from']), b = g.nodes.find((q) => q.id === l['to']); if (!a || !b) return ''; const x = a.x + W, y = a.y + this.h(a) / 2, X = b.x, Y = b.y + 26; return `M${x} ${y}C${x + 60} ${y} ${X - 60} ${Y} ${X} ${Y}`; }
  async make() { const g = arrange(structuredClone(this.pick().g), (t) => this.specs.get(t)); const r = await this.ui.run(this.api.post('/r/flows', { name: this.name.trim(), draft: g })); if (r) this.router.navigate(['/flows', r.id]); }
}
