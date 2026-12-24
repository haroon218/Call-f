import { Row, words } from '../core/util';

export interface FNode { id: string; type: string; name: string; x: number; y: number; data: Row; }
export interface FEdge { from: string; port: string; to: string; }
export interface Graph { nodes: FNode[]; edges: FEdge[]; }
export interface Spec { type: string; label: string; group: string; hint: string; ports: string[]; }

export const W = 224, HEAD = 52, SUM = 24, PORT = 25;
export const LOOK: Record<string, [string, string]> = {
  start: ['in', 'start'], say: ['speaker', 'talk'], menu: ['keypad', 'talk'], input: ['hash', 'talk'], voicemail: ['mic', 'talk'], queue: ['queue', 'connect'], group: ['users', 'connect'], extension: ['headset', 'connect'], ai: ['aicall', 'connect'], dial: ['outgoing', 'connect'],
  hours: ['clock', 'decide'], condition: ['branch', 'decide'], switch: ['flow', 'decide'], split: ['swap', 'decide'], goto: ['right', 'decide'], contact: ['users', 'data'], set: ['edit', 'data'], http: ['globe', 'data'], tag: ['tag', 'data'], ticket: ['ticket', 'data'], whatsapp: ['whatsapp', 'data'], order: ['bag', 'data'], wait: ['clock', 'end'], hangup: ['hangup', 'end'],
};
const PORTS: Row = { person: 'Wants a person', done: 'Everything is said', fail: 'The AI cannot', next: 'Then', none: 'No key pressed', ok: 'Done', after: 'After the call', timeout: 'Nobody answered in time', full: 'Queue is full', no_answer: 'No answer', open: 'Open', closed: 'Closed', yes: 'Yes', no: 'No', other: 'Anything else', known: 'Known', new: 'New caller', error: 'Failed' };
const OPS: Row = { eq: 'is', ne: 'is not', gt: 'is more than', lt: 'is less than', contains: 'contains', starts: 'starts with', set: 'has a value', empty: 'is empty' };

export function ports(n: FNode, spec?: Spec): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [];
  for (const p of spec?.ports ?? []) {
    if (p !== '*') out.push({ id: p, label: n.type === 'split' ? (p === 'a' ? n.data['percent'] ?? 0 : 100 - (n.data['percent'] ?? 0)) + '% of calls' : n.type === 'input' && p === 'none' ? 'Nothing entered' : PORTS[p] ?? words(p) });
    else if (n.type === 'menu') for (const o of n.data['options'] ?? []) out.push({ id: 'key:' + o.key, label: o.key + (o.label ? '  ' + o.label : '') });
    else for (const c of n.data['cases'] ?? []) out.push({ id: 'is:' + c, label: c || 'Empty' });
  }
  return out;
}
export function summary(n: FNode, name: (res: string, id: any) => string): string {
  const d = n.data;
  switch (n.type) {
    case 'say': case 'menu': case 'voicemail': case 'input': return d['audio_id'] ? 'Plays ' + name('audio_files', d['audio_id']) : d['text'] || '';
    case 'queue': return name('queues', d['queue_id']); case 'extension': return name('extensions', d['extension_id']); case 'ai': return name('phone_agents', d['agent_id']); case 'group': return name('ring_groups', d['group_id']); case 'dial': return d['number'] || ''; case 'hours': return name('schedules', d['schedule_id']);
    case 'goto': return name('flows', d['flow_id']); case 'whatsapp': return name('wa_templates', d['template_id']);
    case 'condition': return d['var'] ? `${words(d['var'])} ${OPS[d['op'] || 'eq']} ${['set', 'empty'].includes(d['op']) ? '' : d['value'] ?? ''}` : ''; case 'switch': return d['var'] ? 'By ' + words(d['var']).toLowerCase() : '';
    case 'set': return d['var'] ? `${d['var']} = ${d['value'] ?? ''}` : ''; case 'http': return d['url'] || ''; case 'tag': return d['tag'] || ''; case 'ticket': return d['subject'] || ''; case 'order': return d['status'] ? words(d['status']) : ''; case 'wait': return (d['seconds'] || 1) + ' seconds'; case 'contact': return d['create'] ? 'Adds new callers' : 'Only looks them up';
  }
  return '';
}
export const START: Row = {
  say: { text: '' }, menu: { text: '', tries: 2, timeout: 6, options: [{ key: '1', label: '' }, { key: '2', label: '' }] }, input: { text: '', var: 'number', max_digits: 10, tries: 2, timeout: 8 }, voicemail: { text: 'Please leave a message after the tone.' },
  queue: { priority: 0 }, condition: { var: 'stage', op: 'eq', value: '' }, switch: { var: '', cases: ['', ''] }, split: { percent: 50 }, contact: { create: true }, set: { var: '', value: '' }, http: { method: 'GET', url: '', headers: [], save: [] }, order: { status: 'confirmed' }, wait: { seconds: 2 }, ticket: { subject: 'Call from {{caller}}', body: '' }, whatsapp: { vars: [] },
};
export const height = (n: FNode, s: Spec | undefined) => HEAD + SUM + ports(n, s).length * PORT + 8;

/** Puts the steps in columns by their distance from the start. */
export function arrange(g: Graph, spec: (t: string) => Spec | undefined): Graph {
  const level = new Map<string, number>(), root = g.nodes.find((n) => n.type === 'start') ?? g.nodes[0];
  const walk = (id: string, l: number, seen: Set<string>) => { if (seen.has(id) || (level.get(id) ?? -1) >= l) return; level.set(id, l); seen.add(id); for (const e of g.edges.filter((x) => x.from === id)) walk(e.to, l + 1, seen); seen.delete(id); };
  if (root) walk(root.id, 0, new Set());
  const last = Math.max(0, ...level.values()); g.nodes.forEach((n) => level.has(n.id) || level.set(n.id, last + 1));
  const cols: FNode[][] = []; g.nodes.forEach((n) => (cols[level.get(n.id)!] ??= []).push(n));
  const order = new Map<string, number>(), at = new Map<string, { x: number; y: number }>();
  cols.forEach((c, i) => {
    if (!c) return;
    const want = (n: FNode) => { const es = g.edges.filter((e) => e.to === n.id && order.has(e.from)); return es.length ? es.reduce((a, e) => a + order.get(e.from)! + ports(g.nodes.find((x) => x.id === e.from)!, spec(g.nodes.find((x) => x.id === e.from)!.type)).findIndex((p) => p.id === e.port) / 10, 0) / es.length : 99; };
    c.sort((a, b) => want(a) - want(b)); c.forEach((n, k) => order.set(n.id, k));
    const total = c.reduce((a, n) => a + height(n, spec(n.type)) + 34, -34); let y = 300 - total / 2;
    c.forEach((n) => { at.set(n.id, { x: 60 + i * (W + 84), y: Math.round(y) }); y += height(n, spec(n.type)) + 34; });
  });
  return { nodes: g.nodes.map((n) => ({ ...n, ...at.get(n.id)! })), edges: g.edges };
}
