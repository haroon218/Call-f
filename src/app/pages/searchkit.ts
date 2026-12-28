import { ChangeDetectionStrategy, Component, Injectable, computed, inject, input, model, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES, Row, day, money } from '../core/util';
import { signedFrom } from './netsales';

const A3 = 'afgAF alaAX albAL dzaDZ asmAS andAD agoAO argAR armAM ausAU autAT azeAZ bhsBS bhrBH bgdBD brbBB blrBY belBE blzBZ benBJ btnBT bolBO bihBA bwaBW braBR brnBN bgrBG bfaBF bdiBI khmKH cmrCM canCA cpvCV cafCF tcdTD chlCL chnCN colCO comKM cogCG codCD criCR civCI hrvHR cubCU cypCY czeCZ dnkDK djiDJ dmaDM domDO ecuEC egyEG slvSV gnqGQ eriER estEE swzSZ ethET fjiFJ finFI fraFR gabGA gmbGM geoGE deuDE ghaGH gibGI grcGR grlGL grdGD glpGP gumGU gtmGT ginGN gnbGW guyGY htiHT hndHN hkgHK hunHU islIS indIN idnID irnIR irqIQ irlIE isrIL itaIT jamJM jpnJP jorJO kazKZ kenKE kirKI prkKP korKR kwtKW kgzKG laoLA lvaLV lbnLB lsoLS lbrLR lbyLY lieLI ltuLT luxLU macMO mdgMG mwiMW mysMY mdvMV mliML mltMT mtqMQ mrtMR musMU mexMX mdaMD mcoMC mngMN mneME marMA mozMZ mmrMM namNA nplNP nldNL nzlNZ nicNI nerNE ngaNG mkdMK norNO omnOM pakPK psePS panPA pngPG pryPY perPE phlPH polPL prtPT priPR qatQA reuRE rouRO rusRU rwaRW sauSA senSN srbRS sycSC sleSL sgpSG svkSK svnSI slbSB somSO zafZA ssdSS espES lkaLK sdnSD surSR sweSE cheCH syrSY twnTW tjkTJ tzaTZ thaTH tlsTL tgoTG ttoTT tunTN turTR tkmTM ugaUG ukrUA areAE gbrGB usaUS uryUY uzbUZ vutVU venVE vnmVN yemYE zmbZM zweZW xkkXK';
const LAND = new Map(A3.split(' ').map((x) => [x.slice(0, 3), x.slice(3)])), NAMES = new Intl.DisplayNames(['en'], { type: 'region' });
export const land = (c: string) => { const a = LAND.get(c.toLowerCase()); try { return a ? (NAMES.of(a) ?? c) : c === 'zzz' ? 'Unknown' : c.toUpperCase(); } catch { return c; } };
export const DEVICE: Row = { MOBILE: 'Phones', DESKTOP: 'Computers', TABLET: 'Tablets' };
/** An address without what is the same everywhere. */
export const short = (u: string, base = '') => { try { const x = new URL(u), b = base && base.startsWith('http') ? new URL(base) : null; let p = decodeURI(x.pathname) + x.search; if (b && x.host === b.host && b.pathname.length > 1 && p.startsWith(b.pathname.replace(/\/$/, ''))) p = p.slice(b.pathname.replace(/\/$/, '').length) || '/'; return (b && x.host === b.host ? '' : x.host) + p; } catch { return u; } };
export const rate = (r: Row) => (r['shown'] ? Math.round((r['clicks'] / r['shown']) * 1000) / 10 + '%' : '–');

/** How many days and which website the pages show; the same on all of them. */
@Injectable({ providedIn: 'root' })
export class SeoView { days = signal(28); site = signal(0); word = signal(''); q = (more: Row = {}) => { const q = new URLSearchParams({ days: String(this.days()) }); if (this.site()) q.set('site', String(this.site())); for (const k in more) if (more[k]) q.set(k, String(more[k])); return '?' + q; }; }

/** The number before, and whether it is better now. */
@Component({ selector: 'sy-diff', changeDetection: ChangeDetectionStrategy.OnPush, template: '@if (t(); as t) { <span [class.up]="t.good" [class.down]="!t.good" [title]="t.title">{{ t.text }}</span> }', styles: 'span{font-size:12.5px;font-weight:560;white-space:nowrap}.up{color:var(--accent)}.down{color:var(--bad)}' })
export class Diff {
  now = input<number | null>(null); was = input<number | null | undefined>(null); low = input(false); abs = input(false); on = input(true);
  t = computed(() => { const a = this.now(), b = this.was(); if (!this.on() || a == null || b == null || (!b && !this.abs())) return null; const d = Math.round((a - b) * 10) / 10; if (!d) return null; const p = Math.round((d / b) * 100); if (!this.abs() && !p) return null; return { good: this.low() ? d < 0 : d > 0, text: ((this.low() ? d < 0 : d > 0) ? '▲ ' : '▼ ') + (this.abs() ? Math.abs(d).toLocaleString() : Math.abs(p) + '%'), title: 'Before: ' + b.toLocaleString() }; });
}

/** Time and website above the numbers. */
@Component({
  selector: 'sy-seo-pick', imports: [...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="seg fit" role="group" aria-label="Time">@for (d of times; track d[0]) { <button type="button" [class.on]="v.days() === d[0]" [attr.aria-pressed]="v.days() === d[0]" (click)="v.days.set(d[0]); change.emit()">{{ d[1] }}</button> }</div>
    @if (sites().length > 1) { <select class="in" aria-label="Website" [value]="v.site() || d()?.['site']" (change)="v.site.set(+$any($event.target).value); change.emit()">@for (s of sites(); track s['id']) { <option [value]="s['id']" [selected]="s['id'] === (v.site() || d()?.['site'])">{{ name(s['url']) }}</option> }</select> }
    @if (d()?.['to']) { <span class="t">{{ day(d()!['from']) }} to {{ day(d()!['to']) }}. Google needs about two days to count.</span> }`,
  styles: ':host{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin-bottom:14px}.in{width:auto;max-width:280px}.t{color:var(--ink-3);font-size:13px}',
})
export class SeoPick {
  private api = inject(Api); v = inject(SeoView); d = input<Row | null>(null); change = output<void>(); all = signal<Row[]>([]); sites = computed(() => this.all().filter((s) => s['enabled'])); day = day;
  times: [number, string][] = [[7, '7 days'], [28, '28 days'], [90, '3 months'], [365, '12 months']]; name = (u: string) => u.replace(/^sc-domain:|^https?:\/\//, '').replace(/\/$/, '');
  constructor() { this.api.get('/seo').then((r) => this.all.set(r.sites), () => 0); }
}

/** What stands here before somebody has signed in at Google. */
@Component({
  selector: 'sy-seo-none', imports: [Icon, RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="panel box"><div><h2>{{ sites() ? 'Choose your website' : 'See what people search before they find you' }}</h2>
    <p>{{ sites() ? 'You are signed in at Google. Switch on the website that you want to see here.' : 'Google counts for free which words lead to your website, on which place you stand, and which pages it knows. Sign in once with the account that owns the website in Google Search Console, and the numbers of up to 16 months come here.' }}</p>
    <div class="row wrap">@if (sites()) { <a class="btn main" routerLink="/search-setup">Choose the website</a> } @else { @if (can()) { <button class="btn main" [disabled]="busy()" (click)="go()">Sign in at Google</button> }<a class="btn" routerLink="/search-setup">Search setup</a> }</div>
    @if (!sites() && s()) { <small>@if (!can()) { Somebody with the right to change marketing settings has to sign in. } Your website is not in Search Console yet? <a href="https://search.google.com/search-console/welcome" target="_blank" rel="noopener">Add it there first</a>. It takes a few days until Google has numbers.</small> }</div>
    <sy-icon name="search" [size]="120" /></div>`,
  styles: '.box{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:30px;padding:34px 36px;align-items:center}h2{font-size:19px;margin:0 0 8px}p{color:var(--ink-2);max-width:62ch;margin:0 0 18px;line-height:1.55}small{display:block;color:var(--ink-3);margin-top:16px}sy-icon{color:var(--accent-soft)}@media(max-width:760px){.box{grid-template-columns:1fr;padding:22px}sy-icon{display:none}}',
})
export class SeoNone {
  private api = inject(Api); private ui = inject(Ui); s = signal<Row | null>(null); busy = signal(false); sites = computed(() => !!this.s()?.['sites'].length); can = computed(() => !!this.s()?.['can_sign'] && !!this.s()?.['app']);
  constructor() { this.api.get('/seo').then((r) => this.s.set(r), () => 0); }
  async go() { this.busy.set(true); await signIn(this.api, this.ui); this.busy.set(false); }
}
export async function signIn(api: Api, ui: Ui) { const r = await ui.run(api.post('/net/signin', { provider: 'google', goal: 'search' })); if (r) { signedFrom('/search-setup'); location.href = r.url; } }

/** Where Google stands with a page. */
@Component({ selector: 'sy-in-google', changeDetection: ChangeDetectionStrategy.OnPush, template: '<span [class]="\'tag \' + t()[1]" [title]="x()?.[\'reason\'] ?? \'\'">{{ t()[0] }}</span>' })
export class InGoogle { x = input<Row | null | undefined>(null); t = computed(() => { const x = this.x(); return !x?.['state'] ? ['Not asked yet', ''] : x['state'] === 'in' ? (x['google_url'] && x['url'] && x['google_url'] !== x['url'] ? ['Google shows another page', 'ring'] : ['In Google', 'accent']) : x['state'] === 'out' ? ['Not in Google', 'bad'] : ['Google does not know it', 'ring']; }); }

const WHY: [RegExp, string][] = [
  [/crawled.*not indexed/i, 'Google has read the page and decided not to show it. Usually the text says too little that others do not say already. Make it longer and more useful, and link to it from other articles.'],
  [/discovered.*not indexed/i, 'Google knows the address and has not read it yet. Link to it from pages that many people visit, and wait a few days.'],
  [/duplicate|different canonical|alternate/i, 'Google thinks that this page is the same as another one, and shows the other one. Put both texts into one article, or make them clearly different.'],
  [/noindex/i, 'The page itself says that search engines should not show it. For an article, switch off “Not for search engines” in its settings.'],
  [/robots/i, 'The file robots.txt of the website forbids Google to read the page.'], [/redirect/i, 'This address leads on to another one. Google shows the other one.'], [/soft 404/i, 'The page looks empty to Google.'], [/404|not found/i, 'Google got the answer that the page does not exist.'],
  [/server error|5xx/i, 'Your website did not answer properly when Google came.'], [/unknown to google/i, 'Google has never seen this address. Hand in your site map in the search setup, and link to the page.'],
];
export const whyOut = (reason: string) => WHY.find((w) => w[0].test(reason))?.[1] ?? '';

/** In the editor: how this article does at Google. */
@Component({
  selector: 'sy-article-google', imports: [Icon, Diff, InGoogle, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (d(); as d) { @if (d['site']) { <section class="panel pad"><div class="row"><h2 class="grow">In Google</h2><sy-in-google [x]="idx()" /></div>
      @if (idx()?.['state'] === 'out' || idx()?.['state'] === 'unknown') { <p class="note">{{ why(idx()!['reason']) || 'Google says: ' + idx()!['reason'] }}</p> }
      <div class="n"><div><b class="num">{{ d['totals'].clicks | money }}</b><sy-diff [now]="d['totals'].clicks" [was]="d['totals'].clicks_was" /><small>clicks in 28 days</small></div><div><b class="num">{{ d['totals'].shown | money }}</b><small>times shown</small></div><div><b class="num">{{ d['totals'].place ?? '–' }}</b><small>average place</small></div></div>
      @if (d['words'].length) { <div class="w"><small class="h">People search for</small>@for (w of list(); track w.word) { <div><span>{{ w.word }}@if (w.said === false) { <em title="Not all of these words are in your text. If they fit, answer this question in the article.">not in your text</em> }</span><small class="num">{{ w.shown | money }} times, place {{ w.place }}</small></div> }</div>@if (d['words'].length > 6) { <button type="button" class="link" (click)="all.set(!all())">{{ all() ? 'Show fewer' : 'Show all ' + d['words'].length }}</button> } }
      @else { <p class="faint">No words yet. Google shows them after some people have clicked.</p> }
      @if (idx()?.['rich_bad']) { <p class="note bad">Google found {{ idx()!['rich_bad'] }} problems in the data for rich results.</p> }
      <div class="row wrap foot">@if (edit) { <button type="button" class="btn small" [disabled]="busy()" (click)="look()"><sy-icon name="refresh" [size]="14" />{{ busy() ? 'Asking Google…' : 'Ask Google now' }}</button> }@if (idx()?.['checked_at']) { <small>Asked {{ idx()!['checked_at'] | ago }}</small> }</div></section> } }`,
  styles: 'section{display:grid;gap:12px}h2{font-size:15px;margin:0}.n{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:10px}.n b{font-size:20px;font-weight:640;margin-inline-end:6px}.n small,small{color:var(--ink-3);font-size:12.5px}.n small{display:block}.w{display:grid;gap:7px}.w>div{display:grid;gap:1px;font-size:13.5px}.w span{overflow-wrap:anywhere}em{font-style:normal;font-size:12px;color:var(--ring);background:var(--ring-bg);border-radius:4px;padding:1px 6px;margin-inline-start:7px;white-space:nowrap}p{margin:0}.link{border:0;background:none;padding:0;color:var(--accent);cursor:pointer;font-size:13px;justify-self:start}.foot{align-items:center;gap:10px}',
})
export class ArticleGoogle {
  private api = inject(Api); private ui = inject(Ui); id = input.required<number>(); d = signal<Row | null>(null); all = signal(false); busy = signal(false); why = whyOut; edit = this.api.can('outreach.edit|meta.edit'); idx = computed<Row | null>(() => { const d = this.d(); return d?.['index'] ? { ...d['index'], url: d['page'] } : null; });
  list = computed<Row[]>(() => (this.d()?.['words'] ?? []).slice(0, this.all() ? 30 : 6) as any[]) as () => any[];
  ngOnInit() { this.load(); } load() { return this.api.get('/seo/article/' + this.id()).then((r) => this.d.set(r), () => this.d.set(null)); }
  async look() { this.busy.set(true); await this.ui.run(this.api.post('/seo/look', { url: this.d()!['page'] })); this.busy.set(false); this.load(); }
}

export const SEOKIT = [SeoPick, SeoNone, Diff, InGoogle] as const;
