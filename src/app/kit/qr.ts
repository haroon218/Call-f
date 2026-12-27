import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import qrcode from 'qrcode-generator';
import { Drawer } from './basic';
import { Icon } from '../core/icons';

/** The link of a page as a code for posters, flyers and tables, to look at and to save. */
@Component({
  selector: 'sy-qr', imports: [Drawer, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="btn small" (click)="open.set(true); $event.stopPropagation()">QR code</button>
    @if (open()) { <sy-drawer [mid]="true" [width]="400" title="QR code" (close)="open.set(false)"><div class="in_"><svg [attr.viewBox]="'0 0 ' + q().n + ' ' + q().n" role="img" [attr.aria-label]="'QR code of ' + url()" shape-rendering="crispEdges"><path [attr.d]="q().d" /></svg><p>Print it on a poster, a flyer or a receipt. A phone that looks at it opens the page.</p><code>{{ url() }}</code></div>
      <ng-container foot><button class="btn main" (click)="png()"><sy-icon name="image" [size]="15" />Save as picture</button><button class="btn" (click)="svg()">Save for printing (SVG)</button></ng-container></sy-drawer> }`,
  styles: ':host{flex:none}.btn{white-space:nowrap}.in_{display:grid;gap:14px;justify-items:center;text-align:center}svg{width:230px;height:230px;padding:14px;background:#fff;border:1px solid var(--line);border-radius:12px;color:#000}path{fill:#000}p{margin:0;color:var(--ink-2)}code{font-size:12px;overflow-wrap:anywhere;color:var(--ink-3)}',
})
export class Qr {
  url = input.required<string>(); name = input('page'); open = signal(false);
  q = computed(() => { const q = qrcode(0, 'M'); q.addData(this.url()); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return { n, d }; });
  private file(u: string, end: string) { const a = document.createElement('a'); a.href = u; a.download = (this.name().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'page') + '.' + end; a.click(); }
  svg() { const { n, d } = this.q(), u = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${n + 8} ${n + 8}" width="1024" height="1024" shape-rendering="crispEdges"><path fill="#fff" d="M-4-4h${n + 8}v${n + 8}h-${n + 8}z"/><path d="${d}"/></svg>`], { type: 'image/svg+xml' })); this.file(u, 'svg'); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  png() { const { n, d } = this.q(), k = Math.ceil(1200 / (n + 8)), c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = c.height = k * (n + 8); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.scale(k, k); x.translate(4, 4); x.fill(new Path2D(d)); this.file(c.toDataURL('image/png'), 'png'); }
}
