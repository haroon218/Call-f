import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { Many } from '../kit/many';
import { Put } from './outkit';

const PARTS: [string, string, string][] = [['heading', 'Heading', 'edit'], ['text', 'Text', 'list'], ['button', 'Button', 'link'], ['image', 'Picture', 'image'], ['products', 'Products', 'bag'], ['columns', 'Columns', 'columns'], ['coupon', 'Coupon', 'tag'], ['survey', 'Survey', 'star'], ['event', 'Event', 'calendar'], ['links', 'Links', 'globe'], ['line', 'Line', 'minus']];
/** Which products an email shows. The last three are different for each person. */
export const FROM: [string, string][] = [['chosen', 'The ones I choose'], ['best', 'Favourites: sold and looked at most'], ['new', 'The newest'], ['cheaper', 'Cheaper than before'], ['looked', 'What this person looked at'], ['like', 'Similar to what this person looked at'], ['cart', 'What is in this person’s cart']];
const MADE: Record<string, Row> = { products: { from: 'best', count: 4, wide: 2 }, columns: { cols: [{}, {}] }, links: { cols: [{ title: 'Instagram' }, { title: 'Facebook' }] }, coupon: { text: 'Your code' } };
export const TONES: [string, string][] = [['friendly', 'Friendly'], ['plain', 'Plain'], ['exciting', 'Lively'], ['elegant', 'Elegant'], ['formal', 'Formal']];

/** An address of a picture, typed or from a file. */
@Component({
  selector: 'sy-mail-pic', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<input class="in" type="text" inputmode="url" [attr.aria-label]="label()" placeholder="https://…/picture.jpg" [ngModel]="value()" (ngModelChange)="value.set($event)"><label class="btn small" [class.off]="busy()">{{ busy() ? 'Loading…' : 'Choose a file' }}<input #p type="file" class="sr" accept="image/jpeg,image/png,image/webp" [attr.aria-label]="'File for ' + label()" (change)="send(p)"></label>`,
  styles: ':host{display:flex;gap:7px;align-items:center}.in{flex:1;min-width:0}.off{opacity:.6}label{white-space:nowrap}',
})
export class MailPic {
  private api = inject(Api); private ui = inject(Ui); value = model<string>(''); label = input('Address of the picture'); busy = signal(false);
  async send(p: HTMLInputElement) { const x = p.files?.[0]; p.value = ''; if (!x) return; const d = new FormData(); d.set('file', x); this.busy.set(true); const r = await this.ui.run(this.api.post('/outreach-picture', d)); this.busy.set(false); if (r) this.value.set(r.url); }
}

/** The parts of an email, one below the other. */
@Component({
  selector: 'sy-mail-parts', imports: [...KIT, MailPic, Many, Put], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol>@for (b of value(); track $index; let i = $index) { @let n = i + 1; <li><div class="hd"><b>{{ name(b['type']) }}</b>@if (b['group']) { <span class="tag accent">{{ b['unless'] ? 'Not for' : 'Only for' }} {{ groups()[b['group']] || 'a group' }}</span> }<span class="grow"></span>
        @if (ai && b['type'] === 'text' && b['text']?.trim()) { <select class="in mini" [attr.aria-label]="'Let the AI change text ' + n" [disabled]="busy() === i" #w (change)="polish(i, w.value); w.value = ''"><option value="">{{ busy() === i ? 'Writing…' : 'AI' }}</option><option value="shorter">Shorter</option><option value="friendlier">Friendlier</option><option value="formal">More formal</option><option value="clearer">Correct and clearer</option><option value="translate">Translate…</option></select> }
        <button type="button" class="icon" [class.on]="more() === i" [attr.aria-label]="'Options of part ' + n" [attr.aria-expanded]="more() === i" (click)="more.set(more() === i ? -1 : i)"><sy-icon name="gear" [size]="15" /></button><button type="button" class="icon" [attr.aria-label]="'Move part ' + n + ' up'" [disabled]="!i" (click)="move(i, -1)"><sy-icon name="undo" [size]="14" style="rotate:90deg" /></button><button type="button" class="icon" [attr.aria-label]="'Remove part ' + n" (click)="drop(i)"><sy-icon name="x" [size]="15" /></button></div>
      @if (more() === i) { <div class="opt"><label class="chk"><input type="checkbox" [checked]="b['align'] === 'center'" (change)="set(i, { align: b['align'] ? '' : 'center' })">In the middle</label><label class="chk"><input type="checkbox" [checked]="b['tint']" (change)="set(i, { tint: !b['tint'] })">In a coloured box</label>
          <label class="chk">Who sees it<select class="in" [attr.aria-label]="'Who sees part ' + n" [ngModel]="who(b, i)" (ngModelChange)="for_(i, $event)"><option value="">Everybody</option><option value="only">Only a customer group</option><option value="not">Everybody but a group</option></select></label>
          @if (who(b, i)) { <sy-pick ref="segments" [label]="'Customer group of part ' + n" placeholder="Choose a group" [value]="b['group'] || null" (chosen)="grouped(i, $event)" /> }</div> }
      @switch (b['type']) { @case ('heading') { <input class="in" [attr.aria-label]="'Heading ' + n" placeholder="What is it about?" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"> }
        @case ('text') { <textarea class="in" #t rows="5" [attr.aria-label]="'Text ' + n" placeholder="Write here. An empty line starts a new paragraph." [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"></textarea><sy-put [to]="t" [dates]="dates()" [coupon]="coupon()" /> }
        @case ('button') { <div class="two"><input class="in" [attr.aria-label]="'Words on button ' + n" placeholder="See the offer" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"><input class="in" type="text" inputmode="url" [attr.aria-label]="'Address of button ' + n" placeholder="https://" [ngModel]="b['url']" (ngModelChange)="set(i, { url: $event })"></div> }
        @case ('image') { <sy-mail-pic [label]="'Address of picture ' + n" [value]="b['url'] ?? ''" (valueChange)="set(i, { url: $event })" /><div class="two"><input class="in" [attr.aria-label]="'What picture ' + n + ' shows'" placeholder="What it shows" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"><input class="in" type="text" inputmode="url" [attr.aria-label]="'Where picture ' + n + ' leads'" placeholder="Leads to https:// (optional)" [ngModel]="b['link']" (ngModelChange)="set(i, { link: $event })"></div> }
        @case ('coupon') { <input class="in" [attr.aria-label]="'Words above the code ' + n" placeholder="Your code" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"><small class="help">{{ coupon() ? 'The code of each person, what it gives and until when.' : 'Choose the coupon above.' }}</small> }
        @case ('survey') { <sy-pick ref="surveys" [label]="'Survey of part ' + n" placeholder="Choose a survey" [value]="b['survey'] || null" (chosen)="set(i, { survey: $event?.['id'] ?? 0 })" /><small class="help">The main question stands in the email. One tap answers it, and the answer has a name.</small> }
        @case ('event') { <sy-pick ref="mkt_events" [label]="'Event of part ' + n" placeholder="Choose an event" [value]="b['event'] || null" (chosen)="set(i, { event: $event?.['id'] ?? 0 })" /><input class="in" [attr.aria-label]="'Words on the button ' + n" placeholder="Register" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"><small class="help">Picture, time and place come from the event, always as they are when the email goes out.</small> }
        @case ('products') { <div class="three"><label class="field"><span>Which</span><select class="in" [attr.aria-label]="'Which products in part ' + n" [ngModel]="b['from']" (ngModelChange)="set(i, { from: $event })">@for (f of from; track f[0]) { <option [value]="f[0]">{{ f[1] }}</option> }</select></label>
            @if (b['from'] !== 'chosen') { <label class="field"><span>How many</span><select class="in" [attr.aria-label]="'How many products in part ' + n" [ngModel]="b['count'] || 4" (ngModelChange)="set(i, { count: $event })">@for (x of [1, 2, 3, 4, 6, 8, 9, 12]; track x) { <option [ngValue]="x">{{ x }}</option> }</select></label> }
            <label class="field"><span>In a row</span><select class="in" [attr.aria-label]="'Products in a row in part ' + n" [ngModel]="b['wide'] || 2" (ngModelChange)="set(i, { wide: $event })"><option [ngValue]="2">2</option><option [ngValue]="3">3</option></select></label><label class="field"><span>On the button</span><input class="in" [attr.aria-label]="'Words on the product buttons in part ' + n" placeholder="See it" [ngModel]="b['text']" (ngModelChange)="set(i, { text: $event })"></label></div>
          @if (b['from'] === 'chosen') { <sy-many ref="shop_items" [label]="'Products of part ' + n" [value]="b['ids'] ?? []" (valueChange)="set(i, { ids: $event })" /> } @else if (cats().length && b['from'] !== 'cart') { <label class="field half"><span>Only from the category</span><select class="in" [ngModel]="b['category'] || ''" (ngModelChange)="set(i, { category: $event })"><option value="">All</option>@for (c of cats(); track c['name']) { <option [value]="c['name']">{{ c['name'] }} ({{ c['n'] }})</option> }</select></label> }
          <small class="help">Prices and stock are looked up when each email goes out. What is sold out is left out.@if (b['from'] === 'looked' || b['from'] === 'like') { {{ ' ' }}People who looked at nothing see the favourites. } @if (b['from'] === 'cart') { {{ ' ' }}People without a cart do not see this part. }</small> }
        @case ('columns') { <div class="seg fit">@for (x of [2, 3]; track x) { <button type="button" [class.on]="b['cols'].length === x" (click)="cols(i, x)">{{ x }} columns</button> }</div><div class="cols">@for (c of b['cols']; track $index; let j = $index) { @let q = ' of column ' + (j + 1) + ' in part ' + n; <div class="col"><sy-mail-pic [label]="'Picture' + q" [value]="c['image'] ?? ''" (valueChange)="col(i, j, { image: $event })" /><input class="in" [attr.aria-label]="'Title' + q" placeholder="Title" [ngModel]="c['title']" (ngModelChange)="col(i, j, { title: $event })"><textarea class="in" rows="2" [attr.aria-label]="'Text' + q" placeholder="Text" [ngModel]="c['text']" (ngModelChange)="col(i, j, { text: $event })"></textarea><div class="two"><input class="in" [attr.aria-label]="'Button' + q" placeholder="Button" [ngModel]="c['word']" (ngModelChange)="col(i, j, { word: $event })"><input class="in" type="text" inputmode="url" [attr.aria-label]="'Address' + q" placeholder="https://" [ngModel]="c['url']" (ngModelChange)="col(i, j, { url: $event })"></div></div> }</div> }
        @case ('links') { @for (c of b['cols']; track $index; let j = $index) { <div class="ln"><input class="in" [attr.aria-label]="'Name of link ' + (j + 1) + ' in part ' + n" placeholder="Instagram" [ngModel]="c['title']" (ngModelChange)="col(i, j, { title: $event })"><input class="in" type="text" inputmode="url" [attr.aria-label]="'Address of link ' + (j + 1) + ' in part ' + n" placeholder="https://instagram.com/…" [ngModel]="c['url']" (ngModelChange)="col(i, j, { url: $event })"><button type="button" class="icon" [attr.aria-label]="'Remove link ' + (j + 1)" (click)="uncol(i, j)"><sy-icon name="x" [size]="14" /></button></div> }@if (b['cols'].length < 3) { <button type="button" class="lnk" (click)="set(i, { cols: [...b['cols'], {}] })">Add a link</button> } } }</li> }</ol>
    <div class="add"><span>Add</span>@for (p of parts; track p[0]) { <button type="button" class="btn small" (click)="add(p[0])"><sy-icon [name]="p[2]" [size]="14" />{{ p[1] }}</button> }</div>
    @if (into() >= 0) { <sy-drawer [mid]="true" [width]="380" title="Translate" (close)="into.set(-1)"><label class="field"><span>Into which language</span><input #l class="in" value="Urdu" (keydown.enter)="go(l.value)"></label><ng-container foot><button class="btn main" type="button" (click)="go(l.value)">Translate</button></ng-container></sy-drawer> }`,
  styles: `ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}li{border:1px solid var(--line);border-radius:10px;padding:8px 12px 12px;display:grid;gap:8px;background:var(--surface);min-width:0}.hd{display:flex;align-items:center;gap:2px;font-size:12.5px;color:var(--ink-2)}.hd .tag{margin-left:8px}.hd .icon:disabled{opacity:.3}.hd .icon.on{color:var(--accent)}.mini{width:auto;height:27px;font-size:12px;padding:0 24px 0 8px;margin-right:4px}.two{display:grid;grid-template-columns:1fr 1.3fr;gap:8px}.three{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:9px}.three .field:first-child{grid-column:span 2}.half{max-width:300px}
    .opt{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;background:var(--sunk);border-radius:8px;padding:9px 11px;font-size:13px}.chk{display:flex;gap:7px;align-items:center}.opt select{width:auto}.opt sy-pick{min-width:220px;flex:1}.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}.col{display:grid;gap:7px;border:1px solid var(--line);border-radius:8px;padding:9px;align-content:start}.fit{justify-self:start}.ln{display:grid;grid-template-columns:1fr 1.8fr 30px;gap:8px}.lnk{color:var(--accent);font-weight:560;font-size:13px;justify-self:start}
    .add{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-top:10px;color:var(--ink-3);font-size:13px}@media(max-width:600px){.two,.cols{grid-template-columns:minmax(0,1fr)}.three .field:first-child{grid-column:1/-1}}`,
})
export class MailParts {
  private api = inject(Api); private ui = inject(Ui); value = model<Row[]>([]); dates = input(false); coupon = input(false); parts = PARTS.filter((p) => (p[0] !== 'survey' || this.api.has('surveys')) && (p[0] !== 'event' || this.api.has('mkt_events'))); from = FROM; ai = this.api.mod('ai'); more = signal(-1); busy = signal(-1); into = signal(-1); cats = signal<Row[]>([]); groups = signal<Row>({}); private open = signal<Record<number, string>>({});
  name = (t: string) => PARTS.find((p) => p[0] === t)?.[1] ?? t;
  constructor() {
    this.api.get('/outreach-products').then((r) => this.cats.set(r.categories)).catch(() => 0);
    effect(() => { for (const b of this.value()) { const g = b['group']; if (g && !untracked(this.groups)[g]) { untracked(() => this.groups.update((m) => ({ ...m, [g]: '…' }))); this.api.get('/r/segments/' + g).then((r) => this.groups.update((m) => ({ ...m, [g]: r['name'] })), () => this.groups.update((m) => ({ ...m, [g]: 'a group that was deleted' }))); } } });
  }
  who = (b: Row, i: number) => (b['group'] ? (b['unless'] ? 'not' : 'only') : this.open()[i] ?? '');
  for_(i: number, v: string) { this.open.update((o) => ({ ...o, [i]: v })); this.set(i, { unless: v === 'not', ...(v ? {} : { group: 0 }) }); }
  grouped(i: number, r: Row | null) { if (r) this.groups.update((m) => ({ ...m, [r['id']]: r['label'] })); this.set(i, { group: r?.['id'] ?? 0 }); }
  set(i: number, v: Row) { this.value.update((l) => l.map((b, n) => (n === i ? { ...b, ...v } : b))); }
  col(i: number, j: number, v: Row) { this.set(i, { cols: this.value()[i]['cols'].map((c: Row, n: number) => (n === j ? { ...c, ...v } : c)) }); }
  uncol(i: number, j: number) { this.set(i, { cols: this.value()[i]['cols'].filter((_: Row, n: number) => n !== j) }); }
  cols(i: number, n: number) { const c = this.value()[i]['cols']; this.set(i, { cols: Array.from({ length: n }, (_, j) => c[j] ?? {}) }); }
  drop(i: number) { this.shut(); this.value.update((l) => l.filter((_, n) => n !== i)); }
  move(i: number, d: number) { this.shut(); this.value.update((l) => { const c = [...l]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c; }); }
  private shut() { this.more.set(-1); this.open.set({}); }
  add(type: string) { this.value.update((l) => [...l, { type, text: '', url: '', ...structuredClone(MADE[type] ?? {}) }]); }
  polish(i: number, style: string) { if (style === 'translate') this.into.set(i); else if (style) this.write(i, style); }
  go(l: string) { const i = this.into(); this.into.set(-1); if (l.trim()) this.write(i, 'translate', l); }
  private async write(i: number, style: string, language = '') { this.busy.set(i); const was = this.value()[i]['text'], r = await this.ui.run(this.api.post('/outreach-write', { do: 'text', about: was, style, language })); this.busy.set(-1); if (r && this.value()[i]?.['text'] === was) this.set(i, { text: r.text }); }
}

/** Colours, logo and letters of an email. */
@Component({
  selector: 'sy-mail-style', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<details><summary>Look</summary><div class="g"><label class="field"><span>Colour of buttons and links</span><div class="c"><input type="color" [value]="v()['accent'] || '#1d4ed8'" (change)="set({ accent: $any($event.target).value })">@if (v()['accent']) { <button type="button" class="lnk" (click)="set({ accent: '' })">Your brand</button> } @else { <small>Your brand</small> }</div></label>
      <label class="field"><span>Behind the email</span><div class="c"><input type="color" [value]="v()['back'] || '#f3f5f9'" (change)="set({ back: $any($event.target).value })">@if (v()['back']) { <button type="button" class="lnk" (click)="set({ back: '' })">Usual</button> } @else { <small>Usual</small> }</div></label>
      <label class="field"><span>Logo</span><select class="in" [ngModel]="v()['logo'] ?? ''" (ngModelChange)="set({ logo: $event })"><option value="">Left</option><option value="center">In the middle</option><option value="none">None</option></select></label><label class="field"><span>Letters</span><select class="in" [ngModel]="v()['font'] ?? ''" (ngModelChange)="set({ font: $event })"><option value="">Modern</option><option value="serif">Classic</option></select></label></div></details>`,
  styles: 'summary{cursor:pointer;font-weight:560;font-size:13.5px;color:var(--accent)}.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:11px}.c{display:flex;gap:9px;align-items:center;height:36px}input[type=color]{width:44px;height:32px;padding:2px;border:1px solid var(--edge);border-radius:7px;background:var(--surface)}.lnk{color:var(--accent);font-size:13px}small{color:var(--ink-3)}',
})
export class MailStyle { value = model<Row | undefined>({}); v = computed<Row>(() => this.value() ?? {}); set(x: Row) { this.value.set({ ...this.v(), ...x }); } }

const p = (type: string, v: Row = {}): Row => ({ type, text: '', url: '', ...v });
/** Emails to start from. Everything in them can be changed. */
export const DESIGNS: { key: string; name: string; about: string; content: Row }[] = [
  { key: 'news', name: 'News', about: 'A picture, a story and a button', content: { subject: 'News from {{company}}', blocks: [p('image'), p('heading', { text: 'What is new' }), p('text', { text: 'Hello {{first_name | or there}},\n\nWrite here what happened, and why it matters to your customers.' }), p('button', { text: 'Read more' }), p('line'), p('links', { cols: [{ title: 'Instagram' }, { title: 'Facebook' }] })] } },
  { key: 'offer', name: 'Offer with a code', about: 'A code of its own for each person', content: { subject: '{{first_name | or Hello}}, this is for you', preview: 'Good until {{coupon_until}}', blocks: [p('heading', { text: '{{coupon_gives}} for you', align: 'center' }), p('text', { text: 'Use your code when you order. It is good until {{coupon_until}}.', align: 'center' }), p('coupon', { text: 'Your code' }), p('products', MADE['products']), p('button', { text: 'To the shop', align: 'center' })] } },
  { key: 'new', name: 'New products', about: 'The newest from your shop, with prices', content: { subject: 'Just arrived', preview: 'The newest in our shop', blocks: [p('heading', { text: 'Just arrived' }), p('text', { text: 'Hello {{first_name | or there}},\n\nthese are the newest things in our shop.' }), p('products', { from: 'new', count: 6, wide: 3 }), p('button', { text: 'See everything' })] } },
  { key: 'you', name: 'Chosen for each person', about: 'What they looked at, and what is like it', content: { subject: '{{first_name | or Hello}}, still thinking about it?', blocks: [p('heading', { text: 'You looked at these' }), p('products', { from: 'looked', count: 2, wide: 2 }), p('heading', { text: 'You may like these too' }), p('products', { from: 'like', count: 4, wide: 2 })] } },
  { key: 'cheaper', name: 'Sale', about: 'Everything that costs less than before', content: { subject: 'These cost less now', style: { logo: 'center' }, blocks: [p('heading', { text: 'These cost less now', align: 'center' }), p('products', { from: 'cheaper', count: 6, wide: 2 }), p('button', { text: 'See the whole sale', align: 'center' })] } },
  { key: 'welcome', name: 'Welcome', about: 'Three things that a new customer should know', content: { subject: 'Welcome to {{company}}', blocks: [p('heading', { text: 'Good to have you here' }), p('text', { text: 'Hello {{first_name | or there}},\n\nthank you for joining us. This is how we help you.' }), p('columns', { cols: [{ title: 'Delivery', text: 'When does it come, and what does it cost?' }, { title: 'Returns', text: 'What if it does not fit?' }, { title: 'Questions', text: 'How do people reach you?' }] }), p('button', { text: 'Look around' })] } },
  { key: 'event', name: 'Invitation', about: 'Date, place and a button to say yes', content: { subject: 'You are invited', blocks: [p('heading', { text: 'You are invited', align: 'center' }), p('text', { text: '**Saturday, 5 pm**\nYour address\n\nCome and see it, and stay for a coffee.', align: 'center', tint: true }), p('button', { text: 'I am coming', align: 'center' })] } },
  { key: 'letter', name: 'Plain letter', about: 'Only words, like from one person to another', content: { subject: 'A question for you', style: { logo: 'none' }, blocks: [p('text', { text: 'Hello {{first_name | or there}},\n\nWrite here as you would write to one person.\n\nYour name' })] } },
];

/** Ready emails and the own ones. */
@Component({
  selector: 'sy-mail-designs', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [mid]="true" [width]="760" title="Designs" (close)="done.emit(null)">@if (own().length) { <h3>Yours</h3><div class="g">@for (d of own(); track d['id']) { <button type="button" class="d" (click)="done.emit(d['content'])"><b>{{ d['name'] }}</b><small>{{ d['content']['blocks']?.length || 0 }} parts</small></button> }</div> }
    <h3>To start from</h3><div class="g">@for (d of ready; track d.key) { <button type="button" class="d" (click)="done.emit(d.content)"><span class="pic" aria-hidden="true">@for (b of d.content['blocks']; track $index) { <i [class]="b['type'] + (b['align'] ? ' mid' : '')"></i> }</span><b>{{ d.name }}</b><small>{{ d.about }}</small></button> }</div>
    <ng-container foot>@if (now()) { <input class="in" aria-label="Name of the design" placeholder="Keep this email as a design" [(ngModel)]="name"><button type="button" class="btn" [disabled]="!name.trim()" (click)="keep()">Save as a design</button> }</ng-container></sy-drawer>`,
  styles: `h3{font-size:13.5px;margin:4px 0 9px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:11px;margin-bottom:18px}.d{text-align:left;border:1px solid var(--line);border-radius:10px;padding:11px;display:grid;gap:3px;align-content:start;background:var(--surface)}.d:hover{border-color:var(--accent)}small{color:var(--ink-3);font-size:12.5px}
    .pic{height:104px;border-radius:7px;background:var(--sunk);padding:10px 14px;display:grid;gap:5px;align-content:start;overflow:hidden;margin-bottom:6px}.pic i{display:block;background:var(--line);height:5px;border-radius:2px}.pic .heading{width:62%;background:var(--ink-3);height:6px}.pic .image{height:30px}.pic .button{width:34%;height:9px;background:var(--accent)}.pic .products{height:26px;background:repeating-linear-gradient(90deg,var(--line) 0 30%,transparent 30% 35%)}.pic .columns{height:22px;background:repeating-linear-gradient(90deg,var(--line) 0 30%,transparent 30% 35%)}.pic .coupon{height:15px;background:none;border:1.5px dashed var(--accent)}.pic .line{height:1px}.pic .links{width:45%}.pic .mid{justify-self:center}.in{flex:1;min-width:120px}`,
})
export class MailDesigns {
  private api = inject(Api); private ui = inject(Ui); now = input<Row | null>(null); done = output<Row | null>(); own = signal<Row[]>([]); ready = DESIGNS; name = '';
  constructor() { this.api.get('/r/mail_designs?size=200').then((r) => this.own.set(r.rows)).catch(() => 0); }
  async keep() { const { subject, preview, blocks, style } = this.now()!; const r = await this.ui.run(this.api.post('/r/mail_designs', { name: this.name.trim(), content: { subject, preview, blocks, style } }), 'Saved under Email designs.'); if (r) { this.name = ''; this.own.update((l) => [...l, r]); } }
}

/** Lets the AI write a first draft. */
@Component({
  selector: 'sy-mail-ai', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [mid]="true" [width]="520" [title]="way() === 'sms' ? 'Write a text with the AI' : way() === 'push' ? 'Write a notification with the AI' : way() === 'telegram' ? 'Write a message with the AI' : 'Write an email with the AI'" (close)="done.emit(null)"><div class="stack"><label class="field"><span>What is it about?</span><textarea class="in" rows="5" [(ngModel)]="about" placeholder="Our new brass lamps are here. The showroom is open on Sunday from 12 to 6."></textarea><small class="help">Write the facts: the AI makes nothing up.</small></label>
      <div class="g"><label class="field"><span>Tone</span><select class="in" [(ngModel)]="tone">@for (t of tones; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }</select></label><label class="field"><span>Language (optional)</span><input class="in" [(ngModel)]="language" placeholder="The one you write in"></label></div>
      @if (way() === 'email') { <label class="row chk"><input type="checkbox" [(ngModel)]="products">Show favourite products from the shop</label> }@if (coupon()) { <p class="help">It uses the coupon that you chose.</p> }</div>
    <ng-container foot><button class="btn main" type="button" [disabled]="busy() || !about.trim()" (click)="go()">{{ busy() ? 'Writing…' : 'Write it' }}</button></ng-container></sy-drawer>`,
  styles: '.g{display:grid;grid-template-columns:1fr 1fr;gap:12px}.chk{font-size:13.5px}',
})
export class MailAi {
  private api = inject(Api); private ui = inject(Ui); way = input<'email' | 'sms' | 'push' | 'telegram' | 'call'>('email'); coupon = input<number | null | undefined>(null); done = output<Row | null>(); about = ''; tone = 'friendly'; language = ''; products = false; tones = TONES; busy = signal(false);
  async go() { this.busy.set(true); const r = await this.ui.run(this.api.post('/outreach-write', { do: this.way(), about: this.about, tone: this.tone, language: this.language, products: this.products, coupon_id: this.coupon() ?? 0 })); this.busy.set(false); if (r) this.done.emit(r); }
}

/** Looks for mistakes before an email goes out. */
@Component({
  selector: 'sy-mail-check', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="panel pad"><div class="row"><h2 class="grow">Check</h2><button type="button" class="btn small" [disabled]="busy()" (click)="look()">{{ busy() ? 'Looking…' : r() ? 'Check again' : 'Check it' }}</button></div>
    @if (r(); as r) { @if (r['lines'].length) { <ul>@for (l of r['lines']; track $index) { <li [class]="l.level"><sy-icon [name]="l.level === 'ok' ? 'check' : 'info'" [size]="15" /><span><b class="sr">{{ l.level === 'bad' ? 'Mistake:' : l.level === 'warn' ? 'Better:' : '' }}</b>{{ l.text }}</span></li> }</ul> } @else { <p class="help">Nothing to complain about.</p> }<small class="help">The email has {{ r['kb'] }} KB.</small> } @else { <p class="help">Links that lead nowhere, values that stay empty, and what spam filters do not like.</p> }</section>`,
  styles: 'section{display:grid;gap:9px}h2{font-size:15px}ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;font-size:13px}li{display:grid;grid-template-columns:17px 1fr;gap:8px;overflow-wrap:anywhere}li sy-icon{margin-top:2px;color:var(--accent)}.bad sy-icon{color:var(--bad)}.warn sy-icon{color:var(--warn)}',
})
export class MailCheck {
  private api = inject(Api); private ui = inject(Ui); body = input.required<Row>(); r = signal<Row | null>(null); busy = signal(false);
  async look(): Promise<Row | null> { this.busy.set(true); const r = await this.ui.run(this.api.post('/outreach-check', this.body())); this.busy.set(false); if (r) this.r.set(r); return r ?? null; }
}

/** The email with the share of people who clicked on each link. */
@Component({
  selector: 'sy-click-map', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (page(); as p) { <iframe title="Where people clicked" sandbox="" [srcdoc]="p"></iframe><small>The numbers next to the links: how many of the people who got it clicked there.</small> } @else { <div class="skeleton" style="height:420px"></div> }`,
  styles: ':host{display:grid;gap:7px}iframe{width:100%;height:600px;border:1px solid var(--line);border-radius:12px;background:#f3f5f9}small{color:var(--ink-3);font-size:12.5px}',
})
export class ClickMap {
  private api = inject(Api); private safe = inject(DomSanitizer); id = input.required<number>(); page = signal<any>(null);
  constructor() { effect(() => { const id = this.id(); untracked(() => this.api.get(`/outreach/${id}/clicks`).then((r) => this.page.set(this.safe.bypassSecurityTrustHtml(r.html))).catch(() => 0)); }); }
}
