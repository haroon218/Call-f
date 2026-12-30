import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row, ago, day, pct, span } from '../core/util';
import { KIT } from '../kit';
import { CHARTS } from '../kit/charts';
import { PAPER, paperSays } from '../kit/paperbox';

/** Starts a document or a template: from a template, from a text, or from a PDF. */
@Component({
  selector: 'sy-paper-new', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="tpl() ? 'New document template' : 'New document'" [width]="560" (close)="close.emit()"><div class="stack">
      <fieldset><legend class="label">Start from</legend><div class="ways">@for (w of ways(); track w[0]) { <label class="way" [class.on]="way() === w[0]"><input type="radio" name="way" [value]="w[0]" [checked]="way() === w[0]" (change)="way.set(w[0])"><span><b>{{ w[1] }}</b><small>{{ w[2] }}</small></span></label> }</div></fieldset>
      @if (way() === 'template') { <label class="field"><span>Template</span><select class="in" [ngModel]="from()" (ngModelChange)="from.set($event)"><option [ngValue]="0">Choose a template</option>@for (t of temps(); track t['id']) { <option [ngValue]="t['id']">{{ t['title'] }}</option> }</select>@if (note()) { <small class="help">{{ note() }}</small> }</label> }
      @if (way() === 'file') { <label class="field"><span>PDF</span><input class="file" type="file" accept="application/pdf,.pdf" (change)="take($any($event.target).files)"><small class="help">At most 25 MB and 200 pages. You choose afterwards where people sign.</small></label> }
      <label class="field"><span>Title{{ way() === 'template' ? ' (optional)' : '' }}</span><input class="in" maxlength="200" [ngModel]="title()" (ngModelChange)="title.set($event)" [placeholder]="hint()"></label>
      @if (way() !== 'template') { <label class="field"><span>What people do with it</span><select class="in" [ngModel]="does()" (ngModelChange)="does.set($event)"><option value="sign">Sign or approve it</option><option value="read">Only read it, and you see who does</option></select></label> }
      @if (!tpl()) { <div class="field"><span>Contact</span><sy-pick ref="contacts" label="Contact" placeholder="Search a contact" [value]="contact()?.['id'] ?? null" [text]="contact()?.['label'] ?? ''" (chosen)="contact.set($event)" /></div>
        <div class="field"><span>Deal (optional)</span><sy-pick ref="deals" label="Deal" placeholder="No deal" [value]="deal()?.['id'] ?? null" [text]="deal()?.['label'] ?? ''" (chosen)="deal.set($event)" /></div> }
      @if (bad()) { <p class="note bad" role="alert">{{ bad() }}</p> }</div>
    <ng-container foot><button class="btn main" [disabled]="busy()" (click)="go()">{{ busy() ? 'One moment' : 'Start' }}</button><button class="btn" (click)="close.emit()">Cancel</button></ng-container></sy-drawer>`,
  styles: `fieldset{border:0;margin:0;padding:0}.ways{display:grid;gap:8px}.way{display:flex;gap:11px;align-items:flex-start;padding:11px 13px;border:1px solid var(--line);border-radius:9px;cursor:pointer}.way:hover{border-color:var(--edge)}.way.on{border-color:var(--accent);background:var(--accent-soft)}.way input{margin-top:2px;flex:none}small{display:block;color:var(--ink-2)}.stack{gap:16px}.file{display:block;width:100%;padding:12px;border:1.5px dashed var(--edge);border-radius:9px;background:var(--sunk)}`,
})
export class PaperNew {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); tpl = input(false); with = input<Row>({}); close = output<void>();
  way = signal(''); from = signal(0); title = signal(''); does = signal('sign'); contact = signal<Row | null>(null); deal = signal<Row | null>(null); temps = signal<Row[]>([]); bad = signal(''); busy = signal(false); private pdf: File | null = null;
  ways = computed(() => [...(!this.tpl() && this.temps().length ? [['template', 'A template', 'The text, the places and the roles are ready.']] : []), ['text', 'Write the text here', 'With blanks that fill themselves, headings, tables and places to sign.'], ['file', 'A PDF', 'You have the document already. Put the places on its pages.']]);
  note = computed(() => this.temps().find((t) => t['id'] === this.from())?.['about'] ?? ''); hint = computed(() => (this.way() === 'template' ? this.temps().find((t) => t['id'] === this.from())?.['title'] ?? 'Like the template' : 'Order agreement'));
  constructor() {
    this.api.get('/r/paper_templates?size=200').then((r) => { this.temps.set(r.rows); this.way.set(!this.tpl() && r.rows.length ? 'template' : 'text'); }).catch(this.ui.err);
    queueMicrotask(() => { const w = this.with(); this.from.set(+(w['template'] || 0)); if (w['deal']) this.api.get('/r/deals/' + w['deal']).then((d) => { this.deal.set({ id: d.id, label: d.title }); if (d.contact_id) this.contact.set({ id: d.contact_id, label: d.contact_id_label }); }).catch(() => 0); else if (w['contact']) this.api.get('/r/contacts/' + w['contact']).then((c) => this.contact.set({ id: c.id, label: c.name })).catch(() => 0); });
  }
  take(l: FileList | null) { this.pdf = l?.[0] ?? null; if (this.pdf && !this.title()) this.title.set(this.pdf.name.replace(/\.pdf$/i, '').slice(0, 200)); }
  async go() {
    const w = this.way(), t = this.title().trim(), who = { contact_id: this.contact()?.['id'] ?? null, deal_id: this.deal()?.['id'] ?? null }; this.bad.set('');
    if (w === 'template' && !this.from()) return this.bad.set('Choose a template.'); if (w === 'file' && !this.pdf) return this.bad.set('Choose a PDF.'); if (w !== 'template' && !t) return this.bad.set('Give the document a title.');
    this.busy.set(true); let id = 0;
    try {
      if (w === 'template') id = (await this.api.post('/paper-new', { from: this.from(), title: t, ...who })).id;
      else {
        const res = this.tpl() ? 'paper_templates' : 'papers'; id = (await this.api.post('/r/' + res, { title: t, does: this.does(), made: w, ...(this.tpl() ? {} : who) })).id;
        if (w === 'file') { const d = new FormData(); d.set('file', this.pdf!); try { await this.api.post(`/papers/${id}/upload`, d); } catch (e) { await this.api.del(`/r/${res}/${id}`).catch(() => 0); throw e; } }
      }
      this.close.emit(); void this.router.navigateByUrl((this.tpl() ? '/document-templates/' : '/documents/') + id);
    } catch (e: any) { this.bad.set(e.message); } finally { this.busy.set(false); }
  }
}

/** All documents. The boxes above the list count them and choose what it shows. */
@Component({
  selector: 'sy-papers', imports: [...KIT, PaperNew], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Documents<sy-sees k="deals" /></h1><p>Agreements that people sign online, and documents where you see who reads them.</p></div>@if (edit) { <button class="btn main" (click)="fresh.set({})"><sy-icon name="plus" [size]="15" />New document</button> }</div>
    <div class="states" role="group" aria-label="Which documents">@for (s of states(); track s.key) { <button type="button" class="panel" [class.on]="state() === s.key" [attr.aria-pressed]="state() === s.key" (click)="pick(s.key)"><span>{{ s.name }}</span><b>{{ s.n }}</b></button> }</div>
    <div class="row wrap seek"><input class="in find" type="search" placeholder="Title, person or email" aria-label="Find a document" [ngModel]="q()" (ngModelChange)="find($event)"><select class="in kind" aria-label="Kind" [ngModel]="does()" (ngModelChange)="does.set($event); load()"><option value="">To sign and to read</option><option value="sign">To sign</option><option value="read">To read</option></select><label class="row mine"><button type="button" class="sw" role="switch" aria-label="Only mine" [attr.aria-checked]="mine()" (click)="mine.set(!mine()); load()"><i></i></button>Only mine</label></div>
    @if (d(); as d) { @if (d['rows'].length) { <div class="panel grid-table"><table><thead><tr><th>Document</th><th>Customer</th><th>State</th><th>People</th><th>Read</th><th>Changed</th><th>Looked after by</th></tr></thead><tbody>
      @for (x of d['rows']; track x.id) { <tr class="go" tabindex="0" [routerLink]="'/documents/' + x.id" (keydown.enter)="open(x.id)"><td><b>{{ x.title }}</b><small>{{ x.does === 'read' ? 'To read' : 'To sign' }}{{ x.pages ? ', ' + (x.pages === 1 ? '1 page' : x.pages + ' pages') : '' }}</small></td><td>{{ x.contact || 'Nobody' }}<small>{{ x.deal }}</small></td>
        <td><span [class]="'tag ' + tone(x.state)">{{ says(x) }}</span>@if (x.state === 'sent' && x.ends_on) { <small>until {{ day(x.ends_on) }}</small> }</td>
        <td>@if (x.does === 'read') { {{ x.n }} {{ x.n === 1 ? 'reader' : 'readers' }}@if (x.everybody) { <small>and a link for everybody</small> } } @else { <span class="dots">@for (p of x.people; track $index) { <i [class]="p.status" [title]="p.name + ', ' + doing(p)"></i> }</span><small>{{ left(x) }}</small> }</td>
        <td>@if (x.looks) { {{ span(x.seconds) }}<small>{{ x.looks === 1 ? 'opened once' : 'opened ' + x.looks + ' times' }}</small> } @else { <span class="faint">Not yet</span> }</td><td>{{ ago(x.updated_at) }}</td><td>{{ x.owner || 'Nobody' }}</td></tr> }</tbody></table></div>
      @if (d['more']) { <button class="btn center" (click)="load(true)">Show more</button> } }
      @else if (q() || state() || mine() || does()) { <div class="panel empty"><h3>No document fits</h3><button class="btn" (click)="q.set(''); mine.set(false); does.set(''); pick('')">Show all documents</button></div> }
      @else { <div class="panel empty"><sy-icon name="clipboard" [size]="32" /><h3>No documents yet</h3><p>Write a text or bring a PDF, say who signs, and send it. People sign on their phone, and everybody gets the signed copy.</p>@if (edit) { <button class="btn main" (click)="fresh.set({})">New document</button> }</div> } } @else { <div class="skeleton" style="height:300px"></div> }
    @if (fresh(); as w) { <sy-paper-new [with]="w" (close)="fresh.set(null)" /> }</div>`,
  styles: `.states{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:10px}.states button{display:grid;gap:1px;text-align:left;padding:12px 14px;min-width:0}.states button:hover{border-color:var(--edge)}.states .on{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}.states span{font-size:13px;color:var(--ink-2)}.states b{font-size:21px;font-weight:640;letter-spacing:-.01em}.states,.seek{margin-bottom:16px}.seek{gap:16px}.find{width:min(320px,100%)}.kind{width:auto}.mine{gap:9px;cursor:pointer;font-size:14px}td small{display:block;color:var(--ink-3)}.center{justify-self:center}
    .dots{display:inline-flex;gap:4px}.dots i{width:12px;height:12px;border-radius:50%;border:2px solid var(--edge)}.dots .sent{border-color:var(--accent)}.dots .seen{border-color:var(--accent);background:linear-gradient(90deg,var(--accent) 50%,transparent 50%)}.dots .done{border-color:var(--accent);background:var(--accent)}.dots .declined{border-color:var(--bad);background:var(--bad)}@media(max-width:700px){.states{grid-template-columns:repeat(2,1fr)}}`,
})
export class Papers {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); private at = inject(ActivatedRoute).snapshot.queryParamMap; edit = this.api.can('papers.edit'); d = signal<Row | null>(null); q = signal(''); state = signal(''); does = signal(''); mine = signal(false); fresh = signal<Row | null>(null); ago = ago; day = day; span = span; says = paperSays; private wait?: ReturnType<typeof setTimeout>; private turn = 0;
  tone = (s: string) => PAPER[s]?.[1] ?? ''; doing = (p: Row) => (({ wait: 'waits for the others', sent: 'has it', seen: 'opened it', done: p['does'] === 'approve' ? 'approved' : 'signed', declined: 'declined' }) as Row)[p['status']];
  left = (x: Row) => { const l = x['people'].filter((p: Row) => p['does'] === 'sign' || p['does'] === 'approve'), n = l.filter((p: Row) => p['status'] === 'done').length; return n === l.length && n ? 'everybody signed' : `${n} of ${l.length} signed`; };
  states = computed(() => { const c: Row[] = this.d()?.['counts'] ?? [], all = Object.keys(PAPER).map((key) => ({ key, name: PAPER[key][0], n: +(c.find((y) => y['state'] === key)?.['n'] ?? 0) })).filter((x) => x.n || x.key !== 'cancelled'); return [{ key: '', name: 'All', n: all.reduce((a, x) => a + x.n, 0) }, ...all]; });
  constructor() { const g = (k: string) => this.at.get(k); this.state.set(g('state') ?? ''); if (g('new') && this.edit) this.fresh.set({ contact: g('contact'), deal: g('deal'), template: g('template') }); this.load(); inject(Live).soon(['papers'], () => this.load(), inject(DestroyRef), 700); }
  open(id: number) { void this.router.navigateByUrl('/documents/' + id); } pick(s: string) { this.state.set(s); this.load(); } find(v: string) { this.q.set(v); clearTimeout(this.wait); this.wait = setTimeout(() => this.load(), 250); }
  async load(more = false) {
    const n = ++this.turn, had = this.d()?.['rows'] ?? [], p = new URLSearchParams({ q: this.q(), state: this.state(), does: this.does(), owner: this.mine() ? 'me' : '', skip: more ? had.length : '0', limit: more ? '50' : String(Math.min(200, Math.max(50, had.length))) });
    try { const r = await this.api.get('/paper-list?' + p); if (n === this.turn) this.d.set(more ? { ...r, rows: [...had, ...r.rows] } : r); } catch (e) { this.ui.err(e); }
  }
}

@Component({
  selector: 'sy-paper-templates', imports: [...KIT, PaperNew], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Document templates</h1><p>Agreements and guides that you use again. Automations can send them too.</p></div>@if (edit) { <button class="btn main" (click)="fresh.set(true)"><sy-icon name="plus" [size]="15" />New template</button> }</div>
    @if (rows(); as l) { @if (l.length) { <div class="cards">@for (t of l; track t['id']) { <section class="panel pad"><div><h2>{{ t['title'] }}</h2><p class="muted">{{ t['about'] || 'No note' }}</p></div><p class="faint">{{ t['does'] === 'read' ? 'To read' : 'To sign' }}, {{ t['made'] === 'file' ? 'a PDF with ' + (t['pages'] === 1 ? '1 page' : t['pages'] + ' pages') : 'written here' }}</p>
        @if (edit) { <div class="row wrap"><button class="btn small main" (click)="use(t['id'])">Use it</button><a class="btn small" [routerLink]="'/document-templates/' + t['id']">Change</a><button class="btn small quiet" (click)="copy(t)">Copy</button><button class="btn small quiet danger" (click)="drop(t)">Delete</button></div> }</section> }</div> }
      @else { <div class="panel empty"><sy-icon name="clipboard" [size]="32" /><h3>No templates yet</h3><p>Write an agreement once, with blanks for the name, the price and the day. Later you only fill in the blanks.</p>@if (edit) { <button class="btn main" (click)="fresh.set(true)">New template</button> }</div> } } @else { <div class="skeleton" style="height:240px"></div> }
    @if (fresh()) { <sy-paper-new [tpl]="true" (close)="fresh.set(false)" /> }</div>`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:16px}section{display:grid;gap:14px;grid-template-rows:1fr auto auto}h2{font-size:16px;margin:0}p{margin:2px 0 0}`,
})
export class PaperTemplates {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); edit = this.api.can('papers.edit'); rows = signal<Row[] | null>(null); fresh = signal(false);
  constructor() { this.load(); inject(Live).soon(['papers', 'paper_templates'], () => this.load(), inject(DestroyRef), 700); }
  load() { this.api.get('/r/paper_templates?size=200&sort=title').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  use(id: number) { void this.router.navigate(['/documents'], { queryParams: { new: 1, template: id } }); }
  async copy(t: Row) { const r = await this.ui.run(this.api.post('/paper-new', { from: t['id'], template: true, title: 'Copy of ' + t['title'] }), 'This is the copy.'); if (r) void this.router.navigateByUrl('/document-templates/' + r.id); }
  async drop(t: Row) { if (await this.ui.confirm('Delete “' + t['title'] + '”?', 'Documents that were made from it stay.', 'Delete', true)) { await this.ui.run(this.api.del('/r/paper_templates/' + t['id'])); this.load(); } }
}

@Component({
  selector: 'sy-paper-report', imports: [...KIT, ...CHARTS], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="tiles">@for (x of tiles(); track x[0]) { <div class="panel pad"><span class="label">{{ x[0] }}</span><b class="big">{{ x[1] }}</b><p class="faint">{{ x[2] }}</p></div> }</div>
    <section class="panel pad"><h2>Documents to sign, by the day they were sent</h2><sy-chart [rows]="d()['series']" [series]="series" label="Documents that were sent" [height]="230" /></section>
    <div class="grid2"><section class="panel"><header><h2>Templates</h2></header><div class="grid-table"><table><thead><tr><th>Template</th><th class="r">Sent</th><th class="r">Signed</th><th class="r">Declined</th><th class="r">Time</th></tr></thead><tbody>@for (p of d()['templates']; track p.name) { <tr><td><b>{{ p.name }}</b></td><td class="r num">{{ p.sent }}</td><td class="r num">{{ p.done }}<small class="faint"> {{ pct(p.done, p.sent) }}%</small></td><td class="r num">{{ p.declined }}</td><td class="r num">{{ time(p.hours) }}</td></tr> } @empty { <tr><td colspan="5" class="faint">No document was sent in this time.</td></tr> }</tbody></table></div></section>
      <section class="panel"><header><h2>People</h2></header><div class="grid-table"><table><thead><tr><th>Name</th><th class="r">Sent</th><th class="r">Opened</th><th class="r">Signed</th><th class="r">Declined</th></tr></thead><tbody>@for (p of d()['people']; track p.name) { <tr><td><b>{{ p.name }}</b></td><td class="r num">{{ p.sent }}</td><td class="r num">{{ p.opened }}</td><td class="r num">{{ p.done }}<small class="faint"> {{ pct(p.done, p.sent) }}%</small></td><td class="r num">{{ p.declined }}</td></tr> } @empty { <tr><td colspan="5" class="faint">No document was sent in this time.</td></tr> }</tbody></table></div></section></div>
    <div class="grid2"><section class="panel"><header><h2>Documents to read</h2></header><div class="grid-table"><table><thead><tr><th>Document</th><th class="r">Visits</th><th class="r">Readers</th><th class="r">Each visit</th><th class="r">Downloads</th></tr></thead><tbody>@for (p of d()['reading']; track p.id) { <tr class="go" [routerLink]="'/documents/' + p.id"><td><b>{{ p.name }}</b></td><td class="r num">{{ p.visits }}</td><td class="r num">{{ p.readers }}</td><td class="r num">{{ span(p.each) }}</td><td class="r num">{{ p.got }}</td></tr> } @empty { <tr><td colspan="5" class="faint">Nobody read a document in this time.</td></tr> }</tbody></table></div></section>
      <section class="panel pad"><h2>Why people declined</h2>@for (n of d()['reasons']; track $index) { <a class="say" [routerLink]="'/documents/' + n.id"><q>{{ n.name || 'No reason' }}</q><small>{{ n.who }}, {{ n.title }}, {{ day(n.at) }}</small></a> } @empty { <p class="faint">Nobody declined in this time.</p> }</section></div>`,
  styles: `:host{display:grid;gap:16px}h2{font-size:15.5px;margin:0}section{min-width:0}section.pad{display:grid;gap:12px;align-content:start}.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}@media(max-width:900px){.tiles{grid-template-columns:1fr 1fr}.tiles .big{font-size:18px}}.big{display:block;white-space:nowrap;font-size:24px;letter-spacing:-.02em;margin:3px 0 1px}p{margin:0}.r{text-align:right}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}.say{display:block;color:inherit;border-top:1px solid var(--line);padding-top:10px}.say small{display:block;color:var(--ink-3)}@media(max-width:1000px){.grid2{grid-template-columns:minmax(0,1fr)}}`,
})
export class PaperReport {
  d = input.required<Row>(); pct = pct; span = span; day = day; series = [{ key: 'done', label: 'Signed', color: 'var(--s1)' }, { key: 'open', label: 'Still out', color: 'var(--s2)' }, { key: 'lost', label: 'Not signed', color: 'var(--s3)' }];
  time = (h: number | null) => (h === null || h === undefined ? '' : h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 48 ? Math.round(h) + ' h' : Math.round(h / 24) + ' days');
  tiles = computed(() => { const t = this.d()['totals']; return [['Sent to sign', t.sent, t.waiting + ' still out'], ['Signed by everybody', t.done, pct(t.done, t.sent) + '% of what was sent'], ['Until the last signature', this.time(t.hours) || 'No data', 'half of them were faster'], ['Not signed', t.declined + t.expired, `${t.declined} declined, ${t.expired} ran out`]]; });
}
