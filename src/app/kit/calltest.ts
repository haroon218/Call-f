import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Drawer } from './basic';

/** A real call over one carrier, to hear whether it works. */
@Component({
  selector: 'sy-test-call', imports: [FormsModule, Drawer], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [mid]="true" [width]="460" [title]="'Test call over ' + name()" (close)="close.emit()"><form id="tc" class="stack" (ngSubmit)="call()"><p class="muted">This is a real call and the carrier charges for it. Whoever answers hears one sentence, then the call ends.</p>
      <label class="field"><span>Number to call</span><input class="in" name="n" inputmode="tel" [(ngModel)]="number" placeholder="Your own mobile number" autofocus></label>@if (platform) { <label class="field"><span>Caller ID to show</span><input class="in" name="c" inputmode="tel" [(ngModel)]="caller" placeholder="The caller ID of the carrier"></label> }
      @if (calling()) { <p class="note">Calling. Pick up the phone. This takes up to 45 seconds.</p> }
      @if (res(); as x) { <div class="note" [class.bad]="!x['ok'] || x['silent']"><b>{{ x['ok'] ? (x['silent'] ? 'Answered, but silent' : 'The carrier works') : 'The call failed' }}</b><p>{{ x['text'] }}</p>@if (x['ok']) { <p class="num">Rang after {{ ms(x['ring_ms'] || x['answer_ms']) }}, answered after {{ ms(x['answer_ms']) }}@if (!x['silent']) { , sound {{ x['mos'].toFixed(1) }} of 4.4 }</p> } @else { <p class="num">Code {{ x['cause'] }}, number sent: {{ x['sent'] }}</p> }</div> }
      </form><ng-container foot><button class="btn" (click)="close.emit()">Close</button><button class="btn main" form="tc" [disabled]="calling() || !number">{{ res() ? 'Call again' : 'Call' }}</button></ng-container></sy-drawer>`,
})
export class TestCall {
  private api = inject(Api); private ui = inject(Ui); trunk = input.required<number>(); name = input(''); base = input('/platform/health'); close = output<void>();
  number = ''; caller = ''; res = signal<Row | null>(null); calling = signal(false); get platform() { return this.base().startsWith('/platform'); }
  ms = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + ' s' : Math.max(1, Math.round(n)) + ' ms');
  async call() { this.calling.set(true); this.res.set(null); const r = await this.ui.run<any>(this.api.post(this.base() + '/call', { trunk_id: this.trunk(), number: this.number, caller_id: this.caller })); this.calling.set(false); if (r) this.res.set(r); }
}

/** Shows which carrier a call would use, without calling. */
@Component({
  selector: 'sy-try-route', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<form class="panel pad stack" (ngSubmit)="tryRoute()"><h2>Which way does a call go?</h2><p class="muted">Shows the carrier, the number as it is sent, and the price. Nothing is dialed.</p>
            @if (platform) { <label class="field"><span>Company</span><select class="in" name="c" [(ngModel)]="r.company_id">@for (c of cos(); track c['id']) { <option [ngValue]="c['id']">{{ c['name'] }}</option> }</select></label> }
            <label class="field"><span>Number</span><input class="in" name="n" inputmode="tel" [(ngModel)]="r.number" placeholder="+92 300 1234567"></label><button class="btn" [disabled]="!r.number || (platform && !r.company_id)">Show the way</button>
            @if (way(); as x) { @if (x['inside']) { <p class="note">This is an internal number. It stays inside the company.</p> } @else { <ol class="way">@for (s of x['steps']; track $index) { <li><b>{{ s['trunk'] }}</b><span>Sends <b class="num">{{ s['send'] }}</b>{{ s['caller_id'] ? ' from ' + s['caller_id'] : '' }}</span>@if (s['price']) { <span>{{ s['price'] }}</span> }@if (s['reason']) { <span class="err">{{ s['reason'] }}</span> }</li> } @empty { <li class="err">No carrier takes this number. Add a route or a trunk.</li> }</ol> } }</form>`,
  styles: `h2{margin-bottom:2px}.way{list-style:none;display:grid;gap:8px}.way li{border:1px solid var(--line);border-radius:6px;padding:9px 11px;display:grid;gap:1px}.way span{color:var(--ink-2);font-size:12.5px}.way .err{color:var(--bad)}`,
})
export class TryRoute {
  private api = inject(Api); private ui = inject(Ui); base = input('/platform/health'); cos = signal<Row[]>([]); way = signal<Row | null>(null); r: Row = { company_id: null, number: '' }; get platform() { return this.base().startsWith('/platform'); }
  constructor() { queueMicrotask(() => { if (this.platform) this.api.get('/r/companies?size=500&sort=name').then((r) => { this.r['company_id'] ??= r.rows[0]?.id ?? null; this.cos.set(r.rows); }).catch(() => 0); }); }
  async tryRoute() { this.way.set((await this.ui.run(this.api.post(this.base() + '/route', this.r))) ?? null); }
}
