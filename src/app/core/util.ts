import { Pipe, PipeTransform, signal } from '@angular/core';

export type Row = Record<string, any>;

/** The current second. Timers on screen read this one clock. */
export const now = signal(Date.now());
setInterval(() => now.set(Date.now()), 1000);

export const zone = signal<string | undefined>(undefined);
const pad = (n: number) => String(n).padStart(2, '0');

export function clock(seconds: number | null | undefined): string {
  const s = Math.max(0, Math.floor(seconds ?? 0));
  const h = Math.floor(s / 3600);
  return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60);
}
export function span(seconds: number | null | undefined): string {
  const s = Math.round(seconds ?? 0);
  if (s < 60) return s + ' s';
  if (s < 3600) return Math.floor(s / 60) + ' min' + (s < 600 && s % 60 ? ' ' + (s % 60) + ' s' : '');
  return Math.floor(s / 3600) + ' h ' + (Math.floor(s / 60) % 60) + ' min';
}
export const since = (t?: string | null) => (t ? (now() - Date.parse(t)) / 1000 : 0);

export function ago(t?: string | null): string {
  if (!t) return '';
  const s = (now() - Date.parse(t)) / 1000;
  const f = (n: number, u: string) => (s < 0 ? 'in ' + n + ' ' + u : n + ' ' + u + ' ago');
  const a = Math.abs(s);
  if (a < 60) return s < -5 ? 'in a moment' : 'just now';
  if (a < 3600) return f(Math.round(a / 60), 'min');
  if (a < 86400) return f(Math.round(a / 3600), 'h');
  if (a < 86400 * 7) return f(Math.round(a / 86400), Math.round(a / 86400) === 1 ? 'day' : 'days');
  return day(t);
}
export function when(t?: string | null): string {
  if (!t) return '';
  return new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: zone() });
}
export function day(t?: string | null): string {
  if (!t) return '';
  const only = /^\d{4}-\d\d-\d\d$/.test(t);
  return new Date(only ? t + 'T12:00:00' : t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric', timeZone: only ? undefined : zone() });
}
/** A moment in the time zone of the company: its day, and the minutes since midnight. */
export function parts(t: string | number | Date): { key: string; min: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone(), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { key: `${p['year']}-${p['month']}-${p['day']}`, min: +p['hour'] * 60 + +p['minute'] };
}
/** The other way round. */
export function moment(key: string, min: number): Date {
  const want = Date.parse(key + 'T00:00:00Z') + min * 60000; let t = want;
  for (let i = 0; i < 2; i++) { const p = parts(t); t += want - (Date.parse(p.key + 'T00:00:00Z') + p.min * 60000); }
  return new Date(t);
}
export const plusDays = (key: string, n: number) => new Date(Date.parse(key + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** For inputs of the kind datetime-local. */
export const toLocal = (t: string) => { const p = parts(t); return p.key + 'T' + pad(Math.floor(p.min / 60)) + ':' + pad(p.min % 60); };
export const fromLocal = (v: string) => moment(v.slice(0, 10), +v.slice(11, 13) * 60 + +v.slice(14, 16)).toISOString();
export const hhmm = (min: number) => pad(Math.floor(min / 60) % 24) + ':' + pad(min % 60);
export function money(n: any, cur = ''): string {
  if (n === null || n === undefined || n === '') return '';
  const v = Number(n), d = v % 1 ? 2 : 0; // prices of a fraction of a cent keep their digits
  return (cur ? cur + ' ' : '') + v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d && Math.abs(v) < 0.1 ? 5 : d });
}
export function short(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return Math.round(n / 1e3) + 'k';
  return money(n);
}
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export const initials = (n?: string | null) => (/^[+\d]/.test(n || '') ? '#' : (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase());
const NAMES: Record<string, string> = { other_caller: 'Another number calls, because this one rests', wanted: 'instead of', 'help.published': 'Help article went online', 'help.feedback': 'A reader misses something in a help article', 'file.added': 'File was added', 'file.ending': 'File runs out soon', 'voicemail.received': 'New message on the voicemail', help: 'Help articles', voicemail_setup: 'Voicemail settings', help_setup: 'Help page settings', record_files: 'Files', hand: 'By hand', 'survey.answered': 'Answered a survey', 'article.published': 'Article went online', 'event.registered': 'Registered for an event', 'event.waiting': 'Went on a waiting list', 'event.cancelled': 'Does not come to an event', 'event.came': 'Was at an event', 'event.missed': 'Did not come to an event', came: 'Was there', 'review.received': 'Wrote a review', 'mention.received': 'Named us on Instagram or Facebook', ours: 'Our own page', itself: 'By itself', mid: 'So-so', good: 'Happy', bad: 'Unhappy', 'site.visit': 'Came to the website', 'site.page': 'Opened a page of the website', 'site.product': 'Looked at a product on the website', 'site.cart_left': 'Left a cart on the website', 'site.order': 'Ordered on the website', 'site.product_left': 'Looked at a product and left', 'product.wanted': 'Wants to know about a product', 'product.back': 'A product is back', 'product.cheaper': 'A product is cheaper', 'coupon.given': 'Got a coupon code', 'coupon.used': 'Used a coupon code', 'contact.level': 'Became hot, warm or cold', 'customer.group': 'Moved to another customer group', loyal: 'Comes back', one_time: 'Bought once', at_risk: 'Good, but late', stock: 'Back in stock', price: 'Lower price', 'site.event': 'Something of your own happened on the website', sms: 'SMS', confirm: 'Confirmation', ENTERQUEUE: 'Started to wait', CONNECT: 'Answered', COMPLETEAGENT: 'Ended by the agent', COMPLETECALLER: 'Ended by the caller', RINGNOANSWER: 'Not answered', ABANDON: 'Gave up', EXITWITHTIMEOUT: 'Waited too long', EXITEMPTY: 'No agent left', WITHDRAW: 'Taken out', PAUSEALL: 'Break', UNPAUSEALL: 'Back from the break', ring_all: 'Everyone at once', longest_idle: 'Whoever waited longest', round_robin: 'In turns', fewest_calls: 'Whoever had the fewest calls', linear: 'Always in the same order', random: 'By chance', weighted: 'By chance, level 1 gets most', skills: 'The most skilled first', let_in: 'Callers wait anyway', nobody_here: 'Nobody signed in: do not let them in', nobody_ready: 'Nobody signed in, or all on a break: do not let them in', music: 'Music', ringing: 'Ringing', nothing: 'Nothing', queue_and_wait: 'The queue and how long they waited', review: 'Waits for a decision', call_note: 'Notes about calls', call_score: 'Scores of calls', resolved: 'Solved', hold: 'On hold', held: 'Took place', visit: 'In person', video: 'Video call', bulk: 'Email to many', personal: 'Personal email', lead: 'New lead', organizations: 'Companies', yes_no: 'Yes or no', choice: 'One from a list', choices: 'Several from a list', long: 'Long text', 'deal.stuck': 'Deal too long in its stage', starttls: 'STARTTLS (usually port 587)', tls: 'TLS (usually port 465)', none: 'None', invite: 'Invitation', reset: 'New password', task: 'Reminder', ai: 'AI agent', 'ai_call.ended': 'AI call ended', person: 'Went to a person', left: 'Hung up', fail: 'AI had a problem', hear: 'Listening', speak: 'Speaking',
  'transport-udp': 'UDP', webchat: 'Website chat', web: 'Website chat', telegram: 'Telegram', own: 'Own channel', send_telegram: 'send on Telegram', send_fax: 'send a fax', send_video: 'send the link of a video meeting', plan_visit: 'plan a visit', start_project: 'start a project', projects: 'projects', project_hours: 'Hours in projects', project_templates: 'project templates', from_project: 'made from a project',  field_visits: 'visits', visits_done: 'Visits made', 'transport-tcp': 'TCP', 'transport-tls': 'Encrypted (TLS)', plain: 'Not encrypted', srtp_maybe: 'Encrypted when the provider can', srtp_only: 'Only encrypted', recording_paused: 'Recording paused for card details', recording_resumed: 'Recording goes on', numbers_not_silenced: 'Card numbers could not be taken out of the recording', register: 'User name and password', as_dialed: 'As people dial them', plus: '+923001234567', digits: '923001234567', double_zero: '00923001234567', national: '03001234567', route: 'Use this carrier', block: 'Refuse the call', allow: 'Allow the call', whatsapp: 'WhatsApp', leadads: 'Lead ads', dnc: 'Do not call', webrtc: 'Browser', sip: 'Desk phone', ip: 'IP address', api: 'API', woocommerce: 'WooCommerce', sla: 'SLA', ivr: 'Left in the menu', no_balance: 'No balance', url: 'URL', no_answer: 'No answer', not_reached: 'Did not reach you', not_allowed: 'Not allowed', temporary: 'Allowed for some days', permanent: 'Always allowed', refused: 'Refused', in: 'Incoming', out: 'Outgoing' };
export const words = (s?: string | null) => (s ? NAMES[s] ?? s[0].toUpperCase() + (/^[a-z_]+\.[a-z_]+$/.test(s) ? s.replace('.', ' ') : s).slice(1).replace(/_/g, ' ') : '');

export const STATE: Record<string, [string, string]> = {
  available: ['Available', 'free'], ringing: ['Ringing', 'ring'], on_call: ['On a call', 'busy'], wrapup: ['Wrap-up', 'wrapup'], break: ['On a break', 'ring'], offline: ['Offline', ''], busy: ['Busy', 'busy'], outbound: ['Outbound', 'busy'],
};
const TONE: Record<string, string> = {
  best: 'accent', good: 'accent', bad: 'bad', loyal: 'accent', at_risk: 'ring',
  disputed: 'ring', happy: 'free', held: 'free', planned: 'busy', missed: 'bad', ai: 'accent', person: 'accent', fail: 'bad', unhappy: 'bad', answered: 'free', confirmed: 'free', won: 'free', customer: 'free', active: 'free', running: 'free', delivered: 'free', accepted: 'free', resolved: 'free', approved: 'free', done: 'free', success: 'free', connected: 'free', read: 'free', temporary: 'accent', permanent: 'accent', replied: 'free', finished: 'accent',
  abandoned: 'bad', cancelled: 'bad', failed: 'bad', lost: 'bad', rejected: 'bad', refused: 'bad', not_allowed: 'bad', not_reached: 'bad', suspended: 'bad', urgent: 'bad', declined: 'bad', dnc: 'bad', failure: 'bad', disabled: 'bad', busy: 'bad',
  returned: 'bad', review: 'ring', right: 'free', wrong: 'bad', expired: 'ring', taken: 'free',
  coming: 'accent', came: 'accent', unpaid: 'ring', hold: 'accent', no_answer: 'ring', asked: 'ring', pending: 'ring', waiting: 'ring', high: 'ring', trial: 'ring', paused: 'ring', scheduled: 'ring', callback: 'ring', queued: 'ring', ringing: 'ring', change_requested: 'ring', contacted: 'ring',
  calling: 'busy', dialing: 'busy', sending: 'busy', sent: 'busy', talking: 'busy', open: 'busy', new: 'busy', agent: 'busy', voicemail: 'wrapup', qualified: 'wrapup', wrapup: 'wrapup',
};
export const tone = (s?: string | null) => TONE[(s || '').toLowerCase()] ?? '';

@Pipe({ name: 'clock' }) export class ClockPipe implements PipeTransform { transform = clock; }
@Pipe({ name: 'span' }) export class SpanPipe implements PipeTransform { transform = span; }
@Pipe({ name: 'ago', pure: false }) export class AgoPipe implements PipeTransform { transform = ago; }
@Pipe({ name: 'when' }) export class WhenPipe implements PipeTransform { transform = when; }
@Pipe({ name: 'day' }) export class DayPipe implements PipeTransform { transform = day; }
@Pipe({ name: 'money' }) export class MoneyPipe implements PipeTransform { transform = money; }
@Pipe({ name: 'words' }) export class WordsPipe implements PipeTransform { transform = words; }
@Pipe({ name: 'tone' }) export class TonePipe implements PipeTransform { transform = tone; }
@Pipe({ name: 'initials' }) export class InitialsPipe implements PipeTransform { transform = initials; }
/** The number of a caller, also when there is none. */
@Pipe({ name: 'nr' })
export class NrPipe implements PipeTransform { transform(v: string | undefined | null) { return !v || v === 'anonymous' ? 'No number' : v; } }

/** The way a call came, when it was not the phone. */
@Pipe({ name: 'via' })
export class ViaPipe implements PipeTransform { transform(v: string | undefined, after = '') { const w = v === 'whatsapp' ? 'WhatsApp' : v === 'web' ? 'Website' : ''; return w && w + after; } }

export const PIPES = [ViaPipe, NrPipe, ClockPipe, SpanPipe, AgoPipe, WhenPipe, DayPipe, MoneyPipe, WordsPipe, TonePipe, InitialsPipe];

/** The page of one record. */
export function wayTo(res: string, id: number): { path: any[]; q?: Row } {
  const page: Row = { contacts: '/contacts', organizations: '/companies', tickets: '/tickets', quotes: '/quotes', papers: '/documents', bills: '/customer-invoices', bill_plans: '/repeating-invoices', calls: '/calls' }, list: Row = { deals: '/deals', orders: '/orders', chat_orders: '/chat-orders', conversations: '/inbox' };
  return res.startsWith('x_') ? { path: ['/records', res, id] } : page[res] ? { path: [page[res], id] } : list[res] ? { path: [list[res]], q: { open: id } } : { path: [({ tasks: '/tasks', meetings: '/calendar' } as Row)[res] ?? '/home'] };
}

/** Which desk this page belongs to: the platform for all companies, or a reseller for its own. */
export const side = () => (location.pathname.startsWith('/partner') ? '/partner' : '/platform');
