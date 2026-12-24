import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Row } from '../core/util';
import { KIT, Table } from '../kit';

/** Everything that customers asked for, until it is solved. */
@Component({
  selector: 'sy-tickets', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Tickets</h1><p>What customers asked for, by email, on your support page, on the phone or in a chat, until it is solved.</p></div>@if (edit) { <button class="btn main" (click)="add.set(true)"><sy-icon name="plus" [size]="16" />New ticket</button> }</div>
    <div class="kpis" role="group" aria-label="Show only">@for (v of views; track v[0]) { <button type="button" [class.on]="view() === v[0]" [attr.aria-pressed]="view() === v[0]" [class.late]="v[0] === 'late' && n()?.['late']" [class.hot]="v[0] === 'soon' && n()?.['soon']" (click)="pick(v[0])"><b>{{ n()?.[v[0]] ?? '–' }}</b><span>{{ v[1] }}</span></button> }</div>
    <sy-table res="tickets" [extra]="only[view()] ?? {}" [noAdd]="true" [custom]="true" (opened)="router.navigate(['/tickets', $event['id']])" /></div>
    @if (add()) { <sy-new-ticket (close)="add.set(false)" (made)="router.navigate(['/tickets', $event])" /> }`,
  styles: '.kpis button{text-align:left;position:relative}.kpis button:hover{background:var(--accent-soft)}.kpis .on{background:var(--accent-soft);box-shadow:inset 0 -3px var(--accent)}',
})
export class Tickets {
  private api = inject(Api); router = inject(Router); t = viewChild.required(Table); open = input<string>(); add = signal(false); edit = this.api.can('tickets.edit'); n = signal<Row | null>(null);
  views = [['open', 'Not solved yet'], ['asked', 'Wait for our answer'], ['soon', 'Due within an hour'], ['late', 'Late'], ['nobody', 'Nobody has it'], ['mine', 'Mine']]; view = signal('open');
  only: Record<string, Row> = { open: { status: '!resolved' }, asked: { is: 'asked' }, soon: { is: 'soon' }, late: { is: 'late' }, nobody: { assignee_id: 'null', status: 'open' }, mine: { assignee_id: 'me', status: '!resolved' } };
  constructor() { this.count(); let w: any; inject(Live).on('changed', (c) => { if (c?.res === 'tickets') { clearTimeout(w); w = setTimeout(() => this.count(), 600); } }, inject(DestroyRef)); }
  ngOnInit() { if (this.open()) this.router.navigate(['/tickets', this.open()], { replaceUrl: true }); }
  pick(v: string) { this.view.set(this.view() === v ? '' : v); }
  async count() { this.n.set(await this.api.get('/tickets/counts').catch(() => null)); }
}
