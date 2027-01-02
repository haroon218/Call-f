import { VideoStart } from './videokit';
import { WebWho } from './webwho';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { fromLocal, initials, now, PIPES, Row, since, STATE } from '../core/util';
import { Drawer, Words } from './basic';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

/** Choose where a call goes: a colleague, a queue or any number. */
@Component({
  selector: 'sy-transfer', imports: [Drawer, Icon, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sy-drawer [mid]="true" [width]="480" title="Transfer this call" (close)="desk.transferring.set(false)">
      <input class="in" placeholder="Name, queue or phone number" aria-label="Name, queue or phone number" autofocus [ngModel]="q()" (ngModelChange)="q.set($event)">
      <ul>
        @if (number()) { <li><span class="face"><sy-icon name="phone" [size]="15" /></span><b class="grow">{{ q() }}</b><button class="btn small" (click)="go('transfer', { type: 'number', number: q() })">Send now</button><button class="btn small main" (click)="go('consult', { type: 'number', number: q() })">Talk first</button></li> }
        @for (x of queues(); track x['id']) { <li><span class="face"><sy-icon name="queue" [size]="15" /></span><div class="grow"><b>{{ x['name'] }}</b><small>{{ x['ready'] }} free, {{ x['waiting'] }} waiting</small></div><button class="btn small" (click)="go('transfer', { type: 'queue', id: x['id'] })">Send now</button></li> }
        @for (x of groups(); track x['id']) { <li><span class="face"><sy-icon name="users" [size]="15" /></span><div class="grow"><b>{{ x['name'] }}</b><small>Ring group{{ x['number'] ? ', ' + x['number'] : '' }}</small></div><button class="btn small" (click)="go('transfer', { type: 'group', id: x['id'] })">Send now</button></li> }
        @for (x of rooms(); track x['id']) { <li><span class="face"><sy-icon name="users" [size]="15" /></span><div class="grow"><b>{{ x['name'] }}</b><small>Conference room{{ x['number'] ? ', ' + x['number'] : '' }}</small></div><button class="btn small" (click)="go('transfer', { type: 'room', id: x['id'] })">Send now</button></li> }
        @for (x of people(); track x['user_id']) { <li><span class="face">{{ init(x['name']) }}</span><div class="grow"><b>{{ x['name'] }}</b><small><i [class]="'dot ' + st(x)[1]"></i>{{ st(x)[0] }}, {{ x['extension'] }}</small></div>
          <button class="btn small" [disabled]="!x['registered']" (click)="go('transfer', { type: 'user', id: x['user_id'] })">Send now</button><button class="btn small main" [disabled]="!x['registered'] || x['state'] === 'on_call'" (click)="go('consult', { type: 'user', id: x['user_id'] })">Talk first</button></li> }
        @for (x of book(); track x['id']) { <li><span class="face"><sy-icon name="book" [size]="15" /></span><div class="grow"><b>{{ x['name'] }}</b><small class="num">{{ x['phone'] }}</small></div><button class="btn small" (click)="go('transfer', { type: 'number', number: x['phone'] })">Send now</button><button class="btn small main" (click)="go('consult', { type: 'number', number: x['phone'] })">Talk first</button></li> }
      </ul>
    </sy-drawer>`,
  styles: 'ul{margin-top:12px;display:grid;gap:2px;max-height:52vh;overflow:auto}li{display:flex;gap:9px;align-items:center;padding:8px 4px;border-bottom:1px solid var(--line)}li:last-child{border:0}small{display:flex;gap:6px;align-items:center;color:var(--ink-2)}b{font-weight:580}',
})
export class Transfer {
  desk = inject(Desk); private api = inject(Api);
  q = signal(''); d = signal<Row>({ people: [], queues: [] }); init = initials;
  st = (x: Row) => (x['registered'] ? STATE[x['state']] ?? ['', ''] : ['Phone not connected', '']);
  number = computed(() => /^\+?[\d\s()-]{3,}$/.test(this.q().trim()));
  private hit = (n: string) => n.toLowerCase().includes(this.q().toLowerCase());
  people = computed(() => this.d()['people'].filter((p: Row) => this.hit(p['name'] + ' ' + p['extension'])).sort((a: Row, b: Row) => Number(b['state'] === 'available') - Number(a['state'] === 'available')));
  queues = computed(() => this.d()['queues'].filter((p: Row) => this.hit(p['name'])));
  groups = computed(() => (this.d()['groups'] ?? []).filter((p: Row) => this.hit(p['name'] + ' ' + p['number'])));
  rooms = computed(() => (this.d()['rooms'] ?? []).filter((p: Row) => this.hit(p['name'] + ' ' + p['number'])));
  book = computed(() => (this.d()['phonebook'] ?? []).filter((p: Row) => this.hit(p['name'] + ' ' + p['phone'])).slice(0, this.q() ? 20 : 5));
  constructor() { this.api.get('/desk/directory').then((d) => this.d.set(d)).catch(() => 0); }
  async go(op: string, dest: Row) { if (await this.desk.act(op, dest)) this.desk.transferring.set(false); }
}

/** The call in progress with everything an agent can do to it. Used in the dock and on the agent desk. */
@Component({
  selector: 'sy-call', imports: [VideoStart, Icon, RouterLink, Words, FormsModule, Transfer, WebWho, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (desk.monitor(); as m) {
      <div class="card mon"><p class="who"><span class="face"><sy-icon name="ear" /></span><span><b>{{ m.hushed ? 'The customer gives card details' : m.mode === 'listen' ? 'You are listening' : m.mode === 'whisper' ? 'Only the agent hears you' : 'Everyone hears you' }}</b><small>{{ m.hushed ? 'You hear nothing until the recording goes on.' : 'Call ' + m.call_id }}</small></span></p>
        <div class="seg">@for (x of modes; track x[0]) { <button [class.on]="m.mode === x[0]" (click)="desk.listen(m.call_id, x[0])">{{ x[1] }}</button> }</div><button class="btn solid-bad" (click)="desk.listen(m.call_id, '')">Stop</button></div>
    }
    @if (!call() && !phone.ringing()?.id && phone.ringing(); as i) {
      <div class="card live ringing"><div class="who"><span class="face big">{{ i.from | initials }}</span><div class="grow"><b class="cut">{{ i.from }}</b><small>Invites you</small></div></div>
        <div class="two"><button class="btn solid-good" (click)="phone.answer()"><sy-icon name="phone" />Answer</button><button class="btn solid-bad" (click)="phone.decline()"><sy-icon name="hangup" />Decline</button></div></div>
    }
    @if (call(); as c) {
      @let ring = c['status'] === 'ringing' && !phone.active();
      <div class="card live" [class.ringing]="ring" [class.held]="c['status'] === 'held'">
        <div class="who">
          <span class="face big">{{ c['name'] || c['phone'] | initials }}</span>
          <div class="grow"><b class="cut">@if (c['contact_id'] && api.can('contacts.view')) { <a [routerLink]="['/contacts', c['contact_id']]">{{ c['name'] || (c['phone'] | nr) }}</a> } @else { {{ c['name'] || (c['phone'] | nr) }} }</b>
            <small class="num">{{ c['phone'] | nr }}@if (c['queue']) {, {{ c['queue'] }}}</small>@if (c['via'] === 'whatsapp') { <span class="wa"><sy-icon name="whatsapp" [size]="14" />WhatsApp call@if (c['conversation_id'] && api.can('inbox.view')) { <a routerLink="/inbox" [queryParams]="{ open: c['conversation_id'] }">Open chat</a> }</span> }@else if (c['via'] === 'web') { <span class="wa"><sy-icon name="globe" [size]="14" />Call from the website@if (c['conversation_id'] && api.can('inbox.view')) { <a routerLink="/inbox" [queryParams]="{ open: c['conversation_id'] }">Open chat</a> }</span> }</div>
          <div class="time"><strong class="num">{{ secs() | clock }}</strong><small>{{ label() }}</small></div>
        </div>
        @if (c['web']; as w) { <sy-web-who [w]="w" [call]="c['id']" [contact]="c['contact_id']" /> }
        @if (c['note']) { <p class="note"><b>From the AI:</b> {{ c['note'] }}</p> }
        @if (c['vars']?.order_number) { <p class="note">Order {{ c['vars'].order_number }}, {{ c['vars'].currency }} {{ c['vars'].amount }}</p> }
        @if (desk.links().length) { <div class="sys">@if (desk.blocked(); as b) { <p class="note warn">Your browser stopped “{{ b['name'] }}” from opening. Allow pop-ups for this page, then it opens by itself.</p> }@for (l of desk.links(); track l['id']) { <button class="btn small" (click)="desk.show(l)"><sy-icon name="link" [size]="15" />{{ l['name'] }}</button> }</div> }
        @if (ring) {
          @if (phone.status() === 'desk') { <p class="note warn">Answer on your desk phone.</p> } @else {
          <div class="two"><button class="btn solid-good" (click)="phone.answer()"><sy-icon name="phone" />Answer</button><button class="btn solid-bad" (click)="phone.decline()"><sy-icon name="hangup" />Decline</button></div> }
        } @else {
          @if (c['consult'] === 'guest') { <p class="note">{{ c['consult_to'] }} asked you into this call.</p> } @else if (guest()) {} @else if (c['consult']) {
            <div class="consult"><p><b>{{ c['consult_to'] }}</b> {{ c['consult'] === 'talking' ? 'is on the line. The caller waits.' : 'is ringing.' }}</p>
              <div class="row wrap"><button class="btn small main" [disabled]="c['consult'] !== 'talking'" (click)="desk.act('consult_done')">Hand over</button><button class="btn small" [disabled]="c['consult'] !== 'talking'" (click)="desk.act('conference')">Join all</button><button class="btn small danger" (click)="desk.act('consult_cancel')">Back to caller</button></div></div>
          } @else if (c['members']) { <div class="consult"><p>Conference with {{ c['members'] + 2 }} people</p><button class="btn small" (click)="desk.act('consult_done')">Leave the call to them</button></div> }
          @if (c['room']) { <p class="note">You are in the conference room {{ c['room'] }}. Press *6 on a desk phone to mute.</p> }
          <div class="tools">
            <button (click)="phone.mute()" [disabled]="!phone.active()" [class.on]="phone.muted()" title="Mute (M)"><sy-icon [name]="phone.muted() ? 'micoff' : 'mic'" /><span>{{ phone.muted() ? 'Unmute' : 'Mute' }}</span></button>
            <button (click)="desk.act(held() ? 'resume' : 'hold')" [disabled]="!talking() || !!c['consult'] || !!c['room_id']" [class.on]="held()" title="Hold (H)"><sy-icon [name]="held() ? 'play' : 'pause'" /><span>{{ held() ? 'Resume' : 'Hold' }}</span></button>
            <button (click)="pad.set(!pad())" [disabled]="!phone.active()" [class.on]="pad()"><sy-icon name="keypad" /><span>Keypad</span></button>
            <button (click)="desk.transferring.set(true)" [disabled]="!talking() || !!c['consult'] || !!c['room_id']" title="Transfer (T)"><sy-icon name="transfer" /><span>Transfer</span></button>
            <button (click)="desk.act('park')" [disabled]="!talking() || !!c['consult'] || !!c['room_id']"><sy-icon name="park" /><span>Park</span></button>
            <button (click)="desk.act('record')" [disabled]="!talking() || !!c['room_id'] || (c['recording'] && rules()['stop'] === false && !api.can('floor.control'))" [class.rec]="c['recording']"><sy-icon name="record" /><span>{{ c['recording'] ? 'Stop rec.' : 'Record' }}</span></button>
          </div>
          @if (c['recording'] && talking() && !c['room_id'] && (rules()['pause'] || api.can('floor.control'))) {
            @if (c['paused']) { <div class="hush" role="status"><sy-icon name="lock" [size]="18" /><div class="grow"><b>The recording is paused</b><small>Nothing is stored and nobody listens. It goes on by itself in <span class="num">{{ left(c['pause_ends']) | clock }}</span>.</small><div class="row"><button class="btn small main" (click)="desk.act('rec_resume')">Go on recording</button><button class="btn small" (click)="desk.act('rec_pause')">More time</button></div></div></div> }
            @else { <button class="btn hide" (click)="desk.act('rec_pause')" title="The recording is silent while the customer gives card details"><sy-icon name="lock" [size]="16" />Pause for card details</button> } }
          @if (talking() && !c['room_id']) { <sy-video-start look="call" [call]="c['id']" [web]="!!c['web']" [contact]="c['contact_id']" [phone]="c['phone'] ? '+' + c['phone'] : ''" [conv]="c['conversation_id'] || 0" /> }
          @if (pad()) { <div class="keys">@for (k of keys; track k) { <button (click)="phone.key(k)">{{ k }}</button> }</div> }
          <button class="btn solid-bad end" (click)="end()" title="Hang up (Shift+X)"><sy-icon name="hangup" />Hang up</button>
          @if (phone.quality() === 'weak' || phone.quality() === 'poor') { <p class="note warn">Your connection is {{ phone.quality() }}. Move closer to the router or use a cable.</p> }
        }
        @if (phone.problem()) { <p class="note bad">{{ phone.problem() }}</p> }
      </div>
    }
    @if (wrap(); as w) {
      <div class="card">
        <div class="who"><span class="face wrapup"><sy-icon name="edit" [size]="16" /></span><div class="grow"><b class="cut">{{ inWrap() ? 'Wrap up: ' : '' }}{{ w['name'] || (w['phone'] | nr) }}</b><small>{{ inWrap() ? 'Next call in ' + desk.wrapLeft() + ' s' : 'Notes for this call' }}</small></div>@if (inWrap()) { <button class="btn small" (click)="desk.state('extend_wrapup')">+1 min</button> }</div>
        @if (!call()) { @if (desk.links().length) { <div class="sys">@if (desk.blocked(); as b) { <p class="note warn">Your browser stopped “{{ b['name'] }}” from opening. Allow pop-ups for this page, then it opens by itself.</p> }@for (l of desk.links(); track l['id']) { <button class="btn small" (click)="desk.show(l)"><sy-icon name="link" [size]="15" />{{ l['name'] }}</button> }</div> } }
        <div class="outcomes" role="group" aria-label="Outcome">@for (d of desk.data()?.['dispositions'] ?? []; track d.id; let i = $index) { <button [class]="'o ' + d.kind" [class.on]="disp() === d.id" [attr.aria-pressed]="disp() === d.id" (click)="disp.set(disp() === d.id ? null : d.id)">{{ d.name }}</button> }</div>
        @if (kind() === 'callback') { <label class="field"><span>Call back at</span><input class="in" type="datetime-local" [ngModel]="cb()" (ngModelChange)="cb.set($event)"></label> }
        <textarea class="in" rows="2" placeholder="Notes" aria-label="Notes" [ngModel]="notes()" (ngModelChange)="notes.set($event)"></textarea>
        <sy-words [(value)]="tags" placeholder="Tags" />
        <button class="btn main" (click)="save()">{{ inWrap() ? 'Save and finish' : 'Save notes' }}</button>
      </div>
    }
    @if (desk.transferring() && call()) { <sy-transfer /> }`,
  styles: `
    :host { display: grid; gap: 12px; }
    .card { display: grid; gap: 12px; padding: 16px; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; }
    .who { display: flex; gap: 11px; align-items: center; } .who b { display: block; font-size: 15.5px; font-weight: 620; } .who small { color: var(--ink-2); display: block; } .face.wrapup { background: var(--wrap-bg); color: var(--wrap); }
    .wa { display: flex; gap: 6px; align-items: center; font-size: 12.5px; color: var(--ink-2); margin-top: 3px; } .wa a { margin-left: 4px; }
    .card { border-radius: 12px; } .live { padding: 0; gap: 14px; overflow: hidden; border-color: var(--busy); } .live > :not(.who) { margin-inline: 16px; } .live > :last-child { margin-bottom: 16px; }
    .live .who { padding: 14px 16px; background: var(--busy-bg); display: grid; grid-template-columns: auto 1fr auto; } .live .who b { font-size: 16px; line-height: 1.3; } .live .who b a { color: inherit; }
    .live .big { width: 44px; height: 44px; font-size: 15px; background: var(--busy); color: light-dark(#fff, #171033); }
    .live .time { text-align: right; } .live .time strong { font-size: 19px; font-weight: 600; display: block; line-height: 1.2; } .live .time small { font-size: 12px; font-weight: 550; color: var(--busy); }
    .live.ringing { border-color: var(--free); } .live.ringing .who { background: var(--free-bg); } .live.ringing .time small { color: var(--free); } .live.ringing .big { background: var(--free); color: light-dark(#fff, #06263a); box-shadow: 0 0 0 0 color-mix(in oklab, var(--free), transparent 40%); animation: ring 1.5s infinite; } @keyframes ring { to { box-shadow: 0 0 0 14px transparent; } } .live.held { border-color: var(--ring); } .live.held .who { background: var(--ring-bg); } .live.held .time small { color: var(--ring); } .live.held .big { background: var(--ring); color: light-dark(#fff, #2a1a00); }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .two .btn { height: 46px; font-size: 15px; border-radius: 8px; }
    .tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; } .tools button { display: grid; justify-items: center; align-content: center; gap: 5px; height: 60px; font-size: 12px; font-weight: 520; color: var(--ink-2); border: 1px solid var(--line); border-radius: 8px; background: light-dark(#f4f6fa, #232e43); transition: background .12s; }
    .tools button:hover:not(:disabled) { background: var(--accent-soft); color: var(--accent); } .tools button.on { background: var(--accent); color: var(--accent-ink); border-color: transparent; } .tools button.on:hover:not(:disabled) { background: var(--accent); color: var(--accent-ink); filter: brightness(1.1); } .tools .rec { background: var(--bad-bg); color: var(--bad); border-color: transparent; } .tools button:disabled { opacity: .45; }
    .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .keys button { height: 40px; border-radius: 6px; background: var(--sunk); font-size: 17px; font-weight: 520; } .keys button:active { background: var(--accent); color: var(--accent-ink); }
    .sys { display: flex; flex-wrap: wrap; gap: 6px; } .sys .note { width: 100%; }
    .hush { display: flex; gap: 11px; padding: 12px 14px; border-radius: 8px; background: var(--ring-bg); } .hush sy-icon { color: var(--ring); align-self: flex-start; margin-top: 2px; } .hush b, .hush small { display: block; } .hush small { color: var(--ink-2); font-size: 13px; margin: 2px 0 9px; } .hide { justify-content: center; }
    .end { height: 44px; border-radius: 8px; font-size: 15px; } .consult { background: var(--sunk); border-radius: 8px; padding: 12px 14px; display: grid; gap: 10px; justify-items: start; }
    .outcomes { display: flex; flex-wrap: wrap; gap: 6px; } .o { height: 30px; padding: 0 11px; border-radius: 6px; border: 1px solid var(--line); font-weight: 560; font-size: 13px; } .o:hover { border-color: var(--ink-3); }
    .o.on { background: var(--accent); color: var(--accent-ink); border-color: transparent; } .mon { background: var(--wrap-bg); border-color: transparent; } .mon .seg button { flex: 1; } .seg { display: flex; }`,
})
export class CallPanel {
  desk = inject(Desk); phone = this.desk.phone; api = inject(Api); private ui = inject(Ui);
  full = input(false); // on the desk notes are open during the call
  keys = KEYS; modes: [string, string][] = [['listen', 'Listen'], ['whisper', 'Whisper'], ['barge', 'Join']];
  pad = signal(false);
  rules = computed<Row>(() => this.desk.data()?.['recording'] ?? { pause: true, stop: true });
  left = (to: string) => Math.max(0, Math.floor((Date.parse(to) - now()) / 1000));
  call = this.desk.call;
  held = computed(() => this.call()?.['status'] === 'held');
  guest = computed(() => ['guest', 'peer'].includes(this.call()?.['consult']));
  talking = computed(() => !this.guest() && ['talking', 'held'].includes(this.call()?.['status']));
  secs = computed(() => { const c = this.call(); return since(c?.['connected'] ?? c?.['queued'] ?? c?.['started']); });
  label = computed(() => ({ ringing: 'Ringing', dialing: 'Calling', talking: 'Talking', held: 'On hold' } as Row)[this.call()?.['status']] ?? 'Connecting');
  inWrap = computed(() => this.desk.agent()?.['state'] === 'wrapup');
  wrap = computed(() => (this.inWrap() || (this.full() && this.talking() && this.call()?.['direction'] !== 'internal') ? this.desk.last() : null));
  disp = signal<number | null>(null); notes = signal(''); tags = signal<string[]>([]); cb = signal('');
  kind = computed(() => (this.desk.data()?.['dispositions'] ?? []).find((d: Row) => d['id'] === this.disp())?.kind);
  private for = 0;
  constructor() {
    effect(() => { const id = this.desk.last()?.['id'] ?? 0; if (id !== this.for) { this.for = id; untracked(() => { this.disp.set(null); this.notes.set(''); this.tags.set([]); this.cb.set(''); this.pad.set(false); }); } });
  }
  end() { if (this.talking() || this.phone.status() === 'desk') this.desk.act('hangup'); else this.phone.hangup(); }
  async save() {
    const w = this.desk.last(); if (!w) return;
    if (this.kind() === 'callback' && !this.cb()) { this.ui.say('Choose when to call back.', 'error'); return; }
    const ok = await this.ui.run(this.api.post(`/calls/${w['id']}/wrapup`, { disposition_id: this.disp(), notes: this.notes(), tags: this.tags(), callback_at: this.cb() ? fromLocal(this.cb()) : '', done: this.inWrap() }).then(() => true), 'Saved.');
    if (ok) this.desk.refresh();
  }
  @HostListener('document:keydown', ['$event']) hot(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input,textarea,select,dialog,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'a' && this.phone.ringing()) { e.preventDefault(); this.phone.answer(); return; }
    if (this.pad() && KEYS.includes(e.key)) { this.phone.key(e.key); return; }
    if (!this.talking()) return;
    if (k === 'm') this.phone.mute(); else if (k === 'h') this.desk.act(this.held() ? 'resume' : 'hold'); else if (k === 't') { e.preventDefault(); this.desk.transferring.set(true); } else if (k === 'x' && e.shiftKey) this.end();
  }
}
