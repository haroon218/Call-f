import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { PIPES, Row, wayTo } from '../core/util';
import { Drawer } from './basic';

export const KIND: Row = { contacts: 'Contact', organizations: 'Company', deals: 'Deal', quotes: 'Quote', papers: 'Document', bills: 'Invoice', tickets: 'Ticket', calls: 'Call', conversations: 'Chat', orders: 'Order', chat_orders: 'Order' };
export const KIND_ICON: Row = { contacts: 'user', organizations: 'building', deals: 'columns', quotes: 'file', papers: 'clipboard', bills: 'file', tickets: 'ticket', calls: 'phone', conversations: 'inbox', orders: 'bag', chat_orders: 'bag' };
/** What a colleague does right now, in words and with a colour. */
export function being(p: Row): [string, string] {
  if (p['away']) return ['On leave', 'away'];
  if (!p['online']) return ['Not here', 'off'];
  const s = p['state'] as string;
  return s === 'busy' || s === 'talking' || s === 'on_call' ? ['On a call', 'busy'] : s === 'ringing' ? ['The phone rings', 'ring'] : s === 'wrapup' ? ['Finishing a call', 'busy'] : s === 'break' || s === 'paused' || s === 'away' ? ['On a break', 'ring'] : ['Here', 'free'];
}

/** Asks a colleague about the record on the screen, and shows what the team wrote about it. */
@Component({
  selector: 'sy-ask', imports: [Drawer, FormsModule, Icon, RouterLink, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (on) { @if (!box()) { <button type="button" class="btn" [class.small]="small()" (click)="begin()"><sy-icon name="talk" [size]="16" />Ask a colleague</button> }
    @if (box() && (rows().length || may)) { <section class="panel pad"><div class="row"><h2 class="grow">Team chat</h2><button type="button" class="btn small" (click)="begin()"><sy-icon name="talk" [size]="14" />Ask a colleague</button></div>
      @for (m of rows(); track m['id']) { <a class="m" [routerLink]="['/team-chat', m['room_id']]" [queryParams]="{ at: m['id'] }"><span class="row"><b class="grow cut">{{ m['who'] }}</b><small>{{ m['at'] | ago }}</small></span><span class="tx" dir="auto">{{ m['body'] || 'Shared it without words' }}</span><small>{{ m['kind'] === 'direct' ? 'Between the two of you' : m['room'] }}@if (m['answers']) { , {{ m['answers'] }} {{ m['answers'] === 1 ? 'answer' : 'answers' }} }</small></a> } @empty { <p class="faint">Nobody wrote about this yet.</p> }</section> }
    @if (form()) { <sy-drawer title="Ask a colleague" [width]="480" (close)="form.set(false)"><form id="askf" class="stack" (ngSubmit)="send()">
      <p class="muted">Your message shows a link to this page. The customer does not see it.</p>
      <label class="field"><span>To</span><input class="in" type="search" placeholder="Search people and rooms" aria-label="Search people and rooms" [ngModel]="q()" name="q" (ngModelChange)="q.set($event)"></label>
      <div class="who" role="listbox" aria-label="To">@for (x of found(); track x.key) { <button type="button" role="option" [attr.aria-selected]="to() === x.key" [class.on]="to() === x.key" (click)="to.set(x.key)"><span class="face">@if (x.user) { {{ x.name | initials }}<i [class]="'st ' + x.tone"></i> } @else { <sy-icon name="users" [size]="15" /> }</span><span class="grow cut">{{ x.name }}</span><small>{{ x.say }}</small></button> } @empty { <p class="faint" style="padding:10px">Nobody has this name.</p> }</div>
      <label class="field"><span>Message</span><textarea class="in" rows="4" name="t" maxlength="8000" [(ngModel)]="text" placeholder="What do you want to know?"></textarea></label></form>
      <ng-container foot>@if (err()) { <p class="err grow" role="alert">{{ err() }}</p> }<button class="btn" (click)="form.set(false)">Cancel</button><button class="btn main" form="askf" [disabled]="busy() || !to()">Send</button></ng-container></sy-drawer> } }`,
  styles: ':host{display:contents}section{display:grid;gap:8px;margin-top:16px}h2{font-size:15px}.m{display:grid;gap:2px;padding:9px 0 2px;border-top:1px solid var(--line);color:inherit;text-decoration:none}.m:hover .tx{color:var(--accent)}small{color:var(--ink-3)}.tx{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.who{display:grid;max-height:290px;overflow:auto;border:1px solid var(--line);border-radius:9px;background:var(--surface)}.who button{display:flex;gap:10px;align-items:center;padding:8px 12px;text-align:start;border-bottom:1px solid var(--line)}.who button:last-child{border:0}.who button:hover{background:var(--hover,var(--accent-soft))}.who .on{background:var(--accent-soft);color:var(--accent);font-weight:600}.face{position:relative;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent);font-size:11.5px;font-weight:650;flex:none}.st{position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;border:2px solid var(--surface);background:var(--away)}.st.free{background:var(--free)}.st.busy{background:var(--busy)}.st.ring{background:var(--ring)}.st.off{background:var(--surface);box-shadow:inset 0 0 0 1.5px var(--away)}',
})
export class Ask {
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); res = input.required<string>(); id = input.required<number | string>(); /** With the list of what was written, not only the button. */ box = input(false); small = input(false); may = true;
  on = !!this.api.me()?.['talk']; rows = signal<Row[]>([]); form = signal(false); data = signal<Row | null>(null); q = signal(''); to = signal(''); text = ''; err = signal(''); busy = signal(false);
  list = computed(() => { const d = this.data(); if (!d) return [] as Row[]; return [...(d['rooms'] as Row[]).filter((r) => r['kind'] !== 'direct').map((r): Row => ({ key: 'r' + r['id'], name: r['name'], say: r['people'] + ' people' })), ...(d['people'] as Row[]).map((p): Row => ({ key: 'u' + p['id'], name: p['name'], say: being(p)[0], tone: being(p)[1], user: true, on: p['online'] })).sort((a, b) => +!!b['on'] - +!!a['on'])]; });
  found = computed(() => { const q = this.q().trim().toLowerCase(); return this.list().filter((x) => !q || x['name'].toLowerCase().includes(q)) as any[]; });
  constructor() {
    effect(() => { this.res(); this.id(); untracked(() => this.load()); });
    let t: any; const ref = inject(DestroyRef); inject(Live).on('talk', (e) => { if (e.id && this.box()) { clearTimeout(t); t = setTimeout(() => this.load(), 600); } }, ref); ref.onDestroy(() => clearTimeout(t));
  }
  async load() { if (!this.on || !this.box() || !+this.id()) return; const at = this.res() + this.id(), r = await this.api.get(`/talk/about/${this.res()}/${this.id()}`).catch(() => null); if (r && at === this.res() + this.id()) this.rows.set(r.rows); }
  async begin() { this.text = ''; this.err.set(''); this.q.set(''); this.to.set(''); const d = await this.ui.run(this.api.get('/talk')); if (d) { this.data.set(d); this.form.set(true); } }
  async send() {
    this.err.set(''); this.busy.set(true);
    try {
      const k = this.to(), room = k[0] === 'r' ? +k.slice(1) : (await this.api.post('/talk/rooms', { user: +k.slice(1) })).id;
      await this.api.post(`/talk/rooms/${room}/messages`, { body: this.text, link: { res: this.res(), id: +this.id() } });
      this.form.set(false); this.ui.say('Sent. The answer comes in the team chat.', 'good', ['/team-chat', room]); this.load();
    } catch (e) { this.err.set((e as Error).message); } finally { this.busy.set(false); }
  }
}
