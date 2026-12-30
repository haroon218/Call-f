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
        @if (!desk.usesPhone()) { <p class="note warn">You have no extension yet. Ask an administrator to add one under Extensions.</p> }
        @else if (desk.phone.status() === 'elsewhere') { <p class="note warn">Your phone is open in another tab. <button class="link" (click)="desk.phone.start(true)">Use it here</button></p> }
        @if (!busy() && desk.usesPhone()) { <sy-dialer /> }
        @if (queues().length) { <section class="panel qs"><header><h2>My queues</h2><button class="btn small quiet" (click)="desk.sign(0, !allIn())">{{ allIn() ? 'Sign out of all' : 'Sign in to all' }}</button></header><ul>@for (q of queues(); track q['id']) { <li><div class="grow"><b class="cut">{{ q['name'] }}</b><small>{{ inQueue(q) ? 'Signed in' : q['member'] ? 'Signed out' : 'You may join' }}</small></div><button role="switch" class="sw" [attr.aria-checked]="inQueue(q)" [attr.aria-label]="'Signed in to ' + q['name']" (click)="desk.sign(q['id'], !inQueue(q))"><i></i></button></li> }</ul></section> }
        <section class="panel trio"><div><b class="num">{{ desk.agent()?.['handled'] ?? 0 }}</b><span>calls today</span></div><div><b class="num">{{ span(desk.agent()?.['talk_seconds']) }}</b><span>talking</span></div><div><b class="num">{{ avg() }}</b><span>average</span></div></section>
      </div>
      <div class="mid">
        @if (script(); as s) { <section class="panel script"><header><sy-icon name="file" [size]="16" /><h2>Script</h2><button class="btn small quiet" (click)="hideScript.set(true)">Hide</button></header><p>{{ said(s) }}</p></section> }
        @if (busy() && told().length) { <section class="panel"><header><h2>From the lead list</h2></header><dl class="pad">@for (f of told(); track f[0]) { <dt>{{ f[0] | words }}</dt><dd>{{ f[1] }}</dd> }</dl></section> }
        @if (who(); as c) { <sy-person [id]="c" [compact]="true" [from]="now()" /> }
        @else if (desk.call()?.['direction'] === 'internal') { <section class="panel empty"><h3>{{ desk.call()?.['room'] ? 'You are in ' + desk.call()?.['room'] : 'Call with a colleague' }}</h3><p>Internal calls need no notes and no outcome.</p></section> }
        @else if (busy() && !api.can('contacts.view')) { <section class="panel empty"><h3>{{ desk.call()?.['name'] || desk.last()?.['name'] || desk.last()?.['phone'] }}</h3><p>Write notes on the left. They are kept with the call.</p></section> }
        @else if (busy() && desk.last(); as l) { <section class="panel empty"><h3>{{ l['phone'] === 'anonymous' ? l['name'] || 'This caller' : l['phone'] }} is not in your contacts</h3><p>Add them now and their calls, orders and messages come together.</p>@if (api.can('contacts.edit')) { <button class="btn main" (click)="add.set(l['phone'])">Add contact</button> }</section> }
        @else {
          @for (c of desk.data()?.['campaigns'] ?? []; track c.id) { <section class="panel camp"><div class="grow"><b>{{ c.name }}</b><small>{{ c.mode === 'preview' ? 'You see each person first and decide when to call.' : 'Calls come to you by themselves while you are available.' }}</small></div>@if (c.mode === 'preview' && !lead()) { <button class="btn main" (click)="next(c)">Next person</button> }</section> }
          @if (lead(); as l) { <section class="panel pad stack"><div class="row"><span class="face">{{ l['name'] || l['phone'] | initials }}</span><div class="grow"><h2>{{ l['name'] || l['phone'] }}</h2><span class="num muted">{{ l['phone'] }}</span></div><button class="btn quiet" (click)="skip()">Skip</button><button class="btn solid-good" (click)="desk.dial(l['phone']); lead.set(null)"><sy-icon name="phone" [size]="16" />Call</button></div>@if (l['attempts']) { <p class="faint">Called {{ l['attempts'] === 1 ? 'once' : l['attempts'] + ' times' }} before.</p> }
            @if (l['others']?.length) { <div class="row wrap"><span class="faint">Other numbers</span>@for (o of l['others']; track o) { <button class="btn small" (click)="desk.dial(o); lead.set(null)"><sy-icon name="phone" [size]="14" />{{ o }}</button> }</div> }@if (facts(l).length) { <dl>@for (f of facts(l); track f[0]) { <dt>{{ f[0] | words }}</dt><dd>{{ f[1] }}</dd> }</dl> }</section> }
          @if (later().length) { <section class="panel"><header><h2>Callbacks</h2>@if (api.can('callbacks.view')) { <a routerLink="/callbacks">All callbacks</a> }</header><ul>@for (c of later(); track c['id']) { <li><span class="face" [class.due]="c['due']"><sy-icon name="callback" [size]="16" /></span><div class="grow"><b class="cut">{{ c['name'] || c['phone'] }}</b><small [class.late]="c['due']">{{ c['due_at'] | when }}{{ c['note'] ? ', ' + c['note'] : '' }}</small></div><button class="btn small" [class.main]="c['due']" (click)="desk.dial(c['phone'])"><sy-icon name="phone" [size]="14" />Call</button></li> }</ul></section> }
          <section class="panel"><header><h2>My last calls</h2></header><ul>@for (c of desk.data()?.['recent'] ?? []; track c.id) { <li class="go" (click)="open.set(c.id)"><sy-icon [name]="c.direction === 'inbound' ? 'in' : c.direction === 'outbound' ? 'outgoing' : 'swap'" [size]="16" /><div class="grow"><b class="cut">{{ c.name || (c.direction === 'inbound' ? c.from_number : c.to_number) }}</b><small>{{ c.via | via: ', ' }}{{ c.started_at | ago }}{{ c.talk_seconds ? ', ' + span(c.talk_seconds) : '' }}</small></div><span [class]="'tag ' + (c.result | tone)">{{ c.result | words }}</span><button class="icon" aria-label="Call back" (click)="$event.stopPropagation(); desk.again(c)"><sy-icon name="phone" [size]="16" /></button></li> } @empty { <li class="faint">Your calls appear here.</li> }</ul></section> }
      </div>
    </div>
    @if (open(); as o) { <sy-call-detail [id]="o" [close]="shut" /> }
    @if (add(); as p) { <sy-record res="contacts" [preset]="{ phone: p === 'anonymous' ? '' : p, email: desk.call()?.['web']?.email ?? '', source: 'call', name: named() }" (close)="add.set('')" (saved)="joined($event['id'])" /> }`,
  styles: `
    .cols{display:grid;grid-template-columns:360px minmax(0,1fr);gap:18px;padding:20px clamp(14px,2vw,28px) 40px;max-width:1560px;margin:0 auto;align-items:start}.left{position:sticky;top:20px}.mid{display:grid;gap:14px;container-type:inline-size}
    .ready{border-radius:var(--r);padding:16px 18px 18px;background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--away);display:grid;gap:3px;position:relative;overflow:hidden}.ready.free{border-left-color:var(--free)}.ready.ring{border-left-color:var(--ring)}.ready.wrapup{border-left-color:var(--wrap)}.ready p{color:var(--ink-2)}.ready .big{font-size:19px;font-weight:600;color:var(--ink);letter-spacing:-.01em;line-height:1.25}.ready .btn{margin-top:12px;justify-self:start}.ready .go{height:38px;padding:0 20px}
    .wave{position:absolute;right:18px;top:16px;display:flex;gap:3px;align-items:center;height:36px}.wave i{width:3px;border-radius:2px;height:10px;background:var(--free);animation:beat 1.6s ease-in-out infinite}.wave i:nth-child(2n){animation-delay:-.5s}.wave i:nth-child(3n){animation-delay:-1s}@keyframes beat{50%{height:28px}}
    .trio{display:grid;grid-template-columns:repeat(3,1fr);padding:14px 16px}.trio b{font-size:18px;display:block}.trio span{color:var(--ink-2);font-size:13px}
    .link{color:var(--accent);font-weight:600;text-decoration:underline}.script p{padding:14px 16px;white-space:pre-wrap;font-size:15.500px;line-height:1.6;max-width:75ch}.camp{display:flex;gap:12px;align-items:center;padding:14px 16px}small{display:block;color:var(--ink-3);font-size:12.500px}ul{padding:4px 16px}li{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}.go{cursor:pointer}.due{background:var(--ring-bg);color:var(--ring)}.late{color:var(--ring)}li:last-child{border:0}b{font-weight:580}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 16px}dt{color:var(--ink-3)}@media(max-width:1000px){.cols{grid-template-columns:1fr}.left{position:static}}`,
})
export class DeskPage {
  queues = computed<Row[]>(() => this.desk.data()?.['queues'] ?? []); inQueue = (q: Row) => (this.desk.agent()?.['signed_in'] ?? []).includes(q['id']); allIn = computed(() => this.queues().every((q) => !q['member'] || this.inQueue(q)));
  desk = inject(Desk); api = inject(Api); private ui = inject(Ui); span = span;
  later = computed<Row[]>(() => this.desk.data()?.['callbacks'] ?? []);
  open = signal<number | null>(null); lead = signal<Row | null>(null); add = signal(''); made = signal(0); hideScript = signal(false);
  shut = () => this.open.set(null);
  st = computed(() => STATE[this.desk.agent()?.['state']] ?? ['', '']);
  ok = computed(() => this.desk.phone.usable() && !!this.desk.agent()?.['registered']);
  busy = this.desk.busy;
  now = computed<Row | null>(() => { const n = this.busy() ? this.desk.call()?.['id'] || this.desk.last()?.['id'] : 0; return n ? { call_id: n } : null; }, { equal: (a, b) => a?.['call_id'] === b?.['call_id'] });
  who = computed(() => (this.busy() ? this.desk.call()?.['contact_id'] || this.desk.last()?.['contact_id'] || this.made() : 0));
  avg = computed(() => { const a = this.desk.agent(); return a?.['handled'] ? span(a['talk_seconds'] / a['handled']) : '0 s'; });
  headline = computed(() => { const a = this.desk.agent()!; return a['state'] === 'available' ? 'Ready for the next call' : a['state'] === 'break' ? a['reason'] || 'On a break' : 'You are offline'; });
  line = computed(() => { const n = this.queues().filter(this.inQueue).map((q: Row) => q['name']).join(', '); if (!this.ok()) return ({ connecting: 'Connecting your phone.', failed: 'Your phone is connecting again.', desk: 'Your desk phone is not connected.', none: 'You have no extension.' } as Row)[this.desk.phone.status()] ?? 'One moment.'; return n ? 'Your queues: ' + n : 'You are signed in to no queue. Direct calls still reach you.'; });
  /** Puts the details of this call into the script. An unknown value disappears with the space or comma around it. */
  /** A caller from the website is not found by the number, so the call is told who it is. */
  joined(id: number) { this.made.set(id); const c = this.desk.call() ?? this.desk.last(); if (c?.['via'] === 'web') this.api.post(`/calls/${c['id']}/contact`, { contact_id: id }).catch(() => 0); }
  said(s: string) { const c = this.desk.call() ?? {}, v: Row = { ...(c['vars'] ?? {}), name: this.named(), phone: c['phone'], agent: this.api.me()?.['name'] }; return s.replace(/\s*\{\{\s*([^{}]+?)\s*\}\}/g, (m, k) => (v[k] ? m[0].trim() ? v[k] : ' ' + v[k] : '')).replace(/ +,/g, ',').trim(); }
  script = computed(() => { const c = this.desk.call(); if (!c || this.hideScript()) return ''; const d = this.desk.data(); const k = (d?.['campaigns'] ?? []).find((x: Row) => x['id'] === c['campaign_id']); return k?.scripts?.[c['list_id']] || k?.script || (d?.['queues'] ?? []).find((x: Row) => x['id'] === c['queue_id'])?.script || ''; });
  constructor() { effect(() => { this.desk.last()?.['id']; untracked(() => { this.made.set(0); this.hideScript.set(false); }); }); }
  async next(c: Row) { const l = await this.ui.run(this.api.post('/desk/preview/' + c['id'])); if (l) this.lead.set(l); }
  async skip() { const l = this.lead()!; await this.ui.run(this.api.del('/desk/preview/' + l['id'])); this.lead.set(null); }
  named = () => { const n = (this.desk.call() ?? this.desk.last())?.['name'] ?? ''; return /^[+\d]/.test(n) ? '' : n; };
  told = computed(() => { const c = this.desk.call() ?? this.desk.last(); return Object.entries((c?.['facts'] ?? {}) as Row); });
  facts = (l: Row) => Object.entries(l['vars'] ?? {}).filter(([k, v]) => v && k !== 'name' && k !== 'phone');
}
