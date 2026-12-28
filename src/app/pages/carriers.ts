import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT, Table } from '../kit';
import { TestCall, TryRoute } from '../kit/calltest';
import { TlsCheck } from '../kit/tlscheck';

export const LINE: Record<string, [string, string]> = { online: ['Reachable', 'free'], registered: ['Signed in', 'free'], offline: ['No answer', 'bad'], rejected: ['Sign-in refused', 'bad'], waiting: ['Not signed in', 'bad'], off: ['Switched off', ''] };
const FORMAT: Record<string, string> = { as_dialed: 'As people dial them', plus: '+923001234567', digits: '923001234567', double_zero: '00923001234567', national: '03001234567' };

/** Every carrier of the platform. */
@Component({
  selector: 'sy-carriers', imports: [...KIT, TlsCheck], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Carriers</h1><p>The SIP providers that carry calls. Open one to add its phone numbers, set how it wants numbers, and choose who may use it.</p></div></div>
    <sy-table res="shared_trunks" [custom]="true" (opened)="go($event)" (changed)="fresh($event)"><ng-template #actions let-r>@if (r['encrypted']) { <sy-tls-check [trunk]="r" base="/platform" style="margin-right:12px" /> }<span class="faint num" style="margin-right:12px">{{ r['numbers'] }} {{ r['numbers'] === 1 ? 'number' : 'numbers' }}</span><span [class]="'tag ' + st(r)[1]">{{ st(r)[0] }}</span></ng-template></sy-table></div>`,
})
export class Carriers {
  private api = inject(Api); private router = inject(Router); private h = signal<Record<number, string>>({});
  constructor() { this.load(); } load() { this.api.get('/platform/health').then((d) => this.h.set(Object.fromEntries(d.health.trunks.map((t: Row) => [t['id'], t['state']])))).catch(() => 0); }
  st = (r: Row) => (r['enabled'] ? LINE[this.h()[r['id']]] ?? ['Checking', ''] : LINE['off']); go(r: Row) { this.router.navigate(['/platform/trunks', r['id']]); } fresh(r: Row) { if (r?.['id']) this.go(r); }
}

/** One carrier: its state, numbers, prefixes and the companies that may use it. */
@Component({
  selector: 'sy-carrier', imports: [KIT, TestCall, TlsCheck], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page">@if (d(); as d) { @let c = d['carrier'];
    <div class="head"><div><a class="back" routerLink="/platform/trunks"><sy-icon name="left" [size]="15" />Carriers</a><h1>{{ c['name'] }} <span [class]="'tag ' + st()[1]">{{ st()[0] }}</span>@if (c['transport'] === 'transport-tls') { <sy-tls-check [trunk]="c" base="/platform" (done)="load()" /> }</h1><p class="num">{{ c['host'] }}:{{ c['port'] }}{{ d['health']?.rtt_ms ? ', answers in ' + round(d['health'].rtt_ms) + ' ms' : '' }}</p></div>@if (c['enabled']) { <button class="btn" (click)="test.set(true)"><sy-icon name="phone" [size]="16" />Test call</button> }<button class="btn main" (click)="edit.set(true)"><sy-icon name="edit" [size]="16" />Change settings</button></div>
    <section class="kpis"><div><b>{{ d['numbers'].length }}</b><span>Phone numbers</span></div><div><b>{{ free() }}</b><span>Numbers without a company</span></div><div><b>{{ c['everyone'] ? 'All' : allowed() }}</b><span>Companies that may use it</span></div><div><b>{{ d['health']?.used ?? 0 }} <small>of {{ c['max_channels'] }}</small></b><span>Lines in use</span></div><div><b class="fmt">{{ c['tech_prefix'] }}{{ format[c['number_format']] }}</b><span>Numbers are sent like this</span></div></section>
    <div class="cols"><section class="panel"><header><h2>Phone numbers</h2><input class="in find" type="search" placeholder="Search" aria-label="Search numbers" [ngModel]="q()" (ngModelChange)="q.set($event)"><button class="btn" (click)="add.set({ numbers: '', company_id: null, label: '' })"><sy-icon name="plus" [size]="16" />Add numbers</button></header>
        @if (picked().size) { <div class="pick"><b>{{ picked().size }} chosen</b><select class="in" aria-label="Give to company" [(ngModel)]="to"><option [ngValue]="0">Give to…</option>@for (x of d['companies']; track x['id']) { <option [ngValue]="x['id']">{{ x['name'] }}</option> }<option [ngValue]="-1">Nobody, take back</option></select><button class="btn main small" [disabled]="!to" (click)="assign()">Apply</button><button class="btn small quiet" (click)="picked.set(new_())">Clear</button></div> }
        @if (shown().length) { <div class="grid-table tall"><table><thead><tr><th class="ck"><input type="checkbox" aria-label="Choose all" [checked]="all()" (change)="flipAll()"></th><th>Number</th><th>Label</th><th>Company</th><th>Leads to</th></tr></thead><tbody>@for (n of shown(); track n['id']) { <tr class="go" (click)="flip(n['id'])"><td class="ck"><input type="checkbox" [attr.aria-label]="n['number']" [checked]="picked().has(n['id'])" (click)="$event.stopPropagation()" (change)="flip(n['id'])"></td><td><b class="num">{{ n['number'] }}</b></td><td>{{ n['label'] }}</td><td>@if (n['company']) { {{ n['company'] }} } @else { <span class="tag ring">Free</span> }</td><td>{{ n['company_id'] ? (n['dest_type'] ? (n['dest_type'] | words) : 'Not chosen yet') : '' }}</td></tr> }</tbody></table></div> }
        @else { <div class="empty"><h3>{{ q() ? 'Nothing matches' : 'No numbers yet' }}</h3><p>{{ q() ? 'Change the search.' : 'Paste the numbers this carrier gave you, one by one or as a range. Then give them to companies.' }}</p></div> }</section>
      <div class="stack">
        <section class="panel"><header><h2>Who may use it</h2></header><div class="pad"><label class="row all"><button type="button" class="sw" role="switch" [attr.aria-checked]="c['everyone']" aria-label="Every company" (click)="access(!c['everyone'])"><i></i></button><span class="grow">Every company, also new ones</span></label>
          @if (!c['everyone']) { <ul class="who">@for (x of d['companies']; track x['id']) { <li><button type="button" class="sw" role="switch" [attr.aria-checked]="x['allowed']" [attr.aria-label]="x['name']" (click)="grant(x)"><i></i></button><span class="grow">{{ x['name'] }}</span></li> }</ul>@if (!allowed()) { <p class="note warn">No company can call over this carrier now.</p> } }</div></section>
        <section class="panel"><header><h2>Prefixes</h2><a routerLink="/platform/prefixes">All prefixes</a></header><ul class="pre">@for (p of d['prefixes']; track p['id']) { <li><b class="num">{{ p['prefix'] || 'All numbers' }}</b><span class="grow">{{ p['name'] }}{{ p['company'] ? ' (' + p['company'] + ')' : '' }}</span>@if (p['strip_digits'] || p['prepend']) { <small class="num">{{ p['strip_digits'] ? 'minus ' + p['strip_digits'] : '' }} {{ p['prepend'] ? 'plus ' + p['prepend'] : '' }}</small> }</li> } @empty { <li class="faint">No rule sends numbers here. The carrier is used when a company has no route of its own.</li> }</ul><div class="pad foot"><button class="btn small" (click)="rule.set(true)"><sy-icon name="plus" [size]="15" />Add prefix</button></div></section>
      </div></div>
    @if (edit()) { <sy-record res="shared_trunks" [id]="c['id']" (close)="edit.set(false)" (saved)="edit.set(false); saved($event)" /> }
    @if (rule()) { <sy-record res="prefixes" [preset]="{ action: 'route', trunk_id: c['id'], trunk_id_label: c['name'] }" (close)="rule.set(false)" (saved)="rule.set(false); load()" /> }
    @if (test()) { <sy-test-call [trunk]="c['id']" [name]="c['name']" (close)="test.set(false); load()" /> }
    @if (add(); as f) { <sy-drawer [mid]="true" [width]="480" title="Add numbers" (close)="add.set(null)"><form id="an" class="stack" (ngSubmit)="more(f)"><label class="field"><span>Numbers with country code</span><textarea class="in num" name="n" rows="6" required [(ngModel)]="f['numbers']" placeholder="922135550100&#10;922135550110-922135550119" autofocus></textarea><p class="help">One per line, or a range with a dash. Up to 2000 at once.</p></label><label class="field"><span>Give to</span><select class="in" name="c" [(ngModel)]="f['company_id']"><option [ngValue]="null">Nobody yet</option>@for (x of d['companies']; track x['id']) { <option [ngValue]="x['id']">{{ x['name'] }}</option> }</select></label><label class="field"><span>Label</span><input class="in" name="l" [(ngModel)]="f['label']" placeholder="For example Karachi"></label></form><ng-container foot><button class="btn" (click)="add.set(null)">Cancel</button><button class="btn main" form="an" [disabled]="!f['numbers'].trim()">Add numbers</button></ng-container></sy-drawer> }
    } @else { <div class="skeleton" style="height:300px"></div> }</div>`,
  styles: `.back{display:inline-flex;gap:4px;align-items:center;margin-bottom:4px;font-weight:550}h1 .tag{vertical-align:3px;margin-left:6px}.kpis small{display:inline;font-size:14px;color:var(--ink-3);font-weight:500}.kpis .fmt{font-size:16px;line-height:29px;letter-spacing:0}.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}.find{width:180px}.tall{max-height:62vh;overflow:auto}.ck{width:34px;padding-right:0!important}.pick{display:flex;gap:10px;align-items:center;padding:9px 14px;background:var(--accent-soft);flex-wrap:wrap}.pick .in{width:200px}td b{font-weight:560}
    .all{font-weight:550}.who{margin-top:12px;border-top:1px solid var(--line);padding-top:8px;max-height:300px;overflow:auto}.who li{display:flex;gap:10px;align-items:center;padding:6px 0}.pre li{display:flex;gap:10px;align-items:baseline;padding:9px 16px;border-bottom:1px solid var(--line)}.foot{padding-top:10px;padding-bottom:10px}@media(max-width:1100px){.cols{grid-template-columns:1fr}}`,
})
export class Carrier {
  private asked = false;
  private api = inject(Api); private ui = inject(Ui); private router = inject(Router); id = input.required<string>(); d = signal<Row | null>(null); q = signal(''); picked = signal(new Set<number>()); to = 0; add = signal<Row | null>(null); edit = signal(false); rule = signal(false); test = signal(false); format = FORMAT; round = (n: number) => Math.max(1, Math.round(n)); new_ = () => new Set<number>();
  shown = computed<Row[]>(() => this.d()!['numbers'].filter((n: Row) => `${n['number']} ${n['label']} ${n['company'] ?? 'free'}`.toLowerCase().includes(this.q().toLowerCase())));
  free = computed(() => this.d()!['numbers'].filter((n: Row) => !n['company_id']).length); allowed = computed(() => this.d()!['companies'].filter((x: Row) => x['allowed']).length); all = computed(() => this.shown().length > 0 && this.shown().every((n) => this.picked().has(n['id'])));
  st = computed(() => (this.d()!['carrier'].enabled ? LINE[this.d()!['health']?.state] ?? ['Checked within a minute', ''] : LINE['off']));
  constructor() { effect(() => { this.id(); untracked(() => this.load()); }); }
  async load() { const d = await this.api.get('/platform/carriers/' + this.id()).catch(this.ui.err); if (!d) return; this.d.set(d); if (d.carrier.enabled && !d.health && !this.asked) { this.asked = true; await this.api.get('/platform/health?fresh=1').catch(() => 0); this.load(); } }
  saved(r: Row) { if (r?.['id'] || r === undefined) this.load(); else this.router.navigateByUrl('/platform/trunks'); }
  flip(id: number) { this.picked.update((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; }); } flipAll() { const on = !this.all(); this.picked.update((s) => { const n = new Set(s); for (const x of this.shown()) if (on) n.add(x['id']); else n.delete(x['id']); return n; }); }
  async assign() { const ids = [...this.picked()], co = this.to === -1 ? null : this.to, moved = this.d()!['numbers'].filter((n: Row) => this.picked().has(n['id']) && n['company_id'] && n['company_id'] !== co).length; if (moved && !(await this.ui.confirm(`Take ${moved === 1 ? 'a number' : moved + ' numbers'} from a company?`, 'Their calls stop there at once. The new owner chooses where they lead.', 'Move'))) return; if (await this.ui.run(this.api.post('/platform/numbers/assign', { ids, company_id: co }).then(() => true), 'Saved.')) { this.picked.set(new Set()); this.to = 0; this.load(); } }
  async more(f: Row) { const r = await this.ui.run<any>(this.api.post('/platform/numbers/add', { ...f, trunk_id: +this.id() })); if (r) { this.ui.say(`${r.added} added${r.known ? `, ${r.known} were already there` : ''}.`); this.add.set(null); this.load(); } }
  grant(x: Row) { this.put(false, this.d()!['companies'].filter((c: Row) => (c['id'] === x['id'] ? !c['allowed'] : c['allowed'])).map((c: Row) => c['id'])); } access(on: boolean) { this.put(on, this.d()!['companies'].filter((c: Row) => c['allowed']).map((c: Row) => c['id'])); }
  private async put(everyone: boolean, companies: number[]) { if (await this.ui.run(this.api.put(`/platform/carriers/${this.id()}/companies`, { everyone, companies }).then(() => true))) this.load(); }
}

/** Dialing rules of the platform. */
@Component({
  selector: 'sy-prefixes', imports: [KIT, TryRoute], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Prefixes</h1><p>The first digits of a number choose the carrier, or close a destination. The longest prefix wins. Routes that a company makes itself come first, but a closed destination stays closed.</p></div></div><div class="cols"><sy-table res="prefixes" /><sy-try-route /></div></div>`,
  styles: `.cols{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}@media(max-width:1100px){.cols{grid-template-columns:1fr}}`,
})
export class Prefixes {}
