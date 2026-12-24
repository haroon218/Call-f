import { ChangeDetectionStrategy, Component, inject, input, signal, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT, Table } from '../kit';

@Component({
  selector: 'sy-tickets', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Tickets</h1><p>Problems customers reported, until they are solved.</p></div><div class="seg">@for (v of views; track v[0]) { <button [class.on]="view() === v[0]" (click)="view.set(v[0])">{{ v[1] }}</button> }</div></div>
      <sy-table res="tickets" [extra]="filters[view()]" start="-created_at" [custom]="true" (opened)="form.set($event['id'])"><ng-template #actions let-t>@if (edit && t.status !== 'resolved') { <button class="btn small" (click)="solve(t)">Resolve</button> }</ng-template></sy-table></div>
    @if (form(); as f) { <sy-record res="tickets" [id]="f" (close)="form.set(null)" (saved)="t().load()" /> }`,
})
export class Tickets {
  private api = inject(Api); private ui = inject(Ui); t = viewChild.required(Table); open = input<string>(); form = signal<number | null>(null); edit = this.api.can('tickets.edit');
  views: [string, string][] = [['open', 'Open'], ['waiting', 'Waiting'], ['mine', 'Mine'], ['none', 'Unassigned'], ['all', 'All']]; view = signal('open');
  filters: Record<string, Row> = { open: { status: 'open' }, waiting: { status: 'waiting' }, mine: { assignee_id: 'me' }, none: { assignee_id: 'null' }, all: {} };
  ngOnInit() { if (this.open()) this.form.set(+this.open()!); }
  async solve(t: Row) { if (await this.ui.run(this.api.patch('/r/tickets/' + t['id'], { status: 'resolved' }).then(() => true), 'Resolved.')) this.t().load(); }
}
