import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Api } from './api';
import { Live } from './live';
import { Phone } from './phone';
import { Ui } from './ui';
import { Row, now } from './util';

/** Everything about my own work with calls, and the live floor for those who may see it. */
@Injectable({ providedIn: 'root' })
export class Desk {
  private api = inject(Api);
  private live = inject(Live);
  private ui = inject(Ui);
  phone = inject(Phone);
  data = signal<Row | null>(null);
  agent = signal<Row | null>(null);
  call = signal<Row | null>(null);
  /** The call that needs an outcome. Stays after the call itself ended. */
  last = signal<Row | null>(null);
  floor = signal<Row | null>(null);
  monitor = signal<{ call_id: number; mode: string; hushed?: boolean } | null>(null);
  dialing = signal(false);
  transferring = signal(false);
  usesPhone = computed(() => this.api.can('agent.use') && !!this.api.me()?.['extension'] && !this.api.acting());
  wrapLeft = computed(() => { const u = this.agent()?.['wrap_until']; return u ? Math.max(0, Math.ceil((Date.parse(u) - now()) / 1000)) : 0; });

  private heard = 0; // live events so far
  /** Other systems that know the person of this call. They stay until the next call. */
  links = signal<Row[]>([]);
  blocked = signal<Row | null>(null);
  private linked = 0; private opened = new Set<string>(); private windows = new Map<number, Window>();
  private async link(c: Row) {
    const id = c['id']; if (this.linked !== id) { this.linked = id; this.links.set([]); this.blocked.set(null); const r = await this.api.get(`/calls/${id}/links`).catch(() => null); if (this.linked !== id) return; this.links.set(r?.rows ?? []); }
    const ring = this.call()?.['status'] === 'ringing'; if (this.phone.status() === 'elsewhere') return;
    for (const l of this.links()) if (l['opens'] === 'ring' || (l['opens'] === 'answer' && !ring && this.call()?.['id'] === id)) {
      const k = id + ':' + l['id']; if (this.opened.has(k)) continue; this.opened.add(k);
      if (localStorage.getItem('sy.link') === k) continue; localStorage.setItem('sy.link', k); // one window, even with the panel open twice
      if (!this.show(l)) this.blocked.set(l);
    }
  }
  /** Opens a link in its own window, and uses that window again for the next call. For that the browser needs the connection between the two, so only administrators add links. */
  show(l: Row): boolean {
    this.blocked.set(null); let w = this.windows.get(l['id']); if (w && !w.closed) try { w.location.href = l['url']; w.focus(); return true; } catch { /* the other system cut the connection */ }
    w = window.open(l['url'], '_blank') ?? undefined; if (!w) return false; this.windows.set(l['id'], w); return true;
  }

  /** A number that came from outside, for the keypad. */
  typed = signal('');
  constructor() {
    effect(() => {
      if (!this.live.up()) return;
      if (this.api.can('agent.use')) this.refresh();
      if (this.api.can('floor.view')) this.api.get('/floor').then((f) => this.floor.set(f)).catch(() => 0);
    });
    effect(() => { if (this.usesPhone()) this.phone.start(); else this.phone.stop(); });
    effect(() => { if (this.phone.status() === 'ready') this.refresh(); });
    this.live.on('floor', (f) => this.floor.set(f));
    for (const t of ['agent', 'call', 'call_end']) this.live.on(t, () => { this.heard++; });
    this.live.on('agent', (a) => this.agent.set(a));
    this.live.on('monitor', (m) => this.monitor.set(m.mode ? m : null));
    this.live.on('call', (c) => {
      const cur = this.call();
      if (cur && cur['id'] !== c.id && cur['status'] !== 'ringing' && c.status === 'ringing') return; // a second call does not push the first away
      this.call.set(c);
      if (c.status !== 'ringing' && c.direction !== 'internal' && c.user_id === this.api.me()?.['id']) this.last.set(c);
    });
    effect(() => { const c = this.call(); if (c && c['direction'] !== 'internal' && this.api.schema()) untracked(() => this.link(c)); });
    for (const t of ['forwarding', 'desk']) this.live.on(t, () => this.refresh());
    this.live.on('callback', (c) => { this.ui.say('Time to call back ' + (c.name || c.phone) + (c.note ? ': ' + c.note : ''), 'info'); this.refresh(); });
    this.live.on('call_end', (e) => {
      if (this.call()?.['id'] === e.id) { this.call.set(null); this.transferring.set(false); }
      this.refresh();
    });
    addEventListener('beforeunload', (e) => { if (this.phone.active()) e.preventDefault(); });
  }
  /** Loads my state. An event that comes in meanwhile is newer than the answer, so then ask again. */
  async refresh(tries = 3): Promise<void> {
    if (!this.api.can('agent.use')) return;
    try {
      const before = this.heard, d = await this.api.get('/desk');
      if (before !== this.heard) { this.data.set(d); return tries > 1 ? this.refresh(tries - 1) : undefined; }
      this.data.set(d); this.agent.set(d.agent); this.call.set(d.call);
      if (d.call && d.call.status !== 'ringing') this.last.set(d.call);
      else if (d.agent?.state === 'wrapup' && this.last()?.['id'] !== d.agent.last_call_id) {
        const c = (await this.api.get('/calls/' + d.agent.last_call_id)).call;
        this.last.set({ ...c, name: c.contact, phone: c.direction === 'inbound' ? c.from_number : c.to_number, status: 'ended' });
      }
    } catch { /* the next event brings it */ }
  }
  state(s: string, reason = '') {
    if (s === 'available') this.phone.wake();
    return this.ui.run(this.api.post('/desk/state', { state: s, reason }));
  }
  /** Sign in to or out of one of my queues, or all of them with 0. */
  sign(queue_id: number, signed_in: boolean) { return this.ui.run(this.api.put('/desk/queues', { queue_id, signed_in }).then(() => true)); }
  async dial(number: string) {
    if (!number?.trim() || this.dialing()) return;
    this.phone.wake();
    if (!this.phone.usable()) { this.ui.say(this.phone.status() === 'elsewhere' ? 'Your phone is open in another tab.' : this.phone.problem() || 'Your phone is not connected yet.', 'error'); return; }
    this.dialing.set(true);
    await this.ui.run(this.api.post('/desk/dial', { number }).catch(async (e) => {
      if (e?.code !== 'do_not_call') throw e;
      if (await this.ui.confirm('Call this person?', e.message + ' Only call when they wait for it.', 'Call anyway')) return this.api.post('/desk/dial', { number, sure: true });
    }));
    setTimeout(() => this.dialing.set(false), 1500);
  }
  /** Calls the person of a WhatsApp chat. */
  async chat(conversation_id: number) {
    if (this.dialing()) return; this.phone.wake();
    if (!this.phone.usable()) { this.ui.say(this.phone.status() === 'elsewhere' ? 'Your phone is open in another tab.' : this.phone.problem() || 'Your phone is not connected yet.', 'error'); return; }
    this.dialing.set(true); await this.ui.run(this.api.post('/desk/dial', { conversation_id })); setTimeout(() => this.dialing.set(false), 1500);
  }
  /** Calls back the way the call came. */
  again(c: Row) { if (c['via'] === 'web' && c['direction'] === 'inbound' && !/\d/.test(c['from_number'])) { this.ui.say('This visitor left no phone number.', 'error'); return Promise.resolve(); } return c['via'] === 'whatsapp' && c['conversation_id'] ? this.chat(c['conversation_id']) : this.dial(c['direction'] === 'inbound' ? c['from_number'] : c['to_number']); }
  /** Something about a call is on the screen: talking, ringing, listening or wrapping up. */
  busy = computed(() => !!this.call() || !!this.monitor() || this.agent()?.['state'] === 'wrapup' || !!this.phone.ringing());
  act(op: string, dest: Row = {}, id = this.call()?.['id']) { return this.ui.run(this.api.post(`/calls/${id}/act`, { op, dest }).then(() => true)); }
  listen(id: number, mode: string) { this.phone.wake(); return this.ui.run(this.api.post(`/calls/${id}/monitor`, { mode })); }
}
