import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** Who writes from Telegram or an own channel: what we know for sure, and what we can ask for. */
@Component({
  selector: 'sy-app-box', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let v = w(); <section class="panel pad"><header><sy-icon [name]="v['kind']" [size]="18" /><h2 class="grow">{{ v['app'] }}</h2>@if (v['gone_at']) { <span class="tag bad">Blocked the bot</span> } @else if (v['kind'] === 'telegram' && !v['business']) { <span class="tag" [class.accent]="v['offers']">{{ v['offers'] ? 'Gets offers' : 'No offers' }}</span> }</header>
    <dl>@for (x of facts(); track x[0]) { <dt>{{ x[0] }}</dt><dd>{{ x[1] }}</dd> }</dl>
    @if (v['proved'] && v['kind'] === 'telegram') { <p class="faint">Telegram confirmed this number. It is really theirs.</p> }
    @if (v['business']) { <p class="faint">They wrote to your own Telegram account, and the bot answers for you.</p> }
    @if (v['gone_at']) { <p class="note">They blocked the bot {{ v['gone_at'] | ago }}. Messages arrive again when they open it and press Start.</p> }
    @if (maybe() && other()) { <div class="note warn">This could be <a [routerLink]="['/contacts', maybe()]">{{ other()!['name'] || 'a contact' }}</a>. Nobody has confirmed it yet, so ask before you speak about orders.@if (edit()) { <button class="btn small" (click)="join.emit(maybe())">It is them</button> }</div> }
    @if (edit() && v['may_ask']) { <button class="btn small fit" [disabled]="busy()" (click)="ask()"><sy-icon name="phone" [size]="14" />Ask for the phone number</button>@if (v['asked_at']) { <small class="faint">Asked {{ v['asked_at'] | ago }}</small> } }</section>`,
  styles: `section{display:grid;gap:11px;margin-bottom:14px}header{display:flex;gap:8px;align-items:center;padding:0;border:0}h2{font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}p{margin:0}dl{display:grid;grid-template-columns:92px minmax(0,1fr);gap:5px 10px;margin:0;font-size:13.5px}dt{color:var(--ink-3)}dd{margin:0;overflow-wrap:anywhere}.note .btn{display:block;margin-top:9px}.faint{font-size:12.5px;color:var(--ink-3)}.fit{justify-self:start}`,
})
export class AppBox {
  private api = inject(Api); private ui = inject(Ui); w = input.required<Row>(); id = input.required<number>(); maybe = input(0); edit = input(false); join = output<number>(); asked = output<void>(); busy = signal(false); other = signal<Row | null>(null);
  facts = computed(() => { const v = this.w(); return [['Name', v['name']], ['Username', v['username'] && '@' + v['username']], ['Phone', v['phone'] && '+' + v['phone']], ['Email', v['email']], ['Language', this.lang(v['lang'])]].filter((x) => x[1]); });
  private lang(l: string) { try { return l ? new Intl.DisplayNames(['en'], { type: 'language' }).of(l) : ''; } catch { return ''; } }
  constructor() { effect(() => { const id = this.maybe(); untracked(() => { this.other.set(null); if (id && this.api.has('contacts')) this.api.get('/r/contacts/' + id).then((c) => id === this.maybe() && this.other.set(c)).catch(() => 0); }); }); }
  async ask() { this.busy.set(true); if (await this.ui.run(this.api.post(`/inbox/${this.id()}/ask-phone`, {}).then(() => true), 'They see a button to share their number.')) this.asked.emit(); this.busy.set(false); }
}
