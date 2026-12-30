import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, STATE, now, pct, since } from '../core/util';
import { KIT } from '../kit';

/** Callers move from the left towards the promise line. Past it, they are late. */
@Component({
  selector: 'sy-runway', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let q = queue();
    <div class="name"><b class="cut">{{ q['name'] }}</b><small>{{ q['ready'] }} free, {{ q['busy'] }} busy{{ q['paused'] ? ', ' + q['paused'] + ' away' : '' }}</small></div>
    <div class="track" [style.--p.%]="PROMISE">
      <span class="late"></span><i class="line"><em>{{ q['sla_seconds'] }} s</em></i>
      @for (w of dots(); track w['call_id']) { <a [style.left.%]="w['x']" [style.top.px]="w['y']" [class.red]="w['sec'] > q['sla_seconds']" [class.rings]="w['ringing']" [title]="(w['name'] || w['from']) + (w['via'] === 'whatsapp' ? ' (WhatsApp)' : w['via'] === 'web' ? ' (website)' : '') + ' waits ' + w['sec'] + ' s'"><span class="cut">{{ w['name'] || (w['from'] | nr) }}</span><b class="num">{{ w['sec'] | clock }}</b></a> }
      @if (!q['waiting'].length) { <p>{{ q['ready'] ? 'No one is waiting' : 'No one is waiting, and no agent is free' }}</p> }
    </div>
    <div class="stat"><b class="num" [class.badtxt]="sla() < 80 && q['answered']">{{ q['offered'] ? sla() + '%' : 'n/a' }}</b><small>in {{ q['sla_seconds'] }} s</small></div>
    <div class="stat"><b class="num">{{ q['answered'] }}/{{ q['offered'] }}</b><small>answered</small></div>
    <div class="stat"><b class="num">{{ q['avg_wait'] | clock }}</b><small>avg wait</small></div>`,
  styles: `:host{display:grid;grid-template-columns:170px minmax(200px,1fr) 62px 62px 62px;gap:16px;align-items:center;padding:12px 18px;border-bottom:1px solid var(--line)}:host(:last-child){border:0}small{display:block;color:var(--ink-3);font-size:12.500px;white-space:nowrap}.name b{font-size:15px;font-weight:620;display:block}.stat b{font-size:16px;font-weight:620}.badtxt{color:var(--bad)}
    .track{position:relative;height:62px;border-radius:10px;background:var(--sunk);overflow:hidden}.track p{max-width:calc(var(--p) - 8px)}.late{position:absolute;inset:0 0 0 var(--p);background:repeating-linear-gradient(135deg,var(--bad-bg) 0 9px,transparent 9px 18px)}.line{position:absolute;left:var(--p);top:0;bottom:0;border-left:2px solid var(--bad)}.line em{font-style:normal;font-size:11px;color:var(--bad);font-weight:600;padding:2px 5px;white-space:nowrap}
    .track a{position:absolute;display:flex;gap:6px;align-items:center;height:25px;max-width:170px;padding:0 9px;border-radius:8px;background:var(--ring);color:light-dark(#fff,#231500);font-size:12px;font-weight:580;translate:-100% 0;transition:left 1s linear;white-space:nowrap}.track a.red{background:var(--bad);color:light-dark(#fff,#2b0704)}.track a.rings{outline:3px solid var(--free);outline-offset:1px}.track p{position:absolute;inset:0;display:grid;place-items:center start;padding-left:14px;color:var(--ink-3);font-size:13px}@media(max-width:900px){:host{grid-template-columns:1fr 1fr 1fr}.name,.track{grid-column:1/-1}}`,
})
export class Runway {
  queue = input.required<Row>(); PROMISE = 62;
  sla = computed(() => pct(this.queue()['in_sla'], this.queue()['answered'] + this.queue()['abandoned']));
  dots = computed(() => { const q = this.queue(), s = q['sla_seconds'] || 20; return q['waiting'].slice(0, 12).map((w: Row, i: number) => { const sec = Math.max(0, Math.floor((now() - Date.parse(w['since'])) / 1000)); const x = sec <= s ? 14 + (sec / s) * (this.PROMISE - 14) : Math.min(100, this.PROMISE + ((sec - s) / Math.max(q['max_wait'] - s, 30)) * (100 - this.PROMISE)); return { ...w, sec, x, y: 5 + (i % 2) * 28 }; }); });
}

@Component({
  selector: 'sy-floor', imports: [...KIT, Runway], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Live floor</h1><p>{{ count('available') }} agents free, {{ count('on_call') }} on calls, {{ waiting() }} {{ waiting() === 1 ? 'caller' : 'callers' }} waiting.</p></div><a class="btn" href="/wallboard" target="_blank" rel="noopener"><sy-icon name="expand" [size]="16" />Wallboard</a></div>
      @if (desk.floor(); as f) {
        @if (!f['online']) { <p class="note bad" style="margin-bottom:14px">The phone system is not reachable. Calls cannot be handled until it is back.</p> }
        <section class="panel queues">@for (q of f['queues']; track q.id) { <sy-runway [queue]="q" /> } @empty { <div class="empty"><h3>No queues yet</h3><p>Add a queue and put agents in it.</p><a class="btn main" routerLink="/queues">Go to queues</a></div> }</section>
        <div class="two">
          <section class="panel"><header><h2>Agents</h2><div class="seg">@for (s of ['', 'available', 'on_call', 'break']; track s) { <button [class.on]="flt() === s" (click)="flt.set(s)">{{ s ? st(s)[0] : 'All' }}</button> }</div></header>
            <div class="agents">@for (a of agents(); track a['user_id']) {
              <article [class]="st(a['state'])[1]"><span class="face">{{ a['name'] | initials }}</span><div class="grow"><b class="cut">{{ a['name'] }}</b><small>{{ a['state'] === 'break' && a['reason'] ? a['reason'] : st(a['state'])[0] }}@if (!a['registered']) {, no phone}</small></div><strong class="num">{{ sec(a) | clock }}</strong>
                <p class="cut">@if (callOf(a); as c) { @if (c['via'] | via; as v) { <sy-icon [name]="v === 'Website' ? 'globe' : 'whatsapp'" [size]="13" [title]="v + ' call'" /> }{{ c['name'] || c['phone'] }} } @else { {{ a['handled'] }} calls, {{ a['talk_seconds'] | span }} }</p>
                <div class="ops">@if (callOf(a); as c) { @if (mon && c['status'] === 'talking') { <button title="Listen" (click)="desk.listen(c['id'], 'listen')"><sy-icon name="ear" [size]="15" />Listen</button><button title="Whisper to the agent" (click)="desk.listen(c['id'], 'whisper')"><sy-icon name="whisper" [size]="15" />Whisper</button><button title="Join the call" (click)="desk.listen(c['id'], 'barge')"><sy-icon name="barge" [size]="15" />Join</button> } }
                  @else if (ctl) { <select aria-label="Change state" #s (change)="set(a, s.value); s.value = ''"><option value="">Change state</option><option value="available">Available</option><option value="break">Break</option><option value="offline">Offline</option></select> }</div>
              </article> } @empty { <p class="faint pad">Nobody here.</p> }</div></section>
          <section class="panel"><header><h2>Calls</h2><span class="tag busy num">{{ f['calls'].length }}</span></header><ul>@for (c of f['calls']; track c.id) { <li><i [class]="'dot ' + dot(c)"></i><div class="grow"><b class="cut">{{ c.name || c.phone }}</b><small class="cut">{{ c.room ? 'In ' + c.room : status(c) }}{{ c.user && !c.room ? ' with ' + c.user : '' }}{{ c.queue ? ', ' + c.queue : '' }}</small></div><span class="num">{{ secs(c) | clock }}</span>@if (ctl) { <button class="icon" title="Send somewhere else" aria-label="Move call" (click)="moving.set(c)"><sy-icon name="transfer" [size]="16" /></button><button class="icon" title="End call" aria-label="End call" (click)="end(c)"><sy-icon name="hangup" [size]="16" /></button> }</li> } @empty { <li class="faint">All quiet.</li> }</ul></section>
        </div>
      } @else { <div class="skeleton" style="height:240px"></div> }
    </div>
    @if (moving(); as c) { <sy-drawer [mid]="true" [width]="420" title="Move this call" (close)="moving.set(null)"><div class="stack"><p class="muted">{{ c['name'] || c['phone'] }} hears nothing while you choose.</p><sy-pick ref="queues" placeholder="To a queue" label="Queue" (chosen)="$event && move('queue', $event['id'])" /><sy-pick ref="extensions" placeholder="To a person" label="Person" (chosen)="$event && move('extension', $event['id'])" /></div></sy-drawer> }`,
  styles: `.queues{margin-bottom:16px}.two{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:16px;align-items:start}.agents{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:10px;padding:14px}article{display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;padding:12px;border-radius:8px;background:var(--away-bg)}article.free{background:var(--free-bg)}article.ring{background:var(--ring-bg)}article.busy{background:var(--busy-bg)}article.wrapup{background:var(--wrap-bg)}article .face{background:var(--surface)}article b{display:block;font-weight:620}small{display:block;color:var(--ink-2);font-size:12.500px}strong{font-size:16px;font-weight:600}article p{grid-column:1/-1;font-size:13px;margin-top:4px}.ops{grid-column:1/-1;display:flex;gap:5px;min-height:28px}.ops button,.ops select{height:28px;padding:0 8px;border-radius:7px;background:color-mix(in oklab,var(--surface) 75%,transparent);font-size:12.500px;font-weight:560;display:flex;gap:5px;align-items:center;border:0;color:var(--ink)}.ops button:hover{background:var(--surface)}
    ul{padding:4px 14px}li{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li b{display:block;font-weight:580}@media(max-width:1150px){.two{grid-template-columns:1fr}}`,
})
export class Floor {
  desk = inject(Desk); private api = inject(Api); private ui = inject(Ui);
  mon = this.api.can('floor.monitor'); ctl = this.api.can('floor.control'); flt = signal(''); moving = signal<Row | null>(null);
  st = (s: string) => STATE[s] ?? ['', ''];
  private all = computed<Row[]>(() => this.desk.floor()?.['agents'] ?? []);
  agents = computed(() => { const o = ['on_call', 'ringing', 'available', 'wrapup', 'break', 'offline']; return this.all().filter((a) => !this.flt() || a['state'] === this.flt()).sort((a, b) => o.indexOf(a['state']) - o.indexOf(b['state']) || a['name'].localeCompare(b['name'])); });
  count = (s: string) => this.all().filter((a) => a['state'] === s).length;
  waiting = computed(() => (this.desk.floor()?.['queues'] ?? []).reduce((n: number, q: Row) => n + q['waiting'].length, 0));
  sec = (a: Row) => since(a['since']); secs = (c: Row) => since(c['connected'] ?? c['queued'] ?? c['started']);
  callOf = (a: Row) => a['call_id'] ? this.desk.floor()!['calls'].find((c: Row) => c['id'] === a['call_id']) : null;
  dot = (c: Row) => ({ talking: 'busy', held: 'ring', queued: 'ring', parked: 'ring', dialing: 'free' } as Row)[c['status']] ?? '';
  status = (c: Row) => ({ talking: 'Talking', held: 'On hold', queued: 'Waiting', parked: 'Parked', dialing: 'Dialing', ringing: 'Ringing' } as Row)[c['status']] ?? 'In the menu';
  set(a: Row, s: string) { if (s) this.ui.run(this.api.post(`/floor/agents/${a['user_id']}/state`, { state: s, reason: s === 'break' ? 'Set by supervisor' : '' }), a['name'] + ' changed.'); }
  async end(c: Row) { if (await this.ui.confirm('End this call?', (c['name'] || c['phone']) + ' will be cut off.', 'End call')) this.desk.act('hangup', {}, c['id']); }
  async move(type: string, id: number) { if (await this.desk.act('transfer', { type, id }, this.moving()!['id'])) this.moving.set(null); }
}
