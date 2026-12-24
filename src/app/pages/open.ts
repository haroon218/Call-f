import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row, words } from '../core/util';
import { KIT, Table } from '../kit';

type Lang = 'curl' | 'js' | 'python' | 'php';
interface Call { call: string; scope: string; group: string; title: string; about: string; query: [string, string][] | null; body: string; reply: string; }
interface Guide { url: string; calls: Call[]; events: { name: string; about: string; sample: Row }[]; data: { key: string; label: string; about: string; columns: { name: string; personal: boolean }[] }[]; scopes: string[]; }
const nice = (s: string) => { try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; } };
const FILL: Row = { id: '312', contact: '97', ref: 'delivery', set: 'messages', act: 'reply' };

/** Code with a copy button. */
@Component({
  selector: 'sy-code', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<pre tabindex="0">{{ text() }}</pre><button type="button" class="btn small" (click)="ui.copy(text())">Copy</button>`,
  styles: `:host{display:block;position:relative;min-width:0}pre{background:var(--rail);color:#e6ebf5;border-radius:9px;padding:14px 16px;padding-right:76px;font:12.5px/1.65 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin:0;max-height:440px;overflow:auto}.btn{position:absolute;top:8px;right:8px}`,
})
export class Code { ui = inject(Ui); text = input(''); }

/** Every address of the API and every event, with examples to copy. */
@Component({
  selector: 'sy-api-guide', imports: [...KIT, Code, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>API guide</h1><p>For your developers: read and change your data from your own software.</p></div><a class="btn" href="/v1/openapi.json" download="switchyard-openapi.json"><sy-icon name="code" [size]="16" />OpenAPI file</a><a class="btn main" routerLink="/api-keys"><sy-icon name="key" [size]="16" />API keys</a></div>
    @if (g(); as d) { <div class="two"><nav class="panel" aria-label="Topics"><input class="in" type="search" placeholder="Search" aria-label="Search the guide" [value]="q()" (input)="q.set($any($event.target).value)">
        @for (x of groups(); track x.name) { <b>{{ x.name }}</b>@for (i of x.items; track i.key) { <button type="button" [class.on]="at() === i.key" (click)="open(i.key)">@if (i.verb) { <i [class]="i.verb">{{ i.verb }}</i> }<span>{{ i.title }}</span></button> } } @empty { <p class="faint">Nothing found.</p> }</nav>
      <article class="panel pad" #top>
        @if (call(); as c) { <h2>{{ c.title }}</h2>@if (c.about) { <p>{{ c.about }}</p> }<div class="adr"><i [class]="verb(c)">{{ verb(c) }}</i><code>{{ d.url }}{{ path(c) }}</code></div>@if (c.scope) { <p class="muted">The key needs the permission <b>{{ c.scope.replace('|', ' or ') }}</b>.</p> }
          @if (c.query?.length) { <h3>What you can add to the address</h3><div class="grid-table"><table><tbody>@for (p of c.query; track p[0]) { <tr><td><code>{{ p[0] }}</code></td><td>{{ p[1] }}</td></tr> }</tbody></table></div> }
          @if (path(c) === '/v1/data/{set}') { <h3>Lists</h3><div class="grid-table"><table><tbody>@for (s of d.data; track s.key) { <tr><td><code>{{ s.key }}</code></td><td>{{ s.about }}<small>{{ cols(s) }}</small></td></tr> }</tbody></table></div> }
          <div class="row"><h3 class="grow">Request</h3><div class="seg" role="group" aria-label="Language">@for (l of langs; track l[0]) { <button type="button" [class.on]="lang() === l[0]" (click)="lang.set(l[0])">{{ l[1] }}</button> }</div></div><sy-code [text]="code()" /><h3>Answer</h3><sy-code [text]="nice(c.reply)" />
        } @else if (event(); as e) { <h2>{{ e.name }}</h2><p>{{ e.about }}</p><p class="muted">We send this as a POST to the address of your <a routerLink="/webhooks">webhook</a>.</p><sy-code [text]="sent(e)" />
        } @else if (at() === 'shop') { <h2>Connect your own shop</h2><p>For a site that is neither Shopify nor WooCommerce. Your site answers the addresses below, and we ask them. Enter the address and a key of your choice under <a routerLink="/chat-shops">Shops</a>. Every request has the header <code>Authorization: Bearer your key</code>.</p>
          <div class="grid-table"><table><tbody>@for (x of shopCalls; track x[0]) { <tr><td><code>{{ x[0] }}</code></td><td>{{ x[1] }}</td></tr> }</tbody></table></div>
          <h3>Products</h3><p>Needed are <code>id</code>, <code>name</code> and <code>price</code>. Leave <code>stock</code> out when you do not count it. We send <code>next</code> back as <code>cursor</code>; leave it out on the last page.</p><sy-code [text]="shopList" />
          <h3>What we send for an order</h3><sy-code [text]="shopOrder" /><h3>What you answer</h3><sy-code [text]="shopMade" /><p>The status is <code>new</code>, <code>accepted</code>, <code>sent</code>, <code>done</code> or <code>cancelled</code>. The customer gets the message that is written for it.</p>
          <h3>Never make an order twice</h3><p>When the line breaks, we ask again with the same <code>reference</code>. Answer with the order that you already made.</p>
          <h3>When you cannot take an order</h3><p>Answer 400 with a message, and the team sees your sentence. After an error of your server (500 and up) or no answer, we try again for several hours.</p><sy-code [text]="shopNo" />
        } @else { <h2>How it works</h2><p>Make an <a routerLink="/api-keys">API key</a> with only the permissions that you need, and send it with every request. Keep it on your server: whoever has the key can use it.</p><sy-code [text]="hello(d.url)" />
          <h3>Answers and problems</h3><p>Everything is JSON. When something is wrong you get a code and a sentence that says what to do:</p><sy-code [text]="wrong" /><div class="grid-table"><table><tbody>@for (x of codes; track x[0]) { <tr><td><code>{{ x[0] }}</code></td><td>{{ x[1] }}</td></tr> }</tbody></table></div>
          <h3>Send nothing twice</h3><p>If the line breaks, you do not know whether your request arrived. Give each POST its own <code>Idempotency-Key</code>, and send the same one when you try again. Within two days you get the first answer once more, and the customer gets one message.</p>
          <h3>Speed</h3><p>One key can make 600 requests a minute. After that the answer is 429: wait as many seconds as <code>Retry-After</code> says.</p>
          <h3>Long lists</h3><p>An answer has <code>next</code> when there is more. Send it back as the address part that the page names, until <code>next</code> is null.</p>
          <h3>Check that an event is ours</h3><p>Each event has the header <code>X-Switchyard-Signature: t=time,v1=signature</code>. Refuse what does not match or is older than five minutes.</p><sy-code [text]="verify" /> }
      </article></div> } @else { <div class="skeleton" style="height:420px"></div> }</div>`,
  styles: `.two{display:grid;grid-template-columns:290px minmax(0,1fr);gap:16px;align-items:start}nav{padding:12px;display:grid;gap:2px;position:sticky;top:12px;max-height:calc(100dvh - 110px);overflow:auto}nav b{font-size:12px;color:var(--ink-2);margin:12px 8px 4px}nav button{display:flex;gap:8px;align-items:center;text-align:left;border:0;background:none;color:var(--ink);padding:6px 8px;border-radius:7px;font:inherit;font-size:13.5px;cursor:pointer;min-width:0}nav button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}nav button:hover{background:var(--sunk)}nav button.on{background:var(--accent-soft);color:var(--accent);font-weight:600}
    i{font:600 10px/1 ui-monospace,Menlo,Consolas,monospace;padding:4px 5px;border-radius:5px;background:var(--sunk);color:var(--ink-2);min-width:44px;text-align:center}article{display:grid;gap:12px;align-content:start;min-width:0}article>p{max-width:72ch}article h3{font-size:15px;margin-top:8px}.adr{display:flex;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:9px;min-width:0}.adr code{overflow-wrap:anywhere}td:first-child{white-space:nowrap;width:1%}td{vertical-align:top;white-space:normal}small{display:block;color:var(--ink-2);margin-top:3px}
    @media(max-width:900px){.two{grid-template-columns:minmax(0,1fr)}nav{position:static;max-height:260px}}`,
})
export class ApiGuide {
  private api = inject(Api); ui = inject(Ui); g = signal<Guide | null>(null); q = signal(''); at = signal(''); lang = signal<Lang>('curl'); nice = nice;
  langs: [Lang, string][] = [['curl', 'cURL'], ['js', 'JavaScript'], ['python', 'Python'], ['php', 'PHP']];
  wrong = nice('{"error":{"code":"window","message":"The customer last wrote more than 24 hours ago. Send an approved WhatsApp template instead."}}');
  codes: [string, string][] = [['400', 'Something in the request is wrong. “field” says what.'], ['401', 'The key is missing, wrong or revoked.'], ['403', 'The key does not have this permission, or your plan does not have this module.'], ['404', 'This does not exist.'], ['409', 'Not possible now, for example a free text after 24 hours.'], ['429', 'Too many requests.'], ['502', 'Meta did not accept it. The text is what Meta says.']];
  verify = `// Node, with the body exactly as it arrived\nconst [t, v1] = header.split(',').map((x) => x.split('=')[1]);\nconst mine = crypto.createHmac('sha256', secret).update(t + '.' + rawBody).digest('hex');\nconst ok = v1.length === mine.length && crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(mine))\n  && Date.now() / 1000 - t < 300;`;
  shopCalls = [['GET /products?limit=100&cursor=…', 'All products, page by page.'], ['GET /products/{id}', 'One product, now. We ask before the AI names a price and before an order. 404 when it is gone.'], ['POST /orders', 'Makes an order.'], ['GET /orders/{id}', 'How the order is getting on.'], ['POST /orders/{id}/cancel', 'Cancels it. Answer 409 when it is too late.']];
  shopList = nice('{"products":[{"id":"101","name":"Cotton shirt","description":"Soft summer shirt","category":"Shirts","price":2500,"old_price":3000,"currency":"PKR","stock":12,"url":"https://shop.example.com/p/101","image":"https://shop.example.com/i/101.jpg","sku":"SH","variants":[{"id":"1011","name":"M / Blue","sku":"SH-M-B","price":2500,"stock":4}]}],"next":"page2"}');
  shopOrder = nice('{"reference":"C1042","customer":{"name":"Rabia Khan","phone":"+923005551000","email":""},"address":{"street":"5 Mall Road","city":"Lahore"},"items":[{"product_id":"101","variant_id":"1011","sku":"SH-M-B","name":"Cotton shirt (M / Blue)","quantity":2,"price":2500}],"delivery":100,"total":5100,"currency":"PKR","payment":"Cash on delivery","note":""}');
  shopMade = nice('{"id":"88","number":"1088","status":"new","url":"https://shop.example.com/admin/orders/88","tracking":"","tracking_url":""}'); shopNo = nice('{"message":"This size is sold out."}');
  constructor() { if (new URLSearchParams(location.search).get('at') === 'shop') this.at.set('shop'); this.api.get('/open/guide').then((r) => this.g.set(r)).catch(this.ui.err); }
  verb = (c: Call) => c.call.split(' ')[0]; path = (c: Call) => c.call.split(' ')[1];
  groups = computed(() => {
    const d = this.g(), q = this.q().trim().toLowerCase(); if (!d) return [];
    const m = new Map<string, { key: string; verb: string; title: string }[]>([['Start', [{ key: '', verb: '', title: 'How it works' }]]]), hit = (s: string) => !q || s.toLowerCase().includes(q);
    if (!hit('how it works key problems signature limits retry')) m.set('Start', []);
    if (this.api.has('chat_shops') && hit('connect your own shop products orders stock')) m.get('Start')!.push({ key: 'shop', verb: '', title: 'Connect your own shop' });
    for (const c of d.calls) if (hit(c.call + c.title + c.about)) m.set(c.group, [...(m.get(c.group) ?? []), { key: c.call, verb: this.verb(c), title: c.title }]);
    const ev = d.events.filter((e) => hit(e.name + e.about)).map((e) => ({ key: 'event ' + e.name, verb: '', title: e.name })); if (ev.length) m.set('What we tell you', ev);
    return [...m].filter((x) => x[1].length).map(([name, items]) => ({ name, items }));
  });
  call = computed(() => this.g()?.calls.find((c) => c.call === this.at())); event = computed(() => this.g()?.events.find((e) => 'event ' + e.name === this.at()));
  open(k: string) { this.at.set(k); if (innerWidth < 900) document.querySelector('sy-api-guide article')?.scrollIntoView({ block: 'start' }); }
  cols = (s: Guide['data'][0]) => s.columns.map((c) => c.name).join(', ');
  hello = (u: string) => `curl ${u}/v1/me \\\n  -H "Authorization: Bearer YOUR_KEY"`;
  sent = (e: Guide['events'][0]) => JSON.stringify({ id: 'evt_1204', event: e.name, created_at: '2026-05-04T09:11:02Z', data: e.sample }, null, 2);
  code = computed(() => {
    const c = this.call(), d = this.g(); if (!c || !d) return '';
    const m = this.verb(c), url = d.url + this.path(c).replace(/\{(\w+)\}/g, (_, k) => FILL[k] ?? '1'), body = c.body ? nice(c.body) : '', file = this.path(c) === '/v1/files', once = m === 'POST' && this.path(c) === '/v1/messages';
    switch (this.lang()) {
      case 'curl': return `curl ${m === 'GET' ? '' : '-X ' + m + ' '}${url} \\\n  -H "Authorization: Bearer YOUR_KEY"` + (file ? ` \\\n  -F "file=@lamp.jpg"` : '') + (once ? ` \\\n  -H "Idempotency-Key: order-1001-shipped"` : '') + (body ? ` \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'` : '');
      case 'js': return file ? `const form = new FormData();\nform.set('file', file);\nconst r = await fetch('${url}', {\n  method: 'POST',\n  headers: { Authorization: 'Bearer ' + process.env.SWITCHYARD_KEY },\n  body: form,\n});\nconsole.log(await r.json());` : `const r = await fetch('${url}', {\n  method: '${m}',\n  headers: {\n    Authorization: 'Bearer ' + process.env.SWITCHYARD_KEY,${once ? `\n    'Idempotency-Key': 'order-1001-shipped',` : ''}${body ? `\n    'Content-Type': 'application/json',` : ''}\n  },${body ? `\n  body: JSON.stringify(${body.replace(/\n/g, '\n  ')}),` : ''}\n});\nif (!r.ok) throw new Error((await r.json()).error.message);\nconsole.log(await r.json());`;
      case 'python': return `import os, requests\n${body ? 'import json\n' : ''}\nr = requests.${m.toLowerCase()}(\n    "${url}",\n    headers={"Authorization": "Bearer " + os.environ["SWITCHYARD_KEY"]${once ? ', "Idempotency-Key": "order-1001-shipped"' : ''}},${file ? '\n    files={"file": open("lamp.jpg", "rb")},' : ''}${body ? `\n    json=json.loads("""${body.replace(/\n/g, '\n    ')}"""),` : ''}\n    timeout=30,\n)\nr.raise_for_status()\nprint(r.json())`;
      default: return `<?php\n$c = curl_init('${url}');\ncurl_setopt_array($c, [\n    CURLOPT_RETURNTRANSFER => true,\n    CURLOPT_CUSTOMREQUEST => '${m}',\n    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . getenv('SWITCHYARD_KEY')${once ? `, 'Idempotency-Key: order-1001-shipped'` : ''}${body ? `, 'Content-Type: application/json'` : ''}],${file ? `\n    CURLOPT_POSTFIELDS => ['file' => new CURLFile('lamp.jpg')],` : ''}${body ? `\n    CURLOPT_POSTFIELDS => <<<'JSON'\n${body}\nJSON,` : ''}\n]);\nprint_r(json_decode(curl_exec($c), true));`;
    }
  });
}

/** The address of one list, how to use it, and what is in it. */
@Component({
  selector: 'sy-feed-address', imports: [...KIT, Code], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sy-drawer [title]="row()['name']" [width]="760" (close)="close.emit()"><div class="stack">@if (a(); as x) { <span class="label">For Google Sheets, Excel and Power BI</span><sy-code [text]="x['csv']" /><span class="label">For software</span><sy-code [text]="x['json']" />
      <p class="note" [class.warn]="row()['personal']">Whoever has the address can read this list{{ row()['personal'] ? ', with names, numbers and texts' : '' }}. If it got into the wrong hands, make a new one: the old one stops at once.</p>
      <h3>Google Sheets</h3><p>Write this into an empty cell. Google reads it again by itself.</p><sy-code [text]="'=IMPORTDATA(&quot;' + x['csv'] + '&quot;)'" /><h3>Excel</h3><p>Data, From Web, paste the first address, Load. Under Query Properties you set how often Excel reads it again.</p><h3>Power BI</h3><p>Get data, Web, paste the first address and choose Anonymous. For automatic updates, set a schedule in the Power BI service. It may ask for a gateway.</p> }
      @if (p(); as t) { <h3>What it gives now</h3>@if (t['rows'].length) { <div class="grid-table"><table><thead><tr>@for (c of t['columns']; track c) { <th>{{ c }}</th> }</tr></thead><tbody>@for (r of t['rows'].slice(0, 8); track $index) { <tr>@for (v of r; track $index) { <td>{{ v }}</td> }</tr> }</tbody></table></div> } @else { <p class="faint">Nothing in these days yet.</p> } }</div>
    <ng-container foot><button class="btn danger" (click)="renew()">Make a new address</button><button class="btn main" (click)="close.emit()">Done</button></ng-container></sy-drawer>`,
  styles: `h3{font-size:14.5px;margin-top:6px}td{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`,
})
export class FeedAddress {
  private api = inject(Api); private ui = inject(Ui); row = input.required<Row>(); close = output<void>(); a = signal<Row | null>(null); p = signal<Row | null>(null);
  ngOnInit() { const u = `/feeds/${this.row()['id']}/`; this.api.get(u + 'address').then((r) => this.a.set(r)).catch(this.ui.err); this.api.get(u + 'preview').then((r) => this.p.set(r)).catch(this.ui.err); }
  async renew() { if (await this.ui.confirm('Make a new address?', 'The old one stops at once. Change it in every sheet that uses it.', 'New address')) { const r = await this.ui.run(this.api.post(`/feeds/${this.row()['id']}/renew`), 'This is the new address.'); if (r) this.a.set(r); } }
}

@Component({
  selector: 'sy-live-data', imports: [...KIT, FeedAddress], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Live data</h1><p>Addresses that Google Sheets, Excel or Power BI read by themselves, always up to date.</p></div></div>
    <sy-table res="data_feeds"><ng-template #actions let-r><button class="btn small" (click)="on.set(r)">Address</button></ng-template></sy-table></div>@if (on(); as r) { <sy-feed-address [row]="r" (close)="on.set(null)" /> }`,
})
export class LiveData { on = signal<Row | null>(null); }

interface Tool { key: string; name: string; group: string; about: string; how: 'key' | 'feed' | 'hook'; scopes?: string[]; steps: string[]; place?: string; code?: (u: string) => string; }
const TOOLS: Tool[] = [
  { key: 'zapier', name: 'Zapier', group: 'Automation tools', about: 'Thousands of apps, without writing code.', how: 'key', scopes: ['messages', 'contacts', 'events', 'data'], steps: ['To start a Zap when something happens here: choose “Webhooks by Zapier” and “Catch Hook”, copy its address, and add it under Webhooks here with the events you want.', 'Press “Send test” at the webhook. Zapier then knows the fields.', 'To do something here from a Zap: choose “Webhooks by Zapier” and “Custom Request”, for example POST to the address below, with the header Authorization: Bearer and your key.'], code: (u) => u + '/v1/messages' },
  { key: 'make', name: 'Make', group: 'Automation tools', about: 'Scenarios with many steps and branches.', how: 'key', scopes: ['messages', 'contacts', 'events', 'data'], steps: ['To start a scenario when something happens here: add the module “Custom webhook”, copy its address, and add it under Webhooks here. Then send a test, so that Make learns the fields.', 'To do something here: add the module “HTTP, Make a request” with the address below and the header Authorization: Bearer and your key.'], code: (u) => u + '/v1/messages' },
  { key: 'n8n', name: 'n8n', group: 'Automation tools', about: 'Automation on your own server.', how: 'key', scopes: ['messages', 'contacts', 'events', 'data'], steps: ['To start a workflow: add a “Webhook” node with the method POST, and add its production address under Webhooks here.', 'To do something here: add an “HTTP Request” node. Choose “Import cURL” and paste an example from the API guide, or this one.'], code: (u) => `curl -X POST ${u}/v1/contacts \\\n  -H "Authorization: Bearer YOUR_KEY" -H "Content-Type: application/json" \\\n  -d '{"name":"Rabia Sheikh","phone":"923005551000"}'` },
  { key: 'sheets', name: 'Google Sheets', group: 'Tables and dashboards', about: 'Ad results, leads or messages in a sheet that updates itself.', how: 'feed', steps: [] },
  { key: 'excel', name: 'Excel', group: 'Tables and dashboards', about: 'A table in your workbook that you can refresh.', how: 'feed', steps: [] },
  { key: 'powerbi', name: 'Power BI', group: 'Tables and dashboards', about: 'Your own dashboards, together with other data.', how: 'feed', steps: [] },
  { key: 'looker', name: 'Looker Studio', group: 'Tables and dashboards', about: 'Reports to share, through a Google sheet.', how: 'feed', steps: [] },
  { key: 'slack', name: 'Slack', group: 'Team chat', about: 'A message in a channel when a lead or an unhappy customer comes in.', how: 'hook', place: 'https://hooks.slack.com/services/…', steps: ['In Slack, open the settings of your app and switch on “Incoming Webhooks”.', 'Add a webhook to the channel, and copy its address.'] },
  { key: 'discord', name: 'Discord', group: 'Team chat', about: 'News in a channel of your server.', how: 'hook', place: 'https://discord.com/api/webhooks/…', steps: ['Open the settings of the channel, Integrations, Webhooks.', 'Make a new webhook and copy its address.'] },
  { key: 'teams', name: 'Microsoft Teams', group: 'Team chat', about: 'News in a channel of your team.', how: 'hook', place: 'https://….logic.azure.com/workflows/…', steps: ['Open the menu of the channel and choose Workflows.', 'Choose the template that posts to a channel when a webhook request is received, and copy the address at the end.'] },
  { key: 'shop', name: 'Your shop or software', group: 'Your own systems', about: 'Send order updates on WhatsApp, and keep customers in step.', how: 'key', scopes: ['messages', 'contacts', 'data', 'events'], steps: ['Make a template for the message, for example “Your order is on its way”, and wait until Meta approves it.', 'Send it from your software when the order changes. The API guide has the code for JavaScript, Python and PHP.'], code: (u) => `curl -X POST ${u}/v1/messages \\\n  -H "Authorization: Bearer YOUR_KEY" -H "Content-Type: application/json" \\\n  -H "Idempotency-Key: order-1001-shipped" \\\n  -d '{"to":"923005551000","template":{"name":"order_shipped","language":"en_US","values":["Rabia","1001"]}}'` },
  { key: 'site', name: 'AI answers on your website', group: 'Your own systems', about: 'The AI agent that answers in your chats, on your help page too.', how: 'key', scopes: ['knowledge'], steps: ['Your server sends the question of the visitor and shows the answer. Never put the key into the page itself.', 'If “handed” has a text in the answer, offer your WhatsApp link.'], code: (u) => `curl -X POST ${u}/v1/ai/answer \\\n  -H "Authorization: Bearer YOUR_KEY" -H "Content-Type: application/json" \\\n  -d '{"messages":[{"me":true,"text":"How long does delivery take?"}]}'` },
  { key: 'docs', name: 'Your help centre', group: 'Your own systems', about: 'New and changed articles go to the knowledge of the AI by themselves.', how: 'key', scopes: ['knowledge'], steps: ['When an article is saved in your system, send it with its own ID. The same ID replaces the old text.'], code: (u) => `curl -X PUT ${u}/v1/knowledge/delivery \\\n  -H "Authorization: Bearer YOUR_KEY" -H "Content-Type: application/json" \\\n  -d '{"title":"Delivery times","text":"Lahore: 1 day.","folder":"Delivery"}'` },
];

/** Ready-made ways to connect other software. One button makes the key, the address or the webhook. */
@Component({
  selector: 'sy-connect', imports: [...KIT, Code, FeedAddress, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Connect other tools</h1><p>Use your data somewhere else, and let other software work for you here.</p></div><a class="btn" routerLink="/api-guide"><sy-icon name="book" [size]="16" />API guide</a></div>
    @for (s of groups(); track s.name) { <h2>{{ s.name }}</h2><div class="cards">@for (t of s.tools; track t.key) { <button type="button" class="panel card" (click)="open(t)"><i [class]="t.how"><sy-icon [name]="t.how === 'key' ? 'plug' : t.how === 'feed' ? 'columns' : 'send'" [size]="19" /></i><span><b>{{ t.name }}</b><small>{{ t.about }}</small></span></button> }</div> }</div>
    @if (feed(); as f) { <sy-feed-address [row]="f" (close)="feed.set(null)" /> }
    @else if (on(); as t) { <sy-drawer [title]="t.name" [width]="600" (close)="on.set(null)"><div class="stack">
      @switch (t.how) {
        @case ('key') { @if (made(); as k) { <span class="label">Your key. It is shown only now.</span><sy-code [text]="k['key']" /> } @else { <div class="make"><p>First make a key for {{ t.name }}. It may: <b>{{ may().join(', ') }}</b>.</p><button class="btn main" [disabled]="busy() || !may().length" (click)="key(t)"><sy-icon name="key" [size]="16" />Make a key</button></div> }
          <ol>@for (x of t.steps; track $index) { <li>{{ x }}</li> }</ol>@if (t.code) { <sy-code [text]="code()" /> }<div class="row"><a class="btn small" routerLink="/webhooks">Webhooks</a><a class="btn small" routerLink="/api-guide">API guide</a></div> }
        @case ('feed') { @if (t.key === 'looker') { <p class="note">Looker Studio cannot read an address by itself. Load the list into a Google sheet first, then choose that sheet as the data source.</p> }<label class="field"><span>List</span><select class="in" [(ngModel)]="set">@for (d of g()?.data; track d.key) { <option [value]="d.key">{{ d.label }}</option> }</select><small class="help">{{ hint() }}</small></label><label class="field"><span>Of the last (days)</span><input class="in" type="number" min="1" max="730" [(ngModel)]="days"></label><label class="row"><input type="checkbox" [(ngModel)]="personal"><span>With names, numbers and texts</span></label><p class="help">Whoever has the address can read the list. Leave this off if numbers are enough.</p> }
        @default { <ol>@for (x of t.steps; track $index) { <li>{{ x }}</li> }</ol><label class="field"><span>Address</span><input class="in" type="url" [placeholder]="t.place" [(ngModel)]="url"></label><span class="label">Tell the channel when</span><div class="evs">@for (e of g()?.events; track e.name) { @if (!loud(e.name)) { <label class="row"><input type="checkbox" [checked]="events().has(e.name)" (change)="flip(e.name)"><span>{{ e.about }}</span></label> } }</div> }
      }</div>
      <ng-container foot>@if (t.how === 'feed') { <button class="btn main" [disabled]="busy()" (click)="feedMake(t)">Make the address</button> } @else if (t.how === 'hook') { <button class="btn main" [disabled]="busy()" (click)="hook(t)">Connect and send a test</button> }</ng-container></sy-drawer> }`,
  styles: `h2{font-size:15px;margin:22px 0 10px}h2:first-of-type{margin-top:4px}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}.card{display:flex;gap:13px;align-items:flex-start;padding:15px 16px;text-align:left;font:inherit;color:inherit;cursor:pointer}.card:hover{border-color:var(--accent)}.card i{width:38px;height:38px;flex:none;border-radius:9px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent)}small{display:block;color:var(--ink-2);margin-top:2px;font-size:13px}.make{display:grid;gap:10px;justify-items:start;padding:14px 16px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}ol{padding-left:20px;display:grid;gap:10px;margin:0;list-style:decimal}.evs{display:grid;gap:8px}`,
})
export class Connect {
  private api = inject(Api); ui = inject(Ui); g = signal<Guide | null>(null); on = signal<Tool | null>(null); made = signal<Row | null>(null); feed = signal<Row | null>(null); busy = signal(false); set = signal(''); days = signal(90); personal = signal(false); url = signal(''); events = signal(new Set<string>());
  constructor() { this.api.get('/open/guide').then((r) => { this.g.set(r); this.set.set(r.data[0]?.key ?? ''); }).catch(this.ui.err); }
  groups = computed(() => { const s = this.g()?.scopes; if (!s) return []; const m = new Map<string, Tool[]>(); for (const t of TOOLS) if (t.how !== 'key' || t.scopes!.length > 1 || s.includes(t.scopes![0])) m.set(t.group, [...(m.get(t.group) ?? []), t]); return [...m].map(([name, tools]) => ({ name, tools })); });
  may = computed(() => (this.on()?.scopes ?? []).filter((x) => this.g()?.scopes.includes(x)));
  code = computed(() => { const t = this.on()?.code?.(this.g()?.url ?? '') ?? ''; return this.made() ? t.replace('YOUR_KEY', this.made()!['key']) : t; });
  hint = computed(() => this.g()?.data.find((d) => d.key === this.set())?.about ?? ''); loud = (e: string) => this.api.schema()?.loud.includes(e);
  open(t: Tool) { this.made.set(null); this.url.set(''); const w = ['lead.received', 'conversation.handed_over', 'chat.order'], all = this.g()?.events.map((e) => e.name) ?? []; this.events.set(new Set(w.filter((e) => all.includes(e)))); if (t.how === 'feed' && this.g()?.data.some((d) => d.key === 'ads')) this.set.set('ads'); this.on.set(t); }
  flip(e: string) { const s = new Set(this.events()); if (!s.delete(e)) s.add(e); this.events.set(s); }
  private async go<T>(p: Promise<T>, text = ''): Promise<T | undefined> { this.busy.set(true); const r = await this.ui.run(p, text); this.busy.set(false); return r as T | undefined; }
  async key(t: Tool) { const r = await this.go(this.api.post('/r/api_keys', { name: t.name, scopes: this.may() }), 'Key made. Copy it now.'); if (r) this.made.set(r); }
  async feedMake(t: Tool) { const label = this.g()?.data.find((d) => d.key === this.set())?.label ?? '', r = await this.go(this.api.post('/r/data_feeds', { name: `${t.name}: ${label}`, data: this.set(), days: this.days(), personal: this.personal() })); if (r) { this.on.set(null); this.feed.set(r); } }
  async hook(t: Tool) { if (!this.events().size) { this.ui.say('Choose at least one event.', 'error'); return; } const ev = [...this.events()], r = await this.go(this.api.post('/r/webhooks', { name: t.name, url: this.url().trim(), events: ev, format: t.key, enabled: true }).then((w) => this.api.post(`/webhooks/${w.id}/test`, { event: ev[0] }).then(() => w)), 'Connected. A test is on its way to the channel.'); if (r) this.on.set(null); }
}
