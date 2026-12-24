import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** A page that is one list. What it shows comes from the route. */
@Component({
  selector: 'sy-list', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>{{ heading() }}</h1><p>{{ about() }}</p></div></div>
    @if (hint()) { <p class="note" style="margin-bottom:14px">{{ hint() }}</p> }
    @if (dial() && desk.usesPhone()) { <sy-table [res]="res()" [start]="start()"><ng-template #actions let-r><button class="btn small" (click)="desk.dial(r[dial()])"><sy-icon name="phone" [size]="14" />Call</button></ng-template></sy-table> }
    @else { <sy-table [res]="res()" [start]="start()" /> }</div>`,
})
export class List { api = inject(Api); desk = inject(Desk); res = input.required<string>(); heading = input(''); about = input(''); start = input(''); dial = input(''); hint = input(''); }
