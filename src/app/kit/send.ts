import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Icon } from '../core/icons';
import { Row, STATE } from '../core/util';
import { Drawer } from './basic';

/** Where should this call go? A person, a queue, a room or a number outside. */
@Component({
  selector: 'sy-send', imports: [Drawer, Icon, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [mid]="true" [width]="460" [title]="'Send ' + (call()['name'] || call()['phone']) + ' to'" (close)="close.emit()">
    <input class="in" type="search" placeholder="Person, queue, room or phone number" aria-label="Person, queue, room or phone number" [ngModel]="q()" (ngModelChange)="q.set($event)" autofocus>
    <ul>@if (number()) { <li><button (click)="go({ type: 'number', number: q() })"><sy-icon name="phone" [size]="16" /><b class="grow num">{{ q() }}</b><small>Call this number</small></button></li> }
      @for (g of groups(); track g[0]) { <li class="h">{{ g[0] }}</li>@for (x of g[1]; track x['key']) { <li><button [disabled]="x['off']" (click)="go(x['dest'])"><i [class]="'dot ' + x['tone']"></i><b class="grow">{{ x['name'] }}</b><small>{{ x['sub'] }}</small></button></li> } }</ul></sy-drawer>`,
  styles: `ul{margin-top:10px;max-height:52vh;overflow:auto}.h{padding:10px 4px 4px;color:var(--ink-2);font-size:12.500px;font-weight:550}button{display:flex;gap:10px;align-items:center;width:100%;padding:9px 10px;border-radius:6px;text-align:left}button:hover:not(:disabled){background:var(--accent-soft)}button:disabled{opacity:.5}small{color:var(--ink-3)}`,
})
export class Send {
  private desk = inject(Desk); private api = inject(Api); call = input.required<Row>(); close = output<void>(); q = signal('');
  number = computed(() => /^\+?[\d\s()-]{5,}$/.test(this.q().trim()));
  groups = computed<[string, Row[]][]>(() => {
    const f = this.desk.floor() ?? {}, hit = (n: string) => n.toLowerCase().includes(this.q().toLowerCase()), st = (a: Row) => (a['registered'] ? STATE[a['state']] ?? ['', ''] : ['No phone', '']);
    return ([['People', (f['agents'] ?? []).filter((a: Row) => a['extension'] && a['call_id'] !== this.call()['id'] && hit(a['name'] + ' ' + a['extension'])).map((a: Row) => ({ key: 'u' + a['user_id'], name: a['name'], sub: st(a)[0] + ', ' + a['extension'], tone: st(a)[1], off: !a['registered'], dest: { type: 'user', id: a['user_id'] } })).sort((a: Row, b: Row) => Number(b['tone'] === 'free') - Number(a['tone'] === 'free') || Number(a['off']) - Number(b['off']))],
      ['Queues', (f['queues'] ?? []).filter((x: Row) => hit(x['name'])).map((x: Row) => ({ key: 'q' + x['id'], name: x['name'], sub: `${x['ready']} free, ${x['waiting'].length} waiting`, tone: '', dest: { type: 'queue', id: x['id'] } }))],
      ['Conference rooms', (f['rooms'] ?? []).filter((x: Row) => hit(x['name'] + ' ' + x['number'])).map((x: Row) => ({ key: 'r' + x['id'], name: x['name'], sub: `${x['people'].length} inside`, tone: '', dest: { type: 'room', id: x['id'] } }))]] as [string, Row[]][]).filter(([, l]) => l.length);
  });
  async go(dest: Row) { if (await this.desk.act('transfer', dest, this.call()['id'])) this.close.emit(); }
}
