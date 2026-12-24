import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const LANGS = ['en', 'ur', 'hi', 'pa', 'ar', 'bn', 'ps', 'fa', 'tr', 'de', 'fr', 'es', 'pt', 'it', 'nl', 'ru', 'zh', 'id', 'ms', 'ta', 'te', 'sw'];

/** How the AI listens and speaks, in voice messages and in calls. */
@Component({
  selector: 'sy-ai-voice', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Voice</h1><p>Your AI agents understand voice messages, and can answer with one. These settings help them to hear the right words.</p></div>@if (s()) { <button class="btn main" (click)="save()" [disabled]="busy()">Save</button> }</div>
    @if (s(); as s) { <div class="two"><section class="panel pad st"><span class="face" [class.off]="!s['hear']"><sy-icon name="ear" [size]="19" /></span><div><b>{{ s['hear'] ? 'It listens' : 'It does not listen yet' }}</b><p class="muted">{{ s['hear'] ? 'Voice messages become text. You see it in the inbox, and the AI answers what was said.' : s['hear_why'] }}</p></div></section>
      <section class="panel pad st"><span class="face" [class.off]="!s['speak']"><sy-icon name="speaker" [size]="19" /></span><div><b>{{ s['speak'] ? 'It speaks' : 'It does not speak yet' }}</b><p class="muted">{{ s['speak'] ? 'Choose for each AI agent when it answers by voice.' : s['speak_why'] }}</p></div></section></div>
    <section class="panel pad stack"><div><h2>Languages of your customers</h2><p class="muted">Choose only those that they really speak, so similar languages are not mixed up. Nothing chosen: any language.</p></div><div class="row wrap">@for (l of langs; track l) { <label class="chip" [class.on]="s['languages'].includes(l)"><input type="checkbox" class="sr" [checked]="s['languages'].includes(l)" (change)="flip(l)">{{ name(l) }}</label> }</div></section>
    <section class="panel pad stack"><div><h2>Words that are hard to understand</h2><p class="muted">Your name, products, brands and places. The AI then writes them correctly.</p></div><sy-words [(value)]="s['words']" /></section>
    @if (s['speak']) { <section class="panel pad stack"><div><h2>Try a voice</h2><p class="muted">Enter the name of a voice from the service, listen, and set it in an AI agent.</p></div><div class="try"><label class="field"><span>Voice</span><input class="in" [(ngModel)]="voice" placeholder="The usual one"></label><label class="field"><span>Sentence</span><input class="in" maxlength="300" [(ngModel)]="text"></label><button class="btn" (click)="play()" [disabled]="busy() || !text.trim()"><sy-icon name="play" [size]="16" />Listen</button></div>@if (sound()) { <audio controls autoplay [src]="sound()"></audio> }</section> } } @else { <div class="skeleton" style="height:300px"></div> }</div>`,
  styles: `.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}section{margin-bottom:16px}h2{font-size:15.5px}.st{display:flex;gap:14px;align-items:flex-start}p{margin:4px 0 0}.face{width:38px;height:38px;border-radius:9px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent);flex:none}.face.off{background:var(--ring-soft,var(--line));color:var(--ring)}.chip{display:inline-flex;align-items:center;height:30px;padding:0 11px;border-radius:6px;border:1px solid var(--edge);background:var(--surface);cursor:pointer;font-size:13px}.chip.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent);font-weight:560}.chip:focus-within{outline:2px solid var(--accent)}.try{display:grid;grid-template-columns:200px 1fr auto;gap:12px;align-items:end}audio{width:100%;max-width:420px}@media(max-width:700px){.two,.try{grid-template-columns:1fr}}`,
})
export class AiVoice {
  private api = inject(Api); ui = inject(Ui); s = signal<Row | null>(null); busy = signal(false); sound = signal(''); voice = ''; text = 'Hello, thank you for your message. How can I help you?'; langs = LANGS;
  private names = new Intl.DisplayNames(['en'], { type: 'language' }); name = (l: string) => this.names.of(l);
  constructor() { this.api.get('/ai/voice').then((r) => { this.langs = [...new Set([...LANGS, ...r.languages])]; this.s.set(r); }).catch(this.ui.err); }
  flip(l: string) { this.s.update((s) => ({ ...s!, languages: s!['languages'].includes(l) ? s!['languages'].filter((x: string) => x !== l) : [...s!['languages'], l] })); }
  async save() { const s = this.s()!; this.busy.set(true); await this.ui.run(this.api.put('/ai/voice', { languages: s['languages'], words: s['words'] }).then(() => true), 'Saved.'); this.busy.set(false); }
  async play() { this.busy.set(true); const u = await this.ui.run(this.api.blob('/ai/voice/try', { voice: this.voice.trim(), text: this.text })); this.busy.set(false); if (u) this.sound.set(u); }
}
