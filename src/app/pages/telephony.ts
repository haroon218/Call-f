import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT, Table } from '../kit';

const STATE: Row = { online: ['Reachable', 'free'], offline: ['Not connected', 'bad'], unknown: ['Not checked', ''] };

@Component({
  selector: 'sy-telephony', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Phone system</h1><p>{{ about[tab()] }}</p></div>@if (st() && !st()!['online']) { <span class="tag bad">Asterisk is not reachable</span> }</div>
      <div class="tabs">@for (t of tabs; track t[0]) { <button [class.on]="tab() === t[0]" (click)="go(t[0])">{{ t[1] }}</button> }</div>
      @switch (tab()) {
        @case ('numbers') { <sy-table res="numbers"><ng-template #actions let-r><span class="dest"><sy-icon name="right" [size]="14" />{{ dest(r) }}</span></ng-template></sy-table> }
        @case ('extensions') { <sy-table res="extensions"><ng-template #actions let-r>@let s = state('extensions', r); <span [class]="'tag ' + s[1]">{{ s[0] }}</span></ng-template></sy-table> <p class="note tip">For a desk phone choose SIP as the phone, then enter the server address, the ID <b>c{{ api.me()?.['company']?.id }}x</b> plus the extension number, and the secret in the phone. People who use the browser need no setup.</p> }
        @case ('trunks') { <sy-table res="trunks"><ng-template #actions let-r>@let s = state('trunks', r); <span [class]="'tag ' + s[1]">{{ s[0] }}</span></ng-template></sy-table> }
        @case ('routes') { <sy-table res="outbound_routes" start="priority" /> }
        @case ('hours') { <sy-table res="schedules" /> }
        @case ('audio') { <sy-table res="audio_files" [custom]="true" (opened)="play.set($event)">@if (edit) { <ng-container ngProjectAs="[tools]"><button class="btn" (click)="add.set('up')"><sy-icon name="upload" [size]="16" />Upload</button><button class="btn main" (click)="add.set('say')"><sy-icon name="speaker" [size]="16" />Make from text</button></ng-container> }<ng-template #actions let-r><button class="btn small" (click)="play.set(r)"><sy-icon name="play" [size]="14" />Play</button></ng-template></sy-table> }
      }</div>
    @if (play(); as p) { <sy-drawer [mid]="true" [width]="500" [title]="p['name']" (close)="play.set(null)"><sy-player [path]="'/audio/' + p['id'] + '/play'" [seconds]="p['seconds']" [file]="p['name'] + '.wav'" />@if (p['tts_text']) { <p class="note" style="margin-top:12px">{{ p['tts_text'] }}</p> }<ng-container foot>@if (edit) { <button class="btn danger" (click)="drop(p)">Delete</button> }</ng-container></sy-drawer> }
    @if (add(); as a) { <sy-drawer [mid]="true" [width]="460" [title]="a === 'up' ? 'Upload a recording' : 'Make a recording from text'" (close)="add.set('')"><form id="au" class="stack" (ngSubmit)="save()"><label class="field"><span>Name</span><input class="in" name="n" [(ngModel)]="n.name" required></label>
      @if (a === 'up') { <label class="field"><span>Audio file (WAV, MP3, OGG, up to 25 MB)</span><input class="in" type="file" accept="audio/*" (change)="file = $any($event.target).files[0]"></label> } @else { <label class="field"><span>Text</span><textarea class="in" rows="5" name="t" [(ngModel)]="n.text" required></textarea></label><label class="field"><span>Language</span><select class="in" name="l" [(ngModel)]="n.lang">@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></label> }</form><ng-container foot><button class="btn main" form="au" [disabled]="busy()">{{ busy() ? 'Working' : a === 'up' ? 'Upload' : 'Make' }}</button></ng-container></sy-drawer> }`,
  styles: '.tabs{margin-bottom:16px}.dest{display:inline-flex;gap:7px;align-items:center;font-weight:560}.tip{margin-top:14px}',
})
export class Telephony {
  api = inject(Api); private ui = inject(Ui); table = viewChild(Table); edit = this.api.can('telephony.edit'); tab = signal('numbers'); st = signal<Row | null>(null); play = signal<Row | null>(null); add = signal(''); busy = signal(false); file?: File; n = { name: '', text: '', lang: 'en' };
  tabs = [['numbers', 'Numbers'], ['extensions', 'Extensions'], ['trunks', 'Trunks'], ['routes', 'Outbound routes'], ['hours', 'Opening hours'], ['audio', 'Audio']];
  about: Row = { numbers: 'The numbers people call, and where each one leads.', extensions: 'The phones of your team, in the browser or on the desk.', trunks: 'Connections to the companies that carry your calls.', routes: 'Which trunk an outgoing call uses, by the first digits of the number.', hours: 'When you are open. Call flows use them.', audio: 'Greetings and announcements.' };
  langs = [['en', 'English'], ['ur', 'Urdu'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['tr', 'Turkish']];
  private names = signal<Record<string, Row[]>>({});
  constructor() { this.status(); for (const [k, r] of [['flow', 'flows'], ['queue', 'queues'], ['extension', 'extensions']]) this.api.get('/lookup/' + r).then((l) => this.names.update((x) => ({ ...x, [k]: l }))).catch(() => 0); }
  status() { this.api.get('/telephony/status').then((s) => this.st.set(s)).catch(() => 0); }
  go(t: string) { this.tab.set(t); if (t === 'trunks' || t === 'extensions') this.status(); }
  state(k: string, r: Row): string[] { const s = this.st(); if (!s) return ['', '']; if (r['enabled'] === false) return ['Off', '']; return STATE[s[k]?.[r['id']]] ?? (k === 'trunks' && r['mode'] === 'ip' ? STATE['unknown'] : STATE['offline']); }
  dest = (r: Row) => { const l = this.names()[r['dest_type']]; return !r['dest_type'] ? 'Nowhere yet' : l?.find((x) => x['id'] === r['dest_id'])?.['label'] ?? ''; };
  async save() {
    this.busy.set(true); let p: Promise<any>;
    if (this.add() === 'up') { if (!this.file) { this.ui.say('Choose a file.', 'error'); this.busy.set(false); return; } const f = new FormData(); f.set('name', this.n.name); f.set('file', this.file); p = this.api.post('/audio/upload', f); } else p = this.api.post('/audio/tts', this.n);
    const r = await this.ui.run(p, 'Added.'); this.busy.set(false); if (r) { this.add.set(''); this.n = { name: '', text: '', lang: 'en' }; this.table()?.load(); this.play.set(r); }
  }
  async drop(p: Row) { if (await this.ui.confirm('Delete ' + p['name'] + '?', 'Call flows that play it go silent at that step.', 'Delete')) if (await this.ui.run(this.api.del('/r/audio_files/' + p['id']).then(() => true), 'Deleted.')) { this.play.set(null); this.table()?.load(); } }
}
