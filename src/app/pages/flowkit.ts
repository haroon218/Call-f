import { Row, words } from '../core/util';
import { DOES } from '../kit/action';

export interface FNode { id: string; type: string; name: string; x: number; y: number; data: Row; }
export interface FEdge { from: string; port: string; to: string; }
export interface Graph { nodes: FNode[]; edges: FEdge[]; }
export interface Spec { type: string; label: string; group: string; hint: string; ports: string[]; off?: boolean; }

export const W = 224, HEAD = 52, SUM = 24, PORT = 25;
export const LOOK: Record<string, [string, string]> = {
  start: ['in', 'start'], say: ['speaker', 'talk'], menu: ['keypad', 'talk'], listen: ['mic', 'talk'], input: ['hash', 'talk'], code: ['lock', 'talk'], rating: ['chart', 'talk'], language: ['chat', 'talk'], voicemail: ['voicemail', 'talk'],
  queue: ['queue', 'connect'], group: ['users', 'connect'], extension: ['headset', 'connect'], owner: ['user', 'connect'], directory: ['grid', 'connect'], ai: ['aicall', 'connect'], fax: ['printer', 'connect'], dial: ['outgoing', 'connect'], callback: ['callback', 'connect'],
  hours: ['clock', 'decide'], load: ['activity', 'decide'], condition: ['branch', 'decide'], switch: ['flow', 'decide'], split: ['swap', 'decide'], repeat: ['refresh', 'decide'], goto: ['right', 'decide'],
  contact: ['search', 'data'], save_contact: ['edit', 'data'], find_order: ['truck', 'data'], pay: ['card', 'data'], set: ['database', 'data'], http: ['globe', 'data'], crm: ['bolt', 'data'], tag: ['tag', 'data'], ticket: ['ticket', 'data'], whatsapp: ['whatsapp', 'data'], sms: ['chat', 'data'], order: ['bag', 'data'], wait: ['pause', 'end'], hangup: ['hangup', 'end'],
};
const PORTS: Row = { left: 'Hangs up before talking', person: 'Wants a person', done: 'Everything is said', fail: 'The AI cannot', next: 'Then', none: 'No key pressed', ok: 'Done', after: 'After the call', timeout: 'Nobody answered in time', full: 'Queue is full', empty: 'No agent is there', no_answer: 'No answer', open: 'Open', closed: 'Closed', yes: 'Yes', no: 'No', other: 'Anything else', known: 'Known', new: 'New caller', error: 'Failed', free: 'Somebody is free', wait: 'A short wait', nobody: 'Nobody is there', found: 'Found', good: 'Good', bad: 'Bad', wrong: 'Wrong code', again: 'Again' };
/** Names that differ in one kind of step. */
const OWN: Row = { 'input.none': 'Nothing entered', 'code.ok': 'Right code', 'rating.none': 'No rating', 'listen.none': 'Said nothing', 'listen.ok': 'Answered', 'listen.other': 'Something else', 'directory.none': 'No such extension', 'owner.nobody': 'Nobody in charge', 'callback.next': 'Noted', 'find_order.none': 'No order', 'pay.next': 'Link is ready' };
export const OPS: Row = { eq: 'is', ne: 'is not', gt: 'is more than', lt: 'is less than', contains: 'contains', starts: 'starts with', set: 'has a value', empty: 'is empty' };
export const SETS: [string, string][] = [['', 'Store this value'], ['add', 'Add to what is stored'], ['subtract', 'Take away from what is stored'], ['multiply', 'Multiply what is stored by'], ['digits', 'Keep only the digits of'], ['lower', 'Small letters'], ['length', 'Count the characters of'], ['random', 'Random code, this many digits']];
/** The steps that say something with text or a recording. */
export const SPEAKS = ['say', 'menu', 'input', 'voicemail', 'listen', 'code', 'rating', 'directory'];

export function ports(n: FNode, spec?: Spec): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [], d = n.data;
  const say = (p: string) => (n.type === 'split' ? (p === 'a' ? d['percent'] ?? 0 : 100 - (d['percent'] ?? 0)) + '% of calls' : n.type === 'load' && p === 'long' ? `Longer than ${d['minutes'] || 5} minutes` : n.type === 'repeat' && p === 'done' ? `After ${d['tries'] || 3} times` : OWN[n.type + '.' + p] ?? PORTS[p] ?? words(p));
  for (const p of spec?.ports ?? []) {
    if (p !== '*') out.push({ id: p, label: say(p) });
    else if (n.type === 'menu' || n.type === 'listen') {
      for (const o of d['options'] ?? []) out.push({ id: 'key:' + o.key, label: n.type === 'listen' ? o.label || 'Answer' : o.key + (o.label ? '  ' + o.label : '') });
      if (n.type === 'listen') { const x = d['options']?.length ? 'other' : 'ok'; out.push({ id: x, label: say(x) }); }
    } else for (const c of d['cases'] ?? []) out.push({ id: 'is:' + c, label: c || 'Empty' });
  }
  return out;
}
const cond = (c: Row) => `${words(c['var'])} ${OPS[c['op'] || 'eq']} ${['set', 'empty'].includes(c['op']) ? '' : c['value'] ?? ''}`.trim();
export function summary(n: FNode, name: (res: string, id: any) => string): string {
  const d = n.data;
  if (SPEAKS.includes(n.type)) return d['audio_id'] ? 'Plays ' + name('audio_files', d['audio_id']) : d['text'] || '';
  switch (n.type) {
    case 'queue': case 'load': case 'callback': return name('queues', d['queue_id']); case 'extension': return name('extensions', d['extension_id']); case 'ai': return name('phone_agents', d['agent_id']); case 'fax': return name('fax_lines', d['fax_line_id']); case 'group': return name('ring_groups', d['group_id']); case 'dial': return d['number'] || ''; case 'hours': return name('schedules', d['schedule_id']);
    case 'goto': return name('flows', d['flow_id']); case 'whatsapp': return name('wa_templates', d['template_id']); case 'sms': return d['text'] ?? '';
    case 'condition': return d['var'] ? cond(d) + (d['more'] ?? []).filter((c: Row) => c['var']).map((c: Row) => (d['any'] ? ' or ' : ' and ') + cond(c).toLowerCase()).join('') : ''; case 'switch': return d['var'] ? 'By ' + words(d['var']).toLowerCase() : '';
    case 'set': return d['var'] ? `${d['var']} ${({ add: '+', subtract: '−', multiply: '×' } as Row)[d['op']] ?? '='} ${d['op'] === 'random' ? 'random code' : d['value'] ?? ''}` : ''; case 'http': return d['url'] || ''; case 'tag': return d['tag'] || ''; case 'ticket': return d['subject'] || ''; case 'order': return ({ address: 'Takes down a new address', offer_said: 'Makes an offer', offer_taken: 'Adds the offer', offer_declined: 'Offer not taken', link: 'Sends the order page' } as Row)[d['status']] ?? (d['status'] ? words(d['status']) : ''); case 'wait': return (d['seconds'] || 1) + ' seconds'; case 'contact': return d['create'] ? 'Adds new callers' : 'Only looks them up';
    case 'language': return LANGS.find((l) => l[0] === d['lang'])?.[1] ?? ''; case 'owner': return ({ last: 'Who spoke to them last', both: 'In charge, or spoke last' } as Row)[d['who']] ?? 'In charge of this contact'; case 'repeat': return `${d['tries'] || 3} times at most`;
    case 'find_order': return d['number'] ? 'By ' + d['number'] : 'The last order of the caller'; case 'pay': return d['amount'] ? `${d['amount']} ${d['currency'] ?? ''}` : ''; case 'crm': return DOES.find((x) => x[0] === d['action']?.type)?.[1] ?? ''; case 'save_contact': return (d['save'] ?? []).map((x: Row) => words(x['var'].replace(/^own_/, ''))).join(', ');
  }
  return '';
}
export const LANGS: [string, string][] = [['en', 'English'], ['ur', 'Urdu'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['bn', 'Bengali'], ['fa', 'Persian'], ['es', 'Spanish'], ['pt', 'Portuguese'], ['fr', 'French'], ['de', 'German'], ['tr', 'Turkish'], ['id', 'Indonesian']];
export const START: Row = {
  say: { text: '' }, menu: { text: '', tries: 2, timeout: 6, options: [{ key: '1', label: '' }, { key: '2', label: '' }] }, input: { text: '', var: 'number', max_digits: 10, tries: 2, timeout: 8 }, voicemail: { text: 'Please leave a message after the tone.' },
  listen: { text: 'How can we help you?', var: 'answer', tries: 2, timeout: 6, options: [{ key: '1', label: '', say: '' }, { key: '2', label: '', say: '' }] }, code: { text: 'Please enter your PIN.', value: '', tries: 3, timeout: 6 }, rating: { text: 'How happy are you with this call? Press a key from 1 to 5. 5 is very happy.', max_digits: 5, tries: 2, timeout: 6 }, language: { lang: '' }, directory: { text: 'Please enter the extension.', max_digits: 4, tries: 3, timeout: 6 },
  owner: { who: 'both', days: 30 }, load: { minutes: 5 }, callback: { number: '', minutes: 0, body: '' }, repeat: { tries: 3 }, save_contact: { save: [{ var: 'name', path: '' }] }, find_order: { number: '', anyone: false }, pay: { amount: '{{order_total}}', currency: 'PKR', subject: 'Order {{order_number}}', minutes: 1440 }, crm: { action: { type: 'create_task', text: 'Call {{name}} back' } },
  queue: { priority: 0 }, condition: { var: 'stage', op: 'eq', value: '' }, switch: { var: '', cases: ['', ''] }, split: { percent: 50 }, contact: { create: true }, set: { var: '', op: '', value: '' }, http: { method: 'GET', url: '', headers: [], save: [] }, order: { status: 'confirmed' }, wait: { seconds: 2 }, ticket: { subject: 'Call from {{caller}}', body: '' }, whatsapp: { vars: [] },
};

/** What a flow points to in this company, by the name of the setting. */
export const REFS: Record<string, string> = { fax_line_id: 'fax_lines', queue_id: 'queues', extension_id: 'extensions', group_id: 'ring_groups', schedule_id: 'schedules', audio_id: 'audio_files', template_id: 'wa_templates', flow_id: 'flows', agent_id: 'phone_agents', ticket_kind_id: 'ticket_kinds', user_id: 'users', campaign_id: 'campaigns', sequence_id: 'sequences', stage_id: 'stages' };

/** A flow as a file. Names stand for what the flow points to, and secrets stay here. */
export function pack(name: string, about: string, g: Graph, label: (res: string, id: any) => string) {
  const names: Row = {}, plain = /^(content-type|accept|accept-language|user-agent)$/i;
  const nodes = structuredClone(g.nodes).map((n) => {
    for (const o of [n.data, n.data['action'] ?? {}]) for (const [k, res] of Object.entries(REFS)) if (o[k]) (names[res] ??= {})[o[k]] = label(res, o[k]);
    if (n.type === 'http') n.data['headers'] = (n.data['headers'] ?? []).map((h: Row) => (plain.test(h['Name'] ?? '') ? h : { ...h, Value: '' }));
    if (n.type === 'code' && !/\{\{/.test(n.data['value'] ?? '')) n.data['value'] = '';
    return n;
  });
  return { kind: 'call-flow', version: 1, name, description: about, nodes, edges: g.edges, names };
}
/** Reads such a file. What has no equal name here has to be chosen again. */
export async function unpack(f: any, find: (res: string, name: string) => Promise<any>): Promise<{ name: string; about: string; g: Graph; open: number }> {
  if (f?.kind !== 'call-flow' || !Array.isArray(f.nodes) || !Array.isArray(f.edges) || f.nodes.length > 300) throw new Error('This file is not a call flow.');
  const known = new Map<string, any>(); let open = 0;
  const nodes: FNode[] = [];
  for (const x of f.nodes) {
    const n: FNode = { id: String(x.id), type: String(x.type), name: String(x.name ?? ''), x: +x.x || 0, y: +x.y || 0, data: x.data && typeof x.data === 'object' ? x.data : {} };
    for (const o of [n.data, n.data['action'] ?? {}]) for (const [k, res] of Object.entries(REFS)) if (o[k]) {
      const name = String(f.names?.[res]?.[o[k]] ?? ''), key = res + '|' + name;
      if (name && !known.has(key)) known.set(key, await find(res, name).catch(() => null));
      o[k] = name ? known.get(key) ?? undefined : undefined; if (!o[k]) { delete o[k]; open++; }
    }
    nodes.push(n);
  }
  return { name: String(f.name ?? 'Call flow').slice(0, 120), about: String(f.description ?? '').slice(0, 500), g: { nodes, edges: f.edges.map((e: any) => ({ from: String(e.from), port: String(e.port), to: String(e.to) })) }, open };
}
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
