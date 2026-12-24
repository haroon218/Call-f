import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';
import { Pick } from './basic';

/** The scores of one call: what was asked, why there are so many points, and what people say about it. */
@Component({
  selector: 'sy-scores', imports: [NgTemplateOutlet, FormsModule, Icon, Pick, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (r of reviews(); track r['id']) {
      <article [attr.data-review]="r['id']">
        <div class="sum"><b [class]="'big num ' + (r['score'] < r['target'] ? 'low' : '')">{{ r['score'] | money }}%</b><div class="grow"><b>{{ r['form'] }}</b><small>{{ said(r) }}</small></div>
          @if (r['state'] === 'disputed') { <span class="tag ring">Not agreed</span> } @else if (r['fatal']) { <span class="tag bad">Failed</span> } @else if (r['score'] < r['target']) { <span class="tag bad">Below {{ r['target'] }}%</span> } @else { <span class="tag free">Good</span> }</div>
        @if (edit() === r['id']) { <ng-container [ngTemplateOutlet]="form" [ngTemplateOutletContext]="{ $implicit: r }" /> } @else {
          @if (r['fatal']) { <p class="note bad">A question that must not fail got no points, so the whole score is zero.</p> }
          <ul>@for (q of r['criteria']; track $index; let i = $index) { @let p = r['scores'][i]; <li><div class="row"><span class="grow">{{ q.label }}</span><b class="num">{{ p === null || p === undefined ? 'Does not fit' : (p | money) + ' of ' + q.max }}</b></div>
            @if (p !== null && p !== undefined) { <i class="track"><i [class.weak]="p / q.max < 0.6" [style.width.%]="100 * p / q.max"></i></i> }
            @if (r['evidence']?.[i]?.why; as why) { <small>{{ why }} @if (r['evidence'][i].line && linked()) { <button type="button" class="lnk" (click)="line.emit(r['evidence'][i].line)">Show it</button> }</small> }
            @if (r['ai_scores'] && r['state'] === 'done' && r['ai_scores'][i] !== undefined && r['ai_scores'][i] !== p) { <small>The AI gave {{ r['ai_scores'][i] === null ? 'nothing' : (r['ai_scores'][i] | money) }}.</small> }</li> }</ul>
          @if (r['comment']) { <p class="txt">{{ r['comment'] }}</p> }
          @if (r['dispute']) { <div class="talk"><small>{{ r['agent'] || 'The agent' }} does not agree</small><p>{{ r['dispute'] }}</p>@if (r['answer']) { <small>Answer{{ r['reviewer'] ? ' from ' + r['reviewer'] : '' }}</small><p>{{ r['answer'] }}</p> }</div> }
          <div class="row wrap">
            @if (judge && r['state'] === 'open') { <button type="button" class="btn small main" (click)="agree(r)"><sy-icon name="check" [size]="15" />This is right</button> }
            @if (judge) { <button type="button" class="btn small" [class.main]="r['state'] === 'disputed'" (click)="start(r)"><sy-icon name="edit" [size]="15" />{{ r['state'] === 'disputed' ? 'Check and answer' : 'Change' }}</button> }
            @if (r['agent_id'] === me && r['state'] !== 'disputed' && saying() !== r['id']) { <button type="button" class="btn small" (click)="saying.set(r['id']); text = ''">I do not agree</button> }</div>
          @if (saying() === r['id']) { <form class="stack" (ngSubmit)="dispute(r)"><label class="field"><span>What is wrong?</span><textarea class="in" rows="3" name="t" [(ngModel)]="text" placeholder="For example: I said the day at the end of the call."></textarea></label><div class="row"><button class="btn small main">Send</button><button type="button" class="btn small quiet" (click)="saying.set(0)">Cancel</button></div></form> }
        }
      </article>
    } @empty { @if (edit() !== -1) { <p class="none">Not scored yet.</p> } }
    @if (edit() === -1) { <article><div><span class="label">Scorecard</span><sy-pick ref="qa_forms" placeholder="Choose a scorecard" label="Scorecard" [value]="card()" (valueChange)="choose($event)" /></div>@if (crit().length) { <ng-container [ngTemplateOutlet]="form" /> } @else { <button type="button" class="btn small quiet" (click)="edit.set(0)">Cancel</button> }</article> }
    @else if (judge && !edit()) { <button type="button" class="btn small add" (click)="crit.set([]); card.set(null); edit.set(-1)"><sy-icon name="plus" [size]="15" />Score it yourself</button> }

    <ng-template #form let-r>
      <form class="stack" (ngSubmit)="save(r)">
        @for (q of crit(); track $index; let i = $index) { <div class="q"><div class="row"><span class="grow">{{ q['label'] }}</span><b class="num">{{ pts()[i] === null ? 'Does not fit' : (pts()[i] ?? 0) + ' of ' + q['max'] }}</b></div>@if (q['help']) { <small>{{ q['help'] }}</small> }
          <div class="row"><input type="range" min="0" [max]="q['max']" [step]="q['max'] > 3 ? 1 : 0.5" [name]="'p' + i" [attr.aria-label]="q['label']" [disabled]="pts()[i] === null" [ngModel]="pts()[i] ?? 0" (ngModelChange)="put(i, +$event)"><label class="fit"><input type="checkbox" [checked]="pts()[i] === null" (change)="put(i, pts()[i] === null ? 0 : null)">Does not fit</label></div></div> }
        <label class="field"><span>Comment for the agent</span><textarea class="in" rows="2" name="c" [(ngModel)]="comment" placeholder="What went well, what to improve"></textarea></label>
        @if (r?.['state'] === 'disputed') { <label class="field"><span>Your answer to {{ r['agent'] || 'the agent' }}</span><textarea class="in" rows="2" name="a" [(ngModel)]="answer"></textarea></label> }
        <div class="row"><button class="btn small main" [disabled]="busy()">Save score</button><button type="button" class="btn small quiet" (click)="edit.set(0)">Cancel</button></div>
      </form>
    </ng-template>`,
  styles: `:host{display:grid}article{display:grid;gap:12px;padding:14px 16px;border-bottom:1px solid var(--line)}.sum{display:flex;gap:12px;align-items:center}.big{font-size:24px;font-weight:640;letter-spacing:-.02em}.low{color:var(--bad)}small{display:block;color:var(--ink-2);font-size:12.5px;line-height:1.45}ul{list-style:none;margin:0;padding:0;display:grid;gap:11px}li{font-size:13.5px}li small{margin-top:3px}li b{font-weight:580;white-space:nowrap}
    .track{display:block;height:5px;border-radius:3px;background:var(--sunk);margin-top:5px;overflow:hidden}.track i{display:block;height:100%;background:var(--accent);border-radius:3px}.track .weak{background:var(--s4)}.txt{white-space:pre-wrap;color:var(--ink-2)}.talk{padding:10px 12px;border-left:3px solid var(--ring);background:var(--sunk);border-radius:0 6px 6px 0;display:grid;gap:3px}.talk p{margin:0 0 4px}.lnk{color:var(--accent);font-weight:560}
    .none{padding:14px 16px 0;color:var(--ink-3)}.add{margin:12px 16px 14px;justify-self:start}.q{display:grid;gap:4px}.q input[type=range]{flex:1;min-width:0}.fit{display:flex;gap:6px;align-items:center;font-size:12.5px;color:var(--ink-2);white-space:nowrap}`,
})
export class Scores {
  private api = inject(Api); private ui = inject(Ui);
  call = input.required<number>(); reviews = input<Row[]>([]); linked = input(false); changed = output<void>(); line = output<number>();
  judge = this.api.can('recordings.listen') && this.api.editable('qa_reviews'); me = this.api.me()?.['id'];
  edit = signal(0); saying = signal(0); crit = signal<Row[]>([]); pts = signal<Record<number, number | null>>({}); card = signal<number | null>(null); busy = signal(false); comment = ''; answer = ''; text = '';
  constructor() { effect(() => { this.call(); untracked(() => { this.edit.set(0); this.saying.set(0); }); }); }
  said(r: Row) { return !r['by_ai'] ? 'Scored by ' + (r['reviewer'] || 'a person') : r['state'] === 'done' ? 'From the AI, checked by ' + (r['reviewer'] || 'a person') : 'From the AI, not checked by a person'; }
  put(i: number, v: number | null) { this.pts.update((p) => ({ ...p, [i]: v })); }
  start(r: Row) { this.crit.set(r['criteria'] ?? []); this.pts.set({ ...r['scores'] }); this.comment = r['comment'] ?? ''; this.answer = r['answer'] ?? ''; this.edit.set(r['id']); }
  async choose(id: any) { this.card.set(id); this.comment = ''; if (!id) return this.crit.set([]); const f = await this.ui.run(this.api.get('/r/qa_forms/' + id)); if (f) { this.pts.set(Object.fromEntries((f['criteria'] ?? []).map((c: Row, i: number) => [i, c['max']]))); this.crit.set(f['criteria'] ?? []); } }
  private async send(p: Promise<any>, say: string) { this.busy.set(true); const ok = await this.ui.run(p.then(() => true), say); this.busy.set(false); if (ok) { this.edit.set(0); this.saying.set(0); this.changed.emit(); } }
  agree(r: Row) { this.send(this.api.patch('/r/qa_reviews/' + r['id'], { scores: r['scores'] }), 'Checked.'); }
  save(r?: Row) { const b: Row = { scores: this.pts(), comment: this.comment }; if (r?.['state'] === 'disputed') b['answer'] = this.answer; this.send(r ? this.api.patch('/r/qa_reviews/' + r['id'], b) : this.api.post('/r/qa_reviews', { ...b, call_id: this.call(), form_id: this.card() }), 'Score saved.'); }
  dispute(r: Row) { this.send(this.api.post(`/qa-reviews/${r['id']}/dispute`, { text: this.text }), 'Sent. Somebody checks it again.'); }
}
