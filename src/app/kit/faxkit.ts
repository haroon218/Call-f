import { Row } from '../core/util';

/** The states of a fax: what we call them, and the look of their label. */
export const FAX: Record<string, [string, string]> = { new: ['New', 'accent'], waiting: ['Waiting', ''], later: ['Planned', ''], sending: ['On its way', 'busy'], receiving: ['Coming in', 'busy'], done: ['Done', 'free'], partly: ['Broke off', 'ring'], failed: ['Failed', 'bad'], cancelled: ['Stopped', ''] };
export const faxSays = (x: Row) => { const s = x['state'] ?? x['status']; return s === 'done' ? (x['direction'] === 'in' ? 'Read' : 'Sent') : FAX[s]?.[0] ?? ''; };
export const sheets = (n: number) => (n === 1 ? '1 page' : n + ' pages');
export const pagesOf = (x: Row) => (x['status'] !== 'done' && x['pages_done'] > 0 && x['pages_done'] < x['pages'] ? `${x['pages_done']} of ${sheets(x['pages'])}` : sheets(x['pages'] ?? 0));
export const numberOf = (v: string) => (v ? '+' + v : 'Hidden number');
