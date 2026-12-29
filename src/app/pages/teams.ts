import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

/** Who works together. The teams stand under the team they are part of. */
@Component({
  selector: 'sy-teams', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Teams</h1><p>Who works together. A role can see what its teams have, and a lead also sees the teams below.</p></div>@if (edit) { <button class="btn main" (click)="form.set({})"><sy-icon name="plus" [size]="16" />Add team</button> }</div>
    @if (tree(); as l) { @if (l.length) { <div class="panel">@for (t of l; track t['id']) { <article><div class="nm" [style.padding-left.px]="t['deep'] * 34">@if (t['deep']) { <i class="hook" aria-hidden="true" [style.left.px]="t['deep'] * 34 - 22"></i> }<h2>{{ t['name'] }}</h2>@if (t['about']) { <p class="muted">{{ t['about'] }}</p> }</div>
        <div class="ld">@if (t['lead_id']) { <span class="face">{{ t['lead_id_label'] | initials }}</span><div><b>{{ t['lead_id_label'] }}</b><small>Lead</small></div> } @else { <small>No lead</small> }</div>
        <div class="pp">@for (n of t['names']; track $index) { <span class="tag">{{ n }}</span> } @empty { <small>Nobody else yet</small> }</div>
        @if (edit) { <button class="btn small" (click)="form.set({ id: t['id'] })" [attr.aria-label]="'Edit ' + t['name']">Edit</button> }</article> }</div>
      @if (roles) { <p class="note" style="margin-top:16px">{{ limited().length ? 'These roles do not see everything: ' + limited().join(', ') + '.' : 'Every role sees all customers now.' }} You decide it under <a routerLink="/roles">Roles</a>.</p> } }
      @else { <div class="panel empty"><h3>No teams yet</h3><p>For example a sales team for each city. Its people then see the customers of their team, and the lead sees what everybody works on.</p>@if (edit) { <button class="btn main" (click)="form.set({})">Add team</button> }</div> } } @else { <div class="skeleton" style="height:220px"></div> }</div>
    @if (form(); as f) { <sy-record res="teams" [id]="f['id'] ?? null" [width]="520" (close)="form.set(null)" (saved)="load()" /> }`,
  styles: `article{display:grid;grid-template-columns:minmax(180px,1.2fr) minmax(150px,.8fr) 2fr auto;gap:18px;align-items:center;padding:14px 18px;border-top:1px solid var(--line)}.nm{position:relative}article:first-child{border:0}h2{font-size:15.5px}p{margin:0;font-size:13.5px}.ld{display:flex;gap:10px;align-items:center}.ld b{display:block;font-weight:560}small{color:var(--ink-3)}.pp{display:flex;flex-wrap:wrap;gap:6px}.hook{position:absolute;top:-6px;width:13px;height:18px;border-left:1.5px solid var(--ink-3);border-bottom:1.5px solid var(--ink-3);opacity:.6;border-bottom-left-radius:6px}
    @media(max-width:860px){article{grid-template-columns:1fr auto;gap:10px}.ld,.pp{grid-column:1/-1}}`,
})
export class Teams {
  private api = inject(Api); private ui = inject(Ui); edit = this.api.editable('teams'); roles = this.api.can('roles.edit'); rows = signal<Row[] | null>(null); limited = signal<string[]>([]); form = signal<Row | null>(null);
  tree = computed(() => { const l = this.rows(); if (!l) return null; const out: Row[] = [], seen = new Set<number>(), put = (t: Row, deep: number) => { if (seen.has(t['id'])) return; seen.add(t['id']); out.push({ ...t, deep }); l.filter((x) => x['parent_id'] === t['id']).forEach((x) => put(x, deep + 1)); }; l.filter((t) => !t['parent_id']).forEach((t) => put(t, 0)); l.forEach((t) => put(t, 0)); return out; });
  constructor() { this.load(); if (this.roles) this.api.get('/r/roles?size=200').then((r) => this.limited.set(r.rows.filter((x: Row) => ['own', 'team'].some((w) => Object.values(x['sees'] ?? {}).includes(w))).map((x: Row) => x['name'])), () => 0); }
  async load() { this.rows.set((await this.api.get('/r/teams?size=500').catch((e) => { this.ui.err(e); return { rows: [] }; })).rows); }
}
