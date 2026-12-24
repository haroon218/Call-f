import { MailStep } from './mailstep';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../core/icons';
import { PIPES } from '../core/util';
import { Days, Drawer, Pairs, Pick, Player, Rows, Week, Words } from './basic';
import { CallPanel } from './callpanel';
import { CallDetail, Person } from './person';
import { Dialer } from './dialer';
import { Import } from './import';
import { FieldInput, Record_ } from './record';
import { Filters } from './filters';
import { Table } from './table';
import { Tel } from './tel';
import { Send } from './send';
import { Voice } from './voice';
export * from './filters'; export * from './voice'; export * from './basic'; export * from './record'; export * from './table'; export * from './person'; export * from './callpanel'; export * from './import'; export * from './dialer'; export * from './tel';
/** What most pages need. */
export const KIT = [MailStep, FormsModule, RouterLink, RouterLinkActive, Icon, ...PIPES, Drawer, Pick, Words, Rows, Pairs, Days, Week, Player, FieldInput, Record_, Filters, Table, CallDetail, Person, CallPanel, Dialer, Import, Tel, Send, Voice];
