import { Api } from '../core/api';
import { Ui } from '../core/ui';

/** Where this browser remembers that it takes test notifications. */
export const HERE = 'sy_here';
/** Opens the window that makes this browser a place for tests. Must run in a click, so the window opens first. */
export async function askHere(api: Api, ui: Ui): Promise<string> {
  const w = window.open('', 'sy_push', 'width=460,height=560'); if (!w) { ui.say('Your browser blocked the window. Allow it for this page.', 'error'); return ''; }
  let url = ''; try { url = (await api.get('/push/here')).url; } catch (e) { w.close(); ui.err(e); return ''; }
  const origin = new URL(url, location.href).origin;
  return new Promise((ok) => {
    const end = (c: string) => { removeEventListener('message', hear); clearInterval(t); ok(c); }, hear = (e: MessageEvent) => { if (e.origin !== origin || e.data?.sy !== 'push') return; if (e.data.code) localStorage.setItem(HERE, e.data.code); end(e.data.code ?? ''); };
    addEventListener('message', hear); const t = setInterval(() => w.closed && setTimeout(() => end(''), 400), 700); w.location.href = url + '&o=' + encodeURIComponent(location.origin);
  });
}
