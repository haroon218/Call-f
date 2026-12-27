import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Api } from '../core/api';
import { Pick } from './basic';

/** Puts the link of a survey or an event into a message. Each person gets an own link to a survey, so that the answer has a name. */
@Component({
  selector: 'sy-survey', imports: [Pick], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (has('survey')) { <small class="help">The link leads each person to their own page of the survey.</small> }@if (has('event')) { <small class="help">The link leads to the page of the event, where people register.</small> }
    @if (open(); as k) { <sy-pick [ref]="k === 'survey' ? 'surveys' : 'mkt_events'" [label]="k === 'survey' ? 'Survey' : 'Event'" [placeholder]="k === 'survey' ? 'Choose a survey' : 'Choose an event'" [value]="null" (chosen)="pick(k, $event)" /> } @else { <span>@if (surveys && !has('survey')) { <button type="button" class="lnk" (click)="open.set('survey')">Ask with a survey</button> }@if (events && !has('event')) { <button type="button" class="lnk" (click)="open.set('event')">Invite to an event</button> }</span> }`,
  styles: ':host{display:grid;gap:5px;justify-items:start}sy-pick{width:100%;max-width:360px}span{display:flex;flex-wrap:wrap;gap:4px 18px}.lnk{color:var(--accent);font-weight:560;font-size:13px}',
})
export class SurveyPick {
  private api = inject(Api); surveys = this.api.has('surveys'); events = this.api.has('mkt_events'); text = input(''); put = output<string>(); open = signal<'' | 'survey' | 'event'>(''); private used = computed(() => ['survey', 'event'].filter((k) => new RegExp(`\\{\\{\\s*${k}_\\d+\\s*\\}\\}`).test(this.text()))); has = (k: string) => this.used().includes(k);
  pick(k: string, r: any) { if (r?.['id']) { this.put.emit(`{{${k}_${r['id']}}}`); this.open.set(''); } }
}
