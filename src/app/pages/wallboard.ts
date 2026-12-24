import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { Row, STATE, now, pct, since } from '../core/util';
import { KIT } from '../kit';

/** For the big screen on the wall. */
@Component({
  selector: 'sy-wallboard', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header><h1>{{ api.company()?.['name'] }}</h1><time class="num">{{ time() }}</time></header>
    @if (desk.floor(); as f) {
      <section class="top"><div [class.hot]="waiting() > 0"><b class="num">{{ waiting() }}</b><span>waiting</span></div><div [class.hot]="longest() > 30"><b class="num">{{ longest() | clock }}</b><span>longest wait</span></div><div><b class="num">{{ n('available') }}</b><span>agents free</span></div><div><b class="num">{{ n('on_call') }}</b><span>on calls</span></div><div><b class="num">{{ sla() }}%</b><span>answered in time</span></div></section>
      <section class="q">@for (q of f['queues']; track q.id) { <div><h2 class="cut">{{ q.name }}</h2><b class="num" [class.hot]="q.waiting.length">{{ q.waiting.length }}</b><span>waiting</span><b class="num">{{ q.ready }}</b><span>free</span><b class="num">{{ q.answered }}</b><span>answered</span><b class="num">{{ q.abandoned }}</b><span>lost</span></div> }</section>
      <section class="a">@for (a of agents(); track a['user_id']) { <div [class]="st(a)[1]"><b class="cut">{{ a['name'] }}</b><span>{{ st(a)[0] }}</span><em class="num">{{ sec(a) | clock }}</em></div> }</section>
    }`,
  styles: `:host{display:grid;grid-template-rows:auto auto auto 1fr;gap:2.2vh;height:100dvh;padding:3vh 2.5vw;background:#121824;color:#fff;color-scheme:dark;overflow:hidden}header{display:flex;justify-content:space-between;align-items:baseline}h1{font-size:3.4vh}time{font-size:3.4vh;color:#b4c0d9}.top{display:grid;grid-template-columns:repeat(5,1fr);gap:1.2vw}.top div{background:#222c42;border-radius:1.4vh;padding:2.2vh 1.6vw}.top b{font-size:9.5vh;line-height:1;font-weight:660;letter-spacing:-.03em;display:block}.top span{font-size:2.3vh;color:#b4c0d9}.top .hot{background:#f3b14b;color:#231500}.top .hot span{color:#4a3200}
    .q{display:grid;gap:.8vh}.q div{display:grid;grid-template-columns:1fr repeat(4,4vw 8vw);align-items:baseline;background:#1b2335;border-radius:1vh;padding:1.1vh 1.6vw}.q h2{font-size:2.8vh}.q b{font-size:3.6vh;text-align:right;padding-right:.6vw}.q b.hot{color:#f3b14b}.q span{color:#b4c0d9;font-size:2vh}.a{display:grid;grid-template-columns:repeat(auto-fill,minmax(17vw,1fr));gap:.9vh .8vw;align-content:start;overflow:hidden}.a div{display:grid;grid-template-columns:1fr auto;border-radius:1vh;padding:1.2vh 1.1vw;font-size:2.1vh;background:#222734}.a b{font-weight:620}.a em{font-style:normal;grid-row:1/3;grid-column:2;align-self:center;font-size:2.6vh}.a span{color:#d5dceb;font-size:1.8vh}.a .free{background:#0f4a70}.a .busy{background:#1f4580}.a .ring{background:#6b4a12}.a .wrapup{background:#4c3170}
    @media(max-width:800px){:host{height:auto;min-height:100dvh;grid-template-rows:none;align-content:start;gap:14px;padding:16px}h1,time{font-size:21px}.top{grid-template-columns:1fr 1fr;gap:8px}.top div{padding:12px 14px;border-radius:10px}.top b{font-size:38px}.top span{font-size:14px}.q{gap:8px}.q div{grid-template-columns:repeat(4,auto 1fr);gap:4px 6px;padding:11px 14px;border-radius:10px}.q h2{grid-column:1/-1;font-size:16px}.q b{font-size:20px;padding:0}.q span{font-size:12px}.a{grid-template-columns:1fr 1fr;gap:8px}.a div{padding:9px 12px;font-size:14px;border-radius:9px}.a span{font-size:12px}.a em{font-size:16px}}`,
})
export class Wallboard {
  desk = inject(Desk); api = inject(Api);
  private qs = computed<Row[]>(() => this.desk.floor()?.['queues'] ?? []);
  agents = computed<Row[]>(() => (this.desk.floor()?.['agents'] ?? []).filter((a: Row) => a['state'] !== 'offline'));
  n = (s: string) => this.agents().filter((a) => a['state'] === s).length;
  waiting = computed(() => this.qs().reduce((a, q) => a + q['waiting'].length, 0));
  longest = computed(() => Math.max(0, ...this.qs().flatMap((q) => q['waiting'].map((w: Row) => since(w['since'])))));
  sla = computed(() => { const s = (k: string) => this.qs().reduce((a, q) => a + q[k], 0); return pct(s('in_sla'), s('answered') + s('abandoned')); });
  st = (a: Row) => STATE[a['state']] ?? ['', '']; sec = (a: Row) => since(a['since']);
  time = computed(() => new Date(now()).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: this.api.company()?.['timezone'] }));
}
