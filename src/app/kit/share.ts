import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';
import { Drawer } from './basic';

/** Says next to a heading that this person sees only a part of the list, so that nobody wonders where the rest is. */
@Component({
  selector: 'sy-sees', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (way(); as w) { <span class="tag" [title]="says()">{{ w === 'own' ? 'Only yours' : 'Your teams' }}</span> }`, styles: ':host{margin-left:10px;vertical-align:middle;font-size:13px;font-weight:500;letter-spacing:0}',
})
export class Sees {
  private api = inject(Api); k = input.required<string>(); way = computed<string>(() => this.api.me()?.['sees']?.[this.k()] ?? '');
  says = computed(() => (this.way() === 'own' ? 'You see what belongs to you' : 'You see what belongs to you and your teams') + (this.api.me()?.['sees']?.free ? ', what nobody has yet' : '') + ', and what colleagues share with you.');
}

/** Who else sees this contact, company, deal or ticket. Only there when some roles do not see everything. */
@Component({
  selector: 'sy-shares', imports: [Drawer, FormsModule, Icon, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on()) { <section class="panel pad"><div class="row"><h2 class="grow">Shared with</h2><button class="btn small" (click)="start()"><sy-icon name="plus" [size]="15" />Share</button></div>
      @if (rows().length) { <ul>@for (x of rows(); track x['id']) { <li [class.over]="x['over']"><span class="face">@if (x['team']) { <sy-icon name="users" [size]="14" /> } @else { {{ x['name'] | initials }} }</span><div class="grow"><b>{{ x['name'] }}</b><small>{{ x['over'] ? 'Ended ' + day(x['until']) : x['until'] ? 'Until ' + day(x['until']) : x['by'] ? 'By ' + x['by'] : '' }}@if (x['note']) { <span class="nt">{{ x['note'] }}</span> }</small></div><button class="icon" (click)="drop(x)" [attr.aria-label]="'Stop sharing with ' + x['name']"><sy-icon name="x" [size]="15" /></button></li> }</ul> }
      @else { <p class="faint sm">Only {{ res() === 'tickets' ? 'the person who works on it' : 'its owner' }} and people who see everything.</p> }</section> }
    @if (f(); as f) { <sy-drawer title="Share" [mid]="true" [width]="460" (close)="f_.set(null)"><form id="share" class="stack" (ngSubmit)="save()"><p class="muted">{{ res() === 'contacts' ? 'They see this contact with all deals, tickets, chats and calls, and can work on them.' : 'They see it and can work on it.' }}</p>
      <label class="field"><span>With</span><select class="in" name="w" [ngModel]="f['who']" (ngModelChange)="put({ who: $event })"><option value="">Choose a person or a team</option>@if (teams().length) { <optgroup label="Teams">@for (w of teams(); track w['id']) { <option [value]="'team:' + w['id']">{{ w['name'] }}</option> }</optgroup> }<optgroup label="People">@for (w of people(); track w['id']) { <option [value]="'user:' + w['id']">{{ w['name'] }}</option> }</optgroup></select>@if (err('who'); as e) { <small class="err">{{ e }}</small> }</label>
      <label class="field"><span>Until</span><input class="in day" type="date" name="u" [ngModel]="f['until']" (ngModelChange)="put({ until: $event })"><small class="help">Empty: until somebody ends it.</small>@if (err('until'); as e) { <small class="err">{{ e }}</small> }</label>
      <label class="field"><span>Note</span><input class="in" name="n" maxlength="300" [ngModel]="f['note']" (ngModelChange)="put({ note: $event })" placeholder="For example: while I am away">@if (err('note'); as e) { <small class="err">{{ e }}</small> }</label></form>
      <ng-container foot><button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn main" form="share" [disabled]="busy() || !f['who']">Share</button></ng-container></sy-drawer> }`,
  styles: ':host{display:block}ul{list-style:none;margin-top:8px}li{display:flex;align-items:center;gap:10px;min-height:46px;border-top:1px solid var(--line)}li:first-child{border:0}li b{font-weight:560;display:block}small{color:var(--ink-3)}.nt{display:block}.over{opacity:.55}.day{width:180px;display:block}.help{display:block}.sm{margin-top:6px;font-size:13px}.face{width:28px;height:28px;font-size:11px}',
})
export class Shares {
  private api = inject(Api); private ui = inject(Ui); res = input.required<string>(); id = input.required<number>(); on = signal(false); rows = signal<Row[]>([]); all = signal<Row[]>([]); f_ = signal<Row | null>(null); f = this.f_.asReadonly(); bad = signal<ApiError | null>(null); busy = signal(false);
  teams = computed(() => this.all().filter((x) => x['kind'] === 'team')); people = computed(() => this.all().filter((x) => x['kind'] === 'user'));
  day = (d: string) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); err = (k: string) => (this.bad()?.field === k ? this.bad()!.message : '');
  constructor() { effect(() => { this.res(); this.id(); untracked(() => this.load()); }); }
  /** Who may only look at the record gets no answer here, and no box. */
  async load() { if (!this.api.can(this.res() === 'deals' ? 'deals.edit' : this.res() === 'tickets' ? 'tickets.edit' : 'contacts.edit')) return; const r = await this.api.get(`/shares/${this.res()}/${this.id()}`).catch(() => null); this.rows.set(r?.rows ?? []); this.on.set(!!r && (r.on || r.rows.length > 0)); }
  async start() { this.bad.set(null); this.f_.set({ who: '', until: '', note: '' }); if (!this.all().length) this.all.set((await this.ui.run(this.api.get('/share-with'))) ?? []); }
  put(v: Row) { this.bad.set(null); this.f_.update((f) => f && { ...f, ...v }); }
  async save() { const f = this.f()!, [k, n] = f['who'].split(':'); this.busy.set(true); try { await this.api.post(`/shares/${this.res()}/${this.id()}`, { [k + '_id']: +n, until: f['until'], note: f['note'] }); this.f_.set(null); this.ui.say('Shared.'); this.load(); } catch (e) { if (e instanceof ApiError && e.field) this.bad.set(e); else this.ui.err(e); } this.busy.set(false); }
  async drop(x: Row) { if ((await this.ui.confirm(`Stop sharing with ${x['name']}?`, 'They no longer see it.', 'Stop sharing')) && (await this.ui.run(this.api.del(`/shares/${this.res()}/${this.id()}/${x['id']}`).then(() => true), 'No longer shared.'))) this.load(); }
}
