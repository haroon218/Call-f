import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Row } from './util';

/** The name and the look of the panel. The platform sets it; a company with its own brand sees that one after the sign-in, or at its own address. */
const USUAL: Row = { name: 'Switchyard', logo: '', icon: '', title: '', words: '', accent: null, signup: false, reset: false, help: '' };
export const site = signal<Row>(USUAL);
const mine = signal<Row | null>(null);
export const brand = computed<Row>(() => ({ ...site(), ...(mine() ?? {}) }));

function dress() {
  const b = brand(), st = document.documentElement.style, a = b['accent'];
  const v: Record<string, string> = a ? { '--accent': `light-dark(${a.light}, ${a.dark})`, '--accent-ink': 'light-dark(#ffffff, #10131c)', '--accent-soft': `light-dark(${a.soft_light}, ${a.soft_dark})`, '--rail': `light-dark(${a.rail}, color-mix(in oklab, ${a.rail}, #000 35%))`, '--rail-on': a.rail_on } : {};
  for (const k of ['--accent', '--accent-ink', '--accent-soft', '--rail', '--rail-on']) if (v[k]) st.setProperty(k, v[k]); else st.removeProperty(k);
  document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')?.setAttribute('href', b['icon'] || '/icons/app-192.png');
  const l = document.querySelector<HTMLLinkElement>('link[rel=icon]'); if (l) { l.href = b['icon'] || 'favicon.svg'; if (b['icon']) l.removeAttribute('type'); else l.type = 'image/svg+xml'; }
}
export async function loadBrand() { try { const r = await fetch('/api/brand'); if (r.ok) site.set({ ...USUAL, ...(await r.json()) }); } catch { /* the usual look */ } dress(); }
export function wear(b: Row | null) { mine.set(b); dress(); }

/** The sign of the brand: its small picture, or a letter, or ours. */
@Component({
  selector: 'sy-mark', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (b()['icon']) { <img [src]="b()['icon']" alt="" [width]="size()" [height]="size()"> } @else if (b()['name'] !== 'Switchyard') { <i [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * .55">{{ b()['name'][0] }}</i> }
    @else { <svg viewBox="0 0 32 32" [attr.width]="size()" [attr.height]="size()" aria-hidden="true">@if (!plain()) { <rect width="32" height="32" rx="7" fill="var(--accent)" /> }<path d="M6 11h7l6 10h7M6 21h5m10-10h5" fill="none" [attr.stroke]="plain() ? '#fff' : 'var(--accent-ink)'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg> }`,
  styles: ':host{display:grid}img{object-fit:contain;border-radius:6px}i{display:grid;place-items:center;border-radius:7px;background:var(--accent);color:var(--accent-ink);font-style:normal;font-weight:700;text-transform:uppercase}',
})
export class Mark { size = input(28); plain = input(false); b = brand; }
