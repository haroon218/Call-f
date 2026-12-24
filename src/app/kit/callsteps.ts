import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Row, words } from '../core/util';

/** The way of one call through the system. */
@Component({
  selector: 'sy-call-steps', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="panel"><header><h2>What happened</h2><div class="seg"><button [class.on]="!cel()" (click)="cel.set(false)">Steps</button><button [class.on]="cel()" (click)="cel.set(true)">Channel log</button></div></header>
    @if (cel()) { <div class="grid-table"><table><tbody>@for (e of log(); track $index) { <tr><td class="num faint">{{ (e['eventtime'] || '').slice(11, 19) }}</td><td><code>{{ e['eventtype'] }}</code></td><td class="cut"><code>{{ e['channame'] }}</code></td><td><code>{{ e['appname'] }}</code></td></tr> } @empty { <tr><td class="faint">No channel events were stored for this call.</td></tr> }</tbody></table></div> }
    @else { <ol>@for (e of events(); track $index) { <li><time class="num">{{ e['at'].slice(11, 19) }}</time><i></i><div><b>{{ title(e) }}</b><small>{{ text(e) }}</small></div></li> } @empty { <li class="faint">No steps were stored for this call.</li> }</ol> }</section>`,
  styles: `.seg{overflow-x:auto;max-width:100%}.seg button{flex:none}small{display:block;color:var(--ink-2)}ol{list-style:none;padding:12px 16px}li{display:grid;grid-template-columns:66px 12px 1fr;gap:10px;padding-bottom:12px;position:relative}time{color:var(--ink-3);font-size:12.5px;line-height:21px}li i{width:10px;height:10px;border-radius:50%;background:var(--accent);margin-top:6px}li:not(:last-child)::before{content:'';position:absolute;left:80px;top:18px;bottom:-6px;width:2px;background:var(--line)}b{font-weight:560}`,
})
export class CallSteps {
  events = input<Row[]>([]); log = input<Row[]>([]); cel = signal(false);
  title(e: Row) { const d = e['detail'] ?? {}; return e['type'] === 'step' ? words(d.type) : words(e['type']); }
  text(e: Row): string { const d = { ...(e['detail'] ?? {}) }; if (e['type'] === 'step') return [d.note, d.port && d.port !== 'next' ? '→ ' + words(d.port.replace('key:', 'key ')) : ''].filter(Boolean).join(' '); delete d.user_id; delete d.users; return Object.entries(d).map(([k, v]) => words(k) + ': ' + (v && typeof v === 'object' ? Object.values(v).filter(Boolean).join(' ') : v)).join(', '); }
}
