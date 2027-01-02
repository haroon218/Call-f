import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, output, signal, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Row } from '../core/util';

/** Finds a help article and puts its link into an answer. */
@Component({
  selector: 'sy-help-link', imports: [Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on) { <button type="button" class="icon" title="Help article" aria-label="Help article" [attr.aria-expanded]="open()" (click)="flip()"><sy-icon name="help" [size]="17" /></button>
    @if (open()) { <div class="pop" role="dialog" aria-label="Help article"><input #q class="in" type="search" placeholder="Search help articles" aria-label="Search help articles" (input)="type(q.value)" (keydown.enter)="$event.preventDefault()">@if (rows(); as l) { @for (a of l; track a['id']) { <button type="button" (click)="use(a)"><b dir="auto">{{ a['name'] }}</b><span dir="auto">{{ a['who'] === 'team' ? 'Only your team. The text is inserted, not a link.' : a['summary'] }}</span></button> } @empty { <p>{{ q.value ? 'No article fits.' : 'Type what the customer asks.' }}</p> } }</div> } }`,
  styles: ':host{position:relative;display:inline-flex}.pop{position:absolute;bottom:calc(100% + 8px);left:0;width:min(400px,80vw);max-height:340px;overflow:auto;background:var(--raised);border:1px solid var(--line);border-radius:10px;box-shadow:var(--pop);padding:8px;display:grid;gap:2px;z-index:6}.pop button{display:grid;gap:1px;text-align:start;border:0;background:none;padding:8px 10px;border-radius:7px;font:inherit;font-size:13px;color:var(--ink-2);cursor:pointer}.pop button:hover,.pop button:focus-visible{background:var(--accent-soft)}.pop b{color:var(--ink);font-weight:600}.pop span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pop p{margin:0;padding:10px;color:var(--ink-3);font-size:13px}.pop .in{margin-bottom:4px}',
})
export class HelpLink {
  private api = inject(Api); private el = inject(ElementRef).nativeElement as HTMLElement; private field = viewChild<ElementRef<HTMLInputElement>>('q'); on = this.api.can('help.edit|tickets.view|inbox.view') && this.api.mod('crm|webchat|chatapps'); open = signal(false); rows = signal<Row[] | null>(null); pick = output<string>(); private t: any; private no = 0;
  flip() { this.open.set(!this.open()); this.rows.set([]); if (this.open()) setTimeout(() => this.field()?.nativeElement.focus()); }
  type(v: string) { clearTimeout(this.t); this.t = setTimeout(async () => { const n = ++this.no, r = await this.api.get('/help/find?q=' + encodeURIComponent(v)).catch(() => null); if (n === this.no) { this.open_ = r?.open; this.rows.set(r?.articles ?? []); } }, 200); }
  private open_ = false;
  use(a: Row) { this.open.set(false); this.pick.emit(a['who'] === 'team' || !this.open_ ? a['summary'] || a['name'] : `${a['name']}: ${a['url']}`); }
  @HostListener('document:pointerdown', ['$event']) out(e: Event) { if (this.open() && !this.el.contains(e.target as Node)) this.open.set(false); }
  @HostListener('keydown.escape', ['$event']) esc(e: Event) { if (this.open()) { e.stopPropagation(); this.open.set(false); } }
}
