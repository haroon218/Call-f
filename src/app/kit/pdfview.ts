import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { Icon } from '../core/icons';
import { Row } from '../core/util';

/** The colours of the people of a document, in their order. */
export const PENS = ['#1d4ed8', '#c2410c', '#7c3aed', '#be185d', '#0e7490', '#475569'];
export const pen = (n: number) => (n ? PENS[(n - 1) % PENS.length] : '#b91c1c');
export const PLACES: [string, string][] = [['sign', 'Signature'], ['initials', 'Initials'], ['date', 'Date'], ['name', 'Name'], ['text', 'Text'], ['check', 'Tick'], ['choice', 'Choice']];
export const placeName = (k: string) => PLACES.find((x) => x[0] === k)?.[1] ?? k;
let lib: Promise<any> | undefined; const from = '/pdfjs/';
/** The program that draws PDF pages comes only when somebody opens a document. */
export const pdfjs = () => (lib ??= import(/* @vite-ignore */ from + 'pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = from + 'pdf.worker.min.mjs'; return m; }));
type Page = { n: number; ratio: number; page: any };

/** The pages of a PDF, with the places where people sign on top. In the editor the places can be moved, sized and removed. */
@Component({
  selector: 'sy-pdf', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="tools"><span class="faint">{{ pages().length === 1 ? '1 page' : pages().length + ' pages' }}</span><button type="button" class="icon" aria-label="Smaller" (click)="zoom.set(Math.max(.5, zoom() - .25))"><sy-icon name="minus" [size]="15" /></button><button type="button" class="icon" aria-label="Larger" (click)="zoom.set(Math.min(2.5, zoom() + .25))"><sy-icon name="plus" [size]="15" /></button></div>
    @if (bad()) { <p class="note bad" role="alert">{{ bad() }}</p> }
    <div class="roll" #roll>@for (p of pages(); track p.n) { <section class="sheet" [class.aim]="aim()" [attr.data-n]="p.n" [attr.aria-label]="'Page ' + p.n" [style.width.%]="zoom() * 100" [style.aspect-ratio]="p.ratio" (click)="put($event, p.n)">
      @for (m of on(p.n); track m['id']) { <div class="spot" [class.on]="picked() === m['id']" [class.still]="!edit()" [style.left.%]="m['x'] * 100" [style.top.%]="m['y'] * 100" [style.width.%]="m['w'] * 100" [style.height.%]="m['h'] * 100" [style.--c]="pen(m['who'])" [attr.role]="edit() ? 'button' : null" [attr.tabindex]="edit() ? 0 : null" [attr.aria-label]="say(m)" [title]="say(m)"
          (click)="$event.stopPropagation(); edit() && pick.emit(m['id'])" (pointerdown)="grab($event, m, false)" (keydown)="key($event, m)">@if (m['kind'] !== 'check') { <span>{{ m['label'] || placeName(m['kind']) }}</span> }@if (edit() && picked() === m['id']) { <i (pointerdown)="grab($event, m, true)"></i> }</div> }</section> }</div>`,
  styles: `:host{display:grid;gap:8px;min-width:0}.tools{display:flex;justify-content:flex-end;align-items:center;gap:4px}.tools span{margin-right:auto;font-size:13px}.roll{overflow:auto;height:var(--h,calc(100vh - 190px));min-height:420px;background:var(--sunk);border:1px solid var(--line);border-radius:10px;padding:14px}.sheet{position:relative;background:#fff;margin:0 auto 14px;box-shadow:0 1px 3px rgb(15 23 42 / .2)}.sheet:last-child{margin-bottom:0}.sheet ::ng-deep canvas{display:block;width:100%;height:100%}.aim{cursor:copy}
    .spot{position:absolute;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 13%,transparent);border-radius:3px;color:var(--c);font-size:11px;font-weight:600;line-height:1.1;display:flex;align-items:center;justify-content:center;cursor:grab;touch-action:none;user-select:none}.spot span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 3px}.still{cursor:default;pointer-events:none}.spot.on{border-width:2px;background:color-mix(in srgb,var(--c) 22%,transparent);z-index:2}.spot:focus-visible{outline:2px solid var(--c);outline-offset:2px}.spot i{position:absolute;right:-7px;bottom:-7px;width:14px;height:14px;border-radius:50%;background:var(--c);border:2px solid #fff;cursor:nwse-resize}`,
})
export class PdfView {
  file = input<ArrayBuffer | null>(null); marks = input<Row[]>([]); names = input<string[]>([]); edit = input(false); aim = input(false); picked = input(''); pick = output<string>(); moved = output<Row>(); placed = output<{ page: number; x: number; y: number; ratio: number }>(); drop = output<string>();
  pages = signal<Page[]>([]); zoom = signal(1); bad = signal(''); Math = Math; pen = pen; placeName = placeName; private roll = viewChild<ElementRef<HTMLElement>>('roll'); private turn = 0; private doc: any; private eye?: IntersectionObserver;
  private by = computed(() => { const m = new Map<number, Row[]>(); for (const x of this.marks()) m.set(x['page'], [...(m.get(x['page']) ?? []), x]); return m; }); on = (n: number) => this.by().get(n) ?? [];
  say = (m: Row) => (m['label'] ? m['label'] + ', ' : '') + placeName(m['kind']) + (this.names()[m['who'] - 1] ? ' of ' + this.names()[m['who'] - 1] : ', for nobody yet');
  constructor() { effect(() => { const f = this.file(); untracked(() => void this.open(f)); }); effect(() => { this.pages(); this.zoom(); setTimeout(() => this.watch()); }); inject(DestroyRef).onDestroy(() => { this.turn++; this.eye?.disconnect(); this.doc?.loadingTask?.destroy(); }); }
  private async open(f: ArrayBuffer | null) {
    const n = ++this.turn; if (!f) return void this.pages.set([]);
    try {
      const m = await pdfjs(), d = await m.getDocument({ data: f.slice(0), isEvalSupported: false, cMapUrl: from + 'cmaps/', cMapPacked: true, standardFontDataUrl: from + 'standard_fonts/', wasmUrl: from + 'wasm/', iccUrl: from + 'iccs/' }).promise, l: Page[] = [];
      for (let i = 1; i <= d.numPages; i++) { const page = await d.getPage(i), v = page.getViewport({ scale: 1 }); l.push({ n: i, ratio: v.width / v.height, page }); }
      if (n !== this.turn) return void d.loadingTask.destroy();
      const top = this.roll()?.nativeElement.scrollTop ?? 0; this.doc?.loadingTask?.destroy(); this.doc = d; this.bad.set(''); this.pages.set(l); setTimeout(() => this.roll()?.nativeElement.scrollTo(0, top));
    } catch { if (n === this.turn) this.bad.set('The pages cannot be shown here. Download the file to read it.'); }
  }
  /** Only pages in sight are drawn. A long document would fill the memory otherwise. */
  private watch() {
    const root = this.roll()?.nativeElement; this.eye?.disconnect(); if (!root) return;
    this.eye = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) void this.paint(x.target as HTMLElement); }, { root, rootMargin: '600px 0px' });
    root.querySelectorAll('.sheet').forEach((x) => this.eye!.observe(x));
  }
  private async paint(box: HTMLElement) {
    const p = this.pages()[+box.dataset['n']! - 1], w = Math.round(box.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!p || !w) return;
    const had = box.querySelector('canvas'); if (had && (had as any).of === p.page && had.width === w) return;
    const v = p.page.getViewport({ scale: w / p.page.getViewport({ scale: 1 }).width }), c = document.createElement('canvas'); c.width = w; c.height = Math.round(v.height); (c as any).of = p.page;
    try { await p.page.render({ canvas: c, viewport: v }).promise; } catch { return; }
    box.querySelectorAll('canvas').forEach((x) => x.remove()); box.prepend(c);
  }
  put(e: MouseEvent, page: number) { if (!this.aim()) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); this.placed.emit({ page, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, ratio: r.width / r.height }); const box = e.currentTarget as HTMLElement; setTimeout(() => box.querySelector<HTMLElement>('.spot.on')?.focus({ preventScroll: true }), 60); }
  grab(e: PointerEvent, m: Row, size: boolean) {
    if (!this.edit()) return; e.stopPropagation(); e.preventDefault(); this.pick.emit(m['id']); (e.currentTarget as HTMLElement).closest<HTMLElement>('.spot')?.focus({ preventScroll: true });
    const r = (e.currentTarget as HTMLElement).closest('.sheet')!.getBoundingClientRect(), x = e.clientX, y = e.clientY, far = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    const go = (g: PointerEvent) => { const dx = (g.clientX - x) / r.width, dy = (g.clientY - y) / r.height; this.moved.emit(size ? { ...m, w: far(m['w'] + dx, .015, 1 - m['x']), h: far(m['h'] + dy, .01, 1 - m['y']) } : { ...m, x: far(m['x'] + dx, 0, 1 - m['w']), y: far(m['y'] + dy, 0, 1 - m['h']) }); };
    const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); }; addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  key(e: KeyboardEvent, m: Row) {
    if (!this.edit()) return; const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (d) { e.preventDefault(); const s = .005; this.moved.emit(e.shiftKey ? { ...m, w: Math.min(1 - m['x'], Math.max(.015, m['w'] + d[0] * s)), h: Math.min(1 - m['y'], Math.max(.01, m['h'] + d[1] * s)) } : { ...m, x: Math.min(1 - m['w'], Math.max(0, m['x'] + d[0] * s)), y: Math.min(1 - m['h'], Math.max(0, m['y'] + d[1] * s)) }); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.drop.emit(m['id']); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.pick.emit(m['id']); }
  }
}
