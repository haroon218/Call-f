import { Api } from '../core/api';

/** First rows of a CSV, only to show them. The server reads the file itself. */
export function peek(csv: string, n = 6): string[][] {
  const out: string[][] = [[]]; let cell = '', q = false; const sep = (csv.split('\n')[0].match(/;/g)?.length ?? 0) > (csv.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < csv.length && out.length <= n; i++) {
    const c = csv[i];
    if (q) { if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === sep) { out[out.length - 1].push(cell); cell = ''; } else if (c === '\n') { out[out.length - 1].push(cell.replace(/\r$/, '')); cell = ''; out.push([]); } else cell += c;
  }
  if (cell || out[out.length - 1].length) out[out.length - 1].push(cell);
  return out.filter((r) => r.some((x) => x.trim())).slice(0, n);
}

/** The text of a CSV file, or of one page of an Excel file. */
export async function readTable(api: Api, f: File, page = 0): Promise<{ csv: string; sheets: string[] }> {
  if (f.size > 20e6) throw new Error('This file is larger than 20 MB. Split it first.');
  const start = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  if (start[0] === 0xd0 && start[1] === 0xcf) throw new Error('This is an old Excel file. Open it and save it as .xlsx.');
  if (start[0] === 0x50 && start[1] === 0x4b) { const d = new FormData(); d.set('file', f); return api.post('/sheet?sheet=' + page, d); }
  const b = await f.arrayBuffer(); let text: string;
  if (start[0] === 0xff && start[1] === 0xfe) text = new TextDecoder('utf-16le').decode(b);
  else try { text = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { text = new TextDecoder('windows-1252').decode(b); }
  text = text.replace(/^\uFEFF/, ''); const line = text.split('\n')[0];
  if (line.includes('\t') && !line.includes(',') && !line.includes(';')) text = text.split('\n').map((l) => l.replace(/\r$/, '').split('\t').map((c) => (/[",;]/.test(c) && !c.startsWith('"') ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n');
  return { csv: text, sheets: [] };
}
