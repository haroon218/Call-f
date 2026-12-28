import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

export const CREDIT: [string, string, string][] = [['last', 'The last one', 'The marketing that reached the customer last before the order gets all of it.'], ['first', 'The first one', 'The marketing that found the customer gets all of it.'], ['equal', 'All the same', 'Everything that reached the customer gets the same share.'], ['ends', 'First and last most', 'The first and the last get 40% each, the ones between share the rest.']];
/** What a thing in a plan or a report is called. */
export const WAY: Record<string, [string, string]> = { email: ['Email', 'mail'], sms: ['SMS', 'chat'], call: ['Robo call', 'phone'], broadcast: ['WhatsApp broadcast', 'whatsapp'], whatsapp: ['WhatsApp broadcast', 'whatsapp'], series: ['Message series', 'flow'], ad: ['Ad', 'ads'], post: ['Post', 'image'], link: ['Chat link', 'link'], form: ['Form', 'form'], coupon: ['Coupon', 'tag'], event: ['Event', 'calendar'], article: ['Article', 'file'], utm: ['Name in the address', 'globe'], source: ['Website source', 'globe'] };
export const way = (k: string) => WAY[k]?.[0] ?? k;
export const wayIcon = (k: string) => WAY[k]?.[1] ?? 'dots';

/** How the company counts its marketing. Each page opens the part that it needs. */
@Component({
  selector: 'sy-mkt-setup', imports: [...KIT, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="titles[part()]" [mid]="true" [width]="540" (close)="done.emit(null)">@if (s(); as s) { <div class="form">
    @switch (part()) {
      @case ('credit') {
        <fieldset><legend>Who gets the credit for a sale</legend>@for (c of credit; track c[0]) { <label class="opt" [class.on]="s['credit'] === c[0]"><input type="radio" name="credit" [checked]="s['credit'] === c[0]" (change)="put({ credit: c[0] })"><span><b>{{ c[1] }}</b><small>{{ c[2] }}</small></span></label> }</fieldset>
        <div class="g2"><label class="field"><span>Count a sale until</span><span class="row"><input class="in" type="number" min="1" max="180" [ngModel]="s['days']" (ngModelChange)="put({ days: $event })"><span>days later</span></span><small class="help">After the last time that marketing reached the customer.</small></label>
          <label class="field"><span>What is left of a sale</span><span class="row"><input class="in" type="number" min="1" max="100" [ngModel]="s['margin']" (ngModelChange)="put({ margin: $event })"><span>%</span></span><small class="help">After you paid for the goods. The profit is counted with it.</small></label></div> }
      @case ('prices') { <p class="faint">Emails, texts and calls go to a plan with these prices. Ads come from Meta, and WhatsApp messages have the prices of Meta.</p>
        <label class="field"><span>1,000 emails</span><span class="row"><input class="in" type="number" min="0" step="any" [ngModel]="s['mail_price']" (ngModelChange)="put({ mail_price: $event })"><span>{{ s['currency'] }}</span></span></label><label class="field"><span>One part of a text</span><span class="row"><input class="in" type="number" min="0" step="any" [ngModel]="s['sms_price']" (ngModelChange)="put({ sms_price: $event })"><span>{{ s['currency'] }}</span></span></label>
        <label class="field"><span>One minute of a robo call</span><span class="row"><input class="in" type="number" min="0" step="any" [ngModel]="s['call_price']" (ngModelChange)="put({ call_price: $event })"><span>{{ s['currency'] }}</span></span></label><p class="faint">Leave 0 to use the price of the SMS service and of your phone bill, if there is one.</p> }
      @case ('approve') { <fieldset><legend>Ask before it goes out</legend>@for (k of kinds(); track k[0]) { <label class="opt" [class.on]="s['approve'].includes(k[0])"><input type="checkbox" [checked]="s['approve'].includes(k[0])" (change)="flip(k[0])"><span><b>{{ k[1] }}</b></span></label> }</fieldset>
        @if (s['approve'].length) { <label class="field nar"><span>Only from</span><span class="row"><input class="in" type="number" min="0" [ngModel]="s['approve_from']" (ngModelChange)="put({ approve_from: $event })"><span>people</span></span><small class="help">0: always. Posts are always asked for.</small></label>
          <label class="opt" [class.on]="s['two_people']"><input type="checkbox" [checked]="s['two_people']" (change)="put({ two_people: !s['two_people'] })"><span><b>Always two people</b><small>Nobody can approve what they made themselves.</small></span></label> }
        <p class="faint">Who may approve is part of each role: “Approve marketing”.</p> }
      @case ('hold') { <p>A small part of your customers gets no marketing at all. If the others buy more, it is because of your marketing.</p>
        <label class="field nar"><span>Leave out</span><span class="row"><input class="in" type="number" min="0" max="50" [ngModel]="s['hold_pct']" (ngModelChange)="put({ hold_pct: $event })"><span>% of all customers</span></span><small class="help">5 to 10 is usual. 0 switches it off. Reminders, orders and answers still reach everybody.</small></label>
        @if (was() && +s['hold_pct']) { <label class="opt" [class.on]="s['new_group']"><input type="checkbox" [checked]="s['new_group']" (change)="put({ new_group: !s['new_group'] })"><span><b>Choose other people</b><small>The count starts again. Good every few months, so that nobody misses your offers for ever.</small></span></label> } } }
    @if (err(); as e) { <p class="note bad">{{ e }}</p> }</div> }
    <ng-container foot><button class="btn main" [disabled]="busy()" (click)="save()">Save</button><button class="btn" (click)="done.emit(null)">Cancel</button></ng-container></sy-drawer>`,
  styles: `.form{display:grid;gap:16px}fieldset{border:0;padding:0;margin:0;display:grid;gap:8px}legend{font-size:13px;font-weight:560;color:var(--ink-2);margin-bottom:8px;padding:0}.opt{display:flex;gap:11px;align-items:flex-start;padding:11px 13px;border:1px solid var(--line);border-radius:10px;cursor:pointer}.opt.on{border-color:var(--accent);background:var(--accent-soft)}.opt input{margin-top:3px}.opt b{font-weight:580;display:block}.opt small{color:var(--ink-2);font-size:12.5px;display:block}.g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}.nar{max-width:280px}.field .row .in{flex:1;min-width:70px}.field .row span{white-space:nowrap}@media(max-width:560px){.g2{grid-template-columns:1fr}}`,
})
export class MktSetup {
  private api = inject(Api); private ui = inject(Ui); part = input.required<'credit' | 'prices' | 'approve' | 'hold'>(); done = output<Row | null>(); s = signal<Row | null>(null); was = signal(0); err = signal(''); busy = signal(false); credit = CREDIT;
  titles: Row = { credit: 'How sales are counted', prices: 'What sending costs', approve: 'What needs an approval', hold: 'Customers without marketing' };
  kinds = computed(() => [['campaign', 'Email campaigns, SMS campaigns and robo calls', 'outreach'], ['broadcast', 'WhatsApp broadcasts', 'meta'], ['post', 'Posts on Facebook and Instagram', 'meta'], ['article', 'Articles of the blog', 'outreach|meta']].filter((k) => this.api.mod(k[2])));
  constructor() { this.api.get('/marketing-setup').then((s) => { this.s.set({ ...s, new_group: false }); this.was.set(s.hold_pct); }, this.ui.err); }
  put(v: Row) { this.err.set(''); this.s.update((s) => ({ ...s!, ...v })); }
  flip(k: string) { const l: string[] = this.s()!['approve']; this.put({ approve: l.includes(k) ? l.filter((x) => x !== k) : [...l, k] }); }
  async save() {
    const s = this.s(); if (!s) return; const n = (k: string) => +s[k] || 0;
    const b: Row = { credit: { credit: s['credit'], days: n('days'), margin: n('margin') }, prices: { mail_price: n('mail_price'), sms_price: n('sms_price'), call_price: n('call_price') }, approve: { approve: s['approve'], approve_from: n('approve_from'), two_people: s['two_people'] }, hold: { hold_pct: n('hold_pct'), new_group: s['new_group'] } }[this.part()];
    this.busy.set(true); try { this.done.emit(await this.api.put('/marketing-setup', b)); this.ui.say('Saved.'); } catch (e: any) { this.err.set(e.message); } finally { this.busy.set(false); }
  }
}
