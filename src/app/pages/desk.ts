import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, STATE, span } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-desk', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cols">
      <div class="left stack">
        @if (busy()) { <sy-call [full]="true" /> } @else if (desk.agent(); as a) {
          <section [class]="'ready ' + st()[1]">
            <p class="big">{{ headline() }}</p><p>{{ line() }}</p>
            @if (a['state'] === 'available') { <div class="wave" aria-hidden="true">@for (i of [1,2,3,4,5,6,7]; track i) { <i></i> }</div><button class="btn" (click)="desk.state('break', desk.data()?.['breaks']?.[0]?.name ?? 'Break')"><sy-icon name="coffee" [size]="16" />Take a break</button> }
            @else { <button class="btn main go" (click)="desk.state('available')" [disabled]="!ok()">Take calls</button> }
          </section>
        }
        @if (!desk.usesPhone()) { <p class="note warn">You have no extension yet. Ask an administrator to add one under Phone system.</p> }
        @else if (desk.phone.status() === 'elsewhere') { <p class="note warn">Your phone is open in another tab. <button class="link" (click)="desk.phone.start(true)">Use it here</button></p> }
        @if (!busy() && desk.usesPhone()) {
          <section class="panel pad stack"><form class="row" (ngSubmit)="dial()"><input class="in num" name="n" placeholder="Number or extension" aria-label="Number to call" inputmode="tel" [ngModel]="num()" (ngModelChange)="num.set($event)"><button class="btn solid-good" [disabled]="!num().trim() || desk.dialing()"><sy-icon name="phone" [size]="16" />Call</button></form>
            <div class="keys">@for (k of keys; track k[0]) { <button type="button" (click)="num.set(num() + k[0])">{{ k[0] }}<small>{{ k[1] }}</small></button> }</div></section> }
        <section class="panel trio"><div><b class="num">{{ desk.agent()?.['handled'] ?? 0 }}</b><span>calls today</span></div><div><b class="num">{{ span(desk.agent()?.['talk_seconds']) }}</b><span>talking</span></div><div><b class="num">{{ avg() }}</b><span>average</span></div></section>
      </div>
      <div class="mid">
        @if (script(); as s) { <section class="panel script"><header><sy-icon name="file" [size]="16" /><h2>Script</h2><button class="btn small quiet" (click)="hideScript.set(true)">Hide</button></header><p>{{ said(s) }}</p></section> }
        @if (who(); as c) { <sy-person [id]="c" [compact]="true" /> }
        @else if (busy() && desk.last(); as l) { <section class="panel empty"><h3>{{ l['phone'] }} is not in your contacts</h3><p>Add them now and their calls, orders and messages come together.</p>@if (api.can('contacts.edit')) { <button class="btn main" (click)="add.set(l['phone'])">Add contact</button> }</section> }
        @else {
          @for (c of desk.data()?.['campaigns'] ?? []; track c.id) { <section class="panel camp"><div class="grow"><b>{{ c.name }}</b><small>{{ c.mode === 'preview' ? 'You see each person first and decide when to call.' : 'Calls come to you by themselves while you are available.' }}</small></div>@if (c.mode === 'preview' && !lead()) { <button class="btn main" (click)="next(c)">Next person</button> }</section> }
          @if (lead(); as l) { <section class="panel pad stack"><div class="row"><span class="face">{{ l['name'] || l['phone'] | initials }}</span><div class="grow"><h2>{{ l['name'] || l['phone'] }}</h2><span class="num muted">{{ l['phone'] }}</span></div><button class="btn quiet" (click)="skip()">Skip</button><button class="btn solid-good" (click)="desk.dial(l['phone']); lead.set(null)"><sy-icon name="phone" [size]="16" />Call</button></div>@if (facts(l).length) { <dl>@for (f of facts(l); track f[0]) { <dt>{{ f[0] | words }}</dt><dd>{{ f[1] }}</dd> }</dl> }</section> }
          <section class="panel"><header><h2>{{ tab() ? 'Voicemail' : 'My last calls' }}</h2><div class="seg"><button [class.on]="!tab()" (click)="tab.set(0)">Calls</button><button [class.on]="tab() === 1" (click)="voice()">Voicemail</button></div></header>
            @if (tab()) { @for (v of vms(); track v['id']) { <div class="vm"><div class="row"><b class="grow">{{ v['name'] || v['from_number'] }}</b><small>{{ v['created_at'] | ago }}</small><button class="icon" aria-label="Call back" (click)="desk.dial(v['from_number'])"><sy-icon name="phone" [size]="16" /></button></div><sy-player [path]="'/recordings/' + v['id'] + '/audio'" [seconds]="v['seconds']" /></div> } @empty { <div class="empty"><p>No voicemail.</p></div> } }
            @else { <ul>@for (c of desk.data()?.['recent'] ?? []; track c.id) { <li (click)="open.set(c.id)"><sy-icon [name]="c.direction === 'inbound' ? 'in' : c.direction === 'outbound' ? 'outgoing' : 'swap'" [size]="16" /><div class="grow"><b class="cut">{{ c.name || (c.direction === 'inbound' ? c.from_number : c.to_number) }}</b><small>{{ c.started_at | ago }}{{ c.talk_seconds ? ', ' + span(c.talk_seconds) : '' }}</small></div><span [class]="'tag ' + (c.result | tone)">{{ c.result | words }}</span><button class="icon" aria-label="Call back" (click)="$event.stopPropagation(); desk.dial(c.direction === 'inbound' ? c.from_number : c.to_number)"><sy-icon name="phone" [size]="16" /></button></li> } @empty { <li class="faint">Your calls appear here.</li> }</ul> }
          </section> }
      </div>
    </div>
    @if (open(); as o) { <sy-call-detail [id]="o" [close]="shut" /> }
    @if (add(); as p) { <sy-record res="contacts" [preset]="{ phone: p, source: 'call' }" (close)="add.set('')" (saved)="made.set($event['id'])" /> }`,
  styles: `
    .cols{display:grid;grid-template-columns:372px minmax(0,1fr);gap:18px;padding:20px clamp(14px,2vw,28px) 40px;max-width:1560px;margin:0 auto;align-items:start}.left{position:sticky;top:20px}.mid{display:grid;gap:14px;container-type:inline-size}
    .ready{border-radius:14px;padding:22px;background:var(--rail);color:#fff;display:grid;gap:5px;position:relative;overflow:hidden}.ready p{color:#a9c7c2}.ready .big{font-size:25px;font-weight:650;color:#fff;letter-spacing:-.015em;line-height:1.15}.ready .btn{margin-top:14px;justify-self:start;background:#1a4a49;border-color:transparent;color:#fff}.ready .go{background:#7fd6c8;color:#082423;height:44px;padding:0 24px;font-size:15.500px}.ready .go:hover:not(:disabled){background:#9be3d7}
    .wave{position:absolute;right:20px;top:24px;display:flex;gap:4px;align-items:center;height:40px}.wave i{width:4px;border-radius:2px;height:12px;background:#7fd6c8;animation:beat 1.6s ease-in-out infinite}.wave i:nth-child(2n){animation-delay:-.5s}.wave i:nth-child(3n){animation-delay:-1s}@keyframes beat{50%{height:34px}}
    .keys{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.keys button{height:46px;border-radius:9px;background:var(--sunk);font-size:18px;font-weight:580;line-height:1.05}.keys button:hover{background:var(--accent-soft)}.keys small{display:block;font-size:10.500px;color:var(--ink-3);font-weight:500;height:11px}.trio{display:grid;grid-template-columns:repeat(3,1fr);padding:14px 16px}.trio b{font-size:18px;display:block}.trio span{color:var(--ink-2);font-size:13px}
    .link{color:var(--accent);font-weight:600;text-decoration:underline}.script p{padding:14px 16px;white-space:pre-wrap;font-size:15.500px;line-height:1.6;max-width:75ch}.camp{display:flex;gap:12px;align-items:center;padding:14px 16px}small{display:block;color:var(--ink-3);font-size:12.500px}ul{padding:4px 16px}li{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line);cursor:pointer}li:last-child{border:0}b{font-weight:580}.vm{padding:10px 16px;border-bottom:1px solid var(--line)}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 16px}dt{color:var(--ink-3)}@media(max-width:1000px){.cols{grid-template-columns:1fr}.left{position:static}}`,
})
export class DeskPage {
  desk = inject(Desk); api = inject(Api); private ui = inject(Ui); span = span;
  keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
  num = signal(''); tab = signal(0); vms = signal<Row[]>([]); open = signal<number | null>(null); lead = signal<Row | null>(null); add = signal(''); made = signal(0); hideScript = signal(false);
  shut = () => this.open.set(null);
  st = computed(() => STATE[this.desk.agent()?.['state']] ?? ['', '']);
  ok = computed(() => this.desk.phone.usable() && !!this.desk.agent()?.['registered']);
  busy = computed(() => !!this.desk.call() || !!this.desk.monitor() || this.desk.agent()?.['state'] === 'wrapup');
  who = computed(() => (this.busy() ? this.desk.call()?.['contact_id'] || this.desk.last()?.['contact_id'] || this.made() : 0));
  avg = computed(() => { const a = this.desk.agent(); return a?.['handled'] ? span(a['talk_seconds'] / a['handled']) : '0 s'; });
  headline = computed(() => { const a = this.desk.agent()!; return a['state'] === 'available' ? 'Ready for the next call' : a['state'] === 'break' ? a['reason'] || 'On a break' : 'You are offline'; });
  line = computed(() => { const n = (this.desk.data()?.['queues'] ?? []).map((q: Row) => q['name']).join(', '); if (!this.ok()) return ({ connecting: 'Connecting your phone.', failed: 'Your phone is connecting again.', desk: 'Your desk phone is not connected.', none: 'You have no extension.' } as Row)[this.desk.phone.status()] ?? 'One moment.'; return n ? 'Your queues: ' + n : 'You are in no queue. Direct calls still reach you.'; });
  /** Puts the details of this call into the script. An unknown value disappears with the space or comma around it. */
  said(s: string) { const c = this.desk.call() ?? {}, v: Row = { ...(c['vars'] ?? {}), name: /^[+\d]/.test(c['name'] || '') ? '' : c['name'], phone: c['phone'], agent: this.api.me()?.['name'] }; return s.replace(/\s*\{\{\s*(\w+)\s*\}\}/g, (m, k) => (v[k] ? m[0].trim() ? v[k] : ' ' + v[k] : '')).replace(/ +,/g, ',').trim(); }
  script = computed(() => { const c = this.desk.call(); if (!c || this.hideScript()) return ''; const d = this.desk.data(); return (d?.['campaigns'] ?? []).find((x: Row) => x['id'] === c['campaign_id'])?.script || (d?.['queues'] ?? []).find((x: Row) => x['id'] === c['queue_id'])?.script || ''; });
  constructor() { effect(() => { this.desk.last()?.['id']; untracked(() => { this.made.set(0); this.hideScript.set(false); }); }); }
  dial() { this.desk.dial(this.num()); }
  async voice() { this.tab.set(1); this.vms.set((await this.ui.run(this.api.get('/desk/voicemails'))) ?? []); }
  async next(c: Row) { const l = await this.ui.run(this.api.post('/desk/preview/' + c['id'])); if (l) this.lead.set(l); }
  async skip() { const l = this.lead()!; await this.ui.run(this.api.del('/desk/preview/' + l['id'])); this.lead.set(null); }
  facts = (l: Row) => Object.entries(l['data'] ?? {}).filter(([, v]) => v);
}
