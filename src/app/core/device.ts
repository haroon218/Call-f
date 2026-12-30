import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from './api';
import { Desk } from './desk';
import { Phone } from './phone';

let offer: any; // the browser offers to install the app early, often before the page is there
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; dispatchEvent(new Event('sy-offer')); });

const raw = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** This browser as an app: installing it, notices while it is closed, and what somebody tapped on in a notice. */
@Injectable({ providedIn: 'root' })
export class Device {
  private api = inject(Api); private phone = inject(Phone); private router = inject(Router); private desk = inject(Desk);
  installed = signal(matchMedia('(display-mode: standalone)').matches || !!(navigator as any).standalone);
  offered = signal(!!offer);
  apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  able = signal('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  allowed = signal('Notification' in window ? Notification.permission : 'denied');
  /** The address of this browser at its maker, while notices are on. */
  here = signal('');
  unread = signal(0);
  private who = computed(() => { const m = this.api.me(); return m && !m['client'] && !m['must_change_password'] && !m['must_two_step'] ? m['id'] : 0; });

  constructor() {
    addEventListener('sy-offer', () => this.offered.set(true));
    addEventListener('appinstalled', () => { this.offered.set(false); offer = undefined; });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => this.able.set(false));
      navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.answer) this.phone.take(e.data.answer); else if (e.data?.path) this.router.navigateByUrl(e.data.path); });
    }
    effect(() => { const n = this.unread(); (n ? (navigator as any).setAppBadge?.(n) : (navigator as any).clearAppBadge?.())?.catch(() => 0); });
    effect(() => { if (this.who()) this.again(); });
    const q = new URLSearchParams(location.search), id = Number(q.get('answer')), n = q.get('dial');
    if (id) this.phone.take(id);
    if (n) this.dial(n);
  }
  /** A number that was tapped on another page or in another program. It is shown before it is called. */
  private dial(n: string) { const t = decodeURIComponent(n.replace(/^(web\+)?tel:/, '')).replace(/[^\d+*#]/g, ''); if (t) this.desk.typed.set(t); }

  /** The person signed in again: the same browser belongs to this sign-in now. Nobody is asked for anything. */
  private async again() {
    if (!this.able() || Notification.permission !== 'granted') { localStorage.removeItem('sy.device'); return; }
    const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription().catch(() => null);
    if (s && localStorage.getItem('sy.device')) await this.tell(s, true).catch(() => 0);
  }
  private async tell(s: PushSubscription, again = false) {
    if (!(await this.api.post('/app/devices', { ...s.toJSON(), installed: this.installed(), again })).id) return this.off(); // removed from another device
    localStorage.setItem('sy.device', '1'); this.here.set(s.endpoint);
  }
  async on(key: string) {
    if ((await Notification.requestPermission()) !== 'granted') { this.allowed.set(Notification.permission); throw new Error('The browser blocks notices for this page. Allow them next to its address, then try again.'); }
    this.allowed.set('granted');
    const m = (await navigator.serviceWorker.ready).pushManager; let s = await m.getSubscription();
    if (s && btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey ?? new ArrayBuffer(0)))) !== btoa(String.fromCharCode(...raw(key)))) { await s.unsubscribe(); s = null; }
    s ??= await m.subscribe({ userVisibleOnly: true, applicationServerKey: raw(key) }).catch(() => { throw new Error('This browser could not reach the service of its maker. Try again, or use another browser.'); });
    await this.tell(s);
  }
  async off() { localStorage.removeItem('sy.device'); this.here.set(''); await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe().catch(() => 0); }
  async install() { const o = offer; if (!o) return; offer = undefined; this.offered.set(false); o.prompt(); if ((await o.userChoice).outcome !== 'accepted') { offer = o; } }
  count() { if (this.who()) this.api.get('/notices/count').then((r) => this.unread.set(r.unread), () => 0); }
}
