/*! Switchyard dialer. The phone of the call centre inside any web page. */
import { Invitation, Registerer, RegistererState, UserAgent } from 'sip.js';

export interface Options {
  /** Address of the call centre, for example https://calls.example.com */
  url: string;
  /** Gives a token from your own server. Called again when the old token runs out. */
  token: string | (() => string | Promise<string>);
  /** Element to draw into. Without it the dialer floats at the bottom of the page. */
  container?: string | HTMLElement;
  /** false: no window at all. Use the methods and events to build your own. */
  ui?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  accent?: string;
  /** Turn every element with data-phone into a call button. */
  clickToCall?: boolean;
  open?: boolean;
}
export interface Call { id: number; direction: string; number: string; name: string; contactId: number; status: string; queue: string; startedAt: string; connectedAt?: string; recording: boolean; /** Since when the recording is silent, for card details. */ recordingPausedAt?: string; recordingGoesOnAt?: string; consult: string; consultTo: string; orderNumber?: string; variables: Record<string, string>; }
type Events = { ready: { extension: string }; state: { state: string; reason: string }; incoming: Call; outgoing: Call; answered: Call; changed: Call; ended: Call; saved: { callId: number; outcome: string; notes: string }; error: { code: string; message: string } };
type Any = Record<string, any>;

const STATES: Record<string, [string, string]> = { available: ['Available', 'free'], ringing: ['Ringing', 'ring'], on_call: ['On a call', 'busy'], wrapup: ['Wrap-up', 'wrap'], break: ['Break', 'ring'], offline: ['Offline', 'away'] };
const I: Record<string, string> = {
  phone: 'M6.500 3.500h3l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2 2A15.500 15.500 0 0 1 4.500 5.500a2 2 0 0 1 2-2z', end: 'M3 14.500c0-6 18-6 18 0v1.500l-4.500 1-1-3.500h-7l-1 3.500L3 16z', mic: 'M12 4a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0v-5A2.500 2.500 0 0 0 12 4zM6 11.500a6 6 0 0 0 12 0M12 17.500V21', hold: 'M9 5v14M15 5v14', play: 'M8 5v14l11-7z', keys: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01', move: 'M4 8h13l-3.500-3.500M20 16H7l3.500 3.500', park: 'M5 4h14v16H5zM10 16V8h3a2.500 2.500 0 0 1 0 5h-3', down: 'm6 9 6 6 6-6', back: 'm15 6-6 6 6 6',
};
const FIELD = /card.?(num|no\b)|cc.?(num|no\b)|\b(cvv|cvc|csc|pan)\b/i, FRAME = /card|stripe|payment|adyen|braintree|checkout/i;
const icon = (n: string) => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="${n === 'keys' ? 3 : 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clock = (from?: string) => { const s = from ? Math.max(0, Math.floor((Date.now() - Date.parse(from)) / 1000)) : 0; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const left = (c: Call) => { const s = Math.max(0, Math.ceil((Date.parse(c.recordingGoesOnAt ?? '') - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class DialerError extends Error { constructor(public code: string, message: string) { super(message); } }

export class Dialer {
  /** What the server knows: agent, outcomes, breaks, campaigns. */
  desk: Any | null = null;
  call: Call | null = null;
  state = 'offline';
  phone: 'connecting' | 'ready' | 'desk' | 'failed' | 'elsewhere' = 'connecting';
  muted = false;

  private base: string; private tok = ''; private till = 0; private asking?: Promise<string>;
  private fns: { [K in keyof Events]?: Set<(e: Events[K]) => void> } = {};
  private ws?: WebSocket; private wsWait = 1000; private dead = false; private raw: Any | null = null;
  private ua?: UserAgent; private reg?: Registerer; private inv?: Invitation; private session?: Invitation; private run = 0; private sipWait = 1000; private release?: () => void;
  private audio = Object.assign(new Audio(), { autoplay: true }); private ctx?: AudioContext; private ringer: any; private timers: any[] = [];
  private root?: ShadowRoot; private host?: HTMLElement; private view: 'home' | 'keys' | 'transfer' = 'home'; private isOpen: boolean; private last: Call | null = null; private wrapping = false; private outcome = 0; private note = ''; private typed = ''; private problem = ''; private dir: Any = { people: [], queues: [] };
  private onClick = (e: MouseEvent) => { const t = (e.target as Element)?.closest?.('[data-phone]') as HTMLElement | null; if (t && !e.defaultPrevented) { e.preventDefault(); this.call_(t.dataset['phone'] || t.textContent || '').catch(() => 0); } };

  constructor(private o: Options) {
    this.base = o.url.replace(/\/+$/, ''); this.isOpen = o.open ?? !!o.container;
    if (o.ui !== false) this.mount();
    if (o.clickToCall) document.addEventListener('click', this.onClick);
    document.addEventListener('focusin', this.guard); this.timers.push(setInterval(this.guard, 1000));
    this.start();
  }

  // ── card details ──
  private card = 0; private auto = false; private asked = false; private gaveUp = 0;
  /** Pauses the recording by itself while somebody types into a card field, or is on a page where cards are typed. */
  private guard = () => {
    const c = this.call, r = this.desk?.['recording']; if (this.dead || !r || !r['pause'] || !c?.connectedAt || !c.recording || this.gaveUp === c?.id) { if (!c) this.auto = false; return; }
    const el = document.activeElement as HTMLInputElement | HTMLIFrameElement | null;
    if (r['card_fields'] && el && (el.tagName === 'IFRAME' ? FRAME.test([(el as HTMLIFrameElement).src, el.title, el.name].join(' ')) : el.closest('[data-card]') || (el.tagName === 'INPUT' && (/(^|\s)cc-/.test(el.getAttribute('autocomplete') ?? '') || FIELD.test(el.name + ' ' + el.id))))) this.card = Date.now();
    const at = location.href, want = Date.now() - this.card < 4000 || (r['pages'] as string[]).some((p) => new RegExp(p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'), 'i').test(at));
    const send = (op: string) => { this.asked = true; this.api('POST', `/calls/${c.id}/act`, { op, dest: { how: 'page' } }).catch((e) => { this.gaveUp = c.id; this.fail(e.code ?? 'error', e.message); }).finally(() => (this.asked = false)); };
    if (this.asked) return;
    if (want && (!c.recordingPausedAt || Date.parse(c.recordingGoesOnAt ?? '') - Date.now() < 8000)) { this.auto = true; send('rec_pause'); }
    else if (!want && this.auto) { this.auto = false; if (c.recordingPausedAt) send('rec_resume'); }
  };

  // ── for your code ──
  on<K extends keyof Events>(type: K, fn: (e: Events[K]) => void) { ((this.fns[type] ??= new Set() as any) as Set<any>).add(fn); return () => { (this.fns[type] as Set<any>).delete(fn); }; }
  /** Calls a number, a colleague's extension or a queue. */
  async dial(number: string) { this.wake(); if (this.phone !== 'ready' && this.phone !== 'desk') throw this.fail('phone', this.phone === 'elsewhere' ? 'The phone is open in another tab.' : 'The phone is not connected yet.'); this.show(true); await this.try(this.api('POST', '/desk/dial', { number })); }
  async setState(state: 'available' | 'break' | 'offline', reason = '') { this.wake(); await this.try(this.api('POST', '/desk/state', { state, reason })); }
  async answer() {
    const i = this.inv; if (!i) return; this.quiet();
    try { await i.accept({ sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } } }); this.problem = ''; } catch (e: any) { this.fail('microphone', e?.name === 'NotAllowedError' ? 'The browser blocks the microphone. Allow it in the address bar.' : 'The call could not be answered.'); i.reject({ statusCode: 480 }).catch(() => 0); }
    this.draw();
  }
  decline() { this.inv?.reject({ statusCode: 486 }).catch(() => 0); }
  async hangup() { if (this.inv) return this.decline(); if (this.raw && !this.raw['consult']) await this.act('hangup').catch(() => this.session?.bye()); else await this.session?.bye().catch(() => 0); }
  hold() { return this.act('hold'); } resume() { return this.act('resume'); } park() { return this.act('park'); }
  /** Makes the recording silent while the customer gives card details. Call it again to make the pause longer. */
  pauseRecording() { return this.act('rec_pause'); } resumeRecording() { return this.act('rec_resume'); }
  mute(on = !this.muted) { const pc: RTCPeerConnection | undefined = (this.session?.sessionDescriptionHandler as any)?.peerConnection; pc?.getSenders().forEach((s) => s.track && (s.track.enabled = !on)); this.muted = on; this.draw(); }
  key(digit: string) { (this.session?.sessionDescriptionHandler as any)?.sendDtmf(digit, { duration: 120, interToneGap: 60 }); }
  /** Moves the call. to: a phone number, { user } or { queue }. With talkFirst you speak to them before you hand over. */
  transfer(to: string | { user?: number; queue?: number }, talkFirst = false) { return this.act(talkFirst ? 'consult' : 'transfer', typeof to === 'string' ? { type: 'number', number: to } : to.user ? { type: 'user', id: to.user } : { type: 'queue', id: to.queue }); }
  handOver() { return this.act('consult_done'); } joinAll() { return this.act('conference'); } backToCaller() { return this.act('consult_cancel'); }
  /** Colleagues and queues, for your own transfer window. */
  directory(): Promise<Any> { return this.api('GET', '/desk/directory'); }
  /** Saves the outcome of a call and ends the wrap-up. */
  async save(callId: number, x: { outcomeId?: number; notes?: string; tags?: string[]; callbackAt?: string }) {
    await this.try(this.api('POST', `/calls/${callId}/wrapup`, { disposition_id: x.outcomeId ?? null, notes: x.notes ?? '', tags: x.tags ?? [], callback_at: x.callbackAt ?? '', done: true }));
    this.emit('saved', { callId, outcome: this.desk?.['dispositions']?.find((d: Any) => d['id'] === x.outcomeId)?.['name'] ?? '', notes: x.notes ?? '' });
  }
  show(open = true) { this.isOpen = open; this.draw(); }
  destroy() { this.dead = true; this.run++; this.timers.forEach(clearInterval); this.quiet(); document.removeEventListener('click', this.onClick); document.removeEventListener('focusin', this.guard); this.ws?.close(); this.session?.bye().catch(() => 0); const ua = this.ua; this.reg?.unregister().catch(() => 0).finally(() => ua?.stop().catch(() => 0)); this.release?.(); this.host?.remove(); this.fns = {}; }

  // ── server ──
  private emit<K extends keyof Events>(type: K, e: Events[K]) { (this.fns[type] as Set<any> | undefined)?.forEach((f) => { try { f(e); } catch (x) { console.error(x); } }); }
  private fail(code: string, message: string) { this.problem = message; this.emit('error', { code, message }); this.draw(); return new DialerError(code, message); }
  private async try<T>(p: Promise<T>): Promise<T> { try { const r = await p; this.problem = ''; return r; } catch (e: any) { throw this.fail(e.code ?? 'error', e.message); } }
  private act(op: string, dest: Any = {}) { return this.raw ? this.try(this.api('POST', `/calls/${this.raw['id']}/act`, { op, dest })) : Promise.reject(this.fail('no_call', 'There is no call.')); }
  private async token(fresh = false) {
    if (!fresh && this.tok && Date.now() < this.till) return this.tok;
    return (this.asking ??= (async () => { const t = await (typeof this.o.token === 'function' ? this.o.token() : this.o.token); if (typeof t !== 'string' || !t) throw new DialerError('token', 'Your server gave no token for the dialer.'); this.tok = t; let exp = 0; try { exp = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { /* not readable: ask again soon */ } this.till = (exp || Date.now() + 6e5) - 6e4; return t; })().finally(() => (this.asking = undefined)));
  }
  private async api(method: string, path: string, body?: Any, again = true): Promise<any> {
    const t = await this.token(); let r: Response;
    try { r = await fetch(this.base + '/api' + path, { method, credentials: 'omit', headers: { Authorization: 'Bearer ' + t, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); } catch { throw new DialerError('offline', 'The call centre cannot be reached. Is this website allowed for the API key?'); }
    if (r.status === 401 && again) { await this.token(true); return this.api(method, path, body, false); }
    const j = await r.json().catch(() => null); if (!r.ok) throw new DialerError(j?.error?.code ?? 'error', j?.error?.message ?? 'Something went wrong.'); return j;
  }
  private async start() {
    try { await this.load(); this.events(); this.lock(); } catch (e: any) { this.phone = 'failed'; this.fail(e.code ?? 'error', e.message); if (!this.dead && e.code === 'offline') this.timers.push(setTimeout(() => this.start(), 8000)); }
    if (this.o.ui !== false) this.timers.push(setInterval(() => this.tick(), 1000));
  }
  private heard = 0; // live events so far. One that comes while we ask is newer than the answer.
  private async load(tries = 3): Promise<void> { const n = this.heard, d = await this.api('GET', '/desk'); if (n !== this.heard) { if (tries > 1) return this.load(tries - 1); return; } this.desk = d; this.agent(d.agent); this.take(d.call); }
  private agent(a: Any | null) { if (!a) return; const old = this.state; this.desk = { ...this.desk, agent: a }; this.state = a['state']; if (this.state !== old) { if (old === 'wrapup') { this.last = null; } this.wrapping = this.state === 'wrapup'; this.emit('state', { state: this.state, reason: a['reason'] ?? '' }); } this.draw(); }
  private shape = (c: Any): Call => ({ id: c['id'], direction: c['direction'], number: c['phone'], name: c['name'], contactId: c['contact_id'], status: c['status'], queue: c['queue'], startedAt: c['started'], connectedAt: c['connected'], recording: c['recording'], recordingPausedAt: c['paused'], recordingGoesOnAt: c['pause_ends'], consult: c['consult'], consultTo: c['consult_to'], orderNumber: c['vars']?.order_number, variables: c['vars'] ?? {} });
  private take(c: Any | null) {
    if (!c) { if (this.raw) { this.raw = null; this.call = null; } this.draw(); return; }
    const was = this.raw; if (was && was['id'] !== c['id'] && was['status'] !== 'ringing' && c['status'] === 'ringing') return;
    this.raw = c; const n = (this.call = this.shape(c));
    if (!was || was['id'] !== c['id']) { this.view = 'home'; this.outcome = 0; this.note = ''; this.emit(n.direction === 'outbound' ? 'outgoing' : 'incoming', n); if (this.o.open !== false) this.isOpen = true; }
    if (c['connected'] && (!was || was['id'] !== c['id'] || !was['connected'])) this.emit('answered', n);
    if (was?.['id'] === c['id']) this.emit('changed', n);
    if (c['status'] !== 'ringing') this.last = n; this.draw();
  }
  private events() {
    if (this.dead) return; const w = (this.ws = new WebSocket(this.base.replace(/^http/, 'ws') + '/api/ws'));
    w.onopen = async () => { try { w.send(JSON.stringify({ token: await this.token() })); } catch { w.close(); } };
    w.onmessage = (m) => { const e = JSON.parse(m.data); if (['agent', 'call', 'call_end'].includes(e.type)) this.heard++; if (e.type === 'hello') { this.wsWait = 1000; this.load().catch(() => 0); } else if (e.type === 'desk') this.load().catch(() => 0); else if (e.type === 'agent') this.agent(e.data); else if (e.type === 'call') this.take(e.data); else if (e.type === 'call_end') { if (this.raw?.['id'] === e.data.id) { const c = this.call!; this.take(null); this.emit('ended', { ...c, status: 'ended' }); } this.load().catch(() => 0); } };
    w.onclose = () => { if (!this.dead) this.timers.push(setTimeout(() => this.events(), (this.wsWait = Math.min(this.wsWait * 2, 20000)))); };
  }

  // ── phone ──
  private lock() {
    const hold = () => new Promise<void>((done) => { this.release = done; this.sip(); });
    if (!navigator.locks) { hold(); return; }
    navigator.locks.request('sy.phone', { ifAvailable: true }, async (l) => { if (l && !this.dead) await hold(); else if (!this.dead) { this.phone = 'elsewhere'; this.draw(); navigator.locks.request('sy.phone', async () => { if (!this.dead) await hold(); }); } }).catch(() => 0);
  }
  private async sip() {
    const run = ++this.run; if (this.dead) return; this.phone = 'connecting'; this.draw(); let p: Any;
    try { p = await this.api('POST', '/desk/phone', {}); } catch (e: any) { this.fail(e.code, e.message); if (e.code !== 'no_extension') this.again(run); return; }
    if (p['kind'] !== 'webrtc') { this.phone = 'desk'; this.emit('ready', { extension: p['user'] }); this.draw(); return; }
    const old = this.ua; old?.stop().catch(() => 0);
    const ua = (this.ua = new UserAgent({ uri: UserAgent.makeURI(`sip:${p['user']}@switchyard`)!, authorizationUsername: p['user'], authorizationPassword: p['password'], transportOptions: { server: this.base.replace(/^http/, 'ws') + '/sip-ws', keepAliveInterval: 20 }, sessionDescriptionHandlerFactoryOptions: { iceGatheringTimeout: 600, peerConnectionConfiguration: { iceServers: p['ice'] ?? [] } }, logLevel: 'error', userAgentString: 'Switchyard dialer', delegate: { onInvite: (i) => this.incoming(i), onDisconnect: () => this.again(run) } }));
    try { await ua.start(); const reg = (this.reg = new Registerer(ua, { expires: 120 })); reg.stateChange.addListener((s) => { if (run === this.run && s === RegistererState.Registered && this.phone !== 'ready') { this.phone = 'ready'; this.sipWait = 1000; this.emit('ready', { extension: String(this.desk?.['agent']?.extension ?? '') }); this.draw(); } }); await reg.register({ requestDelegate: { onReject: () => this.again(run) } }); } catch { this.again(run); }
  }
  private again(run: number) { if (run !== this.run || this.dead) return; this.run++; const mine = this.run; this.phone = 'failed'; this.quiet(); this.draw(); this.timers.push(setTimeout(() => mine === this.run && this.sip(), this.sipWait)); this.sipWait = Math.min(this.sipWait * 2, 30000); }
  private incoming(i: Invitation) {
    if (this.session || this.inv) { i.reject({ statusCode: 486 }); return; } this.inv = i;
    i.stateChange.addListener((s) => {
      if (s === 'Established' && this.inv === i) { this.inv = undefined; this.session = i; this.muted = false; this.audio.srcObject = (i.sessionDescriptionHandler as any).remoteMediaStream; this.audio.play().catch(() => addEventListener('click', () => this.audio.play().catch(() => 0), { once: true })); this.draw(); }
      if (s === 'Terminated') { if (this.inv === i) { this.inv = undefined; this.quiet(); } if (this.session === i) { this.session = undefined; this.audio.srcObject = null; } this.draw(); }
    });
    if (i.request.getHeader('X-Auto-Answer')) { this.answer(); return; }
    this.isOpen = true; this.ring(); this.draw();
  }
  private wake() { this.ctx ??= new AudioContext(); this.ctx.resume(); }
  private ring() { const once = () => { if (!this.ctx) return; const t = this.ctx.currentTime; [[587, 0], [740, 0.24], [587, 0.62], [740, 0.86]].forEach(([f, d]) => { const o = this.ctx!.createOscillator(), g = this.ctx!.createGain(); o.frequency.value = f; o.connect(g); g.connect(this.ctx!.destination); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.12, t + d + 0.02); g.gain.linearRampToValueAtTime(0, t + d + 0.22); o.start(t + d); o.stop(t + d + 0.24); }); }; this.quiet(); once(); this.ringer = setInterval(once, 2600); }
  private quiet() { clearInterval(this.ringer); }
  private call_ = (n: string) => this.dial(n.replace(/[^\d+*#]/g, ''));

  // ── window ──
  private mount() {
    const at = typeof this.o.container === 'string' ? document.querySelector(this.o.container) : this.o.container; this.host = document.createElement('switchyard-dialer'); this.root = this.host.attachShadow({ mode: 'open' });
    const css = new CSSStyleSheet(); css.replaceSync(CSS_); this.root.adoptedStyleSheets = [css];
    this.root.innerHTML = '<div class="w" part="dialer"></div>'; const w = this.root.firstElementChild as HTMLElement; w.classList.toggle('float', !at); w.style.colorScheme = this.o.theme === 'light' ? 'light' : this.o.theme === 'dark' ? 'dark' : 'light dark'; if (this.o.accent && CSS.supports('color', this.o.accent)) w.style.setProperty('--ac', this.o.accent);
    w.addEventListener('click', (e) => { const b = (e.target as Element).closest('[data-a]') as HTMLElement | null; if (b && !(b as HTMLButtonElement).disabled) this.click(b.dataset['a']!, b.dataset['v'] ?? ''); });
    w.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.name === 'num') { this.typed = t.value; if (this.view === 'transfer') this.draw(); } if (t.name === 'note') this.note = t.value; });
    w.addEventListener('change', (e) => { const t = e.target as HTMLSelectElement; if (t.name === 'state') { const [s, r] = t.value.split('|'); this.setState(s as any, r).catch(() => 0); } });
    w.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLInputElement).name === 'num' && this.view === 'home') this.click('dial', ''); });
    (at ?? document.body).append(this.host); this.draw();
  }
  private async click(a: string, v: string) {
    this.wake(); const ok = (p: Promise<any>) => p.then(() => true, () => false);
    switch (a) {
      case 'toggle': this.show(!this.isOpen); break; case 'dial': if (this.typed.trim() && (await ok(this.call_(this.typed)))) { this.typed = ''; this.draw(); } break;
      case 'answer': this.answer(); break; case 'decline': this.decline(); break; case 'end': this.hangup(); break; case 'mute': this.mute(); break; case 'hold': ok(this.raw?.['status'] === 'held' ? this.resume() : this.hold()); break; case 'park': ok(this.park()); break;
      case 'keys': this.view = this.view === 'keys' ? 'home' : 'keys'; this.draw(); break; case 'key': if (this.session) this.key(v); else { this.typed += v; this.draw(); } break;
      case 'transfer': this.view = 'transfer'; this.typed = ''; this.draw(); this.dir = (await this.directory().catch(() => null)) ?? this.dir; this.draw(); break; case 'home': this.view = 'home'; this.typed = ''; this.draw(); break;
      case 'send': case 'first': { const [t, id] = v.split(':'); if (await ok(this.transfer(t === 'n' ? id : t === 'u' ? { user: +id } : { queue: +id }, a === 'first'))) { this.view = 'home'; this.typed = ''; this.draw(); } break; }
      case 'rec-off': ok(this.pauseRecording()); break; case 'rec-on': ok(this.resumeRecording()); break; case 'done': ok(this.handOver()); break; case 'join': ok(this.joinAll()); break; case 'cancel': ok(this.backToCaller()); break;
      case 'outcome': this.outcome = this.outcome === +v ? 0 : +v; this.draw(); break; case 'save': if (this.last && (await ok(this.save(this.last.id, { outcomeId: this.outcome || undefined, notes: this.note })))) { this.last = null; this.wrapping = false; this.outcome = 0; this.note = ''; this.draw(); } break;
    }
  }
  private rec(c: Call) {
    const r = this.desk?.['recording']; if (!c.recording || !c.connectedAt || c.consult === 'guest' || !r?.['pause']) return '';
    return c.recordingPausedAt ? `<div class="n rp"><b>The recording is paused.</b> It goes on by itself in <span data-left>${left(c)}</span>.<div class="rw"><button data-a="rec-on" class="s">Go on recording</button><button data-a="rec-off" class="s">More time</button></div></div>` : '<button data-a="rec-off" class="s wd">Pause the recording for card details</button>';
  }
  private tick() { const l = this.root?.querySelector('[data-left]'); if (l && this.call?.recordingPausedAt) l.textContent = left(this.call); const t = this.root?.querySelector('time'); if (t && this.call) t.textContent = clock(this.call.connectedAt ?? this.call.startedAt); }
  private draw() {
    const w = this.root?.firstElementChild as HTMLElement | undefined; if (!w) return;
    const had = this.root!.activeElement as HTMLInputElement | null, name = had?.name, btn = had?.dataset?.['a'], val = had?.dataset?.['v'], pos = name === 'num' || name === 'note' ? had!.selectionStart : null;
    const st = STATES[this.state] ?? ['', 'away'], c = this.call, ringing = !!this.inv, b = (a: string, label: string, i: string, on = false, off = false) => `<button data-a="${a}" class="t${on ? ' on' : ''}"${off ? ' disabled' : ''}>${icon(i)}<span>${label}</span></button>`;
    let body = '';
    if (this.phone === 'elsewhere') body += '<p class="n">Your phone is open in another tab or window. It moves here when you close that one.</p>'; else if (this.phone === 'failed') body += '<p class="n bad">The phone is not connected. Trying again.</p>';
    if (this.problem) body += `<p class="n bad" role="alert">${esc(this.problem)}</p>`;
    if (c && this.view !== 'transfer') {
      const held = c.status === 'held', talk = !!this.session || this.phone === 'desk';
      body += `<div class="c${ringing ? ' rg' : ''}"><div class="who"><div><b>${esc(c.name || c.number)}</b><small>${esc(c.number)}${c.queue ? ', ' + esc(c.queue) : ''}${c.orderNumber ? ', order ' + esc(c.orderNumber) : ''}</small></div><div class="tm"><time>${clock(c.connectedAt ?? c.startedAt)}</time><small>${ringing ? 'Ringing' : held ? 'On hold' : c.connectedAt ? 'Talking' : 'Calling'}</small></div></div>`;
      if (ringing) body += `<div class="two"><button data-a="answer" class="b go">${icon('phone')}Answer</button><button data-a="decline" class="b no">${icon('end')}Decline</button></div>`;
      else {
        if (c.consult && c.consult !== 'guest') body += `<div class="n"><b>${esc(c.consultTo)}</b> ${c.consult === 'talking' ? 'is on the line. The caller waits.' : 'is ringing.'}<div class="rw"><button data-a="done" class="s"${c.consult === 'talking' ? '' : ' disabled'}>Hand over</button><button data-a="join" class="s"${c.consult === 'talking' ? '' : ' disabled'}>Join all</button><button data-a="cancel" class="s">Back</button></div></div>`;
        body += `<div class="ts">${b('mute', this.muted ? 'Unmute' : 'Mute', 'mic', this.muted, !this.session)}${b('hold', held ? 'Resume' : 'Hold', held ? 'play' : 'hold', held, !talk || !c.connectedAt || !!c.consult)}${b('keys', 'Keypad', 'keys', this.view === 'keys', !this.session)}${b('transfer', 'Transfer', 'move', false, !c.connectedAt || !!c.consult)}${b('park', 'Park', 'park', false, !c.connectedAt || !!c.consult)}</div>${this.view === 'keys' ? KEYS_ : ''}${this.rec(c)}<button data-a="end" class="b no">${icon('end')}Hang up</button>`;
      }
      body += '</div>';
    } else if (this.view === 'transfer' && c) {
      const q = this.typed.toLowerCase(), isNum = /^\+?[\d\s()-]{3,}$/.test(this.typed.trim()), row = (k: string, n: string, s: string, off = false) => `<li><div><b>${esc(n)}</b><small>${esc(s)}</small></div><button class="s" data-a="send" data-v="${esc(k)}"${off ? ' disabled' : ''}>Send</button>${k[0] === 'q' ? '' : `<button class="s ac" data-a="first" data-v="${esc(k)}"${off ? ' disabled' : ''}>Talk first</button>`}</li>`;
      body += `<div class="c"><div class="rw hd"><button data-a="home" class="ic" aria-label="Back">${icon('back')}</button><b>Transfer</b></div><input name="num" placeholder="Name, queue or number" aria-label="Name, queue or number" value="${esc(this.typed)}"><ul>${isNum ? row('n:' + this.typed.replace(/[^\d+]/g, ''), this.typed, 'Phone number') : ''}${this.dir['queues'].filter((x: Any) => x['name'].toLowerCase().includes(q)).map((x: Any) => row('q:' + x['id'], x['name'], `${x['ready']} free, ${x['waiting']} waiting`)).join('')}${this.dir['people'].filter((x: Any) => (x['name'] + x['extension']).toLowerCase().includes(q)).map((x: Any) => row('u:' + x['user_id'], x['name'], `${x['registered'] ? STATES[x['state']]?.[0] ?? '' : 'Phone not connected'}, ${x['extension']}`, !x['registered'] || x['state'] === 'on_call')).join('')}</ul></div>`;
    }
    if (!c && this.last && this.wrapping) body += `<div class="c"><b>How did it go with ${esc(this.last.name || this.last.number)}?</b><div class="os">${(this.desk?.['dispositions'] ?? []).map((d: Any) => `<button data-a="outcome" data-v="${d['id']}" class="s${this.outcome === d['id'] ? ' ac' : ''}" aria-pressed="${this.outcome === d['id']}">${esc(d['name'])}</button>`).join('')}</div><textarea name="note" rows="2" placeholder="Notes" aria-label="Notes">${esc(this.note)}</textarea><button data-a="save" class="b go">Save and finish</button></div>`;
    else if (!c) body += `<div class="c"><div class="dl"><input name="num" inputmode="tel" placeholder="Phone number" aria-label="Phone number" value="${esc(this.typed)}"><button data-a="dial" class="b go" aria-label="Call"${this.phone === 'ready' || this.phone === 'desk' ? '' : ' disabled'}>${icon('phone')}</button></div>${KEYS_}</div>`;
    const opts = [['available|', 'Available'], ...(this.desk?.['breaks'] ?? []).map((x: Any) => ['break|' + x['name'], x['name']]), ['offline|', 'Offline']], cur = this.state === 'break' ? 'break|' + (this.desk?.['agent']?.reason ?? '') : this.state + '|', known = opts.some((x) => x[0] === cur);
    const top = `<div class="h ${st[1]}"><i></i><select name="state" aria-label="Your state">${known ? '' : `<option selected disabled>${st[0]}</option>`}${opts.map((x) => `<option value="${esc(x[0])}"${x[0] === cur ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select>${this.o.container ? '' : `<button data-a="toggle" class="ic" aria-label="Close the dialer">${icon('down')}</button>`}</div>`;
    w.innerHTML = this.isOpen || this.o.container ? `<section aria-label="Phone">${top}${body}</section>` : `<button data-a="toggle" class="fab ${ringing ? 'rg' : st[1]}" aria-label="Open the dialer">${icon('phone')}</button>`;
    if (btn) (w.querySelector(`[data-a=${btn}]${val ? `[data-v="${CSS.escape(val)}"]` : ''}`) as HTMLElement | null)?.focus({ preventScroll: true });
    if (name) { const el = w.querySelector(`[name=${name}]`) as HTMLInputElement | null; el?.focus({ preventScroll: true }); if (pos !== null) try { el?.setSelectionRange(pos, pos); } catch { /* a select */ } }
  }
}
const KEYS_ = `<div class="ks">${'123456789*0#'.split('').map((k) => `<button data-a="key" data-v="${k}">${k}</button>`).join('')}</div>`;
const CSS_ = `:host{all:initial}.wd{width:100%}.rp{border-left:3px solid #b26a00}*{box-sizing:border-box;margin:0;font:inherit;letter-spacing:inherit}.w{--ac:light-dark(#1f4fd1,#7b9cff);--bg:light-dark(#fff,#1b1f26);--sk:light-dark(#ebeff7,#12141a);--ln:light-dark(#d4d9e3,#383e49);--in:light-dark(#191e28,#e9edf6);--i2:light-dark(#515866,#abb1be);--gd:light-dark(#0070ad,#0070ad);--bd:light-dark(#b3302a,#c9453f);font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--in)}.float{position:fixed;right:20px;bottom:20px;z-index:2147483000}section{width:300px;background:var(--bg);border:1px solid var(--ln);border-radius:16px;overflow:hidden}.float section{box-shadow:0 14px 44px rgb(10 18 38 /.24)}button,input,select,textarea{color:inherit}button{border:0;background:none;cursor:pointer}button:disabled{opacity:.42;cursor:default}:focus-visible{outline:2px solid var(--ac);outline-offset:1px}.h{display:flex;align-items:center;gap:8px;height:46px;padding:0 8px 0 14px;font-weight:600;background:var(--sk)}.h i{width:9px;height:9px;border-radius:50%;background:#8e939e}.h select{flex:1;border:0;background:none;height:34px;font-weight:600;cursor:pointer}option{color:#111;background:#fff}.free i{background:#2456e0}.ring i{background:#d98a1c}.busy i{background:#3c74d8}.wrap i{background:#8d55c4}.ic{width:32px;height:32px;display:grid;place-items:center;border-radius:8px}.ic:hover{background:var(--ln)}.c{padding:14px;display:grid;gap:10px}.who{display:flex;justify-content:space-between;gap:10px}.who>div:first-child{min-width:0;overflow-wrap:anywhere}b{font-weight:640}.who b{font-size:16px}small{display:block;font-size:12.500px;color:var(--i2)}.tm{text-align:right}time{font-size:17px;font-weight:640;font-variant-numeric:tabular-nums}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.b{height:42px;border-radius:10px;color:#fff;font-weight:620;display:flex;gap:8px;align-items:center;justify-content:center;background:var(--ac)}.go{background:var(--gd)}.no{background:var(--bd)}.ts{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}.t{display:grid;justify-items:center;gap:3px;padding:8px 0 6px;border-radius:9px;background:var(--sk);font-size:11.500px}.t.on{background:var(--ac);color:light-dark(#fff,#121b2f)}.ks{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.ks button{height:40px;border-radius:9px;background:var(--sk);font-size:17px;font-weight:560}.ks button:hover,.t:not(.on):hover{background:var(--ln)}input,textarea{width:100%;border:1px solid var(--ln);border-radius:9px;background:var(--bg);padding:9px 11px}.dl{display:grid;grid-template-columns:1fr 46px;gap:7px}.dl .b{height:auto}.dl input{font-size:16px}.s{padding:6px 10px;border:1px solid var(--ln);border-radius:8px;font-size:13px;font-weight:560}.s:hover{border-color:var(--ac)}.s.ac{background:var(--ac);color:light-dark(#fff,#121b2f);border-color:var(--ac)}.os,.rw{display:flex;flex-wrap:wrap;gap:6px}.rw{margin-top:8px}.hd{margin:0;align-items:center}.n{margin:10px 14px 0;padding:9px 11px;border-radius:9px;background:var(--sk);font-size:13px}.c .n{margin:0}.n.bad{background:light-dark(#fbe3e0,#46201d)}ul{list-style:none;padding:0;max-height:240px;overflow:auto}li{display:flex;align-items:center;gap:6px;padding:7px 0;border-bottom:1px solid var(--ln)}li div{flex:1;min-width:0}.fab{width:56px;height:56px;border-radius:50%;background:var(--ac);color:#fff;display:grid;place-items:center;box-shadow:0 8px 26px rgb(10 18 38 /.3)}.fab.rg{background:#d98a1c;animation:p 1s infinite}.c.rg{box-shadow:inset 0 0 0 2px #d98a1c;border-radius:0 0 15px 15px}@keyframes p{50%{transform:scale(1.1)}}@media(prefers-reduced-motion:reduce){.fab.rg{animation:none}}@media(max-width:360px){section{width:calc(100vw - 24px)}}`;

export const dialer = (o: Options) => new Dialer(o);
export const version = '1.1.0';
