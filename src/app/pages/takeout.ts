import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

const n = (x: number, one: string, many = one + 's') => `${x.toLocaleString()} ${x === 1 ? one : many}`;
const size = (b: number) => (b < 1 << 20 ? Math.max(1, Math.ceil(b / 1024)) + ' KB' : b < 1 << 30 ? (b / (1 << 20)).toFixed(1) + ' MB' : (b / (1 << 30)).toFixed(1) + ' GB');

/** Every file that somebody brought in, what came of it, and the way back. */
@Component({
  selector: 'sy-imports', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Imports</h1><p>Every Excel and CSV file that brought records in, what came of it, and which lines stayed out.</p></div></div>
    @if (d(); as d) {
      <section class="panel lists"><header><h2>Bring a list in</h2></header><div class="grid">@for (l of d['lists']; track l.res) { <button class="btn" (click)="start(l)"><sy-icon name="upload" [size]="15" />{{ l.label }}</button> }</div></section>
      <section class="panel"><header><h2>History</h2><span class="grow"></span><select class="in" aria-label="List" [ngModel]="res()" (ngModelChange)="res.set($event)"><option value="">Every list</option>@for (l of d['lists']; track l.res) { <option [value]="l.res">{{ l.label }}</option> }</select></header>
        @if (rows().length) { <div class="grid-table"><table><thead><tr><th>File</th><th>By</th><th>When</th><th class="r">New</th><th class="r">Changed</th><th class="r">Left out</th><th>State</th></tr></thead><tbody>@for (r of rows(); track r['id']) { <tr class="go" tabindex="0" (click)="open.set(r['id'])" (keydown.enter)="open.set(r['id'])"><td><b>{{ label(r) }}</b><small>{{ r['file'] || 'No name' }}</small></td><td>{{ r['person'] || 'An app' }}</td><td [title]="r['at'] | when">{{ r['at'] | ago }}</td><td class="r num">{{ r['added'] | money }}</td><td class="r num">{{ r['updated'] | money }}</td><td class="r num">{{ r['skipped'] | money }}</td><td>@let s = state(r); <span [class]="'tag ' + s[1]">{{ s[0] }}</span></td></tr> }</tbody></table></div> }
        @else { <div class="empty"><sy-icon name="upload" [size]="24" /><h3>No file yet</h3><p>Move over from another program in one afternoon: companies and contacts first, then deals and tickets. Their old dates stay.</p></div> }</section>
    } @else { <div class="skeleton" style="height:420px"></div> }</div>
  @if (row(); as r) { <sy-drawer [title]="label(r)" [width]="560" (close)="open.set(null)"><div class="stack"><dl class="facts"><dt>File</dt><dd>{{ r['file'] || 'No name' }}</dd><dt>By</dt><dd>{{ r['person'] || 'An app' }}</dd><dt>When</dt><dd>{{ r['at'] | when }}</dd><dt>Lines</dt><dd class="num">{{ r['done_at'] ? (r['lines'] | money) : r['seen'].toLocaleString() + ' of ' + r['lines'].toLocaleString() }}</dd><dt>New</dt><dd class="num">{{ r['added'] | money }}</dd><dt>Changed</dt><dd class="num">{{ r['updated'] | money }}</dd><dt>Left out</dt><dd class="num">{{ r['skipped'] | money }}</dd>@if (r['also']) { <dt>Came along</dt><dd>{{ many(r['also'], 'contact or company', 'contacts and companies') }}</dd> }@if (r['undone_at']) { <dt>Taken back</dt><dd>{{ many(r['undone'], 'row') }}, {{ r['undone_at'] | when }}{{ r['undone_by'] ? ' by ' + r['undone_by'] : '' }}</dd> }</dl>
      @if (r['error']) { <p class="note bad">{{ r['error'] }}</p> }
      @if (r['problems'].length) { <h3>Why lines stayed out</h3><ul>@for (p of r['problems']; track $index) { <li><span class="num">Line {{ p.line }}{{ p.count > 1 ? ' and ' + (p.count - 1).toLocaleString() + ' more' : '' }}</span><span>{{ p.text }}</span></li> }</ul> }
      @if (r['rest']) { <p><button class="btn" (click)="rest(r)"><sy-icon name="download" [size]="15" />Save the lines that stayed out</button></p> }</div>
    <ng-container foot>@if (back(r)) { <button class="btn danger" [disabled]="busy()" (click)="undo(r)">Take the new ones back</button> }<span class="grow"></span><button class="btn main" (click)="open.set(null)">Close</button></ng-container></sy-drawer> }
  @if (into(); as l) { @if (l === 'contacts') { <sy-import (close)="into.set('')" (imported)="load()" /> } @else { <sy-list-import [res]="l" (close)="into.set('')" (imported)="load()" /> } }`,
  styles: `.lists{margin-bottom:14px}.grid{display:flex;flex-wrap:wrap;gap:9px;padding:14px 16px}.panel header select{width:190px}td small{display:block;color:var(--ink-3);max-width:320px;overflow:hidden;text-overflow:ellipsis}.r{text-align:right}.facts{display:grid;grid-template-columns:130px 1fr;gap:8px 14px;margin:0}.facts dt{color:var(--ink-3)}.facts dd{margin:0}ul{list-style:none;margin:0;padding:0}li{display:grid;grid-template-columns:140px 1fr;gap:12px;padding:8px 0;border-top:1px solid var(--line)}li .num{color:var(--ink-3)}@media(max-width:560px){li{grid-template-columns:1fr;gap:2px}}`,
})
export class Imports {
  private api = inject(Api); private ui = inject(Ui); private ref = inject(DestroyRef); many = n;
  d = signal<Row | null>(null); res = signal(''); open = signal<number | null>(null); into = signal(''); busy = signal(false);
  rows = computed(() => ((this.d()?.['rows'] ?? []) as Row[]).filter((r) => !this.res() || r['res'] === this.res())); row = computed(() => ((this.d()?.['rows'] ?? []) as Row[]).find((r) => r['id'] === this.open()));
  constructor() { this.load(); const live = inject(Live); live.on('import', (e: any) => this.d.update((d) => d && { ...d, rows: d['rows'].map((r: Row) => (r['id'] === e['id'] ? { ...r, seen: e['seen'] } : r)) }), this.ref); const t = setInterval(() => this.rows().some((r) => !r['done_at'] || (r['undone_at'] && !r['undone_by'])) && this.load(), 2500); this.ref.onDestroy(() => clearInterval(t)); }
  async load() { const d = await this.ui.run(this.api.get('/list-imports')); if (d) this.d.set(d); }
  start(l: Row) { this.into.set(l['res']); }
  label = (r: Row) => (this.d()?.['lists'] ?? []).find((l: Row) => l['res'] === r['res'])?.label ?? r['res'];
  state(r: Row): [string, string] { return r['undone_at'] ? ['Taken back', ''] : !r['done_at'] ? [Math.floor((r['seen'] / (r['lines'] || 1)) * 100) + '%', 'accent'] : r['error'] ? ['Stopped', 'bad'] : r['skipped'] ? ['Done, some left out', 'ring'] : ['Done', 'free']; }
  back = (r: Row) => r['done_at'] && !r['undone_at'] && r['added'] + r['also'] > 0 && r['res'] !== 'users' && this.api.editable(r['res']);
  rest(r: Row) { this.ui.run(this.api.save(`/list-imports/${r['id']}/rest`, 'lines-that-stayed-out.csv')); }
  async undo(r: Row) {
    if (!(await this.ui.confirm('Take the new ones back?', `${n(r['added'], 'new row')}${r['also'] ? ' and what came along' : ''} from this file ${r['added'] === 1 ? 'goes' : 'go'} away again. ${this.api.goes(r['res'])}${r['updated'] ? ' Rows that were changed stay as they are now.' : ''}`, 'Take back'))) return;
    this.busy.set(true); if (await this.ui.run(this.api.post(`/list-imports/${r['id']}/undo`), 'The rows go back now.')) { this.load(); setTimeout(() => this.load(), 2500); } this.busy.set(false);
  }
}

const STATE: Record<string, [string, string]> = { wait: ['Waiting', 'accent'], work: ['Working', 'accent'], ready: ['Ready', 'free'], failed: ['Did not work', 'bad'], over: ['Deleted', ''] };

/** All data of the company as one ZIP file: now, or every week or month. */
@Component({
  selector: 'sy-company-copy', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Copy of all data</h1><p>Your data is yours. Take all of it along in one ZIP file: lists that Excel opens, and everything else for other software.</p></div>@if (d()) { <button class="btn main" [disabled]="working()" (click)="ask({ kind: 'new', files: true, recordings: false, since: '' })"><sy-icon name="download" [size]="16" />Make a copy</button> }</div>
    @if (d(); as d) { <div class="cols"><section class="panel"><header><h2>Copies</h2></header>
        @for (r of d['rows']; track r.id) { <article><div class="grow"><b>{{ r.at | when }}</b><small>{{ what(r) }}. {{ r.planned ? 'Made by itself' : 'Asked by ' + (r.person || 'somebody who left') }}.@if (r.got_at) { Downloaded {{ r.got_at | ago }}{{ r.got_by ? ' by ' + r.got_by : '' }}. }@if (r.status === 'ready' && r.until) { Goes {{ r.until | when }}. }</small>
            @if (r.status === 'work' || r.status === 'wait') { <div class="track" role="progressbar" [attr.aria-valuenow]="r.share" aria-valuemax="100"><i [style.width.%]="r.share"></i></div><small>{{ r.part || 'Starts in a moment' }}</small> }@if (r.error) { <small class="bad">{{ r.error }}</small> }</div>
            @if (r.status === 'ready') { <span class="num">{{ size(r.bytes) }}</span><button class="btn small main" (click)="ask({ kind: 'get', id: r.id })"><sy-icon name="download" [size]="14" />Download</button><button class="btn small quiet danger" (click)="drop(r)">Delete</button> } @else if (r.status === 'work' || r.status === 'wait') { <button class="btn small" (click)="drop(r)">Stop</button> } @else { <span [class]="'tag ' + STATE[r.status][1]">{{ STATE[r.status][0] }}</span> }</article> }
        @empty { <div class="empty"><sy-icon name="download" [size]="24" /><h3>No copy yet</h3><p>Make one before large changes, for your accountant, or when you move to other software.</p></div> }</section>
      <aside><section class="panel pad"><h2>What is in it</h2><ul class="in"><li>Contacts, companies, deals, tickets, calls, messages, orders, invoices and every other list, with names instead of numbers</li><li>All settings, call flows and texts, for other software</li><li>Files: {{ d['size'].files_n ? n(d['size'].files_n, 'file') + ', ' + size(d['size'].files) : 'none yet' }}</li><li>Recordings: {{ d['size'].recordings_n ? n(d['size'].recordings_n, 'call') + ', ' + size(d['size'].recordings) : 'none yet' }}</li></ul><p class="faint">Passwords, keys of connections and secrets of phones are never in it.</p></section>
        <section class="panel pad"><h2>Regular copies</h2>@let s = d['setup']; <p>{{ s.every ? 'Every ' + (s.every === 'week' ? 'week, in the night to Sunday' : 'month, on the first') + '. ' + (s.keep === 1 ? 'Only the newest stays.' : 'The newest ' + s.keep + ' stay.') : 'Off. Turn them on and a fresh copy always waits here.' }}</p>@if (s.next_at) { <p class="faint">Next one: {{ s.next_at | when }}</p> }<button class="btn" (click)="ask({ kind: 'plan', every: s.every, files: s.files, recordings: s.recordings, keep: s.keep })">Change</button></section></aside></div>
    } @else { <div class="skeleton" style="height:420px"></div> }</div>
  @if (f(); as f) { <sy-drawer [title]="f['kind'] === 'new' ? 'Make a copy' : f['kind'] === 'get' ? 'Download the copy' : 'Regular copies'" [width]="480" (close)="f_.set(null)"><form class="stack" id="cc" (ngSubmit)="send()">
      @if (f['kind'] === 'plan') { <label class="field"><span>How often?</span><select class="in" name="e" [(ngModel)]="f['every']"><option value="">Never</option><option value="week">Every week</option><option value="month">Every month</option></select></label> }
      @if (f['kind'] !== 'get' && (f['kind'] === 'new' || f['every'])) { <label class="tick"><input type="checkbox" name="fi" [(ngModel)]="f['files']"><span>Files<small>Photos and documents from chats, tickets and records. {{ size(d()!['size'].files) }}</small></span></label><label class="tick"><input type="checkbox" name="re" [(ngModel)]="f['recordings']"><span>Recordings of calls<small>{{ d()!['size'].recordings_n ? n(d()!['size'].recordings_n, 'recording') + ', ' + size(d()!['size'].recordings) : 'There are none.' }}</small></span></label>
        @if (f['kind'] === 'new' && f['recordings']) { <label class="field"><span>Recordings since</span><input class="in" type="date" name="s" [(ngModel)]="f['since']"><small class="help">Empty means all of them.</small></label> }
        @if (f['kind'] === 'plan') { <label class="field"><span>How many stay here?</span><select class="in" name="k" [(ngModel)]="f['keep']">@for (k of [1, 2, 3, 4, 5]; track k) { <option [ngValue]="k">{{ k }}</option> }</select></label> } }
      @if (f['kind'] === 'get') { <p>The file holds everything about your customers and your team. Keep it in a safe place, and never send it by email.</p> }
      @if (d()!['password']) { <label class="field"><span>Your password</span><input class="in" type="password" name="p" autocomplete="current-password" [(ngModel)]="f['password']"></label> }
      @if (f['kind'] !== 'get') { <p class="faint">Colleagues who may also take a copy hear about it.</p> }</form>
    <ng-container foot>@if (err()) { <p class="err grow" role="alert">{{ err() }}</p> } @else { <span class="grow"></span> }<button class="btn" (click)="f_.set(null)">Cancel</button><button class="btn main" form="cc" [disabled]="busy() || (d()!['password'] && !f['password'])">{{ f['kind'] === 'new' ? 'Make it' : f['kind'] === 'get' ? 'Download' : 'Save' }}</button></ng-container></sy-drawer> }`,
  styles: `.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:start}aside{display:grid;gap:14px}aside h2{margin-bottom:8px}aside p{margin:8px 0}ul.in{all:unset;display:grid;gap:7px;padding-left:17px;list-style:disc}ul.in li{display:list-item}article{display:flex;align-items:center;gap:12px;padding:13px 16px;border-top:1px solid var(--line)}article b{font-weight:560}article small{display:block;color:var(--ink-3);font-size:13px}article small.bad{color:var(--bad)}.track{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin:8px 0 5px;max-width:420px}.track i{display:block;height:100%;background:var(--accent);transition:width .4s}.tick{display:flex;gap:11px;align-items:flex-start}.tick small{display:block;color:var(--ink-3)}@media(max-width:980px){.cols{grid-template-columns:minmax(0,1fr)}}@media(max-width:560px){article{flex-wrap:wrap}article .grow{flex-basis:100%}}`,
})
export class CompanyCopy {
  private api = inject(Api); private ui = inject(Ui); private ref = inject(DestroyRef); private t: any; n = n; size = size; STATE = STATE;
  d = signal<Row | null>(null); f_ = signal<Row | null>(null); f = this.f_; busy = signal(false); err = signal('');
  working = computed(() => (this.d()?.['rows'] ?? []).some((r: Row) => r['status'] === 'wait' || r['status'] === 'work'));
  constructor() { this.load(); this.ref.onDestroy(() => clearTimeout(this.t)); }
  async load() { clearTimeout(this.t); const d = await this.ui.run(this.api.get('/company-copies')); if (d) this.d.set(d); if (!this.ref.destroyed) this.t = setTimeout(() => this.load(), this.working() ? 1500 : 30000); }
  what(r: Row) { const l = ['All lists']; if (r['files']) l.push('files'); if (r['recordings']) l.push('recordings' + (r['since'] ? ' since ' + r['since'] : '')); return l.length < 3 ? l.join(' and ') : l[0] + ', ' + l[1] + ' and ' + l[2]; }
  ask(f: Row) { this.err.set(''); this.f_.set({ password: '', ...f }); }
  async send() {
    const f = this.f_()!; this.busy.set(true); this.err.set('');
    try {
      if (f['kind'] === 'get') { const r = await this.api.post(`/company-copies/${f['id']}/open`, { password: f['password'] }); Object.assign(document.createElement('a'), { href: r.path, download: '' }).click(); setTimeout(() => this.load(), 1500); }
      else if (f['kind'] === 'new') await this.api.post('/company-copies', { files: f['files'], recordings: f['recordings'], since: f['recordings'] ? f['since'] || '' : '', password: f['password'] });
      else { await this.api.put('/company-copies/setup', { every: f['every'], files: f['files'], recordings: f['recordings'], keep: f['keep'], password: f['password'] }); this.ui.say('Saved.'); }
      this.f_.set(null); this.load();
    } catch (e) { this.err.set((e as ApiError).message); }
    this.busy.set(false);
  }
  async drop(r: Row) {
    const now = r['status'] !== 'ready'; if (!(await this.ui.confirm(now ? 'Stop this copy?' : 'Delete this copy?', now ? 'Nothing of it is kept.' : 'The file is deleted from our server. Your data stays.', now ? 'Stop' : 'Delete'))) return;
    await this.ui.run(this.api.del('/company-copies/' + r['id'])); this.load();
  }
}
