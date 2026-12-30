import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { Drawer, Pick } from './basic';
import { peek, readTable } from './sheet';

/** Other words for the same thing, in files of other programs. */
const ALSO: Record<string, string[]> = {
  title: ['deal name', 'deal', 'opportunity', 'opportunity name', 'task', 'subject', 'name'], subject: ['title', 'ticket', 'ticket subject', 'summary'], name: ['full name', 'company name', 'account name', 'product', 'product name', 'item', 'title'], amount: ['value', 'price', 'deal value', 'total', 'sum'], stage_id: ['stage', 'deal stage', 'status', 'phase', 'step'], pipeline_id: ['pipeline', 'deal pipeline', 'board'],
  owner_id: ['owner', 'deal owner', 'sales rep', 'rep', 'responsible', 'assigned to'], assignee_id: ['assigned to', 'assignee', 'agent', 'owner', 'user'], 'contact.name': ['contact', 'contact name', 'customer', 'client', 'person', 'requester', 'associated contact'], 'contact.phone': ['phone', 'mobile', 'contact phone', 'customer phone', 'phone number', 'whatsapp'], 'contact.email': ['email', 'e-mail', 'contact email', 'customer email', 'requester email'],
  org_id: ['company', 'organization', 'organisation', 'account', 'associated company'], 'day.created_at': ['created', 'created on', 'created at', 'create date', 'created date', 'opened', 'date'], 'day.closed_at': ['closed', 'closed on', 'close date', 'won time', 'closed at'], 'day.resolved_at': ['solved', 'resolved', 'closed', 'solved on', 'solved at', 'resolved at'], expected_close: ['expected close', 'expected close date', 'close date'],
  lost_reason_id: ['lost reason', 'closed lost reason'], kind_id: ['category', 'type', 'kind'], team_id: ['team', 'group'], body: ['details', 'description', 'text', 'message'], tags: ['labels', 'tag', 'tags'], website: ['site', 'domain', 'url', 'web'], phone: ['mobile', 'telephone', 'phone number', 'number', 'tel'], email: ['e-mail', 'mail', 'email address'], city: ['town'], address: ['street'], size: ['employees', 'number of employees'], industry: ['sector', 'branch'],
  sku: ['code', 'product code', 'article', 'item code'], price: ['unit price', 'rate', 'amount'], number: ['extension', 'ext', 'no'], role_id: ['role', 'position', 'job'], due_at: ['due', 'due date', 'deadline'], notes: ['note', 'comment', 'comments', 'remarks'], shortcut: ['short', 'key'], status: ['state'], currency: ['cur'], about: ['description', 'notes'],
};
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Brings a list in from a file: which column is what, a check that changes nothing, and the result. */
@Component({
  selector: 'sy-list-import', imports: [Drawer, FormsModule, Icon, Pick, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sy-drawer [title]="'Import ' + (form()?.['label'] ?? 'a list').toLowerCase()" [width]="820" (close)="shut()">
      @if (run(); as r) {
        @if (!r['done_at']) { <div class="stack go"><h3>{{ r['seen'].toLocaleString() }} of {{ r['lines'].toLocaleString() }} lines</h3><div class="track" role="progressbar" [attr.aria-valuenow]="r['seen']" [attr.aria-valuemax]="r['lines']"><i [style.width.%]="(r['seen'] / (r['lines'] || 1)) * 100"></i></div><p class="muted">You can close this and go on with your work. The page Imports shows how far it is.</p></div> }
        @else { <div class="stack"><dl class="sums"><div><dd>{{ r['added'].toLocaleString() }}</dd><dt>New</dt></div><div><dd>{{ r['updated'].toLocaleString() }}</dd><dt>Changed</dt></div><div><dd>{{ r['skipped'].toLocaleString() }}</dd><dt>Left out</dt></div>@if (r['also']) { <div><dd>{{ r['also'].toLocaleString() }}</dd><dt>Contacts and companies added with them</dt></div> }</dl>
          @if (r['error']) { <p class="note bad" role="alert">{{ r['error'] }}</p> }
          @if (r['problems'].length) { <h3>Why lines stayed out</h3><ul class="why">@for (p of r['problems'].slice(0, 12); track $index) { <li><span class="num">Line {{ p.line }}{{ p.count > 1 ? ' and ' + (p.count - 1).toLocaleString() + ' more' : '' }}</span><span>{{ p.text }}</span></li> }</ul>@if (r['rest']) { <p class="row wrap"><button class="btn" (click)="left(r)"><sy-icon name="download" [size]="15" />Save these lines</button><span class="faint">Correct them in the file and import it again.</span></p> } }
          @if (r['added'] + r['also'] && form()?.['res'] !== 'users') { <p class="faint">Was it the wrong file? On the page <a routerLink="/imports" (click)="shut()">Imports</a> you can take the new lines back.</p> }</div> }
      } @else if (form(); as f) {
        @if (f['stop']) { <div class="empty"><sy-icon name="info" [size]="24" /><h3>Not possible yet</h3><p>{{ f['stop'] }}</p>@if (api.can('settings.edit')) { <a class="btn" routerLink="/mail-server" (click)="shut()">Mail server</a> }</div> }
        @else if (!head().length) {
          <div class="stack"><label class="drop" [class.busy]="busy()" (dragover)="$event.preventDefault()" (drop)="$event.preventDefault(); read($event.dataTransfer?.files?.[0])"><sy-icon name="upload" [size]="26" /><b>{{ busy() ? 'Reading the file' : 'Choose an Excel or CSV file, or drop it here' }}</b><span class="faint">The first line needs the names of the columns. At most {{ f['most'].toLocaleString() }} lines and 20 MB.</span><input type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" #i (change)="read(i.files?.[0]); i.value = ''"></label>
            @if (error()) { <p class="note bad" role="alert">{{ error() }}</p> }<p class="row wrap"><button type="button" class="btn small" (click)="sample()"><sy-icon name="download" [size]="14" />Empty file with all columns</button><span class="faint">Files that other programs export work as they are.</span></p></div>
        } @else {
          <div class="stack">
            @if (sheets().length > 1) { <label class="field half"><span>Page of the file</span><select class="in" [ngModel]="sheet()" (ngModelChange)="other(+$event)">@for (s of sheets(); track $index) { <option [ngValue]="$index">{{ s }}</option> }</select></label> }
            <div class="map"><div class="top"><span>{{ f['label'] }}</span><span>Column in the file</span><span>Looks like</span></div>
              @for (g of groups(); track g[0]) { @if (g[0]) { <h3>{{ g[0] }}</h3> }
                @for (k of g[1]; track k['key']) { <div class="m"><label [for]="'c-' + k['key']">{{ k['label'] }}@if (k['req']) { <em>needed</em> }@if (k['help']) { <small>{{ k['help'] }}</small> }</label>
                  <select class="in" [id]="'c-' + k['key']" [class.on]="map()[k['key']] || same()[k['key']] !== undefined" [ngModel]="same()[k['key']] !== undefined ? '\\u0000' : map()[k['key']] ?? ''" (ngModelChange)="put(k['key'], $event)"><option value="">Not in the file</option>@if (k['fixed']) { <option value="\\u0000">The same for every line</option> }@for (h of head(); track $index) { @if (h) { <option [value]="h">{{ h }}</option> } }</select>
                  @if (same()[k['key']] !== undefined) {
                    @if (k['ref']) { <sy-pick [ref]="k['ref']" [label]="k['label'] + ' for every line'" [value]="+same()[k['key']] || null" (chosen)="fix(k['key'], $event?.['id'] ? '' + $event!['id'] : '')" /> }
                    @else if (k['kind'] === 'bool') { <select class="in" [attr.aria-label]="k['label'] + ' for every line'" [ngModel]="same()[k['key']]" (ngModelChange)="fix(k['key'], $event)"><option value="yes">Yes</option><option value="no">No</option></select> }
                    @else if (k['enum']?.length) { <select class="in" [attr.aria-label]="k['label'] + ' for every line'" [ngModel]="same()[k['key']]" (ngModelChange)="fix(k['key'], $event)"><option value="">Choose</option>@for (o of k['enum']; track o) { <option [value]="o">{{ k['names']?.[o] ?? cap(o) }}</option> }</select> }
                    @else { <input class="in" [attr.aria-label]="k['label'] + ' for every line'" [ngModel]="same()[k['key']]" (ngModelChange)="fix(k['key'], $event)"> }
                  } @else { <span class="faint cut">{{ like(k['key']) }}</span> }</div> } }</div>
            @if (unused().length) { <p class="faint">Not used: {{ unused().join(', ') }}. To keep them, make own fields first.</p> }
            <div class="two"><label class="field"><span>Find lines that are here already by</span><select class="in" [ngModel]="match()" (ngModelChange)="match.set($event); check.set(null)"><option value="">Do not look, add every line</option>@for (k of matches(); track k['key']) { <option [value]="k['key']">{{ k['label'] }}</option> }</select></label>
              @if (match()) { <label class="field"><span>Then</span><select class="in" [ngModel]="then()" (ngModelChange)="then.set($event); check.set(null)"><option value="update">Change them with the values of the file</option><option value="leave">Leave them as they are</option></select></label> }</div>
            <label class="sws"><button type="button" class="sw" role="switch" aria-label="Go on without unknown names" [attr.aria-checked]="loose()" (click)="loose.set(!loose()); check.set(null)"><i></i></button><span>Go on without unknown names<small>When a person, a stage or a category is not here, that field stays empty. Otherwise the whole line is left out.</small></span></label>
            <label class="sws"><button type="button" class="sw" role="switch" aria-label="Start automations and messages" [attr.aria-checked]="loud()" (click)="loud.set(!loud())"><i></i></button><span>Start automations and messages<small>Off is right for records from another program: nobody gets a message, and no automation, webhook or other CRM hears of it.</small></span></label>
            @if (check(); as c) { <section class="res"><b>{{ c['added'].toLocaleString() }} new, {{ c['updated'].toLocaleString() }} to change, {{ c['same'] ? c['same'].toLocaleString() + ' as they are, ' : '' }}{{ c['skipped'].toLocaleString() }} with a problem</b><p class="faint">{{ c['seen'] < c['lines'] ? 'We looked at the first ' + c['seen'].toLocaleString() + ' of ' + c['lines'].toLocaleString() + ' lines.' : 'We looked at every line.' }} Nothing is saved yet.@if (c['also']) { {{ c['also'] }} contacts or companies come along that are not here yet. }</p>@if (c['problems'].length) { <ul class="why">@for (p of c['problems'].slice(0, 8); track $index) { <li><span class="num">Line {{ p.line }}{{ p.count > 1 ? ' and ' + (p.count - 1) + ' more' : '' }}</span><span>{{ p.text }}</span></li> }</ul> }</section> }
          </div> }
      } @else { <div class="skeleton" style="height:280px"></div> }
      <ng-container foot>@if (run()) { <button class="btn main" (click)="shut()">{{ run()!['done_at'] ? 'Done' : 'Close' }}</button> }
        @else if (head().length) { <span class="grow">@if (error()) { <span class="err" role="alert">{{ error() }}</span> } @else if (missing()) { <span class="faint">Choose the column for {{ missing() }}.</span> }</span><button class="btn" (click)="head.set([]); check.set(null); error.set('')">Other file</button><button class="btn" [class.main]="!check()" [disabled]="busy() || !!missing()" (click)="go(true)">{{ busy() === 'check' ? 'Checking' : 'Check first' }}</button><button class="btn" [class.main]="!!check()" [disabled]="busy() || !!missing() || (check() && !check()!['added'] && !check()!['updated'])" (click)="go(false)">{{ busy() === 'go' ? 'Importing' : 'Import' }}</button> }</ng-container>
    </sy-drawer>`,
  styles: `.drop{display:grid;justify-items:center;gap:6px;text-align:center;padding:52px 20px;border:2px dashed var(--line);border-radius:8px;cursor:pointer}.drop:hover,.drop:focus-within{border-color:var(--accent)}.drop.busy{opacity:.6;pointer-events:none}.drop input{position:absolute;opacity:0;width:1px}
    .map{display:grid;gap:10px}.map h3{margin:12px 0 0;font-size:14px}.top,.m{display:grid;grid-template-columns:1.1fr 1fr 1fr;gap:14px;align-items:center}.top{font-size:13px;color:var(--ink-3)}.m label{font-weight:500}.m small,.sws small{display:block;font-weight:400;color:var(--ink-3);font-size:12.5px}.m em{font-style:normal;font-weight:400;font-size:12px;color:var(--accent);margin-left:7px}.m select.on{border-color:var(--accent)}
    .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.half{max-width:50%}.sws{display:flex;gap:12px;align-items:flex-start}.res{border:1px solid var(--line);border-radius:8px;padding:14px 16px;background:var(--raised)}.why{list-style:none;margin:8px 0 0;padding:0;display:grid}.why li{display:grid;grid-template-columns:150px 1fr;gap:12px;padding:8px 0;border-top:1px solid var(--line)}.why .num{color:var(--ink-3)}
    .sums{display:flex;flex-wrap:wrap;gap:12px 40px;margin:0}.sums dd{margin:0;font-size:28px;font-weight:600;font-variant-numeric:tabular-nums}.sums dt{color:var(--ink-3)}.go{padding:40px 0}.track{height:8px;border-radius:4px;background:var(--line);overflow:hidden}.track i{display:block;height:100%;background:var(--accent);transition:width .4s}
    @media(max-width:640px){.top{display:none}.m{grid-template-columns:1fr;gap:5px}.two{grid-template-columns:1fr}.half{max-width:none}.why li{grid-template-columns:1fr;gap:2px}}`,
})
export class ListImport implements OnInit {
  api = inject(Api); private ui = inject(Ui); private live = inject(Live); private ref = inject(DestroyRef);
  res = input.required<string>(); close = output<void>(); imported = output<void>();
  form = signal<Row | null>(null); head = signal<string[]>([]); rows = signal<string[][]>([]); sheets = signal<string[]>([]); sheet = signal(0); map = signal<Record<string, string>>({}); same = signal<Record<string, string>>({}); match = signal(''); then = signal('update'); loose = signal(false); loud = signal(false);
  check = signal<Row | null>(null); run = signal<Row | null>(null); busy = signal<'' | 'read' | 'check' | 'go'>(''); error = signal('');
  private csv = ''; private file?: File; private t: any;
  groups = computed(() => { const m = new Map<string, Row[]>(); for (const f of (this.form()?.['fields'] ?? []) as Row[]) { const g = f['group'] ?? ''; m.set(g, [...(m.get(g) ?? []), f]); } return [...m]; });
  matches = computed(() => { const m = this.map(), l: Row[] = this.form()?.['fields'] ?? []; return ((this.form()?.['match'] ?? []) as string[]).filter((k) => m[k]).map((k) => l.find((f) => f['key'] === k)!); });
  missing = computed(() => { const m = this.map(), s = this.same(), l = ((this.form()?.['fields'] ?? []) as Row[]).filter((f) => f['req'] && !m[f['key']] && !s[f['key']]); return l.map((f) => '“' + f['label'] + '”').join(', '); });
  unused = computed(() => { const l = Object.values(this.map()); return this.head().filter((h) => h && !l.includes(h)); });

  async ngOnInit() {
    this.live.on('import', (e: any) => this.run() && !this.run()!['done_at'] && e['id'] === this.run()!['id'] && this.run.update((r) => ({ ...r!, seen: e['seen'], lines: e['lines'] })), this.ref);
    this.ref.onDestroy(() => clearTimeout(this.t));
    try { this.form.set(await this.api.get(`/lists/${this.res()}/import`)); } catch (e) { this.ui.err(e); this.close.emit(); }
  }
  cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');
  shut() { this.close.emit(); }
  async read(f?: File) {
    if (!f) return; this.file = f; this.sheet.set(0); await this.open();
  }
  other(n: number) { this.sheet.set(n); this.open(); }
  private async open() {
    this.busy.set('read'); this.error.set(''); this.check.set(null);
    try {
      const t = await readTable(this.api, this.file!, this.sheet()); this.csv = t.csv; this.sheets.set(t.sheets); const r = peek(t.csv); if (r.length < 2) throw new Error('This page has no lines to import. The first line needs the names of the columns.');
      const head = r[0].map((x) => x.trim()), used = new Set<string>(), m: Record<string, string> = {}, l: Row[] = this.form()!['fields'];
      const find = (test: (h: string, f: Row) => boolean) => { for (const f of l) if (!m[f['key']]) { const h = head.find((x) => x && !used.has(x) && test(plain(x), f)); if (h) { m[f['key']] = h; used.add(h); } } };
      find((h, f) => h === plain(f['label']) || h === plain(f['key'].replace(/^(day|custom)\./, '')));
      for (let i = 0; i < 7; i++) find((h, f) => ALSO[f['key']]?.[i] === h);
      this.map.set(m); this.rows.set(r.slice(1)); this.head.set(head); this.same.update((s) => Object.fromEntries(Object.entries(s).filter(([k]) => !m[k])));
      const by = (this.form()!['match'] as string[]).find((k) => m[k]); this.match.set(['title', 'subject'].includes(by ?? '') ? '' : by ?? '');
    } catch (e) { this.head.set([]); this.error.set((e as Error).message); }
    this.busy.set('');
  }
  put(k: string, v: string) {
    this.check.set(null); this.error.set('');
    if (v === '\u0000') { const f = (this.form()!['fields'] as Row[]).find((x) => x['key'] === k)!; this.same.update((s) => ({ ...s, [k]: f['kind'] === 'bool' ? 'yes' : '' })); v = ''; }
    else this.same.update(({ [k]: _, ...s }) => s);
    this.map.update(({ [k]: _, ...m }) => (v ? { ...m, [k]: v } : m)); if (this.match() && !this.map()[this.match()]) this.match.set('');
  }
  fix(k: string, v: string) { this.check.set(null); this.same.update((s) => ({ ...s, [k]: v })); }
  like(k: string) { const i = this.head().indexOf(this.map()[k]); return i < 0 ? '' : this.rows().map((r) => r[i]).filter(Boolean).slice(0, 2).join(', '); }
  sample() {
    const l = (this.form()!['fields'] as Row[]).map((f) => f['label']), q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s), u = URL.createObjectURL(new Blob(['\uFEFF' + l.map(q).join(',') + '\r\n'], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: u, download: this.form()!['label'].toLowerCase() + '.csv' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  async go(only: boolean) {
    this.busy.set(only ? 'check' : 'go'); this.error.set('');
    try {
      const r = await this.api.post(`/lists/${this.res()}/import`, { csv: this.csv, file: this.file!.name, map: this.map(), fixed: this.same(), match: this.match(), same: this.then(), loose: this.loose(), loud: this.loud(), check: only });
      if (only) { this.check.set(r); setTimeout(() => document.querySelector('sy-list-import .res')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); } else { this.run.set(r); this.imported.emit(); this.follow(); }
    } catch (e) { this.error.set((e as Error).message); }
    this.busy.set('');
  }
  private follow() {
    const r = this.run(); if (!r || r['done_at']) return;
    this.t = setTimeout(async () => { const x = await this.api.get('/list-imports/' + r['id']).catch(() => null); if (x) { this.run.set(x); if (x['done_at']) this.imported.emit(); } this.follow(); }, 1500);
  }
  left(r: Row) { this.ui.run(this.api.save(`/list-imports/${r['id']}/rest`, 'lines-that-stayed-out.csv')); }
}

/** Two small buttons for a list: in from a file, out to a file. */
@Component({
  selector: 'sy-list-files', imports: [Icon, ListImport], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (into()) { <button class="btn quiet" aria-label="Import from a file" title="Import from a file" (click)="open.set(true)"><sy-icon name="upload" [size]="16" /></button> }
    @if (out()) { <span class="box" (focusout)="gone($event)"><button class="btn quiet" aria-label="Save as a file" title="Save as a file" aria-haspopup="menu" [attr.aria-expanded]="menu()" [disabled]="busy()" (click)="menu.set(!menu())" (keydown.escape)="menu.set(false)"><sy-icon name="download" [size]="16" /></button>
      @if (menu()) { <span class="pop2" role="menu"><button role="menuitem" (click)="save('xlsx')">Excel file</button><button role="menuitem" (click)="save('csv')">CSV file</button></span> }</span> }
    @if (open()) { <sy-list-import [res]="res()" (close)="open.set(false)" (imported)="imported.emit()" /> }`,
  styles: `:host{display:inline-flex}.box{position:relative;display:inline-block}.pop2{position:absolute;right:0;top:calc(100% + 5px);z-index:30;display:grid;min-width:140px;padding:5px;background:var(--raised);border:1px solid var(--line);border-radius:8px;box-shadow:var(--pop)}.pop2 button{text-align:left;padding:8px 10px;border-radius:5px}.pop2 button:hover,.pop2 button:focus-visible{background:var(--accent-soft)}`,
})
export class ListFiles {
  private api = inject(Api); private ui = inject(Ui); res = input.required<string>(); query = input(''); imported = output<void>(); open = signal(false); menu = signal(false); busy = signal(false);
  into = computed(() => (FROM_FILE.has(this.res()) || this.res().startsWith('x_')) && this.api.editable(this.res())); out = computed(() => this.api.can(this.res() === 'contacts' ? 'contacts.export' : 'lists.export') && !!this.api.company() && !NOT_OUT.has(this.res()));
  gone(e: FocusEvent) { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) this.menu.set(false); }
  async save(as: string) { this.menu.set(false); this.busy.set(true); const q = this.query().replace(/^\?/, ''); await this.ui.run(this.api.save(`/lists/${this.res()}/export?as=${as}${q ? '&' + q : ''}`, (this.api.def(this.res())?.label ?? 'list').toLowerCase() + '.' + as)); this.busy.set(false); }
}
/** Lists that can come from a file here. Contacts have their own way in, because they also carry consent. */
const FROM_FILE = new Set(['organizations', 'deals', 'tickets', 'tasks', 'products', 'extensions', 'phonebook', 'saved_replies', 'users']);
const NOT_OUT = new Set(['api_keys', 'webhooks']);
