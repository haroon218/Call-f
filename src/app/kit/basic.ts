import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { clock, PIPES, Row } from '../core/util';

/** A panel from the right, or a box in the middle. It is a real <dialog>, so focus stays inside and Esc closes it. */
@Component({
  selector: 'sy-drawer', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #d [class.mid]="mid()" [style.width.px]="width()" (cancel)="$event.preventDefault(); close.emit()" (mousedown)="$event.target === d && close.emit()">
      <div class="in-box">
        <header><h2>{{ title() }}</h2><ng-content select="[extra]" /><button class="icon" type="button" (click)="close.emit()" aria-label="Close"><sy-icon name="x" /></button></header>
        <div class="body"><ng-content /></div>
        <footer><ng-content select="[foot]" /></footer>
      </div>
    </dialog>`,
  styles: `
    dialog { position: fixed; inset: 0 0 0 auto; margin: 0; height: 100dvh; max-height: none; max-width: 100vw; border: 0; padding: 0; background: var(--ground); color: var(--ink); box-shadow: var(--pop); animation: slide .2s ease-out; }
    dialog.mid { inset: 0; margin: auto; height: fit-content; max-height: 90dvh; border-radius: 14px; animation: rise .16s ease-out; max-width: calc(100vw - 24px); overflow: hidden; }
    dialog::backdrop { background: rgb(10 18 38 / .45); }
    .in-box { display: flex; flex-direction: column; height: 100%; max-height: inherit; }
    .mid .in-box { max-height: 90dvh; }
    header { display: flex; align-items: center; gap: 8px; padding: 14px 14px 14px 20px; background: var(--surface); border-bottom: 1px solid var(--line); }
    h2 { margin-right: auto; font-size: 17px; }
    .body { padding: 20px; overflow-y: auto; flex: 1; }
    footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--line); background: var(--surface); }
    footer:empty { display: none; }`,
})
export class Drawer {
  title = input('');
  width = input(520);
  mid = input(false);
  close = output<void>();
  d = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  constructor() { effect(() => { const x = this.d().nativeElement; if (!x.open) x.showModal(); }); }
}

/** Finds one record of another table by typing. */
@Component({
  selector: 'sy-pick', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(focusout)': 'out($event)' },
  template: `
    <div class="box">
      <input #i class="in" [id]="id()" [value]="open() ? q() : text()" [placeholder]="placeholder()" [disabled]="disabled()" (focus)="show()" (click)="show()" (input)="q.set(i.value); find()" (keydown)="key($event)" autocomplete="off" role="combobox" [attr.aria-expanded]="open()" [attr.aria-label]="label() || null">
      @if (value() && !disabled()) { <button type="button" class="x" tabindex="-1" aria-label="Clear" (click)="choose(null)"><sy-icon name="x" [size]="14" /></button> } @else { <sy-icon class="x" name="down" [size]="14" /> }
    </div>
    @if (open()) {
      <ul role="listbox">
        @for (r of rows(); track r['id']; let n = $index) { <li role="option" [class.on]="n === at()" [attr.aria-selected]="r['id'] === value()" (mousedown)="$event.preventDefault(); choose(r)"><span class="cut">{{ r['label'] }}</span><small class="cut">{{ r['hint'] }}</small></li> }
        @empty { <li class="none">{{ loading() ? 'Searching' : 'Nothing found' }}</li> }
      </ul>
    }`,
  styles: `
    :host { display: block; position: relative; }
    .box { position: relative; } .in { padding-right: 30px; text-overflow: ellipsis; }
    .x { position: absolute; right: 8px; top: 50%; translate: 0 -50%; color: var(--ink-3); display: grid; pointer-events: none; } button.x { pointer-events: auto; }
    ul { position: absolute; z-index: 30; top: calc(100% + 4px); left: 0; right: 0; min-width: 220px; max-height: 260px; overflow-y: auto; background: var(--raised); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--pop); padding: 5px; }
    li { display: flex; gap: 10px; justify-content: space-between; padding: 7px 9px; border-radius: 6px; cursor: pointer; }
    li.on, li:hover { background: var(--accent-soft); } small { color: var(--ink-3); flex: none; max-width: 50%; } .none { color: var(--ink-3); cursor: default; }`,
})
export class Pick {
  private api = inject(Api);
  ref = input.required<string>();
  value = model<any>(null);
  text = model('');
  id = input('');
  label = input('');
  placeholder = input('Search');
  disabled = input(false);
  chosen = output<Row | null>();
  open = signal(false); q = signal(''); rows = signal<Row[]>([]); at = signal(0); loading = signal(false);
  private t: any; private n = 0;
  constructor() {
    effect(() => { // a value without its name: look it up
      const v = this.value(), r = this.ref();
      if (!v) { untracked(() => this.text() && this.text.set('')); return; }
      if (untracked(() => !this.text())) this.api.get(`/lookup/${r}?q=${v}`).then((l) => { const x = l.find((y: Row) => y['id'] === v); this.text.set(x?.label ?? '#' + v); }, () => this.text.set('#' + v));
    });
  }
  show() { if (this.open()) return; this.q.set(''); this.open.set(true); this.find(0); }
  find(ms = 160) {
    clearTimeout(this.t); this.loading.set(true); const n = ++this.n;
    this.t = setTimeout(async () => { const l = await this.api.get(`/lookup/${this.ref()}?q=${encodeURIComponent(this.q())}`).catch(() => []); if (n === this.n) { this.rows.set(l); this.at.set(0); this.loading.set(false); } }, ms);
  }
  choose(r: Row | null) { this.text.set(r?.['label'] ?? ''); this.value.set(r?.['id'] ?? null); this.chosen.emit(r); this.open.set(false); }
  key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.show(); this.at.update((a) => Math.max(0, Math.min(this.rows().length - 1, a + (e.key === 'ArrowDown' ? 1 : -1)))); }
    else if (e.key === 'Enter' && this.open()) { e.preventDefault(); const r = this.rows()[this.at()]; if (r) this.choose(r); }
    else if (e.key === 'Escape' && this.open()) { e.preventDefault(); e.stopPropagation(); this.open.set(false); }
    else if (e.key === 'Tab') this.open.set(false);
  }
  out(e: FocusEvent) { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) this.open.set(false); }
}

/** Short words in a row: tags, permissions, sample values. */
@Component({
  selector: 'sy-words', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (options().length) {
      <div class="opts">@for (o of options(); track o) { <label><input type="checkbox" [checked]="has(o)" [disabled]="disabled()" (change)="flip(o)"> {{ names()[o] || show(o) }}</label> }</div>
    } @else {
      <div class="box in" (click)="i.focus()">
        @for (w of list(); track $index) { <span class="tag">{{ w }}<button type="button" (click)="drop($index)" [attr.aria-label]="'Remove ' + w"><sy-icon name="x" [size]="12" /></button></span> }
        <input #i [id]="id()" [placeholder]="list().length ? '' : placeholder()" [disabled]="disabled()" (keydown)="key($event, i)" (blur)="add(i)">
      </div>
    }`,
  styles: `.box { display: flex; flex-wrap: wrap; gap: 5px; height: auto; min-height: 36px; padding: 5px 8px; align-items: center; cursor: text } .box:focus-within { outline: 2px solid var(--accent); outline-offset: -1px } input:not([type]) { border: 0; background: none; outline: 0; flex: 1; min-width: 90px; height: 24px }
    .tag button { display: grid; color: inherit } .opts { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 7px } label { display: flex; gap: 7px; align-items: center }`,
})
export class Words {
  value = model<any>([]);
  options = input<string[]>([]);
  names = input<Record<string, string>>({});
  id = input('');
  placeholder = input('Type and press Enter');
  disabled = input(false);
  list = computed<string[]>(() => this.value() ?? []);
  has = (o: string) => this.list().includes(o);
  show = (o: string) => (o[0].toUpperCase() + o.slice(1)).replace(/[._]/g, ' ');
  flip(o: string) { this.value.set(this.has(o) ? this.list().filter((x) => x !== o) : [...this.list(), o]); }
  drop(i: number) { this.value.set(this.list().filter((_, n) => n !== i)); }
  add(i: HTMLInputElement) { const v = i.value.trim(); if (v) this.value.set([...this.list(), v]); i.value = ''; }
  key(e: KeyboardEvent, i: HTMLInputElement) { if (e.key === 'Enter' || (e.key === ',' && i.value.trim())) { e.preventDefault(); this.add(i); } else if (e.key === 'Backspace' && !i.value) this.drop(this.list().length - 1); }
}

export interface Col { key: string; label: string; kind?: 'text' | 'num' | 'enum' | 'ref' | 'long'; options?: [string, string][]; ref?: string; width?: string; hint?: string; below?: boolean; head?: boolean; if?: (r: Row) => boolean; }

/** A small table that people edit row by row. */
@Component({
  selector: 'sy-rows', imports: [Icon, FormsModule, Pick], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (heads() && list().length) { <div class="r h" aria-hidden="true" [style.grid-template-columns]="grid()">@for (c of cols(); track c.key) { @if (!c.below) { <span>{{ c.if ? '' : c.label }}</span> } }</div> }
    @for (r of list(); track $index; let n = $index) {
      <div class="r" [class.two]="wide()" [style.grid-template-columns]="grid()">
        @for (c of cols(); track c.key) {
          @if (c.if && !c.if(r)) { @if (!c.below) { <span></span> } }
          @else if (c.kind === 'enum') { <select class="in" [attr.aria-label]="c.label" [ngModel]="r[c.key]" (ngModelChange)="set(n, c.key, $event)">@for (o of c.options; track o[0]) { <option [ngValue]="o[0]">{{ o[1] }}</option> }</select> }
          @else if (c.kind === 'ref') { <sy-pick [ref]="c.ref!" [label]="c.label" [placeholder]="c.label" [value]="r[c.key]" (valueChange)="set(n, c.key, $event)" /> }
          @else if (c.below && c.kind === 'long') { <textarea class="in bl ta" [rows]="lines(r[c.key])" [attr.aria-label]="c.label" [placeholder]="c.hint ?? c.label" [ngModel]="r[c.key]" (ngModelChange)="set(n, c.key, $event)"></textarea> }
          @else if (c.below) { <input class="in bl" [attr.aria-label]="c.label" [placeholder]="c.hint ?? c.label" [ngModel]="r[c.key]" (ngModelChange)="set(n, c.key, $event)"> }
          @else { <input class="in" [attr.aria-label]="c.label" [placeholder]="c.hint ?? c.label" [type]="c.kind === 'num' ? 'number' : 'text'" step="any" [ngModel]="r[c.key]" (ngModelChange)="set(n, c.key, c.kind === 'num' ? ($event === null || $event === '' ? null : +$event) : $event)"> }
        }
        <button type="button" class="icon" (click)="drop(n)" aria-label="Remove"><sy-icon name="x" [size]="15" /></button>
      </div>
    }
    <button type="button" class="btn small" (click)="add()"><sy-icon name="plus" [size]="15" />{{ addLabel() }}</button>`,
  styles: ':host{display:grid;gap:7px;justify-items:start}.r{display:grid;gap:6px;width:100%;align-items:center}.h{color:var(--ink-3);font-size:12.5px;margin-bottom:-3px}.bl{grid-column:1/-2;grid-row:2;font-size:13px;height:32px}.ta{height:auto;padding:7px 9px;line-height:1.45}.two{padding-bottom:9px;margin-bottom:2px;border-bottom:1px solid var(--line)}',
})
export class Rows {
  lines = (v: any) => Math.min(12, Math.max(3, String(v ?? '').split('\n').length + 1));
  value = model<any>([]);
  cols = input.required<Col[]>();
  blank = input<Row>({});
  addLabel = input('Add');
  list = computed<Row[]>(() => this.value() ?? []);
  heads = computed(() => this.cols().some((c) => c.kind === 'num' || c.head));
  grid = computed(() => this.cols().filter((c) => !c.below).map((c) => c.width ?? 'minmax(0,1fr)').join(' ') + ' 34px');
  wide = computed(() => this.cols().some((c) => c.below));
  set(n: number, k: string, v: any) { this.value.set(this.list().map((r, i) => (i === n ? { ...r, [k]: v } : r))); }
  add() { this.value.set([...this.list(), { ...this.blank() }]); }
  drop(n: number) { this.value.set(this.list().filter((_, i) => i !== n)); }
}

/** Names with values, kept as one JSON object. */
@Component({
  selector: 'sy-pairs', imports: [Rows], changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<sy-rows [cols]="cols()" [value]="rows()" (valueChange)="save($event)" [addLabel]="addLabel()" />',
})
export class Pairs {
  value = model<any>({});
  names = input<[string, string][]>([]);
  numeric = input(false);
  nameLabel = input('Name'); valueLabel = input('Value'); addLabel = input('Add');
  private draft = signal<Row[] | null>(null); // keeps half-typed rows
  cols = computed<Col[]>(() => [{ key: 'k', label: this.nameLabel(), ...(this.names().length ? { kind: 'enum' as const, options: this.names() } : {}) }, { key: 'v', label: this.valueLabel(), kind: this.numeric() ? 'num' : 'text' }]);
  rows = computed(() => this.draft() ?? Object.entries(this.value() ?? {}).map(([k, v]) => ({ k, v: v !== null && typeof v === 'object' ? JSON.stringify(v) : v })));
  save(r: Row[]) { if (this.names().length) r.forEach((x) => (x['k'] ||= this.names()[0][0])); this.draft.set(r); this.value.set(Object.fromEntries(r.filter((x) => x['k']).map((x) => [x['k'], x['v'] ?? (this.numeric() ? 0 : '')]))); }
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
@Component({
  selector: 'sy-days', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (d of days; track d; let n = $index) { <button type="button" [class.on]="has(n + 1)" [attr.aria-pressed]="has(n + 1)" [attr.aria-label]="d" (click)="flip(n + 1)">{{ d.slice(0, 2) }}</button> }`,
  styles: ':host{display:flex;gap:5px;flex-wrap:wrap}button{width:38px;height:34px;border-radius:8px;border:1px solid var(--line);background:var(--surface);font-weight:560;color:var(--ink-3)}.on{background:var(--accent);color:var(--accent-ink);border-color:transparent}',
})
export class Days {
  days = DAYS; value = model<any>([]);
  has = (n: number) => (this.value() ?? []).includes(n);
  flip(n: number) { this.value.set(this.has(n) ? this.value().filter((x: number) => x !== n) : [...(this.value() ?? []), n].sort()); }
}

/** Opening hours for each weekday, with breaks. */
@Component({
  selector: 'sy-week', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (d of days; track d; let n = $index) {
      <div class="d"><label><input type="checkbox" [checked]="spans(n).length" (change)="flip(n)"> {{ d }}</label>
        <div>@for (s of spans(n); track $index; let i = $index) { <span><input class="in" type="time" [attr.aria-label]="d + ' from'" [value]="s[0]" #a (change)="set(n, i, 0, a.value)"> to <input class="in" type="time" [attr.aria-label]="d + ' until'" [value]="s[1] === '24:00' ? '00:00' : s[1]" #b (change)="set(n, i, 1, b.value === '00:00' ? '24:00' : b.value)">
          @if (i === spans(n).length - 1 && i < 3) { <button type="button" class="icon" title="Add a second period" aria-label="Add a second period" (click)="add(n)"><sy-icon name="plus" [size]="15" /></button> } @else { <button type="button" class="icon" aria-label="Remove" (click)="drop(n, i)"><sy-icon name="x" [size]="15" /></button> }</span> } @empty { <em>Closed</em> }</div></div>
    }`,
  styles: '.d{display:grid;grid-template-columns:130px 1fr;padding:7px 0;border-bottom:1px solid var(--line);align-items:start}label{display:flex;gap:8px;align-items:center;height:36px}span{display:flex;gap:7px;align-items:center;margin-bottom:5px}.in{width:116px}em{color:var(--ink-3);font-style:normal;line-height:36px}',
})
export class Week {
  days = DAYS; value = model<any>({});
  spans = (n: number): [string, string][] => this.value()?.[n + 1] ?? [];
  private put(n: number, s: any[]) { const v = { ...(this.value() ?? {}) }; if (s.length) v[n + 1] = s; else delete v[n + 1]; this.value.set(v); }
  flip(n: number) { this.put(n, this.spans(n).length ? [] : [['09:00', '18:00']]); }
  set(n: number, i: number, k: number, x: string) { this.put(n, this.spans(n).map((s, j) => (j === i ? (k ? [s[0], x] : [x, s[1]]) : s))); }
  add(n: number) { this.put(n, [...this.spans(n), ['19:00', '21:00']]); }
  drop(n: number, i: number) { this.put(n, this.spans(n).filter((_, j) => j !== i)); }
}

/** Plays a recording that needs the sign-in. */
@Component({
  selector: 'sy-player', imports: [Icon, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="p" (click)="toggle()" [attr.aria-label]="playing() ? 'Pause' : 'Play'"><sy-icon [name]="playing() ? 'pause' : 'play'" [size]="15" /></button>
    <div class="wave" #w (click)="seek($event, w)" [class.busy]="busy()">@for (b of peaks(); track $index) { <i [style.height.%]="b" [class.past]="$index / peaks().length < at() / (len() || 1)"></i> }@for (g of gaps(); track $index) { <u [style.left.%]="part(g[0])" [style.width.%]="part(g[1]) - part(g[0])" [title]="(g[2] === 'number' ? 'A card number was taken out here' : 'Paused for card details') + ', ' + clock(g[0]) + ' to ' + clock(g[1])"><sy-icon name="lock" [size]="11" /></u> }</div>
    <span class="num faint">{{ at() | clock }} / {{ (len() || seconds()) | clock }}</span>
    <button type="button" class="speed num" (click)="faster()" aria-label="Speed">{{ speed() }}x</button>
    @if (file()) { <button type="button" class="icon" (click)="api.save(path(), file())" aria-label="Download"><sy-icon name="download" [size]="16" /></button> }`,
  styles: `:host{display:flex;align-items:center;gap:10px;height:44px}.p{width:32px;height:32px;border-radius:50%;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;flex:none}.wave{flex:1;height:30px;display:flex;align-items:center;gap:1.500px;cursor:pointer;overflow:hidden}.wave{position:relative}.wave u{position:absolute;inset-block:2px;min-width:14px;border-radius:4px;background:repeating-linear-gradient(135deg,var(--ring-bg) 0 5px,color-mix(in oklab,var(--ring),transparent 72%) 5px 7px);color:var(--ring);display:grid;place-items:center;text-decoration:none}.wave.busy{animation:pulse 1s infinite}i{flex:1;background:var(--line);border-radius:1px;min-height:2px;min-width:1px}.past{background:var(--accent)}span{font-size:12.500px;white-space:nowrap}.speed{font-size:12.500px;font-weight:600;color:var(--ink-2);width:32px}`,
})
export class Player implements OnDestroy {
  api = inject(Api); private ui = inject(Ui);
  path = input.required<string>();
  seconds = input(0);
  file = input('');
  /** Silent parts: from, to, why. */
  gaps = input<any[]>([]); part = (s: number) => Math.min(100, (s / (this.len() || this.seconds() || 1)) * 100); clock = clock;
  playing = signal(false); at = signal(0); len = signal(0); speed = signal(1); busy = signal(false);
  peaks = signal<number[]>(Array(90).fill(8));
  private a?: HTMLAudioElement; private url = '';
  /** Plays from a moment, in seconds. */
  async from(t: number) { if (!this.a) await this.toggle(); if (this.a) { this.a.currentTime = Math.max(0, t); this.at.set(this.a.currentTime); if (this.a.paused) this.a.play().catch(() => 0); } }
  stop() { this.a?.pause(); }
  async toggle() {
    if (!this.a) {
      this.busy.set(true); let file: Blob;
      try { file = await this.api.bytes(this.path()); this.url = URL.createObjectURL(file); } catch (e) { this.busy.set(false); this.ui.err(e); return; }
      const a = (this.a = new Audio(this.url));
      a.ontimeupdate = () => this.at.set(a.currentTime); a.onloadedmetadata = () => this.len.set(isFinite(a.duration) ? a.duration : this.seconds());
      a.onplay = () => this.playing.set(true); a.onpause = () => this.playing.set(false); a.playbackRate = this.speed();
      this.busy.set(false); this.draw(file);
    }
    if (this.a.paused) this.a.play().catch(() => this.ui.say('This recording cannot be played.', 'error')); else this.a.pause();
  }
  private async draw(file: Blob) {
    try {
      const c = new OfflineAudioContext(1, 1, 8000), b = await c.decodeAudioData(await file.arrayBuffer()), d = b.getChannelData(0), n = 90, step = Math.floor(d.length / n);
      const p = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * step; j < (i + 1) * step; j += 8) m = Math.max(m, Math.abs(d[j])); return m; }), top = Math.max(...p, 0.05);
      this.peaks.set(p.map((x) => 8 + (x / top) * 92));
    } catch { /* the bars stay flat */ }
  }
  seek(e: MouseEvent, w: HTMLElement) { if (this.a) { const r = w.getBoundingClientRect(); this.a.currentTime = ((e.clientX - r.left) / r.width) * this.len(); } else this.toggle(); }
  faster() { const s = this.speed() >= 2 ? 1 : this.speed() + 0.5; this.speed.set(s); if (this.a) this.a.playbackRate = s; }
  ngOnDestroy() { this.a?.pause(); if (this.url) URL.revokeObjectURL(this.url); }
}

/** Notices at the bottom and the yes/no question. Once, in the app root. */
@Component({
  selector: 'sy-messages', imports: [Icon, Drawer], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #pop popover="manual" class="toasts" role="status">@for (t of ui.toasts(); track t.id) { <div [class]="t.kind"><sy-icon [name]="t.kind === 'error' ? 'warn' : t.kind === 'info' ? 'info' : 'check'" /><span>{{ t.text }}</span>@if (t.back) { <button class="undo" (click)="ui.undo(t)">Undo</button> }<button class="icon" (click)="ui.drop(t.id)" aria-label="Dismiss"><sy-icon name="x" [size]="14" /></button></div> }</div>
    @if (ui.ask(); as a) { <sy-drawer [mid]="true" [width]="420" [title]="a.title" (close)="a.done(false)"><p class="muted">{{ a.text }}</p><ng-container foot><button class="btn" (click)="a.done(false)">Cancel</button><button class="btn" [class.solid-bad]="a.bad" [class.main]="!a.bad" (click)="a.done(true)">{{ a.yes }}</button></ng-container></sy-drawer> }`,
  styles: `.undo{color:inherit;font-weight:620;text-decoration:underline;text-underline-offset:3px;padding:4px 6px;border-radius:5px}.undo:hover{background:#8885}.toasts{position:fixed;inset:auto auto 20px 50%;translate:-50% 0;margin:0;border:0;padding:0;background:none;display:none;gap:8px;width:max-content;max-width:min(520px,calc(100vw - 24px));overflow:visible}.toasts:popover-open{display:grid}.toasts>div{display:flex;align-items:center;gap:10px;background:light-dark(#191e28,#e9edf6);color:light-dark(#fff,#191e28);padding:7px 7px 7px 14px;border-radius:10px;box-shadow:var(--pop);animation:rise .18s;font-weight:520}.toasts .error{background:light-dark(#8f261f,#f6b9b2)}.icon{color:inherit;background:none!important;margin-left:auto}`,
})
export class Messages {
  ui = inject(Ui);
  pop = viewChild.required<ElementRef<HTMLElement>>('pop');
  constructor() { effect(() => { const n = this.ui.toasts().length, e = this.pop().nativeElement; if (e.matches(':popover-open')) e.hidePopover(); if (n) e.showPopover(); }); } // shown again, so it lies above an open dialog
}
