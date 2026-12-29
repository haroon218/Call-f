import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { HelpLink } from '../kit/helplink';
import { KIT } from '../kit';
import { smsParts } from '../kit/smswrite';

type Extra = '' | 'buttons' | 'link' | 'form' | 'products';
export interface Quote { id: number; body: string }

/** Chooses an approved template and fills its values. */
@Component({
  selector: 'sy-template-pick', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="stack"><select class="in" aria-label="Template" [ngModel]="id()" (ngModelChange)="pick($event)"><option [ngValue]="0">Choose a template</option>@for (t of list(); track t['id']) { <option [ngValue]="t['id']">{{ t['name'] }}, {{ t['language'] }}</option> }</select>
    @if (cur(); as t) { @for (v of vars(); track $index; let i = $index) { <label class="field"><span>Value {{ i + 1 }}</span><input class="in" [ngModel]="v" (ngModelChange)="put(i, $event)" [placeholder]="t['examples']?.[i] ?? ''"></label> }<div class="wa"><p>{{ filled() }}</p>@if (t['footer']) { <small>{{ t['footer'] }}</small> }</div> } @else if (!list().length) { <p class="faint">No approved templates yet. Write one under WhatsApp templates.</p> }</div>`,
  styles: '.wa{background:light-dark(#e2e9fb,#1c2b52);border-radius:4px 12px 12px;padding:10px 13px;max-width:380px;white-space:pre-wrap}small{color:var(--ink-3)}',
})
export class TemplatePick {
  private api = inject(Api); account = input<number>(0); id = signal(0); vars = signal<string[]>([]); all = signal<Row[]>([]);
  list = computed(() => this.all().filter((t) => !this.account() || t['account_id'] === this.account())); cur = computed(() => this.all().find((t) => t['id'] === this.id()));
  filled = computed(() => (this.cur()?.['body'] ?? '').replace(/\{\{(\d+)\}\}/g, (m: string, n: string) => this.vars()[+n - 1] || m));
  constructor() { this.api.get('/r/wa_templates?size=200&f.status=APPROVED').then((r) => this.all.set(r.rows)).catch(() => 0); }
  pick(id: number) { this.id.set(id); const n = Math.max(0, ...[...(this.cur()?.['body'] ?? '').matchAll(/\{\{(\d+)\}\}/g)].map((m: any) => +m[1])); this.vars.set(Array(n).fill('')); }
  put(i: number, v: string) { this.vars.update((a) => a.map((x, n) => (n === i ? v : x))); }
  ready = () => !!this.id() && this.vars().every((v) => v.trim());
}

/** Everything a colleague can send from a conversation: text, note, saved reply, buttons, link, file or template. */
@Component({
  selector: 'sy-composer', imports: [...KIT, TemplatePick, HelpLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let v = conv();
    @if (v['ai_draft'] && v['can_reply'] && !text() && mode() === 'reply') { <div class="draft"><sy-icon name="star" [size]="17" /><div class="grow"><b>Draft from the AI</b><p>{{ v['ai_draft'] }}</p></div><button class="btn small" (click)="text.set(v['ai_draft'])">Use draft</button></div> }
    <div class="box" [class.note-m]="mode() === 'note'">
      <div class="top"><div class="seg" role="group" aria-label="What to write"><button type="button" [class.on]="mode() === 'reply'" (click)="mode.set('reply')">Reply</button><button type="button" [class.on]="mode() === 'note'" (click)="note()">Note for the team</button></div><span class="grow"></span>
        @if (help && mode() === 'reply' && v['can_reply']) { @if (text().trim()) { <select class="in imp" aria-label="Improve the text" [ngModel]="''" (ngModelChange)="improve($event)" [disabled]="busy()"><option value="">Improve text</option><option value="shorter">Shorter</option><option value="friendlier">Friendlier</option><option value="formal">More formal</option><option value="clearer">Clearer</option><option value="t">Into the customer's language</option></select> } @else { <button type="button" class="btn small quiet" [disabled]="busy()" (click)="write()"><sy-icon name="star" [size]="14" />Write for me</button><button type="button" class="btn small quiet" [disabled]="busy()" (click)="summary()">Summary</button> } }</div>
      @if (mode() === 'reply' && (tpl() || !v['can_reply'])) { <div class="tp">@if (!v['can_reply']) { <p class="note warn">{{ v['channel'] === 'whatsapp' ? 'The customer last wrote more than 24 hours ago. WhatsApp now only allows an approved template.' : 'The customer last wrote more than 7 days ago. Meta does not allow a reply until they write again.' }}</p> }
        @if (v['channel'] === 'whatsapp') { <sy-template-pick #tp [account]="v['account_id']" /><div class="row"><button class="btn main" [disabled]="busy()" (click)="tp.ready() ? send({ template_id: tp.id(), vars: tp.vars() }) : ui.say('Choose a template and fill its values.', 'error')">Send template</button>@if (v['can_reply']) { <button class="btn quiet" (click)="tpl.set(false)">Write instead</button> }</div> }</div> }
      @else {
        @if (quote(); as q) { <div class="quote"><span class="cut grow">{{ q.body }}</span><button class="icon" (click)="unquote.emit()" aria-label="Do not quote"><sy-icon name="x" [size]="14" /></button></div> }
        <textarea #t class="in" rows="2" [placeholder]="mode() === 'note' ? 'Only your team sees this' : v['kind'] === 'comment' ? 'Answer the comment' : v['channel'] === 'sms' ? 'Write a text, or / for a saved reply' : 'Write a message, or / for a saved reply'" [attr.aria-label]="mode() === 'note' ? 'Note' : 'Message'" [ngModel]="text()" (ngModelChange)="typed($event)" (keydown)="key($event)"></textarea>
        @if (extra() === 'buttons') { <div class="ex"><span class="label">{{ v['channel'] === 'sms' ? 'Answers. The customer writes their number' : 'Buttons the customer can press' }}</span><div class="row wrap">@for (b of buttons(); track $index; let i = $index) { <span class="bt"><input class="in" maxlength="20" [attr.aria-label]="'Button ' + (i + 1)" [ngModel]="b" (ngModelChange)="put(i, $event)" placeholder="Button text"><button class="icon" type="button" (click)="cut(i)" aria-label="Remove button"><sy-icon name="x" [size]="13" /></button></span> }@if (buttons().length < 10) { <button class="btn small" type="button" (click)="buttons.set([...buttons(), ''])">Add button</button> }</div>@if (v['channel'] === 'whatsapp' && buttons().length > 3) { <p class="help">With more than 3, WhatsApp shows a list to choose from.</p> }</div> }
        @if (extra() === 'link') { <div class="ex two"><label class="field"><span>Text on the button</span><input class="in" maxlength="20" [(ngModel)]="linkText" placeholder="Open shop"></label><label class="field"><span>Address</span><input class="in" type="url" [(ngModel)]="linkUrl" placeholder="https://"></label></div> }
        @if (extra() === 'form') { <div class="ex"><label class="field"><span>Form to fill in WhatsApp</span><select class="in" [(ngModel)]="form"><option [ngValue]="0">Choose a form</option>@for (x of forms(); track x['id']) { <option [ngValue]="x['id']">{{ x['name'] }}</option> }</select></label>@if (!forms().length) { <p class="help">No published form yet.</p> }</div> }
        @if (extra() === 'products') { <div class="ex"><input class="in" type="search" placeholder="Search products" aria-label="Search products" #ps (input)="seek.set(ps.value.toLowerCase())"><div class="pr">@for (x of goods(); track x['id']) { <label [class.on]="chosen().includes(x['id'])"><input type="checkbox" class="sr" [checked]="chosen().includes(x['id'])" (change)="tick(x['id'])"><b class="cut">{{ x['name'] }}</b><small>{{ x['price'] }}</small></label> } @empty { <p class="help">No products.</p> }</div></div> }
        @if (mode() === 'note') { <div class="ex"><div class="row wrap">@for (p of tell(); track p['id']) { <span class="tag accent">{{ p['name'] }}<button type="button" (click)="tell.set(drop(p))" [attr.aria-label]="'Remove ' + p['name']"><sy-icon name="x" [size]="12" /></button></span> }<select class="in who" aria-label="Tell a colleague" [ngModel]="0" (ngModelChange)="mention($event)"><option [ngValue]="0">Tell a colleague</option>@for (p of people(); track p['id']) { <option [ngValue]="p['id']">{{ p['label'] }}</option> }</select></div></div> }
        <div class="tools">@if (mode() === 'reply') {
            <button type="button" class="icon" title="Saved replies" aria-label="Saved replies" (click)="quick.set(!quick())"><sy-icon name="book" [size]="17" /></button><sy-help-link (pick)="text.set((text().trimEnd() + ' ' + $event).trim())" />
            @if (v['kind'] === 'dm') { <label class="icon" title="Send a file"><sy-icon name="clip" [size]="17" /><span class="sr">Send a file</span><input type="file" class="sr" #f accept="image/jpeg,image/png,image/webp,video/mp4,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.pptx,.txt" (change)="attach(f)"></label>
              <button type="button" class="icon" title="Buttons" aria-label="Buttons" [class.on]="extra() === 'buttons'" (click)="more('buttons')"><sy-icon name="list" [size]="17" /></button><button type="button" class="icon" title="Link button" aria-label="Link button" [class.on]="extra() === 'link'" (click)="more('link')"><sy-icon name="globe" [size]="17" /></button>
              @if (products().length) { <button type="button" class="icon" title="Products" aria-label="Products" [class.on]="extra() === 'products'" (click)="more('products')"><sy-icon name="bag" [size]="17" /></button> }@if (v['channel'] === 'whatsapp' && forms().length) { <button type="button" class="icon" title="Customer form" aria-label="Customer form" [class.on]="extra() === 'form'" (click)="more('form')"><sy-icon name="form" [size]="17" /></button> } }
            @else { <label class="row pv"><input type="checkbox" [(ngModel)]="priv"> As a private message</label> }
            @if (v['channel'] === 'whatsapp') { <button type="button" class="btn small quiet" (click)="tpl.set(true)">Template</button> }@if (v['channel'] === 'sms' && text()) { <small class="faint">{{ parts() }} {{ parts() === 1 ? 'text' : 'texts' }}</small> } }<span class="grow"></span>
          <button type="button" class="btn main" [disabled]="busy() || (!text().trim() && !['form', 'products'].includes(extra()))" (click)="say()"><sy-icon [name]="mode() === 'note' ? 'check' : 'send'" [size]="16" />{{ mode() === 'note' ? 'Save note' : 'Send' }}</button></div>
        @if (quick() && mode() === 'reply') { <div class="qk" role="listbox" aria-label="Saved replies">@for (s of found(); track $index) { <button type="button" role="option" [class.on]="$index === at()" [attr.aria-selected]="$index === at()" (click)="use(s)"><span class="row"><b class="grow cut">{{ s['title'] }}</b>@if (s['shortcut']) { <code>/{{ s['shortcut'] }}</code> }</span><span class="cut">{{ s['body'] }}</span></button> } @empty { <p class="faint">{{ saved().length ? 'Nothing found.' : 'No saved replies yet.' }}</p> }<div class="row ft"><button type="button" class="btn small quiet" [disabled]="!text().trim() || text().startsWith('/')" (click)="keep.set(true)">Save what I wrote</button><span class="grow"></span><button type="button" class="btn small quiet" (click)="quick.set(false)">Close</button></div></div> } }
    </div>
    @if (keep()) { <sy-record res="saved_replies" [preset]="{ body: text() }" (close)="keep.set(false)" (saved)="load()" /> }`,
  styles: `:host{display:block;flex:none}.box{background:var(--surface);border-top:1px solid var(--line);padding:10px 16px 12px;display:grid;gap:8px;position:relative}.note-m{background:light-dark(#fff8e6,#2b2618)}.top,.tools{display:flex;gap:6px;align-items:center;min-height:30px}.top .seg button{height:28px;font-size:13px;padding:0 11px}.top .btn{height:28px;color:var(--accent)}.imp{width:134px;height:30px;font-size:13px}textarea{min-height:56px;resize:vertical;max-height:200px}.tp{max-height:42vh;overflow:auto;display:grid;gap:10px}
    .tools label.icon{cursor:pointer}.icon.on{background:var(--accent-soft);color:var(--accent)}.ex{display:grid;gap:6px}.two{grid-template-columns:1fr 2fr;gap:10px}.pr{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;max-height:150px;overflow:auto}.pr label{border:1px solid var(--line);border-radius:7px;padding:6px 9px;cursor:pointer;display:grid;font-size:13px}.pr label.on{border-color:var(--accent);background:var(--accent-soft)}.pr label:focus-within{outline:2px solid var(--accent);outline-offset:-1px}.pr b{font-weight:560}.pr small{color:var(--ink-3)}.bt{display:inline-flex;align-items:center;gap:2px}.bt .in{width:140px;height:32px}.who{width:190px}.tag button{margin-left:4px;display:inline-grid;color:inherit}.pv{font-size:13px;gap:6px}.quote{display:flex;align-items:center;gap:8px;border-left:3px solid var(--accent);background:var(--sunk);border-radius:4px;padding:3px 4px 3px 10px;font-size:13px;color:var(--ink-2)}
    .qk{position:absolute;bottom:54px;left:16px;width:min(440px,92%);max-height:300px;overflow:auto;background:var(--raised);border:1px solid var(--line);border-radius:10px;box-shadow:var(--pop);padding:6px;display:grid;z-index:3}.qk>button{display:grid;gap:1px;text-align:left;padding:7px 10px;border-radius:7px;font-size:13px;color:var(--ink-2)}.qk>button b{color:var(--ink);font-weight:600}.qk>button:hover,.qk>button.on{background:var(--accent-soft)}.qk code{font-size:12px;color:var(--ink-3)}.qk>p{padding:10px}.ft{border-top:1px solid var(--line);padding:6px 0 0;position:sticky;bottom:-6px;background:var(--raised)}
    .draft{display:flex;gap:11px;align-items:flex-start;padding:10px 16px;background:var(--accent-soft);border-top:1px solid var(--line);font-size:13.5px;max-height:170px;overflow:auto}.draft>sy-icon{color:var(--accent);margin-top:2px}.draft b{display:block;font-weight:600}.draft p{white-space:pre-wrap;margin-top:3px}@media(max-width:800px){.two{grid-template-columns:1fr}}`,
})
export class Composer {
  api = inject(Api); ui = inject(Ui); help = this.api.can('ai.use'); private area = viewChild<ElementRef<HTMLTextAreaElement>>('t');
  conv = input.required<Row>(); quote = input<Quote | null>(null); unquote = output(); sent = output(); summed = output<string>();
  text = signal(''); mode = signal<'reply' | 'note'>('reply'); tpl = signal(false); quick = signal(false); extra = signal<Extra>(''); buttons = signal<string[]>([]); tell = signal<Row[]>([]); busy = signal(false); keep = signal(false); at = signal(0);
  form = 0; private allForms = signal<Row[]>([]); private allGoods = signal<Row[]>([]); seek = signal(''); chosen = signal<number[]>([]);
  parts = computed(() => smsParts([this.text(), ...this.buttons().filter((b) => b.trim()).map((b, i) => `${i + 1} ${b}`)].join('\n')));
  forms = computed(() => this.allForms().filter((f) => f['account_id'] === this.conv()['account_id'])); products = computed(() => this.allGoods().filter((p) => p['available'] && (this.conv()['channel'] !== 'whatsapp' || p['account_id'] === this.conv()['account_id']))); goods = computed(() => this.products().filter((p) => p['name'].toLowerCase().includes(this.seek())).slice(0, 40));
  tick(id: number) { this.chosen.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(0, 10))); }
  linkText = ''; linkUrl = ''; priv = false; private used = 0; private hinted = 0;
  private team = signal<Row[]>([]);
  /** Older versions kept replies for each person. */
  saved = computed<Row[]>(() => [...this.team(), ...((this.api.me()?.['prefs']?.replies ?? []) as string[]).map((b) => ({ title: 'Only yours', body: b }))]);
  found = computed(() => { const t = this.text(), q = t.startsWith('/') ? t.slice(1).toLowerCase() : ''; return this.saved().filter((s) => !q || (s['shortcut'] + ' ' + s['title']).toLowerCase().includes(q)).slice(0, 30); });
  private id = computed(() => this.conv()['id']);
  constructor() { this.load(); this.api.get('/r/chat_forms?size=100&f.status=published').then((r) => this.allForms.set(r.rows)).catch(() => 0); this.api.get('/r/chat_products?size=500').then((r) => this.allGoods.set(r.rows)).catch(() => 0); effect(() => { this.id(); untracked(() => this.clear()); }); effect(() => { if (this.quote()) this.area()?.nativeElement.focus(); }); }
  note() { this.mode.set('note'); if (!this.people().length) this.api.get('/lookup/users?q=').then((l) => this.people.set(l)).catch(() => 0); }
  load() { this.api.get('/r/saved_replies?size=200&sort=-used').then((r) => this.team.set(r.rows)).catch(() => 0); }
  clear() { this.text.set(''); this.mode.set('reply'); this.tpl.set(false); this.quick.set(false); this.extra.set(''); this.buttons.set([]); this.tell.set([]); this.linkText = this.linkUrl = ''; this.priv = false; this.used = 0; this.form = 0; this.chosen.set([]); this.seek.set(''); }
  put(i: number, v: string) { this.buttons.update((l) => l.map((x, n) => (n === i ? v : x))); }
  cut(i: number) { this.buttons.update((l) => l.filter((_, n) => n !== i)); if (!this.buttons().length) this.extra.set(''); }
  more(x: Extra) { const on = this.extra() !== x; this.extra.set(on ? x : ''); this.buttons.set(on && x === 'buttons' ? ['', ''] : []); }
  drop = (p: Row) => this.tell().filter((x) => x !== p);
  people = signal<Row[]>([]);
  mention(id: number) { const p = this.people().find((x) => x['id'] === id); if (p && !this.tell().some((x) => x['id'] === id)) this.tell.update((l) => [...l, { id, name: p['label'] }]); }
  typed(v: string) {
    this.text.set(v); this.at.set(0); if (this.mode() !== 'reply') return;
    if (v.startsWith('/')) this.quick.set(true); else if (this.quick() && !v) this.quick.set(false);
    if (v && Date.now() - this.hinted > 12000) { this.hinted = Date.now(); this.api.post(`/inbox/${this.id()}/typing`, {}).catch(() => 0); }
  }
  key(e: KeyboardEvent) {
    if (e.isComposing) return; const n = this.found().length, menu = this.quick() && this.text().startsWith('/') && n;
    if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); this.at.set((this.at() + (e.key === 'ArrowDown' ? 1 : n - 1)) % n); }
    else if (e.key === 'Escape') this.quick.set(false);
    else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (menu) this.use(this.found()[this.at()]); else this.say(); }
  }
  use(s: Row) { const f = (x: string) => (x ?? '').trim().split(' ')[0]; this.text.set((s['body'] as string).replace(/\{\{\s*name\s*\}\}/g, f(this.conv()['contact'] || this.conv()['peer_name']) || 'there').replace(/\{\{\s*agent\s*\}\}/g, f(this.api.me()?.['name']))); this.used = s['id'] ?? 0; this.quick.set(false); this.area()?.nativeElement.focus(); }
  async send(b: Row) { const id = this.id(); this.busy.set(true); const ok = await this.ui.run(this.api.post(`/inbox/${id}/messages`, b).then(() => true)); this.busy.set(false); if (ok) { if (id === this.id()) this.clear(); this.sent.emit(); } }
  async say() {
    const t = this.text().trim(); if (this.busy()) return;
    if (this.mode() === 'reply' && this.extra() === 'form') { if (!this.form) { this.ui.say('Choose a form.', 'error'); return; } this.send({ text: t, form_id: this.form }); return; }
    if (this.mode() === 'reply' && this.extra() === 'products') { if (!this.chosen().length) { this.ui.say('Choose at least one product.', 'error'); return; } this.send({ text: t, product_ids: this.chosen() }); return; }
    if (!t) return;
    if (this.mode() === 'note') { this.busy.set(true); const ok = await this.ui.run(this.api.post(`/inbox/${this.id()}/note`, { text: t, users: this.tell().map((p) => p['id']) }).then(() => true)); this.busy.set(false); if (ok) { this.clear(); this.sent.emit(); } return; }
    const b: Row = { text: t, private: this.priv, reply_to: this.quote()?.id ?? 0, saved_id: this.used };
    if (this.extra() === 'buttons') b['buttons'] = this.buttons().map((x) => x.trim()).filter(Boolean);
    if (this.extra() === 'link') { b['link_text'] = this.linkText.trim(); b['link_url'] = this.linkUrl.trim(); if (!b['link_url']) { this.ui.say('Enter the address of the link.', 'error'); return; } }
    this.send(b);
  }
  async attach(f: HTMLInputElement) { const x = f.files?.[0]; if (!x) return; const d = new FormData(); d.set('caption', this.text()); d.set('file', x); this.busy.set(true); if (await this.ui.run(this.api.post(`/inbox/${this.id()}/media`, d).then(() => true))) { this.clear(); this.sent.emit(); } this.busy.set(false); f.value = ''; }
  private async ask(b: Row) { const id = this.id(); this.busy.set(true); const r = await this.ui.run(this.api.post(`/inbox/${id}/ai`, b)); this.busy.set(false); return id === this.id() ? r : null; }
  async write() { const r = await this.ask({ do: 'draft' }); if (r) { this.text.set(r.text); if (r.note) this.ui.say(r.note, 'info'); } }
  async summary() { const r = await this.ask({ do: 'summary' }); if (r) this.summed.emit(r.text); }
  async improve(style: string) { if (!style) return; const r = await this.ask(style === 't' ? { do: 'translate', text: this.text(), language: 'customer' } : { do: 'improve', text: this.text(), style }); if (r) this.text.set(r.text); }
}
