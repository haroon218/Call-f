import { ChangeDetectionStrategy, Component, computed, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Row } from '../core/util';

/** What a key can do: its name, the list its place comes from, the icon, and whether it has a lamp. */
export const KEYS: Record<string, { name: string; res?: string; field?: string; icon: string; lamp?: boolean; hint?: string }> = {
  person: { name: 'Colleague', res: 'extensions', field: 'number', icon: 'user', lamp: true },
  park: { name: 'Parking place', icon: 'park', lamp: true, hint: '701 to 799' },
  queue: { name: 'Queue', res: 'queues', field: 'number', icon: 'users', lamp: true },
  hours: { name: 'Close or open', res: 'schedules', field: 'code', icon: 'clock', lamp: true },
  intercom: { name: 'Speak without ringing', res: 'extensions', field: 'number', icon: 'speaker' },
  page: { name: 'Speak to a group', res: 'page_groups', field: 'number', icon: 'speaker' },
  number: { name: 'Dial a number', icon: 'phone', hint: '+92 21 …' },
  voicemail: { name: 'My messages', icon: 'voicemail' }, pickup: { name: 'Take a ringing call', icon: 'in' }, signin: { name: 'Sign in here', icon: 'right' }, signout: { name: 'Sign out here', icon: 'x' },
};
const MISSING: Row = { queue: 'a short number', hours: 'a code for phones', page: 'a short number' };

/** The keys next to the display of a desk phone, with a picture of how they will look. */
@Component({
  selector: 'sy-keys', imports: [FormsModule, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (list().length) { <div class="set" aria-hidden="true"><div class="scr">@for (side of sides(); track $index) { <div>@for (k of side; track $index) { <span [class.off]="!k['ok']"><i [class.lamp]="k['lamp']"></i><sy-icon [name]="k['icon']" [size]="13" /><em class="cut">{{ k['text'] }}</em></span> }</div> }</div></div> }
    @for (k of list(); track $index; let i = $index) { @let w = what(k['kind']);
      <div class="k"><span class="n num">{{ i + 1 }}</span>
        <select class="in" [attr.aria-label]="'What key ' + (i + 1) + ' does'" [ngModel]="k['kind']" (ngModelChange)="put(i, { kind: $event, value: $event === 'park' ? place() : '' })" [ngModelOptions]="{ standalone: true }">@for (o of kinds; track o[0]) { <option [value]="o[0]">{{ o[1].name }}</option> }</select>
        @if (w.res) { <select class="in" [attr.aria-label]="w.name" [ngModel]="k['value']" (ngModelChange)="put(i, { value: $event })" [ngModelOptions]="{ standalone: true }"><option value="">Choose</option>@for (o of from(k['kind']); track o['v']) { <option [value]="o['v']">{{ o['t'] }}</option> }@if (k['value'] && !known(k)) { <option [value]="k['value']">{{ k['value'] }}, not found</option> }</select> }
        @else if (w.hint) { <input class="in" [attr.aria-label]="w.name" [placeholder]="w.hint" [ngModel]="k['value']" (ngModelChange)="put(i, { value: $event })" [ngModelOptions]="{ standalone: true }" maxlength="21"> } @else { <span class="faint nil">Nothing to choose</span> }
        <input class="in" aria-label="Text on the display" [placeholder]="auto(k) || 'Text'" [ngModel]="k['label']" (ngModelChange)="put(i, { label: $event })" [ngModelOptions]="{ standalone: true }" maxlength="24">
        <span class="mv"><button type="button" class="icon" aria-label="Up" [disabled]="!i" (click)="move(i, -1)"><sy-icon name="up" [size]="14" /></button><button type="button" class="icon" aria-label="Down" [disabled]="i === list().length - 1" (click)="move(i, 1)"><sy-icon name="down" [size]="14" /></button><button type="button" class="icon" aria-label="Remove" (click)="drop(i)"><sy-icon name="x" [size]="14" /></button></span></div> }
    <div class="add"><button type="button" class="btn small" (click)="add('person')"><sy-icon name="plus" [size]="14" />Add key</button>@if (people().length) { <button type="button" class="btn small quiet" (click)="all()">Add all colleagues</button> }</div>
    @for (m of lacking(); track m) { <p class="help">{{ m }}</p> }`,
  styles: `:host{display:block}.k{display:grid;grid-template-columns:24px minmax(0,1.1fr) minmax(0,1.3fr) minmax(0,1fr) auto;gap:7px;align-items:center;padding:4px 0}.n{color:var(--ink-3);font-size:12.5px;text-align:right}.nil{font-size:13px}.mv{display:flex}.mv .icon{width:26px;height:30px}.mv .icon:disabled{opacity:.3}.add{display:flex;gap:6px;margin-top:8px}
    .set{background:#1b2230;border-radius:12px;padding:12px;margin-bottom:12px}.scr{display:flex;gap:8px;justify-content:space-between;background:#dfe7f3;border-radius:6px;padding:8px;max-height:210px;overflow-y:auto}.scr>div{display:grid;gap:5px;align-content:start;flex:1;min-width:0}.scr span{display:flex;gap:6px;align-items:center;background:#fff;color:#1c2536;border-radius:5px;padding:4px 7px;font-size:12px}.scr .off{opacity:.45}.scr em{font-style:normal}.scr i{width:7px;height:7px;border-radius:50%;border:1px solid #9aa7bd;flex:none}.scr i.lamp{background:#3b6fe0;border-color:#3b6fe0}
    @media(max-width:560px){.k{grid-template-columns:24px 1fr 1fr;padding:8px 0;border-bottom:1px solid var(--line)}.k>.in:nth-of-type(3),.k>input:last-of-type{grid-column:2}.mv{justify-self:end}}`,
})
export class PhoneKeys {
  private api = inject(Api);
  value = model<any>([]); lists = signal<Record<string, Row[]>>({});
  kinds = Object.entries(KEYS).filter(([, w]) => !w.res || this.api.has(w.res));
  what = (k: string) => KEYS[k] ?? KEYS['number'];
  list = computed<Row[]>(() => this.value() ?? []);
  constructor() { for (const r of ['extensions', 'queues', 'schedules', 'page_groups']) if (this.api.has(r)) this.api.get(`/r/${r}?size=500`).then((l) => this.lists.update((x) => ({ ...x, [r]: l.rows }))).catch(() => 0); }
  from = (kind: string): Row[] => { const w = this.what(kind); return (this.lists()[w.res!] ?? []).filter((r) => r[w.field!]).map((r) => ({ v: r[w.field!], t: w.field === 'number' ? `${r['number']} ${r['name']}` : r['name'], name: r['name'] })); };
  known = (k: Row) => this.from(k['kind']).some((o) => o['v'] === k['value']);
  auto(k: Row) { const w = this.what(k['kind']); return w.res ? this.from(k['kind']).find((o) => o['v'] === k['value'])?.['name'] ?? '' : k['kind'] === 'park' ? (k['value'] ? 'Park ' + k['value'] : '') : k['kind'] === 'number' ? k['value'] : w.name; }
  sides = computed(() => { const l = this.list().map((k) => { const w = this.what(k['kind']); return { icon: w.icon, lamp: w.lamp, text: k['label'] || this.auto(k) || w.name, ok: !!k['value'] || (!w.res && !w.hint) }; }), h = Math.ceil(l.length / 2); return [l.slice(0, h), l.slice(h)]; });
  people = computed(() => { const have = new Set(this.list().filter((k) => k['kind'] === 'person').map((k) => k['value'])); return this.from('person').filter((p) => !have.has(p['v'])); });
  lacking = computed(() => Object.entries(MISSING).filter(([k]) => this.list().some((x) => x['kind'] === k && !x['value']) && this.lists()[KEYS[k].res!] && !this.from(k).length).map(([k, m]) => `“${KEYS[k].name}” has nothing to choose: give ${m} to one of your ${k === 'queue' ? 'queues' : k === 'hours' ? 'opening hours' : 'paging groups'} first.`));
  place = () => { const used = this.list().map((k) => k['value']); for (let n = 701; n < 800; n++) if (!used.includes(String(n))) return String(n); return ''; };
  put(i: number, v: Row) { this.value.set(this.list().map((k, n) => (n === i ? { ...k, ...v } : k))); }
  move(i: number, d: number) { const l = [...this.list()]; [l[i], l[i + d]] = [l[i + d], l[i]]; this.value.set(l); }
  drop(i: number) { this.value.set(this.list().filter((_, n) => n !== i)); }
  add(kind: string) { this.value.set([...this.list(), { kind, value: '', label: '' }]); }
  all() { this.value.set([...this.list(), ...this.people().map((p) => ({ kind: 'person', value: p['v'], label: '' }))].slice(0, 60)); }
}
