import { Injectable, computed, signal } from '@angular/core';
import { wear } from './brand';
import { Row, zone } from './util';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public field = '') { super(message); }
}
export interface Field { name: string; label: string; kind: string; req?: boolean; enum?: string[]; ref?: string; help?: string; read?: boolean; list?: boolean; default?: any; min?: number; max?: number; once?: boolean; if?: string; own?: string; names?: Record<string, string>; by?: string; helps?: Record<string, string>; colors?: Record<string, string>; group?: string; }
export interface Def { name: string; label: string; one: string; empty: string; edit: string; fields: Field[]; search: string[]; flags?: [string, string][]; no_create?: boolean; no_delete?: boolean; }
/** A field that the company added by itself. */
export interface OwnField { id: number; entity: string; key: string; name: string; kind: string; options: string[]; required: boolean; in_list: boolean; help: string; target?: string; formula?: string; }
const OWN: Record<string, string> = { number: 'num', yes_no: 'bool', choice: 'enum', choices: 'tags', link: 'text', person: 'ref', record: 'ref', sum: 'num' };
export const ownField = (x: OwnField): Field => ({ name: 'custom.' + x.key, label: x.name, kind: OWN[x.kind] ?? x.kind, enum: x.options.length ? x.options : undefined, req: x.required, help: x.help, list: x.in_list, own: x.kind, ref: x.kind === 'person' ? 'users' : x.kind === 'record' ? x.target : undefined, read: x.kind === 'sum' });
export interface MenuItem { key: string; label: string; icon: string; path: string; group: string; part?: string; module?: string; }

/** Session, requests and the schema that lists and forms are made from. */
@Injectable({ providedIn: 'root' })
export class Api {
  token = '';
  me = signal<Row | null>(null);
  schema = signal<{ resources: Record<string, { def: Def; can_edit: boolean; type?: Record<string, any> }>; flow_nodes: any[]; flow_fields: string[]; events: string[]; loud: string[]; bin: string[]; scopes: string[]; actions: string[]; own: OwnField[] } | null>(null);
  /** The super admin works inside this company. */
  acting = signal(Number(sessionStorage.getItem('sy.company')) || 0);
  company = computed<Row | null>(() => this.me()?.['company'] ?? null);
  perms = computed(() => new Set<string>(this.me()?.['perms'] ?? []));
  /** Why the last sign-in could not go on, for the sign-in page. */
  why = '';
  private renewing?: Promise<boolean>;

  /** The last thing that went to the recycle bin, so that it can be taken back at once. */
  binned = signal<number[]>([]);
  /** What a question before a deletion says: can this come back? */
  goes(res: string) { const d = this.me()?.['bin'] ?? 0; return d && (res.startsWith('x_') || this.schema()?.bin.includes(res)) ? `You can bring it back from the recycle bin for ${d === 1 ? 'one day' : d + ' days'}.` : 'This cannot be undone.'; }

  can = (p: string) => !p || p.split('|').some((x) => this.perms().has(x));

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'X-Requested-With': 'switchyard' };
    if (this.token) h['Authorization'] = 'Bearer ' + this.token;
    if (this.acting()) h['X-Company'] = String(this.acting());
    return h;
  }

  private renew(): Promise<boolean> {
    return (this.renewing ??= (async () => {
      try {
        const r = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'X-Requested-With': 'switchyard' } });
        if (!r.ok) { this.why = r.status === 403 ? ((await r.json().catch(() => null))?.error?.code ?? '') : ''; return false; }
        this.token = (await r.json()).access;
        return true;
      } catch { return false; } finally { setTimeout(() => (this.renewing = undefined)); }
    })());
  }

  async raw(method: string, path: string, body?: any, retry = true): Promise<Response> {
    const h = this.headers();
    let b: any = body;
    if (body !== undefined && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
    let r: Response;
    try { r = await fetch('/api' + path, { method, headers: h, body: b }); } catch { throw new ApiError(0, 'offline', 'The server cannot be reached. Check your connection.'); }
    if (r.status === 401 && retry && !path.startsWith('/auth/')) {
      if (await this.renew()) return this.raw(method, path, body, false);
      this.signedOut();
    }
    if (!r.ok) {
      const e = (await r.json().catch(() => null))?.error;
      // The rules of the company changed while somebody was working: the sign-in page explains it.
      if (!path.startsWith('/auth/') && this.me() && (e?.code === 'network' || (e?.code === 'two_step_needed' && !this.me()!['must_two_step']))) location.assign('/login' + (e.code === 'network' ? '?sign=network' : ''));
      // The company ended the visit, or its time is over.
      if (e?.code === 'need_access' && this.acting() && this.me()?.['company']) { const c = this.acting(), to = this.me()!['partner'] ? '/partner' : '/platform'; this.leave(); location.assign(to + '/companies/' + c); }
      throw new ApiError(r.status, e?.code ?? 'error', e?.message ?? 'Something went wrong. Try again.', e?.field ?? '');
    }
    return r;
  }
  async call<T = any>(method: string, path: string, body?: any): Promise<T> {
    const r = await this.raw(method, path, body);
    const t = await r.text(), v = t ? JSON.parse(t) : null;
    if ((method === 'DELETE' || path.includes('/bulk')) && v?.bin?.length) this.binned.set(v.bin);
    return v as T;
  }
  get = <T = any>(p: string) => this.call<T>('GET', p);
  post = <T = any>(p: string, b: any = {}) => this.call<T>('POST', p, b);
  patch = <T = any>(p: string, b: any) => this.call<T>('PATCH', p, b);
  put = <T = any>(p: string, b: any) => this.call<T>('PUT', p, b);
  del = <T = any>(p: string, b?: any) => this.call<T>('DELETE', p, b);
  /** A file that needs the token, as an object URL. Revoke it after use. */
  async bytes(p: string, body?: any): Promise<Blob> { return (await this.raw(body ? 'POST' : 'GET', p, body)).blob(); }
  async blob(p: string, body?: any): Promise<string> { return URL.createObjectURL(await this.bytes(p, body)); }
  async save(p: string, name: string) {
    const u = await this.blob(p);
    Object.assign(document.createElement('a'), { href: u, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
  }

  async load(): Promise<boolean> {
    if (!this.token && !(await this.renew())) return false;
    try { await this.loadMe(); } catch (e) {
      if (!this.acting()) return false;
      this.leave(); // the company was closed meanwhile
      await this.loadMe();
    }
    return true;
  }
  async loadMe() {
    const me = await this.get('/me');
    if (!me.must_change_password && !me.must_two_step) this.schema.set(await this.get('/schema'));
    zone.set(me.company?.timezone || undefined);
    if (me.prefs?.theme) this.theme(me.prefs.theme, false);
    wear(me.brand ?? null);
    this.me.set(me);
  }
  async login(email: string, password: string, code = '') {
    this.leave();
    this.token = (await this.post('/auth/login', { email, password, code })).access;
    await this.loadMe();
  }
  async logout() { await this.post('/auth/logout').catch(() => 0); this.signedOut(); }
  signedOut() { this.token = ''; this.leave(); this.me.set(null); wear(null); }
  leave() { sessionStorage.removeItem('sy.company'); this.acting.set(0); }
  async open(id: number, to = '/home') {
    await this.post(`${location.pathname.startsWith('/partner') ? '/partner' : '/platform'}/companies/${id}/open`);
    sessionStorage.setItem('sy.company', String(id));
    location.assign(to); // a fresh start, so nothing of the last company stays in memory
  }
  theme(t: string, save = true) {
    if (t === 'auto') delete document.documentElement.dataset['theme']; else document.documentElement.dataset['theme'] = t;
    localStorage.setItem('sy.theme', t);
    if (save) { this.me.update((m) => m && { ...m, prefs: { ...m['prefs'], theme: t } }); this.put('/me/prefs', { theme: t }).catch(() => 0); }
  }
  /** The company's own fields of one kind of record, as fields of a form or a list. */
  own = (res: string): Field[] => (this.schema()?.own ?? []).filter((x) => x.entity === res).map(ownField);
  columns = (res: string): Field[] => [...(this.def(res)?.fields ?? []), ...this.own(res)];
  def = (res: string) => this.schema()?.resources[res]?.def;
  /** Is this list open to me? Users can always be looked up. */
  has = (res: string) => res === 'users' || !!this.schema()?.resources[res];
  /** Does the company have this module? "a|b" is one of them, "a+b" is both. */
  mod = (m: string) => m.split('|').some((x) => x.split('+').every((y) => (this.company()?.modules ?? []).includes(y)));
  editable = (res: string) => !!this.schema()?.resources[res]?.can_edit;
}
