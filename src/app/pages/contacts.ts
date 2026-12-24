import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT, Table } from '../kit';

@Component({
  selector: 'sy-contacts', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Contacts</h1><p>Everyone you talk to, with every call, message and order in one place.</p></div>
        <div class="row wrap">@if (edit) { <button class="btn" (click)="dup()"><sy-icon name="users" [size]="16" />Find duplicates</button><button class="btn" (click)="imp.set(true)"><sy-icon name="upload" [size]="16" />Import</button> }<button class="btn" (click)="api.save('/contacts/export', 'contacts.csv')"><sy-icon name="download" [size]="16" />Export</button></div></div>
      <sy-table res="contacts" [custom]="true" start="-created_at" [extra]="mine() ? { owner_id: 'me' } : {}" (opened)="router.navigate(['/contacts', $event['id']])" (changed)="$event['id'] && !$event['deleted'] && router.navigate(['/contacts', $event['id']])">
        <div tools class="seg"><button [class.on]="!mine()" (click)="mine.set(false)">Everyone</button><button [class.on]="mine()" (click)="mine.set(true)">Mine</button></div>
        <ng-template #actions let-c>@if (desk.usesPhone() && c.phone) { <button class="icon" (click)="desk.dial(c.phone)" [attr.aria-label]="'Call ' + c.name"><sy-icon name="phone" [size]="16" /></button> }</ng-template>
      </sy-table>
    </div>
    @if (imp()) { <sy-import (close)="imp.set(false)" (imported)="t().load()" /> }
    @if (dups(); as d) { <sy-drawer title="Possible duplicates" [width]="620" (close)="dups.set(null)"><div class="stack">@for (g of d; track g['value']) { <section class="panel pad"><p class="faint">Same {{ g['why'] }}: {{ g['value'] }}</p>@for (p of g['people']; track p.id; let i = $index) { <div class="row p"><span class="face">{{ p.name | initials }}</span><div class="grow"><b>{{ p.name }}</b><small>{{ p.phone }} {{ p.email }}, added {{ p.created_at | day }}</small></div>@if (i) { <button class="btn small" (click)="merge(g['people'][0], p)">Merge into {{ g['people'][0].name }}</button> } @else { <span class="tag accent">Keeps</span> }</div> }</section> } @empty { <div class="empty"><h3>No duplicates</h3><p>No two contacts share a phone number or an email.</p></div> }</div></sy-drawer> }`,
  styles: '.p{padding:8px 0}small{display:block;color:var(--ink-3)}',
})
export class Contacts {
  api = inject(Api); router = inject(Router); desk = inject(Desk); private ui = inject(Ui); t = viewChild.required(Table);
  edit = this.api.can('contacts.edit'); mine = signal(false); imp = signal(false); dups = signal<Row[] | null>(null);
  async dup() { this.dups.set((await this.ui.run(this.api.get('/contacts/duplicates'))) ?? null); }
  async merge(a: Row, b: Row) { if (await this.ui.confirm('Merge these two?', `Everything of ${b['name']} moves to ${a['name']}. This cannot be undone.`, 'Merge')) { await this.ui.run(this.api.post('/contacts/merge', { keep: a['id'], drop: b['id'] }), 'Merged.'); this.dup(); this.t().load(); } }
}
