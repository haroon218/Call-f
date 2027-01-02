import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, ApiError } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { Row, fromLocal } from '../core/util';
import { Drawer, Words } from './basic';

/** Writes an email to one contact, or the same one to many. */
@Component({
  selector: 'sy-write', imports: [Drawer, FormsModule, Icon, Words, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="many() ? 'Email to ' + n() + ' contacts' : 'New email'" [width]="640" (close)="leave()">
    @if (o(); as o) { @if (!o['company'] && !o['own']) { <div class="empty"><h3>No mailbox yet</h3><p>Connect your own mailbox, or ask an administrator to add a mail server for the company.</p><a class="btn main" routerLink="/account" (click)="close.emit(false)">Connect my mailbox</a></div> } @else {
      <form id="wr" class="stack" (ngSubmit)="send()">
        <div class="two">@if (o['own'] && o['company']) { <label class="field"><span>From</span><select class="in" name="f" [ngModel]="from()" (ngModelChange)="from.set($event)"><option value="own">{{ o['own'] }}</option><option value="company">Company mail server</option></select></label> }
          @if (o['texts'].length) { <label class="field"><span>Start from a text</span><select class="in" name="t" (change)="use($any($event.target))"><option value="">Choose a text</option>@for (t of o['texts']; track t.id) { <option [value]="t.id">{{ t.name }}</option> }</select></label> }</div>
        @if (!many()) { <div class="row to"><span class="faint">To</span><b>{{ to()?.['name'] }}</b><span class="muted cut grow">{{ to()?.['email'] }}</span>@if (!cc()) { <button type="button" class="btn small quiet" (click)="cc.set([])">Add copy</button> }</div> }
        @if (cc(); as c) { <div><span class="label">Copy to</span><sy-words [value]="c" (valueChange)="cc.set($event)" placeholder="name@example.com, then Enter" /></div> }
        <label class="field"><span>Subject</span><input class="in" name="s" maxlength="300" [ngModel]="subject()" (ngModelChange)="subject.set($event)"></label>
        <label class="field"><span>Text</span><textarea class="in" name="b" rows="12" #b [ngModel]="text()" (ngModelChange)="text.set($event)"></textarea></label>
        <div class="row wrap"><span class="faint">Fill in</span>@for (w of fills; track w[0]) { <button type="button" class="chip" (click)="put(b, w[0])">{{ w[1] }}</button> }</div>
        @if (files().length) { <div class="row wrap">@for (f of files(); track f['id']) { <span class="tag"><sy-icon name="clip" [size]="12" />{{ f['name'] }}<button type="button" (click)="files.set(without(f))" [attr.aria-label]="'Remove ' + f['name']"><sy-icon name="x" [size]="12" /></button></span> }</div> }
        <div class="row wrap"><button type="button" class="btn small" [disabled]="busy()" (click)="p.click()"><sy-icon name="clip" [size]="15" />Attach a file</button><input class="sr" type="file" #p aria-label="Attach a file" tabindex="-1" (change)="file(p)"><label class="row"><input type="checkbox" name="l" [ngModel]="later()" (ngModelChange)="later.set($event)"><span>Send later</span></label>@if (later()) { <input class="in when" type="datetime-local" name="a" aria-label="Send at" [ngModel]="at()" (ngModelChange)="at.set($event)"> }</div>
        @if (!many() && o['own']) { <label class="row"><span class="faint">Remind me without an answer</span><select class="in when" name="rm" [ngModel]="remind()" (ngModelChange)="remind.set(+$event)"><option [value]="0">Never</option><option [value]="1">After 1 day</option><option [value]="3">After 3 days</option><option [value]="7">After a week</option><option [value]="14">After 2 weeks</option></select></label> }
        @if (many()) { <p class="note">Each contact gets an email of their own. Contacts without an address, and those who stopped your emails, are left out. The email has a link to stop them.</p> }
        @if (bad()) { <p class="note bad" role="alert">{{ bad() }}</p> }
      </form> } } @else { <div class="skeleton" style="height:320px"></div> }
    <ng-container foot><button class="btn" (click)="leave()">Cancel</button>@if (o()?.['own'] || o()?.['company']) { <button class="btn main" form="wr" [disabled]="busy() || !subject().trim() || !text().trim() || (later() && !at())"><sy-icon name="send" [size]="16" />{{ later() ? 'Send later' : 'Send' }}</button> }</ng-container></sy-drawer>`,
  styles: '.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.two:empty{display:none}.to{padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--surface)}.chip{height:26px;padding:0 9px;border-radius:13px;border:1px solid var(--line);background:var(--surface);font-size:12.5px;color:var(--ink-2)}.chip:hover{border-color:var(--accent);color:var(--accent)}.tag button{display:grid;color:inherit}.when{width:auto}textarea{line-height:1.5}',
})
export class Write {
  private api = inject(Api); private ui = inject(Ui);
  to = input<Row | null>(null); ids = input<number[]>([]); all = input<{ n: number; query: string } | null>(null); deal = input<number | null>(null); close = output<boolean>();
  n = computed(() => this.all()?.n ?? (this.ids().length || 1)); many = computed(() => this.n() > 1);
  o = signal<Row | null>(null); from = signal('company'); cc = signal<string[] | null>(null); subject = signal(''); text = signal(''); files = signal<Row[]>([]); later = signal(false); remind = signal(0); at = signal(''); busy = signal(false); bad = signal(''); private first = '';
  fills = [['first_name', 'First name'], ['name', 'Full name'], ['organization', 'Company'], ['me', 'My name']]; without = (f: Row) => this.files().filter((x) => x !== f);
  constructor() { this.api.get('/email/options').then((o) => { this.o.set(o); this.from.set(o.own ? 'own' : 'company'); this.first = o.signature ? '\n\n' + o.signature : ''; if (!this.text()) this.text.set(this.first); }, (e) => { this.ui.err(e); this.close.emit(false); }); }
  use(s: HTMLSelectElement) { const t = this.o()!['texts'].find((x: Row) => x['id'] === +s.value); if (!t) return; this.subject.set(t.subject); this.text.set(t.body + this.first); }
  put(b: HTMLTextAreaElement, k: string) { const i = b.selectionStart, w = '{{' + k + '}}'; this.text.set(b.value.slice(0, i) + w + b.value.slice(b.selectionEnd)); setTimeout(() => { b.focus(); b.setSelectionRange(i + w.length, i + w.length); }); }
  async file(p: HTMLInputElement) { const x = p.files?.[0]; p.value = ''; if (!x) return; const d = new FormData(); d.set('file', x); this.busy.set(true); const r = await this.ui.run(this.api.post('/email/files', d)); this.busy.set(false); if (r) this.files.update((l) => [...l, r]); }
  async leave() { if ((this.subject().trim() || this.text().trim() !== this.first.trim()) && !(await this.ui.confirm('Throw this email away?', 'It is not sent yet.', 'Throw away'))) return; this.close.emit(false); }
  async send() {
    const l = this.many() && !(await this.ui.confirm(`Send this to ${this.n()} contacts?`, 'An email that is out cannot be taken back.', 'Send')); if (l) return;
    this.busy.set(true); this.bad.set('');
    try {
      const a = this.all(), r = await this.api.post('/email/send' + (a ? '?' + a.query : ''), { ...(a ? { all: true } : { ids: this.to() ? [this.to()!['id']] : this.ids() }), from: this.from(), cc: this.cc() ?? [], subject: this.subject(), text: this.text(), files: this.files().map((f) => f['id']), deal_id: this.deal() ?? 0, remind: this.remind(), at: this.later() && this.at() ? fromLocal(this.at()) : '' });
      this.ui.say(this.many() ? `${r.done} emails are on their way.${r.skipped ? ` ${r.skipped} contacts were left out.` : ''}` : this.later() ? 'The email waits for its time.' : 'The email is on its way.'); this.close.emit(true);
    } catch (e) { if (e instanceof ApiError) this.bad.set(e.message); else this.ui.err(e); }
    this.busy.set(false);
  }
}
