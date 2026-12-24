import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, STATE, since } from '../core/util';
import { KIT } from '../kit';

/** Conference rooms, who is inside right now, and what the host can do. */
@Component({
  selector: 'sy-rooms', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>Conference rooms</h1><p>Several people call one number and talk together. Invite colleagues and customers, and see who is inside.</p></div>@if (edit) { <button class="btn main" (click)="form.set({ id: null })"><sy-icon name="plus" [size]="16" />Add room</button> }</div>
      @if (rows(); as l) {
        <div class="g">@for (r of l; track r['id']) { @let v = live(r);
          <section class="panel" [class.live]="v?.people?.length"><header><div class="grow"><h2>{{ r['name'] }}</h2><small>@if (r['number']) { Dial <b class="num">{{ r['number'] }}</b> } @else { No internal number }{{ r['pin'] ? ', code from outside ' + r['pin'] : '' }}</small></div>
              @if (v?.recording) { <span class="tag bad">Recording</span> }@if (v?.locked) { <span class="tag ring">Locked</span> }@if (!r['enabled']) { <span class="tag">Switched off</span> }@if (edit) { <button class="icon" (click)="form.set(r)" [attr.aria-label]="'Change ' + r['name']"><sy-icon name="edit" [size]="16" /></button> }</header>
            <ul>@for (p of v?.people ?? []; track p.call_id) { <li><span class="face">{{ p.name | initials }}</span><div class="grow"><b class="cut">{{ p.name }}</b><small class="num">{{ p.name === p.phone ? '' : p.phone + ', ' }}{{ secs(p.since) | clock }}</small></div>
                @if (ctl) { <button class="btn small" [class.muted]="p.muted" (click)="act(r, p.muted ? 'unmute' : 'mute', p)">{{ p.muted ? 'Unmute' : 'Mute' }}</button><button class="icon red" (click)="act(r, 'kick', p)" [attr.aria-label]="'Remove ' + p.name" title="Remove from the room"><sy-icon name="hangup" [size]="16" /></button> } @else if (p.muted) { <span class="tag">Muted</span> }</li> } @empty { <li class="none">Nobody is inside.</li> }</ul>
            <footer>@if (desk.usesPhone() && r['number'] && r['enabled'] && !inside(v)) { <button class="btn main small" (click)="desk.dial(r['number'])" [disabled]="!!desk.call()"><sy-icon name="phone" [size]="14" />Join</button> }
              @if (ctl && r['enabled']) { <button class="btn small" (click)="q.set(''); ask.set(r)"><sy-icon name="plus" [size]="14" />Invite</button>@if (v?.people?.length) { <button class="btn small" (click)="act(r, v.locked ? 'unlock' : 'lock')">{{ v.locked ? 'Unlock' : 'Lock' }}</button><button class="btn small" (click)="act(r, 'record')">{{ v.recording ? 'Stop recording' : 'Record' }}</button><button class="btn small quiet danger" (click)="end(r)">End for everyone</button> } }</footer></section>
        } @empty { <section class="panel empty"><h3>No conference room yet</h3><p>Give a room a short number such as 800. Colleagues dial it, and a phone number can lead to it too.</p>@if (edit) { <button class="btn main" (click)="form.set({ id: null })">Add room</button> }</section> }</div>
      } @else { <div class="skeleton" style="height:200px"></div> }
    </div>
    @if (form(); as f) { <sy-record res="conference_rooms" [id]="f['id']" (close)="form.set(null)" (saved)="form.set(null); load()" /> }
    @if (ask(); as r) { <sy-drawer [mid]="true" [width]="460" [title]="'Invite to ' + r['name']" (close)="ask.set(null)"><input class="in" type="search" placeholder="Colleague or phone number" aria-label="Colleague or phone number" [ngModel]="q()" (ngModelChange)="q.set($event)" autofocus>
      <ul class="to">@if (number()) { <li><button (click)="invite(r, { type: 'number', number: q() })"><sy-icon name="phone" [size]="16" /><b class="grow num">{{ q() }}</b><small>Call this number</small></button></li> }@for (a of people(); track a['user_id']) { <li><button [disabled]="!a['registered'] || !!a['call_id']" (click)="invite(r, { type: 'user', id: a['user_id'] })"><i [class]="'dot ' + st(a)[1]"></i><b class="grow">{{ a['name'] }}</b><small>{{ st(a)[0] }}, {{ a['extension'] }}</small></button></li> }</ul></sy-drawer> }`,
  styles: `.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px;align-items:start}.live{border-top:3px solid var(--busy)}header small{display:block;color:var(--ink-3);font-size:12.500px}header small b{color:var(--ink);font-weight:600}ul{padding:2px 16px}li{display:flex;gap:10px;align-items:center;min-height:52px;border-bottom:1px solid var(--line)}li:last-child{border:0}li b{display:block;font-weight:560}li small{color:var(--ink-3);font-size:12px}.none{color:var(--ink-3)}footer{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--line)}footer:empty{display:none}.muted{background:var(--ring-bg);color:var(--ring)}.red{color:var(--bad)}.danger{color:var(--bad)}
    .to{margin-top:10px;padding:0;max-height:50vh;overflow:auto}.to li{min-height:0;border:0}.to button{display:flex;gap:10px;align-items:center;width:100%;padding:9px 10px;border-radius:6px;text-align:left}.to button:hover:not(:disabled){background:var(--accent-soft)}.to button:disabled{opacity:.5}@media(max-width:480px){.g{grid-template-columns:1fr}}`,
})
export class Rooms {
  desk = inject(Desk); private api = inject(Api); private ui = inject(Ui); edit = this.api.editable('conference_rooms'); ctl = this.api.can('floor.control'); secs = since; private me = this.api.me()?.['id'];
  rows = signal<Row[] | null>(null); form = signal<Row | null>(null); ask = signal<Row | null>(null); q = signal('');
  live = (r: Row) => (this.desk.floor()?.['rooms'] ?? []).find((x: Row) => x['id'] === r['id']); inside = (v: Row | undefined) => !!v?.['people']?.some((p: Row) => p['user_id'] === this.me);
  st = (a: Row) => (a['registered'] ? STATE[a['state']] ?? ['', ''] : ['No phone', '']); number = computed(() => /^\+?[\d\s()-]{5,}$/.test(this.q().trim()));
  people = computed<Row[]>(() => (this.desk.floor()?.['agents'] ?? []).filter((a: Row) => a['extension'] && a['user_id'] !== this.me && (a['name'] + ' ' + a['extension']).toLowerCase().includes(this.q().toLowerCase())).sort((a: Row, b: Row) => Number(b['registered']) - Number(a['registered']) || a['name'].localeCompare(b['name'])));
  constructor() { this.load(); }
  async load() { const r = await this.api.get('/r/conference_rooms?size=200').catch(this.ui.err); if (r) this.rows.set(r.rows); }
  act(r: Row, op: string, p?: Row) { return this.ui.run(this.api.post(`/rooms/${r['id']}/act`, { op, call_id: p?.['call_id'] }).then(() => true)); }
  async invite(r: Row, dest: Row) { if (await this.ui.run(this.api.post(`/rooms/${r['id']}/act`, { op: 'invite', dest }).then(() => true), 'Calling them now.')) this.ask.set(null); }
  async end(r: Row) { if (await this.ui.confirm('End the conference?', 'Everyone in ' + r['name'] + ' is disconnected.', 'End it')) this.act(r, 'end'); }
}
