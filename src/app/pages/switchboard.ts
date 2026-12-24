import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, STATE, since } from '../core/util';
import { KIT } from '../kit';

/** Everyone and every call on one screen. A call is dragged, or sent with the keyboard, to a person, a queue or a room. */
@Component({
  selector: 'sy-switchboard', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Switchboard</h1><p>{{ ctl ? 'Drag a call onto a person, a queue or a room. Or press Send on the call.' : 'Who is free, who is talking, and with whom.' }}</p></div>
        <div class="row wrap"><input class="in find" type="search" placeholder="Name or extension" aria-label="Find a person" [ngModel]="q()" (ngModelChange)="q.set($event)"><div class="seg">@for (s of filters; track s[0]) { <button [class.on]="flt() === s[0]" (click)="flt.set(s[0])">{{ s[1] }} <em class="num">{{ count(s[0]) }}</em></button> }</div></div></div>
      @if (desk.floor(); as f) {
        <div class="cols" [class.dragging]="drag()">
          <section class="panel calls"><header><h2>Callers</h2><span class="tag num" [class.ring]="open().length">{{ open().length }}</span></header>
            @for (g of groups(); track g[0]) { <h3>{{ g[0] }}</h3><ul>@for (c of g[1]; track c['id']) { <li class="call" [attr.draggable]="ctl" (dragstart)="lift($event, c)" (dragend)="drag.set(null)"><i [class]="'dot ' + dot(c)"></i><div class="grow"><b class="cut">{{ c['name'] || c['phone'] }}</b><small class="cut">{{ place(c) }}</small></div><span class="num t">{{ secs(c) | clock }}</span>@if (ctl) { <button class="btn small" (click)="send.set(c)">Send</button> }</li> }</ul> }
            @if (!open().length) { <div class="empty"><h3>No caller waits</h3><p>New calls appear here until someone talks to them.</p></div> }</section>
          <section class="people" aria-label="People">
            @for (a of people(); track a['user_id']) { @let c = talk(a);
              <article [class]="'panel ' + st(a)[1]" [class.off]="!a['registered']" [class.over]="over() === 'u' + a['user_id']" [class.can]="drag() && can(a)" (dragover)="hover($event, 'u' + a['user_id'], can(a))" (dragleave)="over.set('')" (drop)="drop($event, { type: 'user', id: a['user_id'] })">
                <div class="who"><span class="face">{{ a['name'] | initials }}</span><div class="grow"><b class="cut">{{ a['name'] }}</b><small>{{ st(a)[0] }}@if (a['state'] !== 'offline') { <span class="num"> {{ sec(a['since']) | clock }}</span> }</small></div><span class="ext num">{{ a['extension'] }}</span></div>
                @if (c) { <div class="talk" [attr.draggable]="ctl && !c['room_id']" (dragstart)="lift($event, c)" (dragend)="drag.set(null)"><b class="cut">{{ c['room'] || other(c, a) }}</b><span class="num t">{{ secs(c) | clock }}</span></div>
                  <div class="ops">@if (mon && c['status'] === 'talking' && !c['room_id']) { <button (click)="desk.listen(c['id'], 'listen')" title="Listen"><sy-icon name="ear" [size]="15" /><span class="sr">Listen</span></button><button (click)="desk.listen(c['id'], 'whisper')" title="Whisper to the agent"><sy-icon name="whisper" [size]="15" /><span class="sr">Whisper</span></button><button (click)="desk.listen(c['id'], 'barge')" title="Join the call"><sy-icon name="barge" [size]="15" /><span class="sr">Join</span></button> }
                    @if (ctl && !c['room_id']) { @if (desk.usesPhone() && a['user_id'] !== me) { <button (click)="take(c)" title="Take this call over">Take over</button> }<button (click)="send.set(c)">Send</button><button class="red" (click)="end(c)" title="End call" aria-label="End call"><sy-icon name="hangup" [size]="15" /></button> }</div>
                } @else if (a['user_id'] !== me && desk.usesPhone() && a['registered'] && a['extension']) { <div class="ops"><button (click)="desk.dial(a['extension'])"><sy-icon name="phone" [size]="14" />Call</button></div> }
              </article> } @empty { <div class="panel empty"><h3>Nobody matches</h3><p>Change the search or the filter.</p></div> }</section>
          <div class="stack side">
            <section class="panel"><header><h2>Queues</h2></header><ul>@for (k of f['queues']; track k.id) { <li class="goal" [class.over]="over() === 'q' + k.id" [class.can]="drag()" (dragover)="hover($event, 'q' + k.id, true)" (dragleave)="over.set('')" (drop)="drop($event, { type: 'queue', id: k.id })"><div class="grow"><b class="cut">{{ k.name }}</b><small>{{ k.ready }} free, {{ k.busy }} busy</small></div><em class="num" [class.hot]="k.waiting.length">{{ k.waiting.length }}</em></li> } @empty { <li class="faint">No queues yet.</li> }</ul></section>
            <section class="panel"><header><h2>Conference rooms</h2><a routerLink="/conference-rooms">Open</a></header><ul>@for (k of f['rooms']; track k.id) { <li class="goal" [class.over]="over() === 'r' + k.id" [class.can]="drag()" (dragover)="hover($event, 'r' + k.id, true)" (dragleave)="over.set('')" (drop)="drop($event, { type: 'room', id: k.id })"><div class="grow"><b class="cut">{{ k.name }}</b><small class="num">{{ k.number }}{{ k.locked ? ', locked' : '' }}</small></div><em class="num" [class.on]="k.people.length">{{ k.people.length }}</em></li> } @empty { <li class="faint">No rooms yet.</li> }</ul></section>
          </div>
        </div>
      } @else { <div class="skeleton" style="height:320px"></div> }
    </div>
    @if (send(); as c) { <sy-send [call]="c" (close)="send.set(null)" /> }`,
  styles: `
    .find{width:190px}.seg em{font-style:normal;color:var(--ink-3);margin-left:3px}.cols{display:grid;grid-template-columns:300px minmax(0,1fr) 250px;gap:16px;align-items:start}h3{font-size:12px;font-weight:550;color:var(--ink-3);padding:10px 14px 2px}
    ul{padding:2px 0}li{display:flex;gap:10px;align-items:center;padding:8px 14px;min-height:48px;border-bottom:1px solid var(--line)}li:last-child{border:0}b{display:block;font-weight:560}small{display:block;color:var(--ink-3);font-size:12px}.t{font-weight:560;font-size:13px}[draggable=true]{cursor:grab}.call[draggable=true]:hover{background:var(--sunk)}
    .people{display:grid;grid-template-columns:repeat(auto-fill,minmax(224px,1fr));gap:10px}article{padding:11px 12px;display:grid;gap:8px;align-content:start;border-top:3px solid var(--away)}article.free{border-top-color:var(--free)}article.ring{border-top-color:var(--ring)}article.busy{border-top-color:var(--busy)}article.wrapup{border-top-color:var(--wrap)}.off .who{opacity:.6}.who{display:flex;gap:9px;align-items:center}.ext{color:var(--ink-3);font-size:13px}
    .talk{display:flex;gap:8px;align-items:center;justify-content:space-between;background:var(--busy-bg);border-radius:6px;padding:6px 9px;min-width:0}.talk b{font-size:13px}.ops{display:flex;gap:4px;flex-wrap:wrap}.ops button{height:27px;padding:0 7px;white-space:nowrap;border:1px solid var(--line);border-radius:5px;font-size:12.500px;font-weight:550;display:flex;gap:5px;align-items:center;color:var(--ink-2)}.ops button:hover{background:var(--sunk);color:var(--ink)}.ops .red{color:var(--bad)}
    em{font-style:normal;font-weight:600;min-width:26px;text-align:center;border-radius:4px;background:var(--sunk);line-height:22px;padding:0 6px}.hot{background:var(--ring-bg);color:var(--ring)}em.on{background:var(--busy-bg);color:var(--busy)}.can{outline:1px dashed var(--accent);outline-offset:-1px}.over{background:var(--accent-soft);outline:2px solid var(--accent);outline-offset:-2px}.dragging article:not(.can){opacity:.45}
    .calls .empty{padding:26px 16px}@media(max-width:1250px){.cols{grid-template-columns:280px minmax(0,1fr)}.side{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr}}@media(max-width:800px){.cols,.side{grid-template-columns:1fr}}`,
})
export class Switchboard {
  desk = inject(Desk); private api = inject(Api); private ui = inject(Ui); me = this.api.me()?.['id'];
  ctl = this.api.can('floor.control'); mon = this.api.can('floor.monitor') && this.desk.usesPhone(); sec = since;
  q = signal(''); flt = signal(''); drag = signal<Row | null>(null); over = signal(''); send = signal<Row | null>(null);
  filters = [['', 'All'], ['free', 'Free'], ['busy', 'Busy'], ['away', 'Away']];
  private all = computed<Row[]>(() => (this.desk.floor()?.['agents'] ?? []).filter((a: Row) => a['extension']));
  private calls = computed<Row[]>(() => this.desk.floor()?.['calls'] ?? []);
  private kind = (a: Row) => (['on_call', 'ringing', 'wrapup'].includes(a['state']) || a['call_id'] ? 'busy' : a['state'] === 'available' && a['registered'] ? 'free' : 'away');
  count = (k: string) => this.all().filter((a) => !k || this.kind(a) === k).length;
  people = computed(() => { const o = ['busy', 'free', 'away'], v = this.q().toLowerCase(); return this.all().filter((a) => (!this.flt() || this.kind(a) === this.flt()) && (a['name'] + ' ' + a['extension']).toLowerCase().includes(v)).sort((a, b) => o.indexOf(this.kind(a)) - o.indexOf(this.kind(b)) || a['name'].localeCompare(b['name'])); });
  st = (a: Row) => (a['registered'] ? STATE[a['call_id'] && a['state'] === 'offline' ? 'on_call' : a['state']] ?? ['', ''] : ['No phone', '']);
  /** Calls that nobody talks to yet. */
  open = computed(() => this.calls().filter((c) => !c['room_id'] && !['talking', 'held'].includes(c['status'])));
  groups = computed<[string, Row[]][]>(() => { const g: Record<string, Row[]> = { 'In a queue': [], Parked: [], 'In a menu or ringing': [], Dialing: [] }; for (const c of this.open()) g[c['status'] === 'queued' ? 'In a queue' : c['status'] === 'parked' ? 'Parked' : c['status'] === 'dialing' ? 'Dialing' : 'In a menu or ringing'].push(c); return Object.entries(g).filter(([, l]) => l.length); });
  dot = (c: Row) => (c['status'] === 'dialing' ? 'free' : 'ring'); secs = (c: Row) => since(c['connected'] ?? c['queued'] ?? c['started']);
  place = (c: Row) => (c['status'] === 'parked' ? 'Place ' + c['slot'] : c['queue'] || (c['user'] ? 'By ' + c['user'] : c['to']));
  talk = (a: Row) => (a['call_id'] ? this.calls().find((c) => c['id'] === a['call_id']) : undefined);
  other = (c: Row, a: Row) => (c['direction'] === 'internal' && c['user_id'] !== a['user_id'] ? c['user'] || c['from'] : c['name'] || c['phone']);
  can = (a: Row) => a['registered'] && !a['call_id'] && a['call_id'] !== this.drag()?.['id'];
  lift(e: DragEvent, c: Row) { e.dataTransfer?.setData('text/plain', String(c['id'])); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; this.drag.set(c); }
  hover(e: DragEvent, k: string, ok: boolean) { if (!this.drag() || !ok) return; e.preventDefault(); this.over.set(k); }
  drop(e: DragEvent, dest: Row) { e.preventDefault(); const c = this.drag(); this.drag.set(null); this.over.set(''); if (c) this.desk.act('transfer', dest, c['id']); }
  take(c: Row) { this.desk.act('transfer', { type: 'user', id: this.me }, c['id']); }
  async end(c: Row) { if (await this.ui.confirm('End this call?', (c['name'] || c['phone']) + ' will be cut off.', 'End call')) this.desk.act('hangup', {}, c['id']); }
}
