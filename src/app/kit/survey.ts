import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Api } from '../core/api';
import { Pick } from './basic';

const USES = /\{\{\s*survey_(\d+)\s*\}\}/;

/** Puts the link of a survey into a message. Each person gets an own link, so that the answer has a name. */
@Component({
  selector: 'sy-survey', imports: [Pick], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on) { @if (used()) { <small class="help">The link leads each person to their own page of the survey.</small> } @else if (open()) { <sy-pick ref="surveys" label="Survey" placeholder="Choose a survey" [value]="null" (chosen)="pick($event)" /> } @else { <button type="button" class="lnk" (click)="open.set(true)">Ask with a survey</button> } }`,
  styles: ':host{display:grid;gap:5px;justify-items:start}sy-pick{width:100%;max-width:360px}.lnk{color:var(--accent);font-weight:560;font-size:13px}',
})
export class SurveyPick {
  private api = inject(Api); on = this.api.has('surveys'); text = input(''); put = output<string>(); open = signal(false); used = computed(() => USES.test(this.text()));
  pick(r: any) { if (r?.['id']) { this.put.emit(`{{survey_${r['id']}}}`); this.open.set(false); } }
}
