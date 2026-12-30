import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row } from '../core/util';
import { Drawer } from './basic';

export const fileSize = (n: number) => (n < 1 << 20 ? Math.max(1, Math.round(n / 1024)) + ' KB' : n < 1 << 30 ? (n / (1 << 20)).toFixed(1) + ' MB' : (n / (1 << 30)).toFixed(1) + ' GB');
/** The last part of the name says more than a picture of paper. */
export const fileEnd = (n: string) => (/\.([a-z0-9]{1,5})$/i.exec(n)?.[1] ?? 'file').toUpperCase();
/** How near the last day is: gone, soon or far. */
export const endState = (day: string | null): '' | 'gone' | 'soon' => { if (!day) return ''; const n = (new Date(day.slice(0, 10) + 'T23:59:59').getTime() - Date.now()) / 864e5; return n < 0 ? 'gone' : n < 30 ? 'soon' : ''; };

/** Open, change and delete one file. */
@Component({
  selector: 'sy-file-edit', imports: [Drawer, FormsModule, Icon, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (f(); as f) { <sy-drawer [title]="f['name']" [width]="560" (close)="f_.set(null)"><div class="fm">@if (pic()) { <img [src]="pic()" [alt]="f['name']"> }<p class="faint">{{ size(f['size']) }}, added {{ f['at'] | when }}{{ f['by'] ? ' by ' + f['by'] : f['source'] === 'customer' ? ' by the customer' : f['source'] === 'api' ? ' by another program' : '' }}</p>
      <label class="field"><span>Name</span><input class="in" maxlength="150" [disabled]="!edit()" [ngModel]="f['name']" (ngModelChange)="put({ name: $event })"></label>
      <label class="field"><span>What it is</span><input class="in" maxlength="60" list="file-kinds" [disabled]="!edit()" [ngModel]="f['kind']" (ngModelChange)="put({ kind: $event })" placeholder="Contract"><datalist id="file-kinds"><option>Contract</option><option>Offer</option><option>Invoice</option><option>Identity card</option><option>Plan</option><option>Photo</option></datalist></label>
      <label class="field"><span>Counts until</span><input class="in day" type="date" [disabled]="!edit()" [ngModel]="(f['ends_on'] ?? '').slice(0, 10)" (ngModelChange)="put({ ends_on: $event })"><small class="help">For contracts and papers that run out. Who added it and who looks after the customer hear about it before.</small></label>
      <label class="field"><span>Note</span><textarea class="in" rows="3" maxlength="1000" [disabled]="!edit()" [ngModel]="f['note']" (ngModelChange)="put({ note: $event })"></textarea></label>
      @if (edit() && !f['record_id'] && share()) { <label class="shr"><input type="checkbox" [checked]="f['shared']" (change)="put({ shared: !f['shared'] })"><span>The customer sees it<small>In their account, under Files.{{ f['shared'] && f['got_at'] ? ' They opened it on ' + (f['got_at'] | day) + '.' : '' }}</small></span></label> }</div>
    <ng-container foot>@if (err()) { <p class="err grow" role="alert">{{ err() }}</p> }@if (edit()) { <button class="btn main" [disabled]="busy()" (click)="save()">Save</button> }<button class="btn" (click)="get(f)"><sy-icon name="download" [size]="15" />Download</button><span class="grow"></span>@if (edit()) { <button class="btn danger" (click)="drop()">Delete</button> }</ng-container></sy-drawer> }`,
  styles: '.fm{display:grid;gap:15px}.fm p{margin:0}img{max-width:100%;max-height:340px;border-radius:9px;justify-self:center;border:1px solid var(--line)}.day{width:180px;display:block}.day+.help{display:block}.help{margin:0}.shr{display:flex;gap:10px;align-items:flex-start;font-size:14px;cursor:pointer}.shr input{margin-top:3px;width:16px;height:16px;accent-color:var(--accent)}.shr small{display:block;color:var(--ink-3);font-size:12.5px}',
})
export class FileEdit {
  private api = inject(Api); private ui = inject(Ui); edit = input(false); share = input(true); private was = false; f_ = signal<Row | null>(null); f = this.f_.asReadonly(); pic = signal(''); err = signal(''); busy = signal(false); size = fileSize;
  constructor() { inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.pic())); }
  async open(f: Row) { this.err.set(''); this.was = !!f['shared']; URL.revokeObjectURL(this.pic()); this.pic.set(''); this.f_.set({ ...f }); if (/^image\/(png|jpe?g|webp|gif)$/.test(f['mime'])) { const u = await this.ui.run(this.api.blob('/files/' + f['id'])); if (u) this.pic.set(u); } }
  put(v: Row) { this.err.set(''); this.f_.update((f) => f && { ...f, ...v }); }
  async save() { const f = this.f()!; this.busy.set(true); try { await this.api.put('/files/' + f['id'], { name: f['name'], kind: f['kind'], note: f['note'], ends_on: (f['ends_on'] ?? '').slice(0, 10) }); if (!!f['shared'] !== this.was) await this.api.put(`/files/${f['id']}/share`, { shared: !!f['shared'] }); this.f_.set(null); this.ui.say('Saved.'); } catch (e) { this.err.set((e as Error).message); } finally { this.busy.set(false); } }
  async drop() { const f = this.f()!; if ((await this.ui.confirm('Delete this file?', `“${f['name']}” cannot be brought back.`, 'Delete')) && (await this.ui.run(this.api.del('/files/' + f['id']), 'Deleted.')) !== undefined) this.f_.set(null); }
  /** A PDF opens next to the panel, everything else is saved. */
  async show(f: Row) { if (f['mime'] !== 'application/pdf') return this.get(f); const u = await this.ui.run(this.api.blob('/files/' + f['id'])); if (u) { if (!window.open(u, '_blank')) this.ui.say('Your browser stopped the new window. Allow it for this page.', 'error'); setTimeout(() => URL.revokeObjectURL(u), 60000); } }
  get(f: Row) { return this.ui.run(this.api.save('/files/' + f['id'], f['name'])); }
}

/** The files of a contact, a company, a deal or a record. */
@Component({
  selector: 'sy-files', imports: [FileEdit, Icon, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (rows(); as l) { @if (l.length || edit()) { <section class="panel pad" [class.over]="over()" (dragover)="drag($event)" (dragleave)="over.set(false)" (drop)="drop($event)"><div class="row"><h2 class="grow">Files</h2>@if (edit()) { <label class="btn small" [class.off]="busy()"><sy-icon name="plus" [size]="14" />{{ busy() ? 'Adding…' : 'Add files' }}<input #i class="sr" type="file" multiple aria-label="Add files" [disabled]="busy()" (change)="add(i.files); i.value = ''"></label> }</div>
    @for (f of l; track f['id']) { <div class="f"><button type="button" class="open" (click)="e.show(f)" [title]="'Open ' + f['name']"><span class="end">{{ end(f['name']) }}</span><span class="tx"><b>{{ f['name'] }}</b><small>{{ f['kind'] ? f['kind'] + ', ' : '' }}{{ size(f['size']) }}, {{ f['at'] | day }}@if (f['source'] === 'customer') { <span class="tag">From the customer</span> } @else if (f['shared']) { <span class="tag ring">Shared with the customer</span> }@if (f['ends_on']) { <span [class]="'tag ' + (state(f['ends_on']) === 'gone' ? 'bad' : state(f['ends_on']) === 'soon' ? 'ring' : '')">{{ state(f['ends_on']) === 'gone' ? 'ended ' : 'until ' }}{{ f['ends_on'] | day }}</span> }</small></span></button><button type="button" class="icon" [attr.aria-label]="'Details of ' + f['name']" title="Details" (click)="e.open(f)"><sy-icon name="dots" [size]="16" /></button></div> } @empty { <p class="faint">Contracts, plans, photos. Drop them here.</p> }</section> } }
    <sy-file-edit #e [edit]="edit()" [share]="res() === 'contacts' || res() === 'organizations' || res() === 'deals'" />`,
  styles: 'h2{font-size:15px;margin:0}section{display:grid;gap:6px}.over{outline:2px dashed var(--accent);outline-offset:-5px}.f{display:flex;gap:6px;align-items:center;border-top:1px solid var(--line);min-width:0}.open{flex:1;min-width:0;display:flex;gap:12px;align-items:center;border:0;background:none;padding:9px 0;font:inherit;color:var(--ink);text-align:start;cursor:pointer}.open:hover b{color:var(--accent)}.end{width:44px;height:34px;border-radius:6px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-size:11px;font-weight:700;flex:none;overflow:hidden}.tx{min-width:0}.tx b{display:block;font-size:14px;font-weight:560;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}small{color:var(--ink-3);font-size:12.5px;display:flex;flex-wrap:wrap;gap:3px 8px;align-items:center}p{margin:0}.off{opacity:.6}label.btn{cursor:pointer}label.btn:focus-within{outline:2px solid var(--accent);outline-offset:2px}',
})
export class FileBox {
  private api = inject(Api); private ui = inject(Ui); res = input.required<string>(); id = input.required<number | string>(); rows = signal<Row[] | null>(null); edit = signal(false); busy = signal(false); over = signal(false); size = fileSize; end = fileEnd; state = endState;
  constructor() { effect(() => { this.res(); this.id(); untracked(() => { this.rows.set(null); this.load(); }); }); inject(Live).soon(['record_files'], () => this.load(), inject(DestroyRef), 500); }
  async load() { const at = this.res() + this.id(); if (!+this.id() || !this.api.mod('crm')) return; try { const r = await this.api.get(`/files/of/${this.res()}/${this.id()}`); if (at !== this.res() + this.id()) return; this.edit.set(r.edit); this.rows.set(r.files); } catch (e) { if (!(e instanceof ApiError && (e.status === 403 || e.status === 404))) this.ui.err(e); } }
  drag(e: DragEvent) { if (this.edit() && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); this.over.set(true); } }
  drop(e: DragEvent) { if (!this.edit()) return; e.preventDefault(); this.over.set(false); this.add(e.dataTransfer?.files ?? null); }
  async add(l: FileList | null) { if (!l?.length) return; const d = new FormData(); for (const f of Array.from(l)) d.append('file', f); this.busy.set(true); const r = await this.ui.run(this.api.post(`/files/of/${this.res()}/${this.id()}`, d), l.length === 1 ? 'The file is there.' : l.length + ' files are there.'); this.busy.set(false); if (r) this.load(); }
}
