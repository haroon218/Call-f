import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Icon } from '../core/icons';
import { Row } from '../core/util';

export const PAPER: Record<string, [string, string]> = { draft: ['Draft', ''], sent: ['Out', 'accent'], done: ['Signed', 'free'], declined: ['Declined', 'bad'], expired: ['Ran out', 'wrapup'], cancelled: ['Withdrawn', ''] };
/** A document to read is never signed: it is out until somebody withdraws it. */
export const paperSays = (x: Row) => (x['does'] === 'read' && x['state'] === 'sent' ? 'Shared' : PAPER[x['state']]?.[0] ?? x['state']);

/** The documents of a contact or of a deal. */
@Component({
  selector: 'sy-paper-box', imports: [RouterLink, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on && rows(); as l) { @if (l.length || edit) { <section class="panel pad"><div class="row"><h2 class="grow">Documents</h2>@if (edit) { <a class="btn small" routerLink="/documents" [queryParams]="deal() ? { new: 1, deal: deal() } : { new: 1, contact: contact() }"><sy-icon name="plus" [size]="14" />New document</a> }</div>
    @for (q of l; track q['id']) { <a class="q" [routerLink]="'/documents/' + q['id']"><span class="grow cut"><b>{{ q['title'] }}</b><small>{{ who(q) }}</small></span><span class="st">{{ says(q) }}</span></a> } @empty { <p class="faint">None yet.</p> }</section> } }`,
  styles: `h2{font-size:15px;margin:0}section{display:grid;gap:8px}.q{display:flex;gap:12px;padding:8px 0;border-top:1px solid var(--line);color:inherit;font-size:14px}.q:hover b{color:var(--accent)}.q>span{min-width:0}.st{white-space:nowrap;color:var(--ink-2)}small{display:block;color:var(--ink-3)}p{margin:0}`,
})
export class PaperBox {
  private api = inject(Api); contact = input<number | null>(null); deal = input<number | null>(null); on = this.api.can('papers.view') && !!this.api.def('papers'); edit = this.api.can('papers.edit'); d = signal<Row | null>(null); rows = computed<Row[] | null>(() => this.d()?.['rows'] ?? null); says = paperSays;
  who = (q: Row) => { const l = q['people'].filter((x: Row) => x['does'] === 'sign' || x['does'] === 'approve'), n = l.filter((x: Row) => x['status'] === 'done').length; return q['does'] === 'read' ? (q['looks'] === 1 ? 'Opened once' : `Opened ${q['looks']} times`) : `${n} of ${l.length} signed`; };
  constructor() { effect(() => { this.contact(); this.deal(); untracked(() => this.load()); }); inject(Live).soon(['papers'], () => this.load(), inject(DestroyRef), 800); }
  load() { const c = this.contact(), d = this.deal(); if (this.on && (c || d)) this.api.get(`/paper-list?limit=8&${d ? 'deal=' + d : 'contact=' + c}`).then((r) => this.d.set(r)).catch(() => 0); }
}
