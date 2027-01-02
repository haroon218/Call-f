import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Drawer } from './basic';

/** The link of a video room, and the ways to send it. */
@Component({
  selector: 'sy-video-link', imports: [FormsModule, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="row"><input class="in grow" readonly aria-label="Link of the meeting" [value]="link()" (focus)="$any($event.target).select()"><button type="button" class="btn" (click)="ui.copy(link())">Copy</button></div>
    @if (ways().length) { <div class="seg fit" role="group" aria-label="How to send it">@for (w of ways(); track w[0]) { <button type="button" [class.on]="way() === w[0]" [attr.aria-pressed]="way() === w[0]" (click)="way.set(w[0]); bad.set('')">{{ w[1] }}</button> }</div>
      @if (way() !== 'chat') { <label class="field"><span>{{ way() === 'sms' ? 'Phone number' : 'Email address' }}</span><input class="in" [type]="way() === 'sms' ? 'tel' : 'email'" [ngModel]="to()" (ngModelChange)="own.set({ way: way(), to: $event })" [attr.aria-invalid]="!!bad()"></label> }
      <label class="field"><span>Your words</span><textarea class="in" rows="2" maxlength="1000" placeholder="The link stands below them." [(ngModel)]="text"></textarea></label>@if (bad()) { <p class="err" role="alert">{{ bad() }}</p> }
      <button type="button" class="btn go" [disabled]="busy()" (click)="send()"><sy-icon name="send" [size]="15" />{{ sent() ? 'Send again' : 'Send the link' }}</button> }`,
  styles: ':host{display:grid;gap:12px}.fit{justify-self:start}.go{justify-self:start}.err{margin:0;color:var(--bad)}',
})
export class VideoLink {
  private api = inject(Api); ui = inject(Ui); room = input.required<number>(); link = input.required<string>(); phone = input(''); email = input(''); conv = input(0);
  ways = computed<[string, string][]>(() => [...(this.conv() ? [['chat', 'In this chat']] : []), ['email', 'Email'], ...(this.api.mod('outreach') ? [['sms', 'SMS']] : [])] as [string, string][]);
  private chosen = signal(''); way = Object.assign(computed(() => this.chosen() || (this.conv() ? 'chat' : this.email() || !this.phone() || !this.api.mod('outreach') ? 'email' : 'sms')), { set: (v: string) => this.chosen.set(v) });
  own = signal<Row | null>(null); to = computed(() => (this.own()?.['way'] === this.way() ? this.own()!['to'] : this.way() === 'sms' ? this.phone() : this.email())); text = ''; busy = signal(false); bad = signal(''); sent = signal(false);
  async send() {
    this.busy.set(true); this.bad.set('');
    try { if (this.way() === 'chat') await this.api.post(`/inbox/${this.conv()}/messages`, { text: ((this.text.trim() || 'Here is the link for our video meeting. It opens in your browser.') + '\n' + this.link()).trim() }); else await this.api.post(`/video-rooms/${this.room()}/send`, { way: this.way(), to: this.to(), text: this.text }); this.sent.set(true); this.ui.say('The link is on its way.'); } catch (e: any) { this.bad.set(e.message); }
    this.busy.set(false);
  }
}

/** Starts a video meeting with a customer, for a ticket or a deal, in a chat or beside a call. */
@Component({
  selector: 'sy-video-start', imports: [Drawer, FormsModule, Icon, VideoLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on) { @if (look() === 'icon') { <button type="button" class="icon" title="Video meeting" aria-label="Video meeting" (click)="open.set(true)"><sy-icon name="video" [size]="18" /></button> } @else if (look() === 'call') { <button type="button" class="btn hide" (click)="begin()" [disabled]="busy()"><sy-icon name="video" [size]="16" />See what they see</button> } @else { <button type="button" [class]="'btn ' + (look() === 'small' ? 'small' : '')" (click)="open.set(true)"><sy-icon name="video" [size]="16" />Video</button> } }
    @if (open()) { <sy-drawer [title]="call() ? 'The camera of the customer' : 'Video meeting'" [mid]="true" [width]="520" (close)="shut()"><div class="stack">@if (made(); as m) { <p>{{ web() ? 'The visitor now sees the button “Show your camera” in their call window. Keep talking, and open the picture. You can also send the link to their phone.' : call() ? 'Send the link, and keep talking. They open it on their phone, and you see what their camera shows. The sound stays on the call.' : 'Send the link, or go in first. The other side needs no app.' }}</p><sy-video-link [room]="m['id']" [link]="m['link']" [phone]="phone()" [email]="email()" [conv]="conv()" /> }
      @else { <p>You get a link for one meeting. Whoever opens it waits until you let them in.</p><label class="field"><span>What it is about</span><input class="in" maxlength="120" [placeholder]="name() || 'Meeting'" [(ngModel)]="about"></label>
        <label class="row opt"><button type="button" class="sw" role="switch" aria-label="Record the sound" [attr.aria-checked]="record()" (click)="record.set(!record())"><i></i></button><span>Record the sound<small>Everybody in the meeting sees it.</small></span></label>
        @if (api.mod('ai')) { <label class="row opt"><button type="button" class="sw" role="switch" aria-label="The AI writes the minutes" [attr.aria-checked]="notes()" (click)="notes.set(!notes())"><i></i></button><span>The AI writes the minutes<small>It needs the recording, so the sound is recorded too.</small></span></label> } }</div>
      <ng-container foot>@if (made(); as m) { <button type="button" class="btn main" (click)="enter(m)">{{ call() ? 'Open the picture' : 'Go into the meeting' }}</button> } @else { <button type="button" class="btn main" [disabled]="busy()" (click)="begin()">Make the link</button> }</ng-container></sy-drawer> }`,
  styles: ':host{display:contents}.stack p{margin:0}.opt{gap:10px;align-items:flex-start}.opt small{display:block;color:var(--ink-3)}',
})
export class VideoStart {
  api = inject(Api); private ui = inject(Ui); private router = inject(Router); look = input<'btn' | 'small' | 'icon' | 'call'>('btn');
  contact = input<number | null>(null); ticket = input(0); deal = input(0); conv = input(0); call = input(0); web = input(false); name = input(''); phone = input(''); email = input(''); done = output<void>();
  on = this.api.mod('video') && this.api.can('video.host'); open = signal(false); made = signal<Row | null>(null); busy = signal(false); record = signal(false); notes = signal(false); about = '';
  async begin() {
    this.busy.set(true); const r = await this.ui.run(this.api.post('/video-now', { name: this.about, contact_id: this.contact() ?? 0, ticket_id: this.ticket(), deal_id: this.deal(), conversation_id: this.conv(), call_id: this.call(), record: this.record(), notes: this.notes() })); this.busy.set(false);
    if (r) { this.made.set(r); this.open.set(true); this.done.emit(); }
  }
  shut() { this.open.set(false); this.made.set(null); this.about = ''; }
  async enter(m: Row) {
    if (!this.call()) { this.shut(); return void this.router.navigateByUrl(`/video-rooms/${m['id']}/meet`); }
    const w = window.open('about:blank', 'sy-video', 'popup,width=520,height=720'); const r = await this.ui.run(this.api.post(`/video-rooms/${m['id']}/host`, {})); if (r && w) w.location.href = r['url']; else w?.close(); if (r && !w) this.ui.say('Your browser stopped the window. Allow pop-ups for this page.', 'error');
  }
}
