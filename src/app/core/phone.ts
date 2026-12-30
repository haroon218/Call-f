import { Injectable, computed, inject, signal } from '@angular/core';
import type { Invitation, Registerer, UserAgent } from 'sip.js';
import { Api } from './api';
import { Row } from './util';

type Status = 'off' | 'connecting' | 'ready' | 'elsewhere' | 'desk' | 'none' | 'failed';

/** The phone in the browser: SIP over the server's /sip-ws, sound over WebRTC. One tab at a time has it. */
@Injectable({ providedIn: 'root' })
export class Phone {
  private api = inject(Api);
  status = signal<Status>('off');
  ringing = signal<{ from: string; id: number } | null>(null);
  active = signal(false);
  muted = signal(false);
  quality = signal<'' | 'good' | 'weak' | 'poor'>('');
  problem = signal('');
  mics = signal<MediaDeviceInfo[]>([]);
  speakers = signal<MediaDeviceInfo[]>([]);
  mic = signal(localStorage.getItem('sy.mic') || '');
  speaker = signal(localStorage.getItem('sy.speaker') || '');
  volume = signal(Number(localStorage.getItem('sy.ring') ?? 0.5));
  /** The call somebody took on the lock screen: it is answered as soon as it arrives here. */
  private want = { id: 0, till: 0 };
  usable = computed(() => ['ready', 'desk'].includes(this.status()));

  private ua?: UserAgent;
  private reg?: Registerer;
  private inv?: Invitation;
  private session?: Invitation;
  private audio = Object.assign(new Audio(), { autoplay: true });
  private ctx?: AudioContext;
  private ringer: any;
  private stats: any;
  private release?: () => void;
  private wait = 1000;
  private run = 0;

  /** Takes the phone in this tab. steal: take it from another tab. */
  start(steal = false) {
    if (this.release && !steal) return;
    if (this.release) return void this.connect();
    this.status.set('connecting');
    const hold = () => new Promise<void>((done) => { this.release = done; this.connect(); });
    if (!navigator.locks) { hold(); return; }
    navigator.locks.request('sy.phone', steal ? { steal: true } : { ifAvailable: true }, async (l) => { if (l) await hold(); else this.status.set('elsewhere'); })
      .catch(() => { this.release = undefined; this.close(); this.status.set('elsewhere'); }); // another tab took it
  }
  stop() { this.close(); this.release?.(); this.release = undefined; this.status.set('off'); }

  private close() {
    this.run++;
    this.quiet(); this.ringing.set(null); this.ended();
    const ua = this.ua; this.ua = undefined;
    this.reg?.unregister().catch(() => 0).finally(() => ua?.stop().catch(() => 0));
    this.reg = undefined;
  }

  private async connect() {
    this.close();
    const run = this.run;
    this.status.set('connecting');
    let p: Row;
    try { p = await this.api.post('/desk/phone'); } catch (e: any) {
      if (e.code === 'no_extension') { this.status.set('none'); this.problem.set(e.message); } else this.again(run);
      return;
    }
    if (p['kind'] !== 'webrtc') { this.status.set('desk'); return; }
    const sip = await import('sip.js');
    if (run !== this.run) return;
    const ua = (this.ua = new sip.UserAgent({
      uri: sip.UserAgent.makeURI(`sip:${p['user']}@switchyard`)!,
      authorizationUsername: p['user'], authorizationPassword: p['password'],
      transportOptions: { server: location.origin.replace(/^http/, 'ws') + '/sip-ws', keepAliveInterval: 20 },
      sessionDescriptionHandlerFactoryOptions: { iceGatheringTimeout: 600, peerConnectionConfiguration: { iceServers: p['ice'] ?? [] } },
      logLevel: 'error', userAgentString: 'Switchyard web',
      delegate: { onInvite: (i) => this.incoming(i), onDisconnect: () => this.again(run) },
    }));
    try {
      await ua.start();
      const reg = (this.reg = new sip.Registerer(ua, { expires: 120 }));
      reg.stateChange.addListener((s) => { if (run === this.run && s === sip.RegistererState.Registered) { this.status.set('ready'); this.problem.set(''); this.wait = 1000; } });
      await reg.register({ requestDelegate: { onReject: () => this.again(run) } });
    } catch { this.again(run); }
  }
  private again(run: number) {
    if (run !== this.run) return;
    this.run++;
    this.status.set('failed');
    this.quiet(); this.ringing.set(null);
    const mine = this.run;
    setTimeout(() => { if (mine === this.run && this.release) this.connect(); }, this.wait);
    this.wait = Math.min(this.wait * 2, 30000);
  }

  private incoming(i: Invitation) {
    const head = (n: string) => i.request.getHeader(n);
    if (this.session || this.inv) { i.reject({ statusCode: 486 }); return; }
    this.inv = i;
    i.stateChange.addListener((s) => {
      if (s === 'Established' && this.inv === i) { this.inv = undefined; this.session = i; this.live(i); }
      if (s === 'Terminated') {
        if (this.inv === i) { this.inv = undefined; this.quiet(); this.ringing.set(null); }
        if (this.session === i) this.ended();
      }
    });
    // Set by our own server when the agent asked for this call.
    if (head('X-Auto-Answer') || head('X-Monitor')) { this.answer(); return; }
    const from = i.remoteIdentity.displayName || i.remoteIdentity.uri.user || '';
    const id = Number(head('X-Call-Id')) || 0;
    this.ringing.set({ from, id });
    if (id && id === this.want.id && Date.now() < this.want.till) { this.want.id = 0; this.answer(); return; }
    this.ring();
    if (document.hidden && !localStorage.getItem('sy.device') && 'Notification' in window && Notification.permission === 'granted') {
      const n = new Notification('Incoming call', { body: from, tag: 'call' });
      n.onclick = () => { window.focus(); n.close(); };
    }
  }

  take(id: number) { if (this.ringing()?.id === id) { this.answer(); return; } this.want = { id, till: Date.now() + 45000 }; if (this.status() === 'elsewhere') this.start(true); else if (this.status() === 'failed') { this.wait = 1000; this.connect(); } }
  async answer() {
    const i = this.inv;
    if (!i) return;
    this.quiet(); this.ringing.set(null);
    try {
      await i.accept({ sessionDescriptionHandlerOptions: { constraints: { audio: this.mic() ? { deviceId: { ideal: this.mic() } } : true, video: false } } });
      this.problem.set('');
    } catch (e: any) {
      this.problem.set(e?.name === 'NotAllowedError' ? 'The browser blocks the microphone. Allow it in the address bar, then answer again.' : e?.name === 'NotFoundError' ? 'No microphone was found.' : 'The call could not be answered.');
      i.reject({ statusCode: 480 }).catch(() => 0);
    }
  }
  decline() { this.inv?.reject({ statusCode: 486 }).catch(() => 0); }
  hangup() { if (this.inv) this.decline(); else this.session?.bye().catch(() => 0); }

  private live(i: Invitation) {
    this.active.set(true); this.muted.set(false);
    const h = i.sessionDescriptionHandler as any;
    this.audio.srcObject = h.remoteMediaStream;
    this.sink();
    this.audio.play().catch(() => this.problem.set('Click anywhere on the page to hear the call.'));
    addEventListener('click', () => this.audio.play().then(() => this.problem.set(''), () => 0), { once: true });
    this.devices();
    let lost = 0, got = 0;
    this.stats = setInterval(async () => {
      const pc: RTCPeerConnection | undefined = h.peerConnection;
      if (!pc || pc.connectionState === 'closed') return;
      let q: '' | 'good' | 'weak' | 'poor' = '';
      (await pc.getStats()).forEach((r: any) => {
        if (r.type !== 'inbound-rtp' || r.kind !== 'audio') return;
        const l = r.packetsLost - lost, g = r.packetsReceived - got; lost = r.packetsLost; got = r.packetsReceived;
        const share = l / Math.max(1, l + g);
        q = g <= 0 ? '' : share > 0.08 || r.jitter > 0.08 ? 'poor' : share > 0.02 || r.jitter > 0.04 ? 'weak' : 'good';
      });
      this.quality.set(q);
    }, 3000);
  }
  private ended() { clearInterval(this.stats); this.session = undefined; this.active.set(false); this.muted.set(false); this.quality.set(''); this.audio.srcObject = null; }

  private tracks(): MediaStreamTrack[] { const pc: RTCPeerConnection | undefined = (this.session?.sessionDescriptionHandler as any)?.peerConnection; return pc?.getSenders().map((s) => s.track!).filter(Boolean) ?? []; }
  mute(on = !this.muted()) { this.tracks().forEach((t) => (t.enabled = !on)); this.muted.set(on); }
  key(d: string) { (this.session?.sessionDescriptionHandler as any)?.sendDtmf(d, { duration: 120, interToneGap: 60 }); this.beep(d); }

  async devices(ask = false) {
    try {
      if (ask) (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop());
      const l = await navigator.mediaDevices.enumerateDevices();
      this.mics.set(l.filter((d) => d.kind === 'audioinput' && d.deviceId)); this.speakers.set(l.filter((d) => d.kind === 'audiooutput' && d.deviceId));
      this.problem.set('');
    } catch { if (ask) this.problem.set('The browser blocks the microphone. Allow it in the address bar.'); }
  }
  async setMic(id: string) {
    this.mic.set(id); localStorage.setItem('sy.mic', id);
    const s = (this.session?.sessionDescriptionHandler as any)?.peerConnection?.getSenders?.()[0] as RTCRtpSender | undefined;
    if (s) { const t = (await navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id } } : true })).getAudioTracks()[0]; t.enabled = !this.muted(); s.track?.stop(); await s.replaceTrack(t); }
  }
  setSpeaker(id: string) { this.speaker.set(id); localStorage.setItem('sy.speaker', id); this.sink(); }
  setVolume(v: number) { this.volume.set(v); localStorage.setItem('sy.ring', String(v)); }
  private sink() { (this.audio as any).setSinkId?.(this.speaker()).catch(() => 0); }

  /** Call this from a click, so the browser lets us ring later. */
  wake() {
    this.ctx ??= new AudioContext(); this.ctx.resume();
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    this.devices(!this.mics().length);
  }
  private note(f: number[], at: number, len: number, vol: number) {
    if (!this.ctx) return;
    const g = this.ctx.createGain(); g.connect(this.ctx.destination);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.02); g.gain.setValueAtTime(vol, at + len - 0.08); g.gain.linearRampToValueAtTime(0, at + len);
    for (const x of f) { const o = this.ctx.createOscillator(); o.frequency.value = x; o.connect(g); o.start(at); o.stop(at + len); }
  }
  private ring() {
    this.quiet();
    const once = () => { const t = this.ctx?.currentTime ?? 0, v = this.volume() * 0.22; this.note([587, 740], t, 0.22, v); this.note([740, 880], t + 0.24, 0.22, v); this.note([587, 740], t + 0.62, 0.22, v); this.note([740, 880], t + 0.86, 0.3, v); };
    if (this.ctx?.state === 'running' || this.ctx) once();
    this.ringer = setInterval(once, 2600);
  }
  private quiet() { clearInterval(this.ringer); this.ringer = undefined; }
  private beep(d: string) {
    const i = '123456789*0#'.indexOf(d); if (i < 0) return;
    this.note([[697, 770, 852, 941][Math.floor(i / 3)], [1209, 1336, 1477][i % 3]], this.ctx?.currentTime ?? 0, 0.12, 0.06);
  }
}
