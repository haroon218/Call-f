import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, numberAttribute, signal, untracked, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Api, Field } from '../core/api';
import { Desk } from '../core/desk';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, wayTo } from '../core/util';
import { Ask } from '../kit/talk';
import { KIT, Table } from '../kit';
import { Buttons, Related, told } from '../kit/more';

/** All records of one kind that the company made by itself: a list, and a board when they go through steps. */
import { FileBox } from '../kit/files';
@Component({
  selector: 'sy-records', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (def(); as d) { <div class="page"><div class="head"><div><h1>{{ d.label }}</h1><p>{{ kind()['about'] }}</p></div>
        <div class="row wrap">@if (steps().length) { <div class="seg" role="group" aria-label="View"><button [class.on]="view() === 'list'" (click)="show('list')">List</button><button [class.on]="view() === 'board'" (click)="show('board')">Board</button></div> }@if (view() === 'board') { <label class="find"><sy-icon name="search" [size]="16" /><input class="in" type="search" [attr.aria-label]="'Search ' + d.label" placeholder="Search" #q (input)="type(q.value)"></label> }
          @if (view() === 'board') { <sy-list-files [res]="type_()" (imported)="load()" /> }@if (edit() && view() === 'board') { <button class="btn main" (click)="adding.set({})"><sy-icon name="plus" [size]="16" />Add {{ d.one }}</button> }</div></div>
      @if (view() === 'list') { @for (t of [type_()]; track t) { <sy-table [res]="t" [custom]="true" (opened)="router.navigate(['/records', t, $event['id']])" (changed)="$event['id'] && !$event['deleted'] && router.navigate(['/records', t, $event['id']])" /> } }
      @else { <div class="board">@for (s of steps(); track s.key) { @let c = cols()[s.key];
          <section [class.hot]="hot() === s.key" (dragover)="$event.preventDefault(); hot.set(s.key)" (dragleave)="hot.set('')" (drop)="drop($event, s.key)"><header><i [style.background]="s.color"></i><b>{{ s.name }}</b><span class="num">{{ c?.total ?? '' }}</span></header>
            <div class="cards">@for (r of c?.rows ?? []; track r['id']) { <article tabindex="0" [draggable]="edit()" [attr.data-id]="r['id']" (dragstart)="drag = r; $event.dataTransfer?.setData('text', '' + r['id'])" (click)="router.navigate(['/records', type_(), r['id']])" (keydown.enter)="router.navigate(['/records', type_(), r['id']])" (keydown)="keys($event, r)"><b>{{ r['title'] }}</b>@if (r['ref']) { <small>{{ r['ref'] }}</small> }
                @for (f of face(); track f.name) { @if (say(f, r); as v) { <p><span>{{ f.label }}</span>{{ v }}</p> } }<footer><span>{{ r['step_since'] | ago }}</span>@if (r['owner_id_label']) { <span class="face" [title]="r['owner_id_label']">{{ r['owner_id_label'] | initials }}</span> }</footer></article> }
              @if (c && !c.rows.length) { <p class="faint none">{{ edit() ? 'Drop one here' : 'Nothing here' }}</p> }@if (c && c.total > c.rows.length) { <button class="btn small" (click)="more(s.key)">Show more</button> }</div></section> }</div>
        @if (edit()) { <p class="faint tip">Drag a card to another step. With the keyboard: select a card, then Shift with the left or right arrow.</p> } }</div>
      @if (adding(); as p) { <sy-record [res]="type_()" [preset]="p" (close)="adding.set(null)" (saved)="load()" /> } }`,
  styles: `.board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(238px,1fr);gap:12px;overflow-x:auto;padding-bottom:8px;align-items:start}section{border-radius:8px;background:var(--sunk);padding:4px;min-height:56vh}section.hot{outline:2px solid var(--accent)}section>header{display:flex;gap:8px;align-items:center;padding:10px 10px 8px}header i{width:9px;height:9px;border-radius:3px}header span{color:var(--ink-3)}.cards{display:grid;gap:7px;padding:3px;max-height:66vh;overflow-y:auto}article{background:var(--surface);border-radius:8px;padding:12px;box-shadow:var(--shadow);cursor:pointer}article:hover{outline:1px solid var(--accent)}article[draggable=true]{cursor:grab}article b{font-weight:580;display:block;line-height:1.3}small{color:var(--ink-3);font-size:12.5px}article p{font-size:13px;color:var(--ink-2);display:flex;gap:6px}article p span{color:var(--ink-3)}footer{display:flex;align-items:center;margin-top:9px;font-size:12.5px;color:var(--ink-3);justify-content:space-between}.face{width:24px;height:24px;font-size:10px}.none{padding:18px 10px;text-align:center}.tip{font-size:13px;margin-top:8px}.find{position:relative;width:190px}.find sy-icon{position:absolute;left:10px;top:9px;color:var(--ink-3)}.find .in{padding-left:33px}`,
})
export class Records {
  api = inject(Api); router = inject(Router); private ui = inject(Ui); private doc = inject(Title); table = viewChild(Table); say = told;
  type_ = input.required<string>({ alias: 'type' }); def = computed(() => this.api.def(this.type_())); kind = computed<Row>(() => this.api.schema()?.resources[this.type_()]?.type ?? {}); steps = computed<Row[]>(() => this.kind()['steps'] ?? []); edit = computed(() => this.api.editable(this.type_()));
  view = signal('list'); cols = signal<Record<string, { rows: Row[]; total: number }>>({}); hot = signal(''); adding = signal<Row | null>(null); drag: Row | null = null; private q = ''; private n = 0; private t: any;
  face = computed(() => this.api.columns(this.type_()).filter((f) => f.list && !['title', 'ref', 'step', 'owner_id'].includes(f.name)).slice(0, 4));
  constructor() {
    effect(() => { const t = this.type_(); untracked(() => { this.view.set(this.steps().length ? localStorage.getItem('sy.view.' + t) ?? 'list' : 'list'); this.cols.set({}); this.q = ''; this.doc.setTitle(this.def()?.label ?? 'Records'); if (this.view() === 'board') this.load(); }); });
    inject(Live).on('changed', (e) => { if (e['res'] === this.type_() && this.view() === 'board') { clearTimeout(this.t); this.t = setTimeout(() => this.load(), 400); } }, inject(DestroyRef));
  }
  show(v: string) { this.view.set(v); localStorage.setItem('sy.view.' + this.type_(), v); if (v === 'board') this.load(); }
  type(v: string) { clearTimeout(this.t); this.t = setTimeout(() => { this.q = v; this.load(); }, 220); }
  reload() { if (this.view() === 'board') this.load(); else this.table()?.load(); }
  private get = (step: string, size: number) => this.api.get(`/r/${this.type_()}?` + new URLSearchParams({ size: String(size), sort: '-updated_at', 'f.step': step, ...(this.q ? { q: this.q } : {}) }));
  async load() { const n = ++this.n, l = await Promise.all(this.steps().map((s) => this.get(s['key'], Math.max(30, this.cols()[s['key']]?.rows.length ?? 0)).catch(() => ({ rows: [], total: 0 })))); if (n === this.n) this.cols.set(Object.fromEntries(this.steps().map((s, i) => [s['key'], l[i]]))); }
  async more(step: string) { const r = await this.ui.run(this.get(step, Math.min(200, (this.cols()[step]?.rows.length ?? 0) + 50))); if (r) this.cols.update((c) => ({ ...c, [step]: r })); }
  drop(e: DragEvent, step: string) { e.preventDefault(); this.hot.set(''); if (this.drag) this.move(this.drag, step); this.drag = null; }
  keys(e: KeyboardEvent, r: Row) { if (!e.shiftKey || !this.edit() || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const l = this.steps(), s = l[l.findIndex((x) => x['key'] === r['step']) + (e.key === 'ArrowRight' ? 1 : -1)]; if (s) this.move(r, s['key']); }
  async move(r: Row, step: string) {
    if (r['step'] === step) return; const from = r['step'];
    this.cols.update((c) => ({ ...c, [from]: { rows: c[from].rows.filter((x) => x['id'] !== r['id']), total: c[from].total - 1 }, [step]: { rows: [{ ...r, step, step_since: new Date().toISOString() }, ...(c[step]?.rows ?? [])], total: (c[step]?.total ?? 0) + 1 } }));
    await this.ui.run(this.api.patch(`/r/${this.type_()}/${r['id']}`, { step })); await this.load(); setTimeout(() => (document.querySelector(`[data-id="${r['id']}"]`) as HTMLElement)?.focus());
  }
}

/** Everything about one record. */
@Component({
  selector: 'sy-record-page', imports: [Ask, ...KIT, Buttons, Related, FileBox], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><p style="margin-bottom:12px"><a [routerLink]="['/records', type_()]">{{ def()?.label }}</a></p>
    @if (r(); as r) {
      <div class="panel top"><span class="face big"><sy-icon [name]="kind()['icon'] || 'box'" [size]="24" /></span><div class="grow"><h1>{{ r['title'] }}</h1><p class="muted">{{ [r['ref'], r['owner_id_label'] ? 'With ' + r['owner_id_label'] : ''].filter(ok).join(', ') }}</p></div>
        <div class="row wrap"><sy-buttons [res]="type_()" [ids]="[id()]" (done)="load()" />@if (r['contact_phone'] && desk.usesPhone()) { <button class="btn" (click)="desk.dial(r['contact_phone'])"><sy-icon name="phone" [size]="16" />Call {{ r['contact_id_label'] }}</button> }@if (edit()) { <button class="btn" (click)="form.set(true)"><sy-icon name="edit" [size]="16" />Edit</button> }</div>
        @if (steps().length) { <ol class="path">@for (s of steps(); track s['key']; let i = $index) { <li [class.on]="s['key'] === r['step']" [class.past]="i < at()"><button [disabled]="!edit()" [style.--c]="s['color']" [attr.aria-current]="s['key'] === r['step'] ? 'step' : null" (click)="step(s['key'])">{{ s['name'] }}@if (s['key'] === r['step']) { <small>{{ r['step_since'] | ago }}</small> }</button></li> }</ol> }</div>
      <div class="cols"><div class="stack">
        <section class="panel"><header><h2>Notes and history</h2></header>@if (edit()) { <form class="pad new" (ngSubmit)="note()"><textarea class="in" name="n" rows="2" aria-label="New note" placeholder="Write a note for your team" [(ngModel)]="text"></textarea><button class="btn main" [disabled]="busy() || !text.trim()">Add note</button></form> }
          <ul>@for (x of log(); track x['id']) { <li><span class="ic"><sy-icon [name]="x['kind'] === 'note' ? 'edit' : x['auto'] ? 'bolt' : x['kind'] === 'made' ? 'plus' : 'refresh'" [size]="15" /></span><div class="grow">@switch (x['kind']) { @case ('note') { <p class="tx">{{ x['body'] }}</p> } @case ('made') { <p>Added</p> } @default { @for (c of changes(x); track c[0]) { <p><b>{{ c[0] }}</b> {{ c[1] || 'empty' }} <span class="faint">to</span> {{ c[2] || 'empty' }}</p> } } }<small>{{ x['auto'] ? 'By an automation' : x['user'] || 'By the system' }}, {{ x['at'] | when }}</small></div>@if (x['kind'] === 'note' && (x['user_id'] === me || boss)) { <button class="icon" aria-label="Delete note" (click)="drop(x)"><sy-icon name="trash" [size]="15" /></button> }</li> }</ul></section>
        <sy-files class="fb" [res]="type_()" [id]="id()" /><sy-ask [res]="type_()" [id]="id()" [box]="true" /><sy-related [res]="type_()" [id]="id()" [name]="r['title']" /></div>
      <aside class="stack"><section class="panel pad"><h2>Details</h2><dl>@for (f of facts(); track f.name) { <dt>{{ f.label }}</dt><dd>@if (link(f); as w) { <a [routerLink]="w.path" [queryParams]="w.q">{{ say(f, r) }}</a> } @else if (f.own === 'link') { <a [href]="web(say(f, r))" target="_blank" rel="noopener noreferrer">{{ say(f, r).replace('https://', '') }}</a> } @else { <span>{{ say(f, r) }}</span> }</dd> } @empty { <dd class="faint">Nothing filled in yet.</dd> }</dl></section></aside></div>
      @if (form()) { <sy-record [res]="type_()" [id]="id()" (close)="form.set(false)" (saved)="$event['deleted'] ? router.navigate(['/records', type_()]) : load()" /> }
    } @else { <div class="skeleton" style="height:140px"></div> }</div>`,
  styles: `.top{display:flex;gap:16px;padding:18px;align-items:flex-start;flex-wrap:wrap;margin-bottom:14px}.big{width:54px;height:54px}h1{font-size:21px}.path{list-style:none;margin:4px 0 0;padding:0;display:flex;gap:4px;flex-basis:100%;overflow-x:auto}.path li{flex:1 0 auto}.path button{width:100%;height:36px;padding:0 14px;background:var(--sunk);color:var(--ink-2);font-weight:560;border-radius:6px;display:flex;gap:8px;align-items:center;justify-content:center;white-space:nowrap;border-bottom:3px solid transparent}.path .past button{border-color:var(--c)}.path .on button{background:var(--accent-soft);color:var(--ink);border-color:var(--c)}.path button:disabled{opacity:1;cursor:default}.path small{font-weight:500}small{color:var(--ink-3);font-size:12.5px}.cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;align-items:start}.new{display:grid;gap:8px;justify-items:end;border-bottom:1px solid var(--line)}ul{list-style:none;margin:0;padding:4px 16px}li{display:flex;gap:12px}ul li{padding:11px 0;border-bottom:1px solid var(--line)}ul li:last-child{border:0}li small{display:block}.tx{white-space:pre-wrap;overflow-wrap:anywhere}b{font-weight:580}.ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);color:var(--ink-2);flex:none}dl{display:grid;gap:1px;margin-top:8px}dt{color:var(--ink-3);font-size:12.5px;margin-top:7px}dd{overflow-wrap:anywhere}dd span{white-space:pre-wrap}@media(max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}.cols aside{order:-1}}`,
})
export class RecordPage {
  api = inject(Api); desk = inject(Desk); router = inject(Router); private ui = inject(Ui); private doc = inject(Title); type_ = input.required<string>({ alias: 'type' }); id = input.required({ transform: numberAttribute }); say = told; ok = Boolean; me = this.api.me()?.['id']; boss = this.api.can('settings.edit');
  def = computed(() => this.api.def(this.type_())); kind = computed<Row>(() => this.api.schema()?.resources[this.type_()]?.type ?? {}); steps = computed<Row[]>(() => this.kind()['steps'] ?? []); edit = computed(() => this.api.editable(this.type_())); at = computed(() => this.steps().findIndex((s) => s['key'] === this.r()?.['step']));
  r = signal<Row | null>(null); log = signal<Row[]>([]); names = signal<Row>({}); form = signal(false); busy = signal(false); text = ''; private all = computed(() => this.api.columns(this.type_()));
  facts = computed(() => { const r = this.r(); return r ? this.all().filter((f) => !['title', 'ref', 'step'].includes(f.name) && f.kind !== 'json' && told(f, r)) : []; });
  constructor() { effect(() => { this.type_(); this.id(); untracked(() => { this.r.set(null); this.load(); }); }); inject(Live).on('changed', (e) => { if (e['res'] === this.type_() && (!e['id'] || e['id'] === this.id())) this.load(); }, inject(DestroyRef)); }
  async load() { const id = this.id(); try { const d = await this.api.get(`/records/${this.type_()}/${id}/view`); if (id !== this.id()) return; this.r.set(d.record); this.log.set(d.log); this.names.set(d.names ?? {}); this.doc.setTitle(d.record['title']); } catch (e) { if (!this.r()) { this.ui.err(e); this.router.navigate(['/records', this.type_()]); } } }
  changes(x: Row): [string, string, string][] { return Object.keys(x['now']).map((k) => { const f = this.all().find((y) => y.name === k); return [f?.label ?? k.replace('custom.', ''), this.value(f, k, x['was'][k]), this.value(f, k, x['now'][k])]; }); }
  private value(f: Field | undefined, k: string, v: any): string { if (v === null || v === undefined || v === '') return ''; if (!f) return String(v); if (f.kind === 'ref') return this.names()[k + ':' + v] ?? 'Deleted'; const n = k.replace('custom.', ''); return told(f, { [n]: v, custom: { [n]: v } }); }
  link(f: Field) { const r = this.r()!, v = f.own ? r['custom']?.[f.name.slice(7)] : r[f.name]; return f.kind === 'ref' && f.ref !== 'users' && v && this.api.has(f.ref!) ? wayTo(f.ref!, v) : null; }
  web = (v: string) => (/^https?:\/\//.test(v) ? v : 'https://' + v);
  async step(s: string) { if (s === this.r()!['step']) return; if (await this.ui.run(this.api.patch(`/r/${this.type_()}/${this.id()}`, { step: s }).then(() => true))) this.load(); }
  async note() { this.busy.set(true); const ok = await this.ui.run(this.api.post(`/records/${this.type_()}/${this.id()}/notes`, { text: this.text }).then(() => true)); this.busy.set(false); if (ok) { this.text = ''; this.load(); } }
  async drop(x: Row) { if (await this.ui.confirm('Delete this note?', 'It is gone for everybody.', 'Delete')) if (await this.ui.run(this.api.del(`/records/${this.type_()}/${this.id()}/notes/${x['id']}`).then(() => true))) this.load(); }
}
