import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** What is still to do in a new company. The server looks by itself what is done. */
export const startSum = (l: Row[]) => { const must = l.filter((x) => x['must']); return { all: l.length, done: l.filter((x) => x['done']).length, must: must.length, mustDone: must.filter((x) => x['done']).length, next: must.find((x) => !x['done']) ?? l.find((x) => !x['done']) }; };

@Component({
  selector: 'sy-start', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Getting started</h1><p>What your company needs, in the right order. Finished steps tick themselves off.</p></div>@if (d(); as d) { <button class="btn" (click)="hide()">{{ d['off'] ? 'Show it in the menu again' : 'I do not need this page' }}</button> }</div>
    @if (d()) { @let s = sum();
      <section class="panel pad top"><div class="grow">@if (s.must === s.mustDone) { <h2>Everything important is done</h2><p class="muted">{{ s.all === s.done ? 'The rest is done too.' : 'The other steps help, but nothing waits for them.' }}</p> } @else { <h2>{{ s.mustDone }} of {{ s.must }} important steps are done</h2><p class="muted">Next: {{ s.next?.['name'] }}</p> }
          <div class="line" role="progressbar" aria-label="Important steps" [attr.aria-valuenow]="s.mustDone" aria-valuemin="0" [attr.aria-valuemax]="s.must"><i [style.width.%]="s.must ? (100 * s.mustDone) / s.must : 100"></i></div></div>
        @if (s.next && s.must !== s.mustDone) { <a class="btn main" [routerLink]="s.next['path']">Open {{ s.next['page'] }}</a> }</section>
      <div class="g">@for (p of parts(); track p.name) { <section class="panel"><header><h2>{{ p.name }}</h2><span class="tag" [class.free]="p.done === p.l.length">{{ p.done }} of {{ p.l.length }}</span></header><ul>
          @for (x of p.l; track x['key']) { <li [class.ok]="x['done']"><span class="ck" aria-hidden="true">@if (x['done']) { <sy-icon name="check" [size]="13" /> }</span><div class="grow"><a [routerLink]="x['path']">{{ x['name'] }}</a>@if (!x['done']) { <p>{{ x['why'] }}</p> }<span class="sr">{{ x['done'] ? 'Done' : 'Not done yet' }}</span></div>
            @if (!x['done'] && x['must']) { <span class="tag ring">Important</span> }
            @if (!x['seen']) { <button class="btn small quiet" [disabled]="busy()" (click)="tick(x)" [attr.aria-label]="(x['done'] ? 'Not done after all: ' : 'Tick off: ') + x['name']">{{ x['done'] ? 'Undo' : 'Tick off' }}</button> }</li> }</ul></section> }</div>
    } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: `.top{display:flex;gap:20px;align-items:center;margin-bottom:16px}.line{height:8px;border-radius:4px;background:var(--sunk);margin-top:12px;max-width:520px;overflow:hidden}.line i{display:block;height:100%;background:var(--accent);border-radius:4px;transition:width .3s}.g{columns:2;column-gap:16px}.g .panel{break-inside:avoid;margin-bottom:16px}ul{padding:2px 16px 6px}
    li{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li a{font-weight:570;color:var(--ink)}li a:hover{color:var(--accent);text-decoration:underline}li p{color:var(--ink-2);font-size:13px;margin-top:2px}.ck{width:20px;height:20px;border-radius:50%;border:1.5px solid var(--edge);display:grid;place-items:center;flex:none;margin-top:1px}.ok .ck{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}.ok a{color:var(--ink-2);font-weight:500}
    @media(max-width:1100px){.g{columns:1}}@media(max-width:560px){.top{flex-direction:column;align-items:stretch}li{flex-wrap:wrap}li>.grow{flex-basis:70%}}`,
})
export class Start {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); d = signal<Row | null>(null); busy = signal(false);
  steps = computed<Row[]>(() => { const keys = new Set((this.api.me()?.['menu'] ?? []).map((m: Row) => m['key'])); return (this.d()?.['steps'] ?? []).filter((x: Row) => keys.has(x['menu'])); });
  sum = computed(() => startSum(this.steps()));
  parts = computed(() => [...new Set(this.steps().map((x) => x['part']))].map((name) => { const l = this.steps().filter((x) => x['part'] === name); return { name, l, done: l.filter((x) => x['done']).length }; }));
  constructor() { this.load(); inject(Live).soon(['contacts', 'users', 'queues', 'numbers', 'trunks', 'extensions', 'meta_accounts', 'ai_agents', 'products', 'segments'], () => this.load(), inject(DestroyRef), 1500); }
  async load() { try { this.d.set(await this.api.get('/start')); } catch (e) { this.ui.err(e); } }
  async tick(x: Row) { this.busy.set(true); const r = await this.ui.run(this.api.post('/start/tick', { key: x['key'], done: !x['done'] })); this.busy.set(false); if (r) this.d.set(r); }
  async hide() { const show = !!this.d()?.['off']; if (!(await this.ui.run(this.api.put('/start', { show }).then(() => true), show ? 'It is in the menu again.' : 'The page left the menu. You find it again under Company settings.'))) return; await this.api.loadMe(); if (show) this.load(); else this.router.navigateByUrl('/home'); }
}
