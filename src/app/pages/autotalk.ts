import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import type { AutoEdit } from './autoedit';
import { AutoLogSteps } from './autolog';

/** A chat with a flow that is not saved yet. Every answer plays the whole conversation again, so changes of the flow count at once. */
@Component({
  selector: 'sy-chat-talk', imports: [...KIT, AutoLogSteps], changeDetection: ChangeDetectionStrategy.Eager,
  template: `<p class="muted">Write as a customer would. Nothing is sent, booked or ordered.</p>
    @if (e().kinds.has('contacts')) { <div class="field"><span class="label">As this contact</span><sy-pick ref="contacts" label="Contact" placeholder="Somebody new" [value]="page().person" (valueChange)="page().person = $event; again()" /></div> }
    <div class="talk" #box role="log" aria-label="Chat">@for (m of talk(); track $index; let last = $last) { <div class="m" [class.me]="m['who'] === 'me'">@if (m['file']; as f) { <span class="file"><sy-icon name="clip" [size]="14" />{{ f.name }}</span> }@if (m['text']) { <p>{{ m['text'] }}</p> }@if (m['link']; as l) { <a [href]="l[1]" target="_blank" rel="noopener">{{ l[0] }}</a> }</div>
        @if (m['buttons']) { <div class="bs">@for (b of m['buttons']; track b) { <button type="button" class="btn small" [disabled]="!last || busy()" (click)="say(b)">{{ b }}</button> }</div> } } @empty { <p class="faint mid">Say hello to begin.</p> }
      @if (res(); as r) { @if (!r['starts']) { <p class="note warn">With this first message the flow would not begin. It goes on here so that you can try it.</p> }@if (!r['waits']) { <p class="faint mid">The flow is at its end.</p> } }</div>
    <form class="row" (submit)="$event.preventDefault(); say(i.value); i.value = ''"><input #i class="in grow" type="text" maxlength="1000" placeholder="Write a message" aria-label="Message" autocomplete="off"><button class="btn main" [disabled]="busy()" aria-label="Send"><sy-icon name="send" [size]="15" /></button></form>
    <div class="row wrap"><button type="button" class="btn small" [disabled]="!says.length" (click)="back()"><sy-icon name="undo" [size]="14" />Take back</button><button type="button" class="btn small" [disabled]="!says.length" (click)="again()"><sy-icon name="refresh" [size]="14" />Start again</button></div>
    @if (res(); as r) { <details><summary>What the flow did</summary><sy-auto-steps-log [log]="r['log']" [names]="names()" (show)="show.emit($event)" /></details> }`,
  styles: `:host{display:grid;gap:12px;min-height:0}.talk{background:var(--sunk);border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:8px;align-content:start;height:min(430px,46vh);overflow:auto}.m{max-width:86%;justify-self:start;background:var(--surface);border:1px solid var(--line);border-radius:12px 12px 12px 4px;padding:8px 11px;display:grid;gap:6px}.m p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.me{justify-self:end;background:var(--accent);border-color:var(--accent);color:var(--accent-ink);border-radius:12px 12px 4px 12px}.m a{font-weight:580}.file{display:inline-flex;gap:6px;align-items:center;color:var(--ink-2);font-size:13px}.bs{display:flex;flex-wrap:wrap;gap:6px}.mid{text-align:center;padding:8px 0;margin:0}summary{cursor:pointer;font-weight:560}`,
})
export class ChatTalk {
  private api = inject(Api); private ui = inject(Ui); page = input.required<AutoEdit>(); names = input.required<(id: string) => string>(); log = output<Row[]>(); show = output<string>(); box = viewChild.required<ElementRef<HTMLElement>>('box');
  says: string[] = []; talk = signal<Row[]>([]); res = signal<Row | null>(null); busy = signal(false); e = () => this.page().ed!;
  async say(t: string) { if (!(t = t.trim()) || this.busy()) return; await this.play([...this.says, t]); }
  async back() { const l = this.says.slice(0, -1); if (l.length) await this.play(l); else this.again(); }
  again() { this.says = []; this.talk.set([]); this.res.set(null); this.log.emit([]); }
  private async play(l: string[]) {
    this.busy.set(true); const r = await this.ui.run(this.api.post('/automations/talk', { ...this.page().body(), contact_id: this.page().person ?? 0, says: l })); this.busy.set(false); if (!r) return;
    this.says = l; this.res.set(r); this.talk.set(r.talk); this.log.emit(r.log); setTimeout(() => this.box().nativeElement.scrollTo({ top: 1e6, behavior: 'smooth' }));
  }
}
