import { Row } from '../core/util';
import { FNode, Graph } from './canvas';

const PLAIN = /^(content-type|accept|accept-language|user-agent)$/i;
/** Headers without their values, which may be keys. */
export const bareHeads = (l: Row[] | undefined, name: string, value: string): Row[] => (l ?? []).map((h) => (PLAIN.test(h[name] ?? '') ? h : { ...h, [value]: '' }));
const parts = (n: FNode): Row[] => [n.data, n.data['action'] ?? {}];

/** What is on a canvas as a file. refs says which setting points to which list: in the file, names stand for the numbers of this company. */
export function toFile(kind: string, name: string, about: string, g: Graph, refs: Record<string, string>, label: (res: string, id: any) => string, clean: (n: FNode) => void, more: Row = {}) {
  const names: Row = {};
  const nodes = structuredClone(g.nodes).map((n) => { for (const o of parts(n)) for (const [k, res] of Object.entries(refs)) if (o[k]) (names[res] ??= {})[o[k]] = label(res, o[k]); clean(n); return n; });
  return { kind, version: 1, name, description: about, ...more, nodes, edges: g.edges, names };
}
/** Reads such a file. open counts what has no equal name here and has to be chosen again. */
export async function fromFile(kind: string, wrong: string, f: any, refs: Record<string, string>, find: (res: string, name: string) => Promise<any>): Promise<{ name: string; about: string; g: Graph; open: number }> {
  if (f?.kind !== kind || !Array.isArray(f.nodes) || !Array.isArray(f.edges) || f.nodes.length > 300) throw new Error(wrong);
  const known = new Map<string, any>(); let open = 0;
  const nodes: FNode[] = [];
  for (const x of f.nodes) {
    const n: FNode = { id: String(x.id), type: String(x.type), name: String(x.name ?? ''), x: +x.x || 0, y: +x.y || 0, data: x.data && typeof x.data === 'object' ? x.data : {} };
    for (const o of parts(n)) for (const [k, res] of Object.entries(refs)) if (o[k]) {
      const name = String(f.names?.[res]?.[o[k]] ?? ''), key = res + '|' + name;
      if (name && !known.has(key)) known.set(key, await find(res, name).catch(() => null));
      o[k] = name ? known.get(key) ?? undefined : undefined; if (!o[k]) { delete o[k]; open++; }
    }
    nodes.push(n);
  }
  return { name: String(f.name ?? 'From a file').slice(0, 120), about: String(f.description ?? '').slice(0, 500), g: { nodes, edges: f.edges.map((e: any) => ({ from: String(e.from), port: String(e.port), to: String(e.to) })) }, open };
}
export function download(name: string, what: unknown) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(what, null, 1)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
export const fileName = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase();
