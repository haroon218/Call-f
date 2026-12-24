import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row, STATE, initials, since } from '../core/util';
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
  book = computed(() => (this.d()['phonebook'] ?? []).filter((p: Row) => this.hit(p['name'] + ' ' + p['phone'])).slice(0, this.q() ? 20 : 5));
  constructor() { this.api.get('/desk/directory').then((d) => this.d.set(d)).catch(() => 0); }
  async go(op: string, dest: Row) { if (await this.desk.act(op, dest)) this.desk.transferring.set(false); }
}

/** The call in progress with everything an agent can do to it. Used in the dock and on the agent desk. */
@Component({
  selector: 'sy-call', imports: [Icon, RouterLink, Words, FormsModule, Transfer, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (desk.monitor(); as m) {
      <div class="card mon"><p class="who"><span class="face"><sy-icon name="ear" /></span><span><b>{{ m.mode === 'listen' ? 'You are listening' : m.mode === 'whisper' ? 'Only the agent hears you' : 'Everyone hears you' }}</b><small>Call {{ m.call_id }}</small></span></p>
        <div class="seg">@for (x of modes; track x[0]) { <button [class.on]="m.mode === x[0]" (click)="desk.listen(m.call_id, x[0])">{{ x[1] }}</button> }</div><button class="btn solid-bad" (click)="desk.listen(m.call_id, '')">Stop</button></div>
    }
    @if (call(); as c) {
      @let ring = c['status'] === 'ringing' && !phone.active();
      <div class="card live" [class.ringing]="ring" [class.held]="c['status'] === 'held'">
        <div class="who">
          <span class="face big">{{ c['name'] || c['phone'] | initials }}</span>
          <div class="grow"><b class="cut">@if (c['contact_id'] && api.can('contacts.view')) { <a [routerLink]="['/contacts', c['contact_id']]">{{ c['name'] || c['phone'] }}</a> } @else { {{ c['name'] || c['phone'] }} }</b>
            <small class="num">{{ c['phone'] }}@if (c['queue']) {, {{ c['queue'] }}}</small></div>
          <div class="time"><strong class="num">{{ secs() | clock }}</strong><small>{{ label() }}</small></div>
        </div>
        @if (c['vars']?.order_number) { <p class="note">Order {{ c['vars'].order_number }}, {{ c['vars'].currency }} {{ c['vars'].amount }}</p> }
        @if (ring) {
          @if (phone.status() === 'desk') { <p class="note warn">Answer on your desk phone.</p> } @else {
          <div class="two"><button class="btn solid-good" (click)="phone.answer()"><sy-icon name="phone" />Answer</button><button class="btn solid-bad" (click)="phone.decline()"><sy-icon name="hangup" />Decline</button></div> }
        } @else {
          @if (c['consult'] === 'guest') { <p class="note">{{ c['consult_to'] }} asked you into this call.</p> } @else if (guest()) {} @else if (c['consult']) {
            <div class="consult"><p><b>{{ c['consult_to'] }}</b> {{ c['consult'] === 'talking' ? 'is on the line. The caller waits.' : 'is ringing.' }}</p>
              <div class="row wrap"><button class="btn small main" [disabled]="c['consult'] !== 'talking'" (click)="desk.act('consult_done')">Hand over</button><button class="btn small" [disabled]="c['consult'] !== 'talking'" (click)="desk.act('conference')">Join all</button><button class="btn small danger" (click)="desk.act('consult_cancel')">Back to caller</button></div></div>
          } @else if (c['members']) { <div class="consult"><p>Conference with {{ c['members'] + 2 }} people</p><button class="btn small" (click)="desk.act('consult_done')">Leave the call to them</button></div> }
          <div class="tools">
            <button (click)="phone.mute()" [disabled]="!phone.active()" [class.on]="phone.muted()" title="Mute (M)"><sy-icon [name]="phone.muted() ? 'micoff' : 'mic'" /><span>{{ phone.muted() ? 'Unmute' : 'Mute' }}</span></button>
            <button (click)="desk.act(held() ? 'resume' : 'hold')" [disabled]="!talking() || !!c['consult']" [class.on]="held()" title="Hold (H)"><sy-icon [name]="held() ? 'play' : 'pause'" /><span>{{ held() ? 'Resume' : 'Hold' }}</span></button>
            <button (click)="pad.set(!pad())" [disabled]="!phone.active()" [class.on]="pad()"><sy-icon name="keypad" /><span>Keypad</span></button>
            <button (click)="desk.transferring.set(true)" [disabled]="!talking() || !!c['consult']" title="Transfer (T)"><sy-icon name="transfer" /><span>Transfer</span></button>
            <button (click)="desk.act('park')" [disabled]="!talking() || !!c['consult']"><sy-icon name="park" /><span>Park</span></button>
            <button (click)="desk.act('record')" [disabled]="!talking()" [class.rec]="c['recording']"><sy-icon name="record" /><span>{{ c['recording'] ? 'Stop rec.' : 'Record' }}</span></button>
          </div>
          @if (pad()) { <div class="keys">@for (k of keys; track k) { <button (click)="phone.key(k)">{{ k }}</button> }</div> }
          <button class="btn solid-bad end" (click)="end()" title="Hang up (Shift+X)"><sy-icon name="hangup" />Hang up</button>
          @if (phone.quality() === 'weak' || phone.quality() === 'poor') { <p class="note warn">Your connection is {{ phone.quality() }}. Move closer to the router or use a cable.</p> }
        }
        @if (phone.problem()) { <p class="note bad">{{ phone.problem() }}</p> }
      </div>
    }
    @if (wrap(); as w) {
      <div class="card">
        <div class="who"><span class="face wrapup"><sy-icon name="edit" [size]="16" /></span><div class="grow"><b class="cut">{{ inWrap() ? 'Wrap up: ' : '' }}{{ w['name'] || w['phone'] }}</b><small>{{ inWrap() ? 'Next call in ' + desk.wrapLeft() + ' s' : 'Notes for this call' }}</small></div>@if (inWrap()) { <button class="btn small" (click)="desk.state('extend_wrapup')">+1 min</button> }</div>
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
    .live { border: 0; border-radius: 20px; padding: 24px 20px 20px; gap: 18px; background: #0d2f30; color: #eef5f3; }
    .live .who { flex-direction: column; text-align: center; gap: 4px; } .live .who .grow { width: 100%; } .live .who b { font-size: 22px; letter-spacing: -.015em; line-height: 1.25; } .live .who b a { color: inherit; } .live .who small { color: #a4c1bc; }
    .live .big { width: 76px; height: 76px; font-size: 25px; background: #1a4a49; color: #9be3d7; margin-bottom: 8px; box-shadow: 0 0 0 5px #143b3b; }
    .live .time { display: flex; gap: 8px; align-items: baseline; margin-top: 6px; padding: 4px 14px; border-radius: 15px; background: #143b3b; } .live .time strong { font-size: 16px; font-weight: 620; order: 2; } .live .time small { font-size: 13px; }
    .live.ringing .big { box-shadow: 0 0 0 0 rgb(76 196 132 / .55); animation: ring 1.5s infinite; } @keyframes ring { to { box-shadow: 0 0 0 26px rgb(76 196 132 / 0); } } .live.held .time { background: #3d2b0f; } .live.held .time small, .live.held .time strong { color: #f3b14b; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .two .btn { height: 54px; font-size: 16px; border-radius: 27px; }
    .tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px 8px; padding: 2px 10px; } .tools button { display: grid; justify-items: center; gap: 6px; font-size: 12.5px; font-weight: 540; color: #c3d6d2; } .tools sy-icon { width: 54px; height: 54px; border-radius: 50%; background: #164140; display: grid; place-items: center; color: #fff; transition: background .12s; }
    .tools button:hover:not(:disabled) sy-icon { background: #215856; } .tools button.on sy-icon { background: #fff; color: #0d2f30; } .tools button.on:hover:not(:disabled) sy-icon { background: #dfeae7; } .tools .rec sy-icon { background: #c64a40; } .tools button:disabled { opacity: .38; }
    .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .keys button { height: 44px; border-radius: 12px; background: #164140; font-size: 18px; font-weight: 560; } .keys button:active { background: #2a6a67; }
    .end { height: 50px; border-radius: 25px; font-size: 15.5px; } .consult { background: #143b3b; border-radius: 14px; padding: 13px 14px; display: grid; gap: 10px; justify-items: start; } .live .note { color: var(--ink); } .live .consult .btn:not(.main) { background: #215856; border-color: transparent; color: #fff; } .live .consult .main { background: #7fd6c8; color: #082423; }
    .outcomes { display: flex; flex-wrap: wrap; gap: 6px; } .o { height: 32px; padding: 0 12px; border-radius: 16px; border: 1px solid var(--line); font-weight: 560; font-size: 13px; } .o:hover { border-color: var(--ink-3); }
    .o.on { background: var(--accent); color: var(--accent-ink); border-color: transparent; } .mon { background: var(--wrap-bg); border-color: transparent; } .mon .seg button { flex: 1; } .seg { display: flex; }`,
})
export class CallPanel {
  desk = inject(Desk); phone = this.desk.phone; api = inject(Api); private ui = inject(Ui);
  full = input(false); // on the desk notes are open during the call
  keys = KEYS; modes: [string, string][] = [['listen', 'Listen'], ['whisper', 'Whisper'], ['barge', 'Join']];
  pad = signal(false);
  call = this.desk.call;
  held = computed(() => this.call()?.['status'] === 'held');
  guest = computed(() => ['guest', 'peer'].includes(this.call()?.['consult']));
  talking = computed(() => !this.guest() && ['talking', 'held'].includes(this.call()?.['status']));
  secs = computed(() => { const c = this.call(); return since(c?.['connected'] ?? c?.['queued'] ?? c?.['started']); });
  label = computed(() => ({ ringing: 'Ringing', dialing: 'Calling', talking: 'Talking', held: 'On hold' } as Row)[this.call()?.['status']] ?? 'Connecting');
  inWrap = computed(() => this.desk.agent()?.['state'] === 'wrapup');
  wrap = computed(() => (this.inWrap() || (this.full() && this.talking()) ? this.desk.last() : null));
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
    const ok = await this.ui.run(this.api.post(`/calls/${w['id']}/wrapup`, { disposition_id: this.disp(), notes: this.notes(), tags: this.tags(), callback_at: this.cb() ? new Date(this.cb()).toISOString() : '', done: this.inWrap() }).then(() => true), 'Saved.');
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
