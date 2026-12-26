import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, day } from '../core/util';
import { KIT } from '../kit';
import { DESIGNS, MailParts, MailStyle } from './mailkit';
import { OutLook, clean } from './outkit';

/** The first look at a saved email. */
@Component({
  selector: 'sy-mail-thumb', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (page(); as p) { <iframe tabindex="-1" aria-hidden="true" title="" sandbox="" [srcdoc]="p"></iframe> }`,
  styles: ':host{display:block;height:230px;overflow:hidden;background:#f3f5f9;border-bottom:1px solid var(--line);pointer-events:none}iframe{border:0;width:200%;height:200%;transform:scale(.5);transform-origin:0 0}',
})
export class MailThumb {
  private api = inject(Api); private safe = inject(DomSanitizer); content = input.required<Row>(); page = signal<any>(null);
  constructor() { effect(() => { const content = clean(this.content()); untracked(() => this.api.post('/outreach-preview', { channel: 'email', content }).then((r) => this.page.set(this.safe.bypassSecurityTrustHtml(r.html))).catch(() => 0)); }); }
}

/** Emails that the team starts from. */
@Component({
  selector: 'sy-designs', imports: [...KIT, MailThumb], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Email designs</h1><p>Emails that your team starts from, in the look of your company.</p></div>@if (edit) { <a class="btn main" routerLink="/email-designs/new"><sy-icon name="plus" [size]="16" />New design</a> }</div>
    @if (rows(); as l) { @if (l.length) { <div class="g">@for (d of l; track d['id']) { <article class="panel"><sy-mail-thumb [content]="d['content']" /><div class="b"><h2 class="cut">{{ d['name'] }}</h2><small>Changed {{ day(d['updated_at']) }}</small>@if (edit) { <div class="row"><a class="btn small main" routerLink="/email-campaigns/new" [queryParams]="{ design: d['id'] }">Use it</a><a class="btn small" [routerLink]="'/email-designs/' + d['id']">Change</a><span class="grow"></span><button class="icon" [attr.aria-label]="'Delete ' + d['name']" (click)="drop(d)"><sy-icon name="trash" [size]="16" /></button></div> }</div></article> }</div> }
      @else { <div class="panel empty"><sy-icon name="image" [size]="30" /><h2>No design yet</h2><p>Make one here, or keep a good email as a design while you write it.</p></div> } } @else { <div class="skeleton" style="height:320px"></div> }</div>`,
  styles: '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}article{overflow:hidden}.b{padding:12px 14px;display:grid;gap:3px}.b h2{font-size:15px}.b small{color:var(--ink-3)}.b .row{margin-top:9px}.empty{padding:56px 20px;text-align:center;display:grid;gap:7px;justify-items:center;color:var(--ink-2)}',
})
export class Designs {
  private api = inject(Api); private ui = inject(Ui); edit = this.api.can('outreach.edit'); rows = signal<Row[] | null>(null); day = day;
  constructor() { this.load(); }
  load() { this.api.get('/r/mail_designs?size=200').then((r) => this.rows.set(r.rows)).catch(this.ui.err); }
  async drop(d: Row) { if (await this.ui.confirm(`Delete “${d['name']}”?`, 'Emails that were made from it stay as they are.', 'Delete')) { await this.ui.run(this.api.del('/r/mail_designs/' + d['id']).then(() => true), 'Deleted.'); this.load(); } }
}

@Component({
  selector: 'sy-design', imports: [...KIT, MailParts, MailStyle, OutLook], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (c(); as c) { <div class="head"><div><a class="back" routerLink="/email-designs">Email designs</a><h1>{{ name() || 'New design' }}</h1></div><div class="row wrap">@if (id() !== 'new') { <a class="btn" routerLink="/email-campaigns/new" [queryParams]="{ design: id() }">Use it</a> }@if (edit) { <button class="btn main" [disabled]="busy()" (click)="save()">Save</button> }</div></div>
      <div class="cols"><div class="form"><section class="panel pad"><div class="g2"><label class="field"><span>Name</span><input class="in" [ngModel]="name()" (ngModelChange)="name.set($event)" placeholder="Monthly news"></label>@if (id() === 'new') { <label class="field"><span>Start from</span><select class="in" #s (change)="start(s.value)"><option value="">An empty email</option>@for (d of ready; track d.key) { <option [value]="d.key">{{ d.name }}</option> }</select></label> }</div><label class="field"><span>Subject (optional)</span><input class="in" [ngModel]="c['subject']" (ngModelChange)="say({ subject: $event })"></label></section>
        <section class="panel pad"><h2>What it says</h2><sy-mail-parts [value]="c['blocks'] ?? []" (valueChange)="say({ blocks: $event })" [coupon]="true" /><sy-mail-style [value]="c['style']" (valueChange)="say({ style: $event })" /></section></div>
        <aside><span class="label">What the customer sees</span><sy-out-look way="email" [content]="c" /></aside></div> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: '.back{font-size:13px;color:var(--ink-2)}.cols{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:22px;align-items:start}.form{display:grid;gap:16px;min-width:0}section{display:grid;gap:14px}h2{font-size:15px}aside{position:sticky;top:16px;display:grid;gap:8px}.g2{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:1100px){.cols{grid-template-columns:minmax(0,1fr)}aside{position:static}}@media(max-width:640px){.g2{grid-template-columns:1fr}}',
})
export class Design {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); id = input.required<string>(); edit = this.api.can('outreach.edit'); c = signal<Row | null>(null); name = signal(''); busy = signal(false); ready = DESIGNS;
  constructor() { effect(() => { const id = this.id(); untracked(() => { if (id === 'new') { this.name.set(''); this.c.set({ subject: '', blocks: [{ type: 'heading', text: '', url: '' }, { type: 'text', text: '', url: '' }] }); } else this.api.get('/r/mail_designs/' + id).then((d) => { this.name.set(d['name']); this.c.set(d['content']); }).catch(this.ui.err); }); }); }
  say(v: Row) { this.c.update((c) => ({ ...c!, ...v })); }
  start(k: string) { const d = DESIGNS.find((x) => x.key === k); if (d) { this.c.set(structuredClone(d.content)); if (!this.name()) this.name.set(d.name); } }
  async save() {
    if (!this.name().trim()) { this.ui.say('Give it a name first.', 'error'); return; } this.busy.set(true); const b = { name: this.name().trim(), content: clean(this.c()!) }, id = this.id();
    const r = await this.ui.run(id === 'new' ? this.api.post('/r/mail_designs', b) : this.api.patch('/r/mail_designs/' + id, b), 'Saved.'); this.busy.set(false); if (r && id === 'new') this.router.navigateByUrl('/email-designs/' + r.id, { replaceUrl: true });
  }
}
