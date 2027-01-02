import { ChangeDetectionStrategy, Component, inject, input, numberAttribute, signal } from '@angular/core';
import { Api } from '../core/api';
import { AccountBox } from '../kit/accountbox';
import { ProjectBox } from '../kit/projectkit';
import { VisitBox } from '../kit/visitkit';
import { FileBox } from '../kit/files';
import { Ask } from '../kit/talk';
import { KIT } from '../kit';
import { Buttons, Related } from '../kit/more';
import { ParcelBox } from './parcels';
import { ReturnBox } from './returns';
import { PayBox, PayNew } from './payments';
@Component({ selector: 'sy-contact', imports: [Ask, ...KIT, Buttons, PayBox, PayNew, ParcelBox, ReturnBox, Related, FileBox, AccountBox, ProjectBox, VisitBox], changeDetection: ChangeDetectionStrategy.OnPush, template: `<div class="page"><p style="margin-bottom:12px"><a routerLink="/contacts">Contacts</a></p><sy-person [id]="id()"><sy-buttons res="contacts" [ids]="[id()]" />@if (pay) { <button class="btn" (click)="ask.set(true)"><sy-icon name="card" [size]="16" />Ask for a payment</button> }@if (data) { <a class="btn" routerLink="/data-requests" [queryParams]="{ contact: id() }"><sy-icon name="clipboard" [size]="16" />Their data</a> }</sy-person><sy-pay-box style="margin-top:16px" [contact]="id()" [quiet]="true" /><sy-parcel-box [contact]="id()" [quiet]="true" /><sy-return-box [contact]="id()" [quiet]="true" /><sy-project-box [contact]="+id()" /><sy-visit-box style="margin-top:16px" [id]="id()" /><sy-files style="display:block;margin-top:16px" res="contacts" [id]="id()" /><sy-account-box style="margin-top:16px" [id]="id()" /><sy-shares style="margin-top:16px" res="contacts" [id]="id()" /><sy-ask res="contacts" [id]="id()" [box]="true" /><sy-related style="margin-top:16px" res="contacts" [id]="id()" /></div>@if (ask()) { <sy-pay-new [contact]="id()" (close)="ask.set(false)" /> }` })
export class Contact { private api = inject(Api); pay = this.api.can('payments.view') && this.api.has('payments'); data = this.api.can('privacy.edit'); ask = signal(false); id = input.required({ transform: numberAttribute }); }
