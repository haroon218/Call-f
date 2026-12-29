import { effect, inject, Injectable, signal } from '@angular/core';
import { Api, ApiError } from './api';

/** Notices, questions, and one place that turns errors into words. */
@Injectable({ providedIn: 'root' })
export class Ui {
  chat = 0; // the conversation on the screen: no notice is shown for it, the page says it already
  room = 0; // the same for a room of the team chat
  toasts = signal<{ id: number; text: string; kind: string; link?: any[]; back?: number[] }[]>([]);
  ask = signal<{ title: string; text: string; yes: string; bad: boolean; done: (v: boolean) => void } | null>(null);
  private n = 0; private api = inject(Api);
  constructor() { effect(() => { const b = this.api.binned(); if (b.length) this.gone(b); }); }
  /** Says that something is in the recycle bin, with a button that takes it back. */
  private gone(back: number[]) {
    const id = ++this.n; this.toasts.update((t) => [...t.filter((x) => !x.back && !/deleted\.$/i.test(x.text)).slice(-3), { id, text: back.length === 1 ? 'Deleted.' : back.length + ' deleted.', kind: 'good', back }]);
    setTimeout(() => this.drop(id), 12000);
  }
  async undo(t: { id: number; back?: number[] }) {
    this.drop(t.id); const r = await this.run(this.api.post('/bin/restore', { ids: t.back }));
    if (r) this.say(r.failed ? `${r.done} are back, ${r.failed} not: ${r.why}` : r.done === 1 ? 'It is back.' : r.done + ' are back.', r.failed ? 'error' : 'good');
  }
  say(text: string, kind = 'good', link?: any[]) {
    if (kind === 'good' && /deleted\.$/i.test(text) && this.toasts().some((x) => x.back)) return; // it stands there already, with the way back
    const id = ++this.n;
    this.toasts.update((t) => [...t.filter((x) => x.text !== text).slice(-3), { id, text, kind, link }]);
    setTimeout(() => this.drop(id), kind === 'error' ? 9000 : 5000);
  }
  drop(id: number) { this.toasts.update((t) => t.filter((x) => x.id !== id)); }
  err = (e: any) => { if (!(e instanceof ApiError)) console.error(e); this.say(e?.message || 'Something went wrong.', 'error'); };
  confirm(title: string, text: string, yes: string, bad = true): Promise<boolean> {
    return new Promise((done) => this.ask.set({ title, text, yes, bad, done: (v) => { this.ask.set(null); done(v); } }));
  }
  /** Runs an action. Shows the error, or the text when it worked. */
  async run<T>(p: Promise<T>, ok = ''): Promise<T | undefined> {
    try { const v = await p; if (ok) this.say(ok); return v; } catch (e) { this.err(e); return undefined; }
  }
  async copy(t: string) { await navigator.clipboard?.writeText(t).then(() => this.say('Copied.'), () => this.say('Copying is blocked. Select the text instead.', 'error')); }
}
