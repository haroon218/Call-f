import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { Api } from './api';

type Fn = (data: any) => void;

/** The live event stream. on() ends by itself when the component goes away. */
@Injectable({ providedIn: 'root' })
export class Live {
  private api = inject(Api);
  private fns = new Map<string, Set<Fn>>();
  private ws?: WebSocket;
  private wait = 500;
  private timer: any;
  up = signal(false);

  constructor() {
    effect(() => { const on = !!this.api.company() && !this.api.me()?.['client']; if (on) this.open(); else this.close(); });
    addEventListener('online', () => this.open());
    // The server sends notices to other devices only while nobody looks here.
    const act = () => { const was = this.looks(); this.last = Date.now(); if (!was) this.look(); }; for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(e, act, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.last = Date.now(); this.look(); }); setInterval(() => this.look(), 40000);
  }
  on(type: string, fn: Fn, ref: DestroyRef | null = null) {
    let s = this.fns.get(type);
    if (!s) this.fns.set(type, (s = new Set()));
    s.add(fn);
    const off = () => { s!.delete(fn); };
    ref?.onDestroy(off);
    return off;
  }
  /** Loads again shortly after one of these lists changed. Many changes at once are one, and nothing happens after the page was left. */
  soon(lists: string[], fn: () => void, ref: DestroyRef, ms = 800) {
    let t: any;
    this.on('changed', (e) => { if (lists.includes(e?.res)) { clearTimeout(t); t = setTimeout(fn, ms); } }, ref);
    ref.onDestroy(() => clearTimeout(t));
  }
  private close() { clearTimeout(this.timer); const w = this.ws; this.ws = undefined; w?.close(); this.up.set(false); }
  private last = Date.now();
  private looks = () => !document.hidden && Date.now() - this.last < 240000;
  private look() { if (this.up()) this.ws?.send(JSON.stringify({ seen: this.looks() })); }
  private open() {
    if (this.ws || !this.api.token) return;
    const w = (this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/ws'));
    w.onopen = () => w.send(JSON.stringify({ token: this.api.token, company: this.api.acting() ? String(this.api.acting()) : '' }));
    w.onmessage = (m) => {
      const e = JSON.parse(m.data);
      if (e.type === 'hello') { this.up.set(true); this.wait = 500; this.look(); }
      this.fns.get(e.type)?.forEach((f) => f(e.data));
    };
    w.onclose = async () => {
      if (this.ws !== w) return;
      this.ws = undefined; this.up.set(false);
      if (!this.api.company()) return;
      this.timer = setTimeout(async () => { await this.api.get('/me').catch(() => 0); this.open(); }, (this.wait = Math.min(this.wait * 2, 15000))); // the request renews an old token
    };
  }
}
