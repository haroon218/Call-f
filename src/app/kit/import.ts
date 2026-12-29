import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row, words } from '../core/util';
import { Drawer } from './basic';

/** First rows of a CSV, only to show them. The server reads the file itself. */
function peek(csv: string, n = 6): string[][] {
  const out: string[][] = [[]]; let cell = '', q = false; const sep = (csv.split('\n')[0].match(/;/g)?.length ?? 0) > (csv.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < csv.length && out.length <= n; i++) {
    const c = csv[i];
    if (q) { if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === sep) { out[out.length - 1].push(cell); cell = ''; } else if (c === '\n') { out[out.length - 1].push(cell.replace(/\r$/, '')); cell = ''; out.push([]); } else cell += c;
  }
  if (cell || out[out.length - 1].length) out[out.length - 1].push(cell);
  return out.filter((r) => r.some((x) => x.trim())).slice(0, n);
}
const GUESS: Record<string, RegExp> = { name: /^(full.?)?name|customer|contact$/i, phone: /phone|mobile|cell|number|whatsapp/i, email: /mail/i, organization: /company|organi[sz]ation/i, job_title: /title|position|job/i, city: /city|town/i, address: /address|street/i, alt_phone: /alt|second/i, phone_2: /(phone|mobile|cell|number).?2|second|alt|home|other/i, phone_3: /(phone|mobile|cell|number).?3|third|work|office/i, reason: /reason|why|note/i, id: /^(order.?)?(id|no|number|#)$/i, number: /number|name|order/i, state: /status|state|result/i, note: /remark|note|comment|reason/i, customer_name: /customer|name/i, amount: /amount|total|price/i, currency: /currency/i, items: /item|product/i, prefix: /prefix|code|dial/i, destination: /destination|country|name/i, per_minute: /rate|price|minute|cost/i, connect_fee: /fee|connect|setup/i, first_block: /first|initial|minimum|min/i, next_block: /next|increment|sub/i, direction: /direction/i };

@Component({
  selector: 'sy-import', imports: [Drawer, Icon, FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sy-drawer [title]="title()" [width]="680" (close)="close.emit()">
      @if (done(); as d) { <div class="empty"><h3>{{ d['added'] ?? d['rows'] }} added</h3>@for (x of d['problems'] ?? []; track $index) { <p>{{ x }}</p> }<p>@if (d['updated']) { {{ d['updated'] }} were already there and got the new details. }@if (d['skipped']) { {{ d['skipped'] }} lines were left out because a value was missing or wrong, or because they were there already. }</p>@if (d['taken']) { <p class="note warn">{{ d['taken'] }} {{ d['taken'] === 1 ? 'customer belongs' : 'customers belong' }} to colleagues and stayed as they were. Ask them to share the contact with you.</p> }@if (d['erased']) { <p class="note warn">{{ d['erased'] }} {{ d['erased'] === 1 ? 'person was' : 'people were' }} left out, because they asked to be deleted.</p> }</div> }
      @else if (!head().length) {
        <label class="drop" (dragover)="$event.preventDefault()" (drop)="$event.preventDefault(); read($event.dataTransfer?.files?.[0])"><sy-icon name="upload" [size]="26" /><b>Choose a CSV file or drop it here</b><span class="faint">Excel and Google Sheets can save as CSV. The first line needs the column names.</span><input type="file" accept=".csv,text/csv" #f (change)="read(f.files?.[0])"></label>
      } @else {
        <div class="stack"><p class="muted">Check which column goes where.</p>
          @for (k of fields(); track k) { <div class="m"><label [for]="'m-' + k">{{ names()[k] || says[k] || words(k) }}</label><select class="in" [id]="'m-' + k" [ngModel]="map()[k] ?? ''" (ngModelChange)="put(k, $event)"><option value="">Not in the file</option>@for (h of head(); track $index) { <option [value]="h">{{ h }}</option> }</select><span class="faint cut">{{ sample(k) }}</span></div> }
          @if (others().length && tagged()) { <p class="note">Also kept with each person: {{ others().join(', ') }}</p> }
          @if (tagged()) { <label class="field"><span>Tag for everyone in this file</span><input class="in" [(ngModel)]="tag" placeholder="For example expo-2026"></label>
            @if (offers()) { <div class="field"><span>Did these people agree to get offers from you?</span><div class="row wrap">@for (w of [['email', 'Yes, by email'], ['sms', 'Yes, by SMS'], ['whatsapp', 'Yes, on WhatsApp']]; track w[0]) { <label class="row"><input type="checkbox" [checked]="agreed().includes(w[0])" (change)="tick(w[0])">{{ w[1] }}</label> }</div></div>@if (agreed().length) { <label class="field"><span>Where and when did they agree?</span><input class="in" [(ngModel)]="from" placeholder="Newsletter of our old shop, 2024"><small class="help">It goes into the consent record. People who said no before stay out.</small></label> } } }
          <ng-content />
          @if (error()) { <p class="err">{{ error() }}</p> }
        </div>
      }
      <ng-container foot>@if (done()) { <button class="btn main" (click)="close.emit()">Done</button> } @else if (head().length) { <button class="btn" (click)="head.set([])">Other file</button><button class="btn main" [disabled]="busy() || !ready()" (click)="go()">{{ busy() ? 'Importing' : 'Import' }}</button> }</ng-container>
    </sy-drawer>`,
  styles: '.drop{display:grid;justify-items:center;gap:6px;text-align:center;padding:52px 20px;border:2px dashed var(--line);border-radius:8px;cursor:pointer}.drop:hover,.drop:focus-within{border-color:var(--accent)}.drop input{position:absolute;opacity:0;width:1px}.m{display:grid;grid-template-columns:140px 1fr 1fr;gap:12px;align-items:center}',
})
export class Import {
  names = input<Row>({}); says: Row = { phone_2: 'Second number', phone_3: 'Third number' };
  private api = inject(Api); private ui = inject(Ui); words = words;
  title = input('Import contacts'); path = input('/contacts/import'); fields = input(['name', 'phone', 'email', 'organization', 'job_title', 'city', 'address', 'alt_phone']); tagged = input(true); extra = input<Row>({}); need = input<string[]>([]);
  close = output<void>(); imported = output<void>();
  head = signal<string[]>([]); rows = signal<string[][]>([]); map = signal<Row>({}); done = signal<Row | null>(null); busy = signal(false); error = signal(''); tag = ''; from = ''; agreed = signal<string[]>([]); offers = computed(() => this.path() === '/contacts/import' && this.api.mod('outreach|meta')); private csv = '';
  others = computed(() => this.head().filter((h) => h && !Object.values(this.map()).includes(h)));
  async read(f?: File) {
    if (!f) return;
    if (f.size > 15e6) { this.ui.say('This file is larger than 15 MB. Split it first.', 'error'); return; }
    this.csv = (await f.text()).replace(/^\uFEFF/, ''); const r = peek(this.csv); if (r.length < 2) { this.ui.say('This file has no lines to import.', 'error'); return; }
    const used = new Set<string>(), m: Row = {}; for (const k of this.fields()) { const h = r[0].find((x) => !used.has(x) && GUESS[k]?.test(x.trim())); if (h) { m[k] = h.trim(); used.add(h); } }
    this.map.set(m); this.rows.set(r.slice(1)); this.head.set(r[0].map((x) => x.trim())); this.error.set('');
  }
  ready = () => (this.need().length ? this.need().every((k) => k.split('|').some((x) => this.map()[x])) : !!(this.map()['phone'] || this.map()['name']));
  put(k: string, v: string) { this.map.update((m) => ({ ...m, [k]: v })); }
  tick(w: string) { this.agreed.update((l) => (l.includes(w) ? l.filter((x) => x !== w) : [...l, w])); }
  sample(k: string) { const i = this.head().indexOf(this.map()[k]); return i < 0 ? '' : this.rows().map((r) => r[i]).filter(Boolean).slice(0, 2).join(', '); }
  async go() { this.busy.set(true); try { this.done.set((await this.api.post(this.path(), { csv: this.csv, map: this.map(), tag: this.tag, ...(this.agreed().length ? { agreed: this.agreed(), agreed_from: this.from } : {}), ...this.extra() })) ?? {}); this.imported.emit(); } catch (e) { this.error.set((e as Error).message); } this.busy.set(false); }
}
