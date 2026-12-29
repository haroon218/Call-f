import { ChangeDetectionStrategy, Component, computed, effect, inject, input, numberAttribute, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Ui } from '../core/ui';
import { Row, day, short, span, tone, words } from '../core/util';
import { Buttons, Related } from '../kit/more';
import { Ask } from '../kit/talk';
import { KIT, ownFacts } from '../kit';

/** The companies that contacts work for. */
import { FileBox } from '../kit/files';
@Component({
  selector: 'sy-companies', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Companies<sy-sees k="contacts" /></h1><p>Who your contacts work for, with all people, deals and calls of a company in one place.</p></div></div>
    <sy-table res="organizations" [custom]="true" (opened)="router.navigate(['/companies', $event['id']])" (changed)="$event['id'] && !$event['deleted'] && router.navigate(['/companies', $event['id']])"></sy-table></div>`,
})
export class Companies { router = inject(Router); }

const ICON: Row = { call: 'phone', note: 'edit', ticket: 'ticket', task: 'check' };

/** Everything about one company. */
@Component({
  selector: 'sy-company', imports: [Ask, ...KIT, Buttons, Related, FileBox], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><p style="margin-bottom:12px"><a routerLink="/companies">Companies</a></p>
    @if (d(); as d) { @let c = d['company'];
      <div class="panel top"><span class="face big"><sy-icon name="building" [size]="24" /></span><div class="grow"><h1>{{ c.name }}</h1><p class="muted">{{ [c.industry, c.city, c.size ? c.size + ' people' : ''].filter(ok).join(', ') || 'No details yet' }}</p>@if (c.tags.length) { <div class="row wrap chips">@for (t of c.tags; track t) { <span class="tag">{{ t }}</span> }</div> }</div>
        <div class="row wrap"><sy-buttons res="organizations" [ids]="[id()]" (done)="load()" />@if (desk.usesPhone() && c.phone) { <button class="btn main" (click)="desk.dial(c.phone)"><sy-icon name="phone" [size]="16" />Call</button> }@if (edit) { <button class="btn" (click)="form.set({ res: 'organizations', id: c.id })"><sy-icon name="edit" [size]="16" />Edit</button> }</div></div>
      @if (d['totals']; as t) { <div class="tiles">@for (x of [['Open deals', sh(+t.open), t.open_n + (t.open_n === 1 ? ' deal' : ' deals')], ['Won so far', sh(+t.won), t.won_n + (t.won_n === 1 ? ' deal' : ' deals')], ['Win rate', t.won_n + t.lost_n ? pct(t.won_n, t.won_n + t.lost_n) + '%' : '–', t.lost_n + ' lost'], ['People', d['people'].length, 'you know there']]; track x[0]) { <div class="panel"><span>{{ x[0] }}</span><b class="num">{{ x[1] }}</b><small>{{ x[2] }}</small></div> }</div> }
      <div class="cols"><div class="stack">
        <section class="panel"><header><h2>People</h2>@if (edit) { <button class="btn small" (click)="form.set({ res: 'contacts', pre: { organization: c.name, city: c.city } })"><sy-icon name="plus" [size]="15" />Add person</button> }</header>
          <div class="grid-table"><table><tbody>@for (p of d['people']; track p.id) { <tr class="go" tabindex="0" (click)="router.navigate(['/contacts', p.id])" (keydown.enter)="router.navigate(['/contacts', p.id])"><td><b>{{ p.name }}</b><small>{{ p.job_title || (p.status | words) }}</small></td><td><sy-tel [n]="p.phone" [who]="p.name" /></td><td class="cut">{{ p.email }}</td><td class="r faint">{{ p.last_call_at ? 'Last call ' + (p.last_call_at | ago) : 'No call yet' }}</td></tr> } @empty { <tr><td class="faint">Nobody yet. Write the name of this company into the field Company of a contact.</td></tr> }</tbody></table></div></section>
        @if (d['deals']) { <section class="panel"><header><h2>Deals</h2>@if (api.can('deals.edit')) { <button class="btn small" (click)="form.set({ res: 'deals', pre: { org_id: c.id, org_id_label: c.name, title: c.name } })"><sy-icon name="plus" [size]="15" />Add deal</button> }</header>
          <div class="grid-table"><table><tbody>@for (x of d['deals']; track x.id) { <tr class="go" tabindex="0" (click)="form.set({ res: 'deals', id: x.id })" (keydown.enter)="form.set({ res: 'deals', id: x.id })"><td><b>{{ x.title }}</b><small>{{ x.contact_id_label }}</small></td><td><span class="tag" [class.ring]="x.stuck">{{ x.stage_id_label }}</span></td><td class="r num">{{ x.amount | money: x.currency }}</td><td class="r faint">{{ x.closed_at ? 'Closed ' + day(x.closed_at) : x.expected_close ? 'Expected ' + day(x.expected_close) : '' }}</td></tr> } @empty { <tr><td class="faint">No deals yet.</td></tr> }</tbody></table></div></section> }
        <sy-files class="fb" res="organizations" [id]="id()" /><sy-ask res="organizations" [id]="id()" [box]="true" /><sy-related res="organizations" [id]="id()" [name]="c.name" />
        <section class="panel"><header><h2>History</h2></header><ul>@for (i of d['items']; track i.type + i.id) { <li><span class="ic"><sy-icon [name]="icon[i.type]" [size]="15" /></span><div class="grow"><p><b>{{ head(i) }}</b>@if (state(i); as s) { <span [class]="'tag ' + tone(s)">{{ s | words }}</span> }</p>@if (i.text && (i.type === 'call' || i.type === 'note')) { <p class="tx">{{ i.text }}</p> }<small><a [routerLink]="['/contacts', i.contact_id]">{{ i.contact }}</a>, {{ i.at | ago }}@if (i.by) {, {{ i.by }}}</small></div></li> } @empty { <li class="faint">Calls, notes, tasks and tickets of these people appear here.</li> }</ul></section>
      </div>
      <aside class="stack"><section class="panel pad"><h2>Details</h2><dl>@for (f of facts(c); track f[0]) { <dt>{{ f[0] }}</dt><dd>@if (f[0] === 'Website') { <a [href]="f[1]" target="_blank" rel="noopener noreferrer">{{ f[1].replace('https://', '') }}</a> } @else { {{ f[1] }} }</dd> } @empty { <dd class="faint">Nothing filled in yet.</dd> }</dl></section><sy-shares res="organizations" [id]="id()" /></aside></div>
      @if (form(); as f) { <sy-record [res]="f['res']" [id]="f['id'] ?? null" [preset]="f['pre'] ?? {}" (close)="form.set(null)" (saved)="$event['deleted'] && f['res'] === 'organizations' ? router.navigateByUrl('/companies') : load()" /> }
    } @else { <div class="skeleton" style="height:120px"></div> }</div>`,
  styles: `.top{display:flex;gap:16px;padding:18px;align-items:flex-start;flex-wrap:wrap;margin-bottom:14px}.big{width:54px;height:54px}h1{font-size:21px}.chips{margin-top:9px;gap:6px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-bottom:14px}.tiles div{padding:13px 16px}.tiles span{color:var(--ink-2);display:block}.tiles b{font-size:24px;font-weight:640}small{display:block;color:var(--ink-3);font-size:12.5px}.cols{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:14px;align-items:start}
    ul{list-style:none;margin:0;padding:6px 16px}li{display:flex;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}li:last-child{border:0}li p{display:flex;gap:8px;align-items:center;flex-wrap:wrap}b{font-weight:580}.tx{white-space:pre-wrap;color:var(--ink-2);overflow-wrap:anywhere}.ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--sunk);color:var(--ink-2);flex:none}dl{display:grid;gap:1px;margin-top:8px}dt{color:var(--ink-3);font-size:12.5px;margin-top:7px}dd{overflow-wrap:anywhere;white-space:pre-wrap}td{max-width:240px}@media(max-width:900px){.cols{grid-template-columns:minmax(0,1fr)}}`,
})
export class Company {
  api = inject(Api); desk = inject(Desk); router = inject(Router); private ui = inject(Ui); id = input.required({ transform: numberAttribute });
  d = signal<Row | null>(null); form = signal<Row | null>(null); edit = this.api.can('contacts.edit'); icon = ICON; tone = tone; day = day; sh = short; ok = Boolean; pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
  constructor() { effect(() => { this.id(); untracked(() => { this.d.set(null); this.load(); }); }); }
  async load() { const id = this.id(); try { const d = await this.api.get(`/organizations/${id}/view`); if (id === this.id()) this.d.set(d); } catch (e) { this.ui.err(e); this.router.navigateByUrl('/companies'); } }
  facts(c: Row): string[][] { return [['Website', c['website'] && !/^https?:/.test(c['website']) ? 'https://' + c['website'] : c['website']], ['Phone', c['phone']], ['Email', c['email']], ['Address', c['address']], ['Owner', c['owner_id_label']], ['About', c['about']], ...ownFacts(this.api, 'organizations', c)].filter((f) => f[1]) as string[][]; }
  head(i: Row) { return i['type'] === 'call' ? words(i['a']) + ' call' + (i['n'] ? ', ' + span(i['n']) : '') : i['type'] === 'note' ? 'Note' : i['text']; }
  state = (i: Row) => (i['type'] === 'ticket' ? i['a'] : i['b']);
}
