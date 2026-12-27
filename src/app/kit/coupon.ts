import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, day } from '../core/util';
import { Pick } from './basic';

export const COUPONVALUES: [string, string][] = [['coupon', 'Code'], ['coupon_gives', 'What the code gives'], ['coupon_until', 'Last day of the code']];
export const REWARDVALUES: [string, string][] = [['points', 'Points to use'], ['points_waiting', 'Points that wait'], ['reward_level', 'Level in the rewards'], ['rewards_link', 'Own page with points and gifts'], ['friend_link', 'Link for friends']];
const USES = /\{\{\s*coupon(_\w+)?\s*\}\}/;

/** Which coupon a message gives. The code of each person goes where {{coupon}} is written. */
@Component({
  selector: 'sy-coupon', imports: [Pick], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on && (open() || value() || needs())) { <div class="f"><sy-pick ref="coupons" label="Coupon" placeholder="Choose a coupon" [value]="value() || null" (chosen)="chosen.emit($event?.['id'] ?? null)" />@if (value() && !needs()) { <button type="button" class="btn small" (click)="put.emit('{{' + 'coupon' + '}}')">Put the code into the text</button> }</div>
      @if (value() && needs()) { <small class="help">Each person gets an own code. {{ '{' + '{coupon_gives}' + '}' }} says what it gives, {{ '{' + '{coupon_until}' + '}' }} until when.</small> } @else if (needs()) { <small class="help bad">Choose the coupon for the code in your text.</small> } }
    @else if (on) { <button type="button" class="lnk" (click)="open.set(true)">Give a coupon</button> }`,
  styles: ':host{display:grid;gap:5px;justify-items:start}.f{display:flex;gap:8px;align-items:center;flex-wrap:wrap;width:100%}sy-pick{flex:1;min-width:210px;max-width:360px}.lnk{color:var(--accent);font-weight:560;font-size:13px}.bad{color:var(--bad)}',
})
export class CouponPick {
  private api = inject(Api); on = this.api.mod('outreach') && this.api.can('outreach.view'); value = input<number | null | undefined>(null); text = input(''); chosen = output<number | null>(); put = output<string>(); open = signal(false); needs = () => USES.test(this.text());
}

/** The codes of one person, and a way to give one by hand. */
@Component({
  selector: 'sy-coupon-box', imports: [], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @if (d['codes'].length || d['may'].length) { <section class="panel pad"><h2>Coupons</h2>
      <ul>@for (c of d['codes']; track c.id) { <li><div><b class="code">{{ c.code }}</b><small>{{ c.name }}, {{ state(c) }}</small></div>@if (!c.used_at) { <button class="btn small quiet" [attr.aria-label]="'Copy ' + c.code" (click)="ui.copy(c.code)">Copy</button> }</li> }</ul>
      @if (d['may'].length) { <div class="give"><select class="in" aria-label="Coupon to give" #s>@for (m of d['may']; track m.id) { <option [value]="m.id">{{ m.name }}</option> }</select><button class="btn small" [disabled]="busy()" (click)="give(+s.value)">Give a code</button></div> }</section> } }`,
  styles: 'ul{list-style:none;margin:8px 0 0;padding:0}li{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)}.code{font-family:var(--mono,ui-monospace,monospace);letter-spacing:.03em;overflow-wrap:anywhere}small{display:block;color:var(--ink-3);font-size:12.5px}.give{display:flex;gap:8px;margin-top:11px}.give .in{flex:1;min-width:0}',
})
export class CouponBox {
  private api = inject(Api); ui = inject(Ui); contact = input.required<number>(); d = signal<Row | null>(null); busy = signal(false);
  constructor() { effect(() => { this.contact(); untracked(() => { this.d.set(null); this.load(); }); }); }
  load() { if (!this.api.mod('outreach')) return; const id = this.contact(); this.api.get(`/contacts/${id}/coupons`).then((d) => id === this.contact() && this.d.set(d)).catch(() => 0); }
  state(c: Row) { return c['used_at'] ? 'used on ' + day(c['used_at']) : c['until'] && Date.parse(c['until']) < Date.now() ? 'over since ' + day(c['until']) : c['until'] ? 'good until ' + day(c['until']) : 'not used yet'; }
  async give(id: number) { this.busy.set(true); const r = await this.ui.run(this.api.post(`/coupons/${id}/give`, { contact_id: this.contact() })); this.busy.set(false); if (r) { this.ui.say(`${r.code}: ${r.gives}`); this.load(); } }
}
