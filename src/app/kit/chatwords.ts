import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Row } from '../core/util';

/** What a step of a chat says by itself: the language, and own words for each sentence. The step is changed in place. */
@Component({
  selector: 'sy-chat-words', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.Eager,
  template: `<label class="field"><span>Language of our own words</span><select class="in" [ngModel]="s()['lang'] || 'en'" (ngModelChange)="s()['lang'] = $event"><option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option></select></label>
    <details><summary>Say it in your own words</summary><div class="more">@for (q of asks(); track q[0]) { <label class="field"><span>{{ q[1] }}</span><input class="in" type="text" maxlength="500" [placeholder]="q[1]" [ngModel]="own('q.' + q[0])" (ngModelChange)="put('q.' + q[0], $event)"></label> }
      @for (w of list(); track w[0]) { @if (!asks().some(known(w[0]))) { <label class="field"><span>{{ w[1] }}</span><input class="in" type="text" maxlength="500" [placeholder]="usual(w[0])" [ngModel]="own(w[0])" (ngModelChange)="put(w[0], $event)"></label> } }<p class="help">Empty: the grey words are used. Words in double braces are filled in, such as {{ '{' + '{day}' + '}' }}.</p></div></details>`,
  styles: `:host{display:grid;gap:13px}summary{cursor:pointer;font-weight:560}.more{display:grid;gap:11px;margin-top:11px}`,
})
export class ChatWords {
  private api = inject(Api); s = input.required<Row>(); list = input.required<[string, string][]>(); all = input<Record<string, Record<string, string>>>({}); service = input<number | null>(null); asks = signal<[string, string][]>([]);
  constructor() { effect(async () => { const n = this.service(); this.asks.set([]); if (!n) return; const r = await this.api.get('/r/chat_services/' + n).catch(() => null); if (r && this.service() === n) this.asks.set((r.fields ?? []).map((f: Row): [string, string] => [f['key'], f['label']])); }); }
  known = (k: string) => (a: [string, string]) => a[0] === k;
  usual = (k: string) => this.all()[this.s()['lang'] || 'en']?.[k] ?? ''; own = (k: string) => this.s()['phrases']?.[k] ?? '';
  put(k: string, v: string) { const p = { ...(this.s()['phrases'] ?? {}) }; if (v.trim()) p[k] = v; else delete p[k]; if (Object.keys(p).length) this.s()['phrases'] = p; else delete this.s()['phrases']; }
}
