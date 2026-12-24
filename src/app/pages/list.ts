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
    <sy-table [res]="res()" [start]="start()" (changed)="reload() && api.loadMe()" /></div>`,
})
export class List { api = inject(Api); desk = inject(Desk); res = input.required<string>(); heading = input(''); about = input(''); start = input(''); dial = input(''); hint = input(''); reload = input(false); }
