import { ChangeDetectionStrategy, Component, input, numberAttribute } from '@angular/core';
import { KIT } from '../kit';
@Component({ selector: 'sy-contact', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush, template: '<div class="page"><p style="margin-bottom:12px"><a routerLink="/contacts">Contacts</a></p><sy-person [id]="id()" /></div>' })
export class Contact { id = input.required({ transform: numberAttribute }); }
