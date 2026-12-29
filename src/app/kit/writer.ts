import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Drawer, Pick } from './basic';
import { Many } from './many';

const FILM = /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?\S*v=|embed\/|shorts\/)|youtu\.be\/|(player\.)?vimeo\.com\/(video\/)?)[\w-]{5,20}\S*$/i;
const PART: Record<string, [string, string]> = { form: ['Form', 'form'], button: ['Button', 'link'], products: ['Products', 'bag'], video: ['Film', 'play'], event: ['Event', 'calendar'], contents: ['List of the headings', 'list'] };
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const STYLES: [string, string][] = [['clearer', 'Say it more clearly'], ['shorter', 'Make it shorter'], ['longer', 'Explain it better'], ['friendly', 'Make it friendlier'], ['translate', 'Translate']];

/** Writing an article: headings, lists, pictures, tables, and parts that are filled in when somebody reads it. */
@Component({
  selector: 'sy-writer', imports: [Icon, FormsModule, Drawer, Pick, Many], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wbar" role="toolbar" aria-label="Write" (mousedown)="hold($event)">
      <select class="in kind" aria-label="Kind of paragraph" [ngModel]="at().block" (ngModelChange)="block($event)"><option value="p">Text</option><option value="h2">Heading</option><option value="h3">Small heading</option><option value="blockquote">Quote</option><option value="pre">Code</option></select>
      <button type="button" class="t" [class.on]="at().bold" aria-label="Bold" title="Bold (Ctrl B)" (click)="run('bold')"><b>B</b></button><button type="button" class="t" [class.on]="at().italic" aria-label="Italic" title="Italic (Ctrl I)" (click)="run('italic')"><i>I</i></button>
      <button type="button" class="t" [class.on]="!!at().link" aria-label="Link" title="Link (Ctrl K)" (click)="askLink()"><sy-icon name="link" [size]="17" /></button>
      <button type="button" class="t" [class.on]="at().list === 'ul'" aria-label="List" title="List" (click)="run('insertUnorderedList')"><sy-icon name="list" [size]="17" /></button><button type="button" class="t num" [class.on]="at().list === 'ol'" aria-label="Numbered list" title="Numbered list" (click)="run('insertOrderedList')">1.</button>
      <span class="gap"></span><label class="t" title="Picture" [class.off]="loading()"><sy-icon name="image" [size]="17" /><input #file class="sr" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Picture" (change)="file.files?.[0] && upload(file.files![0]); file.value = ''"></label>
      <button type="button" class="t" aria-label="Table" title="Table" (click)="table()"><sy-icon name="grid" [size]="17" /></button><button type="button" class="t" aria-label="Question with an answer" title="Question with an answer" (click)="ask()"><sy-icon name="info" [size]="17" /></button>
      @for (p of parts(); track p[0]) { <button type="button" class="t wide" [title]="p[1]" (click)="begin(p[0])"><sy-icon [name]="p[2]" [size]="17" /><span>{{ p[1] }}</span></button> }
      <span class="grow"></span><button type="button" class="t" aria-label="Undo" title="Undo (Ctrl Z)" (click)="run('undo')"><sy-icon name="undo" [size]="16" /></button><button type="button" class="t" aria-label="Take the format away" title="Take the format away" (click)="plain()"><sy-icon name="x" [size]="15" /></button>
      @if (ai()) { <button type="button" class="btn small ai" (click)="improve()"><sy-icon name="star" [size]="15" />Improve</button> }</div>
    @if (link(); as l) { <div class="ctx" role="group" aria-label="Link"><label class="grow"><span class="sr">Where the link leads</span><input #to class="in" placeholder="https://… or words of one of your articles" [ngModel]="l['url']" (ngModelChange)="find($event)" (keydown.enter)="$event.preventDefault(); setLink(l['url'])" (keydown.escape)="link.set(null); back()"></label><button type="button" class="btn small main" [disabled]="!l['url']" (click)="setLink(l['url'])">Set the link</button>@if (l['old']) { <button type="button" class="btn small" (click)="setLink('')">Remove it</button> }<button type="button" class="icon" aria-label="Close" (click)="link.set(null); back()"><sy-icon name="x" [size]="15" /></button>
        @if (found().length) { <ul class="found">@for (f of found(); track f['id']) { <li><button type="button" (click)="setLink(base() + '/' + f['slug'])"><b>{{ f['name'] }}</b><small>{{ f['state'] === 'live' ? 'Online' : 'Not online yet' }}</small></button></li> }</ul> }</div> }
    @else if (pic(); as p) { <div class="ctx" role="group" aria-label="Picture"><label class="grow"><span>What it shows, for people who cannot see it and for search engines</span><input class="in" [ngModel]="p.alt" (ngModelChange)="setPic({ alt: $event })" maxlength="300"></label><label class="grow"><span>Words below it</span><input class="in" [ngModel]="p.words" (ngModelChange)="setPic({ words: $event })" maxlength="300"></label><button type="button" class="btn small danger" (click)="cutPicked()">Remove the picture</button></div> }
    @else if (part(); as p) { <div class="ctx" role="group" aria-label="Part"><b class="grow">{{ p }}</b><button type="button" class="btn small" (click)="change()">Change</button><button type="button" class="btn small danger" (click)="cutPicked()">Remove</button></div> }
    @else if (at().table) { <div class="ctx" role="group" aria-label="Table" (mousedown)="$event.preventDefault()"><button type="button" class="btn small" (click)="grid('row')">Row below</button><button type="button" class="btn small" (click)="grid('col')">Column to the right</button><span class="grow"></span><button type="button" class="btn small" (click)="grid('-row')">Remove the row</button><button type="button" class="btn small" (click)="grid('-col')">Remove the column</button><button type="button" class="btn small danger" (click)="grid('-all')">Remove the table</button></div> }
    <div #el class="paper wr-text" contenteditable="true" role="textbox" aria-multiline="true" [attr.aria-label]="label()" [attr.dir]="rtl() ? 'rtl' : 'ltr'" [class.empty]="empty()" data-hint="Write here, or paste a text from Word or Google Docs." (input)="typed()" (paste)="paste($event)" (drop)="drop($event)" (keydown)="key($event)" (keyup)="look()" (mouseup)="look()" (click)="click($event)" (focus)="look()"></div>
    @if (form(); as f) { <sy-drawer [mid]="true" [width]="520" [title]="f['old'] ? 'Change: ' + name(f['kind']) : name(f['kind'])" (close)="form.set(null)"><div class="fm">
      @switch (f['kind']) {
        @case ('form') { <div class="field"><span>Website form</span><sy-pick ref="web_forms" label="Website form" placeholder="Choose a form" [value]="+f['id'] || null" (chosen)="put({ id: $event?.['id'] ?? '', label: $event?.['label'] ?? '' })" /></div><label class="field"><span>Title (optional)</span><input class="in" [ngModel]="f['title']" (ngModelChange)="put({ title: $event })" placeholder="Empty: the name of the form"></label><label class="field"><span>Words on the button (optional)</span><input class="in" [ngModel]="f['button']" (ngModelChange)="put({ button: $event })"></label> }
        @case ('button') { <label class="field"><span>Words on the button</span><input class="in" [ngModel]="f['text']" (ngModelChange)="put({ text: $event })" placeholder="Look at our lamps"></label><label class="field"><span>Where it leads</span><input class="in" type="url" [ngModel]="f['url']" (ngModelChange)="put({ url: $event })" placeholder="https://…"></label> }
        @case ('video') { <label class="field"><span>Address of the film</span><input class="in" type="url" [ngModel]="f['url']" (ngModelChange)="put({ url: $event })" placeholder="https://www.youtube.com/watch?v=…"><small class="help">YouTube or Vimeo. The page loads faster because the film only starts when somebody presses play, and until then YouTube does not learn about your readers.</small></label><label class="field"><span>Title (optional)</span><input class="in" [ngModel]="f['title']" (ngModelChange)="put({ title: $event })"></label> }
        @case ('event') { <div class="field"><span>Event</span><sy-pick ref="mkt_events" label="Event" placeholder="Choose an event" [value]="+f['id'] || null" (chosen)="put({ id: $event?.['id'] ?? '', label: $event?.['label'] ?? '' })" /></div> }
        @case ('products') { <div class="field"><span>Products</span><sy-many ref="shop_items" label="Products" [value]="ids()" (valueChange)="put({ ids: $event.join(',') })" /><small class="help">Picture, price and link come from your shop and stay up to date.</small></div> } }
      </div><ng-container foot>@if (bad()) { <p class="err grow" role="alert">{{ bad() }}</p> }<button class="btn main" (click)="insert()">{{ f['old'] ? 'Change it' : 'Put it in' }}</button><button class="btn" (click)="form.set(null)">Cancel</button></ng-container></sy-drawer> }
    @if (better(); as b) { <sy-drawer [mid]="true" [width]="720" title="Improve this part" (close)="better.set(null)"><div class="fm"><div class="seg wrap">@for (s of styles; track s[0]) { <button type="button" [class.on]="b['style'] === s[0]" [disabled]="b['busy']" (click)="rewrite(s[0])">{{ s[1] }}</button> }</div>@if (b['style'] === 'translate') { <label class="field half"><span>Into</span><select class="in" [ngModel]="b['lang']" (ngModelChange)="better.set({ ...b, lang: $event }); rewrite('translate')">@for (l of langs(); track l['key']) { <option [value]="l['key']">{{ l['name'] }}</option> }</select></label> }
        <div class="two"><div><h3>Now</h3><div class="paper wr-text sm" #was></div></div><div><h3>New</h3>@if (b['busy']) { <div class="skeleton" style="height:160px"></div> } @else if (!b['html']) { <p class="faint">Choose what should change.</p> }<div class="paper wr-text sm" #neu [hidden]="b['busy'] || !b['html']"></div></div></div></div>
      <ng-container foot><button class="btn main" [disabled]="b['busy'] || !b['html']" (click)="useIt()">Use it</button><button class="btn" (click)="better.set(null)">Leave it as it is</button></ng-container></sy-drawer> }`,
  styles: `:host{display:block}.wbar{position:sticky;top:0;z-index:3;display:flex;flex-wrap:wrap;gap:3px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:12px 12px 0 0;background:var(--surface)}.kind{width:150px;height:34px;margin-right:4px}
    .t{height:34px;min-width:34px;padding:0 8px;border:0;border-radius:8px;background:none;color:var(--ink-2);display:inline-flex;gap:6px;align-items:center;justify-content:center;cursor:pointer;font:inherit;font-size:14px;position:relative}.t:hover{background:var(--sunk);color:var(--ink)}.t.on{background:var(--accent-soft);color:var(--accent)}.t:focus-within{outline:2px solid var(--accent);outline-offset:-1px}.t.off{opacity:.5}.wide span{font-size:13px}.gap{width:1px;height:20px;background:var(--line);margin:0 5px}.ai sy-icon{color:var(--accent)}
    .ctx{position:sticky;top:51px;z-index:2;display:flex;flex-wrap:wrap;gap:9px;align-items:flex-end;padding:10px 12px;border:1px solid var(--line);border-top:0;background:var(--sunk)}.ctx label{display:grid;gap:4px;min-width:200px}.ctx label span{font-size:12.5px;color:var(--ink-2)}.found{flex-basis:100%;list-style:none;margin:0;padding:0;display:grid;gap:2px}.found button{width:100%;text-align:start;border:0;background:none;border-radius:8px;padding:7px 10px;display:flex;gap:12px;justify-content:space-between;font:inherit;cursor:pointer;color:var(--ink)}.found button:hover{background:var(--surface)}.found small{color:var(--ink-3)}
    .paper{min-height:520px;padding:34px max(24px,calc(50% - 350px)) 90px;border:1px solid var(--line);border-top:0;border-radius:0 0 12px 12px;background:var(--surface);font-size:17px;line-height:1.7;outline:0;overflow-wrap:break-word;color:var(--ink)}.paper.empty::before{content:attr(data-hint);color:var(--ink-3);position:absolute;pointer-events:none}
    .paper.sm{min-height:120px;padding:15px 17px;border-top:1px solid var(--line);border-radius:10px;font-size:15px;max-height:46vh;overflow:auto}.fm{display:grid;gap:15px}.half{max-width:260px}.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.two>div{min-width:0}.wrap{flex-wrap:wrap}h3{font-size:14px;margin:0 0 7px}.help{margin:0}
    @media(max-width:1180px){.wide span{display:none}}@media(max-width:700px){.two{grid-template-columns:minmax(0,1fr)}.paper{padding:22px 18px 70px}.wbar{position:static}.ctx{position:static}}`,
})
export class Writer {
  private api = inject(Api); private ui = inject(Ui); value = input(''); label = input('Article'); rtl = input(false); lang = input('en'); base = input(''); ai = input(false); langs = input<Row[]>([]); home = input('blog'); changed = output<string>();
  private el = viewChild.required<ElementRef<HTMLElement>>('el'); private to = viewChild<ElementRef<HTMLInputElement>>('to'); private was = viewChild<ElementRef<HTMLElement>>('was'); private neu = viewChild<ElementRef<HTMLElement>>('neu');
  at = signal<Row & { block: string }>({ block: 'p' }); link = signal<Row | null>(null); found = signal<Row[]>([]); pic = signal<{ alt: string; words: string } | null>(null); part = signal(''); form = signal<Row | null>(null); bad = signal(''); better = signal<Row | null>(null); empty = signal(true); loading = signal(0); styles = STYLES;
  parts = computed(() => ([['products', 'Products', 'bag', 'shop_items'], ['form', 'Form', 'form', 'web_forms'], ['event', 'Event', 'calendar', 'mkt_events'], ['button', 'Button', 'link', ''], ['video', 'Film', 'play', ''], ['contents', 'Contents', 'columns', '']] as const).filter((p) => (this.home() !== 'help' || ['button', 'video', 'contents'].includes(p[0])) && (!p[3] || this.api.has(p[3]))));
  name = (k: string) => PART[k]?.[0] ?? k; ids = computed(() => String(this.form()?.['ids'] ?? '').split(',').filter(Boolean).map(Number)); private last = ''; private range: Range | null = null; private picked: HTMLElement | null = null; private t: any; private names: Record<string, string> = {};
  constructor() {
    effect(() => { const v = this.value(), el = this.el().nativeElement; untracked(() => { if (v !== this.last || !el.childNodes.length) { this.show(v); this.last = v; } }); });
    effect(() => { const b = this.better(), a = this.was()?.nativeElement, n = this.neu()?.nativeElement; if (a && b) a.innerHTML = this.dress(b['from']); if (n && b) n.innerHTML = this.dress(b['html'] || ''); });
    document.execCommand('defaultParagraphSeparator', false, 'p');
  }
  /** What the server cleaned becomes something that can be written in. */
  private dress(html: string): string {
    const d = new DOMParser().parseFromString(html, 'text/html').body;
    for (const x of d.querySelectorAll('details')) { const o = document.createElement('div'); o.className = 'ask'; const q = document.createElement('div'); q.className = 'q'; q.innerHTML = x.querySelector('summary')?.innerHTML || '<br>'; x.querySelector('summary')?.remove(); o.append(q, ...Array.from(x.childNodes)); x.replaceWith(o); }
    for (const x of d.querySelectorAll<HTMLElement>('[data-part]')) this.box(x);
    return d.innerHTML;
  }
  private box(x: HTMLElement) { const k = x.dataset['part']!, more = x.dataset['title'] || x.dataset['text'] || x.dataset['url'] || (k === 'products' ? (x.dataset['ids'] ?? '').split(',').filter(Boolean).length + ' chosen' : x.dataset['id'] ? this.names[k + x.dataset['id']] || this.fetch(k, x.dataset['id']) : ''); x.className = 'part'; x.contentEditable = 'false'; x.textContent = this.name(k) + (more ? ': ' + more : ''); }
  private fetch(k: string, id: string): string { const res = k === 'form' ? 'web_forms' : 'mkt_events'; this.names[k + id] = 'number ' + id; if (this.api.has(res)) this.api.get(`/r/${res}/${id}`).then((r) => { this.names[k + id] = r['name']; for (const x of this.el().nativeElement.querySelectorAll<HTMLElement>(`[data-part=${k}][data-id="${id}"]`)) this.box(x); }).catch(() => 0); return ''; }
  private show(html: string) { const el = this.el().nativeElement; el.innerHTML = this.dress(html); this.tail(); this.picked = null; this.pic.set(null); this.part.set(''); this.empty.set(this.isEmpty()); }
  private isEmpty = () => { const el = this.el().nativeElement; return !el.textContent?.trim() && !el.querySelector('img,.part,table,li,h2,h3,blockquote'); };
  /** There is always a line below the last thing, to go on writing. */
  private tail() { const el = this.el().nativeElement, l = el.lastElementChild; if (!l || l.matches('.part,.ask,figure,table,pre,hr') || !['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'BLOCKQUOTE'].includes(l.tagName)) { const p = document.createElement('p'); p.innerHTML = '<br>'; el.append(p); } }
  /** The text without what only the editor needs. */
  html(from: HTMLElement = this.el().nativeElement): string {
    const d = from.cloneNode(true) as HTMLElement;
    for (const x of d.querySelectorAll<HTMLElement>('.part')) { x.textContent = ''; x.removeAttribute('class'); x.removeAttribute('contenteditable'); }
    for (const x of d.querySelectorAll('.ask')) { const o = document.createElement('details'), s = document.createElement('summary'), q = x.querySelector('.q'); s.innerHTML = q?.innerHTML ?? ''; q?.remove(); o.append(s, ...Array.from(x.childNodes)); if (s.textContent?.trim() || o.textContent?.trim()) x.replaceWith(o); else x.remove(); }
    for (const x of d.querySelectorAll('.picked')) { x.classList.remove('picked'); if (!x.className) x.removeAttribute('class'); }
    for (const x of d.querySelectorAll('p')) if (!x.textContent?.trim() && !x.querySelector('img')) x.remove();
    return d.innerHTML;
  }
  typed() { this.tail(); this.empty.set(this.isEmpty()); clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 250); this.look(); }
  /** What is written goes to the page at once, for example before it is saved. */
  flush() { clearTimeout(this.t); const v = this.html(); if (v !== this.last) { this.last = v; this.changed.emit(v); } }
  private inside() { const s = getSelection(); return s && s.rangeCount && this.el().nativeElement.contains(s.anchorNode) ? s : null; }
  private near(tag: string): HTMLElement | null { const s = this.inside(); if (!s) return null; const n = s.anchorNode, e = n instanceof HTMLElement ? n : n?.parentElement; const x = e?.closest<HTMLElement>(tag) ?? null; return x && x !== this.el().nativeElement && this.el().nativeElement.contains(x) ? x : null; }
  /** A press on a button does not take the cursor out of the text. */
  hold(e: Event) { if (!['INPUT', 'SELECT', 'OPTION'].includes((e.target as HTMLElement).tagName)) e.preventDefault(); }
  look() { const s = this.inside(); if (!s) return; this.range = s.getRangeAt(0).cloneRange(); const b = this.near('h2,h3,blockquote,pre'), l = this.near('ul,ol'); this.at.set({ block: b?.tagName.toLowerCase() ?? 'p', bold: document.queryCommandState('bold') && !this.near('h2,h3,th,.q'), italic: document.queryCommandState('italic'), link: this.near('a')?.getAttribute('href') ?? '', list: l?.tagName.toLowerCase() ?? '', table: !!this.near('table') }); }
  back() { const el = this.el().nativeElement, r = this.range; el.focus({ preventScroll: true }); const s = getSelection()!; if (r && el.contains(r.startContainer)) { this.range = r; s.removeAllRanges(); s.addRange(r); } else { s.selectAllChildren(el); s.collapseToEnd(); } }
  run(cmd: string, v?: string) { this.back(); document.execCommand('styleWithCSS', false, 'false'); document.execCommand(cmd, false, v); this.typed(); }
  block(k: string) { this.back(); const q = this.near('blockquote'); if (q && k !== 'blockquote') { const p = this.near('p') ?? q; if (p !== q) { q.after(...Array.from(q.childNodes)); q.remove(); } } if (k !== 'p' || this.near('h2,h3,h4,pre,blockquote')) document.execCommand('formatBlock', false, k); this.typed(); }
  plain() { this.back(); document.execCommand('removeFormat'); document.execCommand('unlink'); if (this.near('h2,h3,h4,pre,blockquote')) this.block('p'); this.typed(); }
  /** Something new comes below the paragraph in which somebody writes. */
  private below(html: string) {
    this.back(); const el = this.el().nativeElement, d = document.createElement('div'); d.innerHTML = html; let at: Node | null = getSelection()?.anchorNode ?? null; while (at && at.parentNode !== el) at = at.parentNode;
    const l = Array.from(d.childNodes); if (at instanceof HTMLElement && at.tagName === 'P' && !at.textContent?.trim() && !at.querySelector('img')) at.replaceWith(...l); else if (at) (at as ChildNode).after(...l); else el.append(...l);
    this.tail(); const next = (l[l.length - 1] as HTMLElement).nextElementSibling, first = d.querySelector('.q,td,th') ?? (l[0] as HTMLElement).querySelector?.('.q,th'); this.caret((first ?? next ?? l[l.length - 1]) as Node); this.typed(); return l[0] as HTMLElement;
  }
  private caret(n: Node, end = false) { const s = getSelection()!, r = document.createRange(); r.selectNodeContents(n); r.collapse(!end); s.removeAllRanges(); s.addRange(r); this.range = r.cloneRange(); }
  // links
  askLink() { this.back(); this.look(); const a = this.near('a'); if (a) { const r = document.createRange(); r.selectNodeContents(a); this.range = r; } this.link.set({ url: a?.getAttribute('href') ?? '', old: !!a }); this.found.set([]); setTimeout(() => this.to()?.nativeElement.focus()); }
  find(q: string) { this.link.update((l) => l && { ...l, url: q }); if (q.length < 2 || /^(https?:|mailto:|tel:|\/|#)/i.test(q)) return this.found.set([]); this.api.get(`/r/${this.home() === 'help' ? 'help_articles' : 'blog_posts'}?size=6&q=` + encodeURIComponent(q)).then((r) => this.link() && this.found.set(r.rows)).catch(() => 0); }
  setLink(u: string) { u = u.trim(); if (u && !/^(https?:|mailto:|tel:|\/|#)/i.test(u)) { if (/^[\w.+-]+@[\w-]+\.\w+$/.test(u)) u = 'mailto:' + u; else if (/^[\w-]+(\.[\w-]+)+/.test(u)) u = 'https://' + u; else return this.ui.say('Write an address, or choose one of your articles.', 'error'); } this.link.set(null); this.found.set([]); this.back(); if (!u) document.execCommand('unlink'); else if (getSelection()?.isCollapsed) document.execCommand('insertHTML', false, `<a href="${esc(u)}">${esc(u.replace(/^(https?:\/\/|mailto:|tel:)/, ''))}</a>`); else document.execCommand('createLink', false, u); this.typed(); }
  // pictures, parts and tables
  async upload(f: File) { const d = new FormData(); d.set('file', f); this.loading.update((n) => n + 1); const r = await this.ui.run(this.api.post(this.home() === 'help' ? '/help/picture' : '/outreach-picture', d)); this.loading.update((n) => n - 1); if (r) this.pick(this.below(`<figure><img src="${esc(new URL(r.url, location.origin).pathname)}" alt=""></figure>`).querySelector('img')); }
  click(e: MouseEvent) { const x = e.target as HTMLElement, a = x.closest('a'); if (a) e.preventDefault(); this.pick(x.closest<HTMLElement>('img,.part')); }
  private pick(x: HTMLElement | null) { this.picked?.classList.remove('picked'); this.picked = x; x?.classList.add('picked'); this.pic.set(x?.tagName === 'IMG' ? { alt: x.getAttribute('alt') ?? '', words: x.closest('figure')?.querySelector('figcaption')?.textContent ?? '' } : null); this.part.set(x?.classList.contains('part') ? x.textContent! : ''); }
  setPic(v: Partial<{ alt: string; words: string }>) { const x = this.picked!, p = { ...this.pic()!, ...v }; this.pic.set(p); x.setAttribute('alt', p.alt); let f = x.closest('figure'); if (!f) { f = document.createElement('figure'); const b = x.closest('p') ?? x; b.before(f); f.append(x); if (b !== x && !b.textContent?.trim()) b.remove(); } let c = f.querySelector('figcaption'); if (p.words) { if (!c) f.append((c = document.createElement('figcaption'))); c.textContent = p.words; } else c?.remove(); this.typed(); }
  cutPicked() { const x = this.picked!; (x.closest('figure') ?? x).remove(); this.pick(null); this.typed(); }
  table() { this.below('<table><thead><tr><th><br></th><th><br></th><th><br></th></tr></thead><tbody>' + '<tr><td><br></td><td><br></td><td><br></td></tr>'.repeat(2) + '</tbody></table>'); }
  grid(what: string) {
    const c = this.near('td,th') as HTMLTableCellElement | null, t = this.near('table') as HTMLTableElement | null; if (!t) return; const row = c?.closest('tr'), i = c?.cellIndex ?? 0;
    if (what === '-all' || (what === '-row' && t.rows.length < 2) || (what === '-col' && t.rows[0].cells.length < 2)) { const n = t.nextElementSibling; t.remove(); this.tail(); this.caret(n ?? this.el().nativeElement.lastElementChild!); }
    else if (what === 'row') { const r = document.createElement('tr'); r.innerHTML = '<td><br></td>'.repeat(t.rows[0].cells.length); if (row?.parentElement?.tagName === 'TBODY') row.after(r); else (t.tBodies[0] ?? t.createTBody()).prepend(r); this.caret(r.cells[0]); }
    else if (what === 'col') for (const r of Array.from(t.rows)) { const n = document.createElement(r.parentElement?.tagName === 'THEAD' ? 'th' : 'td'); n.innerHTML = '<br>'; (r.cells[i] ?? r.cells[r.cells.length - 1]).after(n); }
    else if (what === '-row') { row?.remove(); this.caret(t.rows[0].cells[0]); } else { for (const r of Array.from(t.rows)) r.cells[i]?.remove(); this.caret(t.rows[0].cells[0]); }
    this.typed();
  }
  ask() { const a = this.near('.ask'); if (a) { const n = document.createElement('div'); n.className = 'ask'; n.innerHTML = '<div class="q"><br></div><p><br></p>'; a.after(n); this.caret(n.firstElementChild!); this.typed(); } else this.below('<div class="ask"><div class="q"><br></div><p><br></p></div>'); }
  begin(k: string) { this.bad.set(''); if (k === 'contents') this.below('<div data-part="contents" class="part" contenteditable="false">' + this.name(k) + '</div>'); else this.form.set({ kind: k }); }
  change() { const x = this.picked!; this.bad.set(''); if (x.dataset['part'] === 'contents') return; this.form.set({ ...x.dataset, kind: x.dataset['part'], old: x }); }
  put(v: Row) { this.form.update((f) => f && { ...f, ...v }); }
  insert() {
    const f = this.form()!, k = f['kind'], no = k === 'video' && !FILM.test(f['url'] ?? '') ? 'Take the address of a film on YouTube or Vimeo.' : k === 'button' && !(f['text'] && /^(https?:\/\/|\/|mailto:|tel:)/.test(f['url'] ?? '')) ? 'Write the words and an address that starts with https://' : (k === 'form' || k === 'event') && !f['id'] ? 'Choose one first.' : k === 'products' && !f['ids'] ? 'Choose at least one product.' : ''; if (no) return this.bad.set(no);
    const x = document.createElement('div'); x.dataset['part'] = k; for (const a of { form: ['id', 'title', 'button'], button: ['text', 'url'], products: ['ids'], video: ['url', 'title'], event: ['id'] }[k as string] ?? []) if (f[a]) x.dataset[a] = String(f[a]); if (f['label']) this.names[k + f['id']] = f['label']; this.box(x); this.form.set(null);
    if (f['old']) { f['old'].replaceWith(x); this.pick(x); this.typed(); } else this.below(x.outerHTML);
  }
  // keys and pasting
  key(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.askLink(); return; }
    if (this.picked && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); this.cutPicked(); return; }
    if (this.picked) this.pick(null);
    const q = this.near('.q'); if (q && e.key === 'Enter') { e.preventDefault(); let n = q.nextElementSibling; if (!n) { n = document.createElement('p'); n.innerHTML = '<br>'; q.after(n); } this.caret(n); return; }
    const a = this.near('.ask'); if (a && e.key === 'Enter' && !this.near('p')?.textContent?.trim()) { e.preventDefault(); const p = this.near('p'); if (p?.previousElementSibling?.matches('p')) p.remove(); let n = a.nextElementSibling; if (!n) { this.tail(); n = a.nextElementSibling; } this.caret(n!); this.typed(); return; }
    if (e.key === ' ') { const s = this.inside(), n = s?.anchorNode; if (s?.isCollapsed && n?.nodeType === 3 && this.near('p') && !this.near('li,td,th,.ask,blockquote')) { const w = n.textContent!.slice(0, s.anchorOffset), k = ({ '##': 'h2', '#': 'h2', '###': 'h3', '>': 'blockquote', '-': 'ul', '*': 'ul', '1.': 'ol' } as Row)[w]; if (k && n === this.near('p')!.firstChild) { e.preventDefault(); const r = document.createRange(); r.setStart(n, 0); r.setEnd(n, w.length); s.removeAllRanges(); s.addRange(r); document.execCommand('delete'); if (k === 'ul') document.execCommand('insertUnorderedList'); else if (k === 'ol') document.execCommand('insertOrderedList'); else document.execCommand('formatBlock', false, k); this.typed(); } } }
  }
  async paste(e: ClipboardEvent) {
    const d = e.clipboardData; if (!d) return; e.preventDefault(); this.look(); const file = Array.from(d.files).find((f) => f.type.startsWith('image/')), html = d.getData('text/html'), text = d.getData('text/plain').trim();
    if (file && !html) return void this.upload(file);
    if (FILM.test(text) && !text.includes('\n')) { const x = document.createElement('div'); x.dataset['part'] = 'video'; x.dataset['url'] = text; this.box(x); this.below(x.outerHTML); return; }
    if (/^https?:\/\/\S+$/.test(text)) return this.setLink(text);
    if (html) { const r = await this.ui.run(this.api.post(`/${this.home()}/clean`, { html })); if (r) { this.back(); const one = /^<p>((?:(?!<\/?(?:p|h\d|ul|ol|table|figure|div|blockquote)\b).)*)<\/p>$/s.exec(r.html); if (one) document.execCommand('insertHTML', false, one[1]); else this.below(this.dress(r.html)); this.typed(); } return; }
    if (!text) return; const lines = text.split(/\n\s*\n/); this.back(); if (lines.length === 1) document.execCommand('insertText', false, text); else this.below(lines.map((l) => `<p>${esc(l).replace(/\n/g, '<br>')}</p>`).join('')); this.typed();
  }
  drop(e: DragEvent) { const f = Array.from(e.dataTransfer?.files ?? []).find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); this.upload(f); } else if (e.dataTransfer?.types.includes('text/html')) setTimeout(() => this.typed()); }
  // help
  private chosen: HTMLElement[] = [];
  improve() {
    this.back(); const s = this.inside(), el = this.el().nativeElement, r = s?.rangeCount ? s.getRangeAt(0) : null; this.chosen = r ? (Array.from(el.children) as HTMLElement[]).filter((x) => r.intersectsNode(x) && x.textContent?.trim()) : [];
    if (!this.chosen.length) return this.ui.say('Put the cursor into a paragraph, or choose some text.', 'error'); const d = document.createElement('div'); d.append(...this.chosen.map((x) => x.cloneNode(true))); this.better.set({ from: this.html(d), html: '', style: '', lang: this.lang() });
  }
  async rewrite(style: string) { this.better.update((b) => b && { ...b, style, html: '', busy: true }); const b = this.better()!; try { const r = await this.api.post(`/${this.home()}/write`, { do: 'better', style, body: b['from'], lang: b['lang'] }); this.better.update((x) => x && { ...x, busy: false, html: r.body }); } catch (e) { this.ui.err(e); this.better.update((x) => x && { ...x, busy: false }); } }
  useIt() { const b = this.better()!, d = document.createElement('div'); d.innerHTML = this.dress(b['html']); const l = this.chosen.filter((x) => x.isConnected); if (l.length) { l[0].before(...Array.from(d.childNodes)); l.forEach((x) => x.remove()); } this.better.set(null); this.typed(); }
}
