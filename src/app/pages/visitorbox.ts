import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Web } from '../kit/web';

const DEVICE: Row = { phone: 'phone', tablet: 'tablet', computer: 'computer' };

/** Who writes from the website: the page they are on, where they came from, and what they told us. */
@Component({
  selector: 'sy-visitor-box', imports: [...KIT, Web], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let v = w(); <section class="panel pad"><header><h2 class="grow">On your website</h2>@if (v['online']) { <span class="tag accent">Here now</span> } @else { <span class="tag">Left {{ v['last_at'] | ago }}</span> }</header>
    @if (v['page']) { <p class="now"><sy-icon name="globe" [size]="16" /><span>@if (v['page_title']) { <b>{{ v['page_title'] }}</b> }@if (v['page'] === 'chat') { <small>Opened the link of the chat</small> } @else { <a [href]="'https://' + v['page']" target="_blank" rel="noopener noreferrer">{{ v['page'] }}</a> }</span></p> }
    <dl>@for (x of facts(); track x[0]) { <dt>{{ x[0] }}</dt><dd>{{ x[1] }}</dd> }</dl>
    @if (v['signed']) { <p class="note">Signed in on your website. This is really them.</p> }
    @else if (maybe() && other()) { <div class="note warn">They typed the {{ v['email'] ? 'email address' : 'number' }} of <a [routerLink]="['/contacts', maybe()]">{{ other()!['name'] || 'a contact' }}</a>. Anybody can type that, so ask before you speak about orders.@if (edit()) { <button class="btn small" (click)="join.emit(maybe())">It is them</button> }</div> }
    @if (v['mailed_on']) { <p class="faint">Your last answers went to their email address.</p> }
    @if (trail().length > 1) { <details><summary>{{ trail().length }} pages in this chat</summary><ol>@for (p of trail(); track $index) { <li><span class="grow cut">{{ p.title || p.page }}</span><small>{{ p.at | ago }}</small></li> }</ol></details> }
    @if (v['visitor_id'] && sites) { <button class="btn small fit" (click)="full.set(true)">See every visit</button> }</section>
    @if (full()) { <sy-web [visitor]="v['visitor_id']" (close)="full.set(false)" /> }`,
  styles: `section{display:grid;gap:11px;margin-bottom:14px}header{display:flex;gap:8px;align-items:center;padding:0;border:0}h2{font-size:15px}p{margin:0}.now{display:flex;gap:9px;align-items:flex-start}.now sy-icon{color:var(--accent);margin-top:2px;flex:none}.now span{min-width:0}.now b{display:block;font-weight:600}.now a,.now small{font-size:12.5px;overflow-wrap:anywhere}dl{display:grid;grid-template-columns:92px minmax(0,1fr);gap:5px 10px;margin:0;font-size:13.5px}dt{color:var(--ink-3)}dd{margin:0;overflow-wrap:anywhere}.note .btn{display:block;margin-top:9px}.faint{font-size:12.5px}summary{cursor:pointer;color:var(--accent);font-size:13.5px}ol{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:5px;font-size:13px}li{display:flex;gap:8px}li small{color:var(--ink-3);flex:none}.fit{justify-self:start}`,
})
export class VisitorBox {
  private api = inject(Api); w = input.required<Row>(); maybe = input(0); edit = input(false); join = output<number>(); full = signal(false); other = signal<Row | null>(null); sites = this.api.has('sites');
  trail = computed<Row[]>(() => this.w()['pages'] ?? []);
  facts = computed(() => { const v = this.w(), from = (v['came_from'] ?? '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); return [['Name', v['name']], ['Email', v['email']], ['Phone', v['phone'] && '+' + v['phone']], ['Came from', from], ['Invitation', v['invite']], ['Device', [v['browser'], DEVICE[v['device']] && 'on a ' + DEVICE[v['device']]].filter(Boolean).join(' ')], ['Language', this.lang(v['lang'])], ['Local time', this.time(v['zone'])]].filter((x) => x[1]); });
  private lang(l: string) { try { return l ? new Intl.DisplayNames(['en'], { type: 'language' }).of(l) : ''; } catch { return ''; } }
  private time(z: string) { try { return z ? new Date().toLocaleTimeString([], { timeZone: z, hour: '2-digit', minute: '2-digit' }) + ', ' + z.split('/').pop()!.replace(/_/g, ' ') : ''; } catch { return ''; } }
  constructor() { effect(() => { const id = this.maybe(); untracked(() => { this.other.set(null); if (id && this.api.has('contacts')) this.api.get('/r/contacts/' + id).then((c) => id === this.maybe() && this.other.set(c)).catch(() => 0); }); }); }
}
