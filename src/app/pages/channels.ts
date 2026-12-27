import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { Live } from '../core/live';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';
import { NetApp, signedFrom } from './netsales';

export const NETS: Row = {
  linkedin: { name: 'LinkedIn', what: 'Posts on your company pages', one: 'page', with: 'the person who manages the page', facts: ['Text, a link, up to 20 pictures, or a video', 'You need the role “Super admin” of the page'] },
  tiktok: { name: 'TikTok', what: 'Videos and pictures', one: 'account', with: 'the person who owns the account', facts: ['One video, or up to 35 pictures', 'You choose for each post who can see it. TikTok demands that'] },
  youtube: { name: 'YouTube', what: 'Videos on your channel', one: 'channel', with: 'the Google account of the channel', facts: ['One video for each post, also Shorts', 'About 100 videos a day through one app'] },
  business: { name: 'Google Business', what: 'News and reviews of your places on Google Maps', one: 'place', with: 'the Google account that manages the places', facts: ['News with a picture and a button', 'New reviews come to the page Reviews, and you answer them there'] },
};
export const GBUTTONS = [['', 'No button'], ['LEARN_MORE', 'Learn more'], ['BOOK', 'Book'], ['ORDER', 'Order online'], ['SHOP', 'Buy'], ['SIGN_UP', 'Sign up'], ['CALL', 'Call now']];
const WHO: Row = { PUBLIC_TO_EVERYONE: 'Everyone', MUTUAL_FOLLOW_FRIENDS: 'Friends', FOLLOWER_OF_CREATOR: 'Followers', SELF_ONLY: 'Only me' };

/** What one network wants to know about a post. */
@Component({
  selector: 'sy-channelopts', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let c = channel(); @let v = value(); @if (shown()) { <section><h3><sy-icon [name]="c['channel']" [size]="17" />{{ c['name'] }}</h3>
    @switch (c['channel']) {
      @case ('linkedin') { <label class="field"><span>Title of the link</span><input class="in" maxlength="200" placeholder="LinkedIn does not read it from the page" [ngModel]="v['title'] ?? ''" (ngModelChange)="put({ title: $event })"></label> }
      @case ('youtube') { <label class="field"><span>Title of the video</span><input class="in" maxlength="100" placeholder="The first line of the text" [ngModel]="v['title'] ?? ''" (ngModelChange)="put({ title: $event })"></label>
        <div class="two"><label class="field"><span>Who can see it</span><select class="in" [ngModel]="v['who'] || 'public'" (ngModelChange)="put({ who: $event })"><option value="public">Everyone</option><option value="unlisted">People with the link</option><option value="private">Only me</option></select></label><label class="chk"><input type="checkbox" [checked]="!!v['kids']" (change)="put({ kids: !v['kids'] })">Made for children</label></div> }
      @case ('business') { <label class="field"><span>Button</span><select class="in half" [ngModel]="v['button'] ?? ''" (ngModelChange)="put({ button: $event })">@for (b of buttons; track b[0]) { <option [value]="b[0]">{{ !b[0] && link() ? 'Learn more' : b[1] }}</option> }</select>@if (v['button'] && v['button'] !== 'CALL' && !link()) { <small class="help err">The button needs a link. Enter it above.</small> }</label> }
      @case ('tiktok') { @if (info(); as i) { <p class="muted">It will be posted as <b>{{ i['name'] }}</b>.@if (film() && i['seconds']) { {{ ' Videos may last ' + length(i['seconds']) + ' at most.' }} }</p>
          @if (!film() && files()) { <label class="field"><span>Title (optional)</span><input class="in" maxlength="90" [ngModel]="v['title'] ?? ''" (ngModelChange)="put({ title: $event })"></label> }
          <label class="field"><span>Who can see it</span><select class="in half" [ngModel]="v['who'] ?? ''" (ngModelChange)="put({ who: $event })"><option value="" disabled>Choose</option>@for (w of i['who']; track w) { <option [value]="w" [disabled]="w === 'SELF_ONLY' && v['partner']">{{ who[w] ?? w }}{{ w === 'SELF_ONLY' && v['partner'] ? ' (not for paid partnerships)' : '' }}</option> }</select></label>
          <div class="field"><span>Others may</span><div class="row wrap">@for (x of may(); track x[0]) { <label class="chk" [class.off]="!i[x[0]]"><input type="checkbox" [disabled]="!i[x[0]]" [checked]="!!v[x[0]] && i[x[0]]" (change)="turn(x[0])">{{ x[1] }}</label> }</div></div>
          <div class="opt"><div class="grow"><b>This post promotes something</b><small>A brand, a product or a service. TikTok shows a label then.</small></div><button type="button" class="sw" role="switch" aria-label="This post promotes something" [attr.aria-checked]="ad()" (click)="flipAd()"><i></i></button></div>
          @if (ad()) { <div class="row wrap"><label class="chk"><input type="checkbox" [checked]="!!v['own']" (change)="put({ own: !v['own'] })">Your own business</label><label class="chk"><input type="checkbox" [checked]="!!v['partner']" [disabled]="v['who'] === 'SELF_ONLY'" (change)="put({ partner: !v['partner'] })">Somebody else, for money or gifts</label></div>
            <p class="faint">{{ v['partner'] ? 'Your post will be labelled “Paid partnership”.' : v['own'] ? 'Your post will be labelled “Promotional content”.' : 'Say what it promotes: your own business, somebody else, or both.' }}</p> }
          <p class="faint">By posting, you agree to TikTok’s {{ v['partner'] ? 'Branded Content Policy and ' : '' }}Music Usage Confirmation. It can take some minutes until the post is visible.</p> }
        @else if (bad()) { <p class="note bad">{{ bad() }}</p> } @else { <p class="faint">We ask TikTok what this account may do.</p> } } }</section> }`,
  styles: `section{border:1px solid var(--line);border-radius:11px;padding:14px 16px;display:grid;gap:12px}h3{display:flex;gap:8px;align-items:center;font-size:14px;margin:0}p{margin:0}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:end}.field .in{width:100%}.field .half{max-width:260px}.chk{display:flex;gap:8px;align-items:center;min-height:36px}.chk.off{color:var(--ink-3)}.opt{display:flex;gap:14px;align-items:center}.opt small{display:block;color:var(--ink-3)}@media(max-width:620px){.two{grid-template-columns:1fr}}`,
})
export class ChannelOptions {
  private api = inject(Api); channel = input.required<Row>(); value = input<Row>({}); film = input(false); link = input(false); files = input(0); changed = output<Row>();
  buttons = GBUTTONS; who = WHO; info = signal<Row | null>(null); bad = signal(''); private promo = signal(false); ad = computed(() => this.promo() || !!this.value()['own'] || !!this.value()['partner']);
  shown = computed(() => this.channel()['channel'] !== 'linkedin' || (this.link() && !this.files())); may = computed(() => [['comments', 'Comment'], ...(this.film() || !this.files() ? [['duet', 'Make a duet'], ['stitch', 'Use parts of it']] : [])]);
  constructor() { effect(() => { const c = this.channel(); if (c['channel'] === 'tiktok') untracked(() => { if (!this.info() && !this.bad()) this.api.get(`/net/channels/${c['id']}/options`).then((r) => this.info.set(r)).catch((e) => this.bad.set(e?.message || 'TikTok did not answer.')); }); }); }
  turn(k: string) { this.put({ [k]: !this.value()[k] }); }
  put(x: Row) { this.changed.emit({ ...this.value(), ...x }); } length = (n: number) => (n < 120 ? n + ' seconds' : Math.floor(n / 60) + ' minutes');
  flipAd() { if (this.ad()) { this.promo.set(false); this.put({ own: false, partner: false }); } else this.promo.set(true); }
}

/** Sign in to the networks beside Meta, and choose which pages and places to use. */
@Component({
  selector: 'sy-channels', imports: [...KIT, NetApp], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="page"><div class="head"><div><h1>Channels</h1><p>Where you publish beside Facebook and Instagram. Sign in once, then all of them are in the post calendar.</p></div><a class="btn" routerLink="/posts"><sy-icon name="calendar" [size]="16" />Post calendar</a></div>
    @if (rows(); as l) { <div class="cards">@for (k of kinds; track k) { @let n = nets[k]; @let mine = of(k); <article class="panel"><header><sy-icon [name]="k" [size]="26" /><div class="grow"><h2>{{ n.name }}</h2><small>{{ n.what }}</small></div>@if (mine.length) { <button class="btn small" (click)="signin(k)">Sign in again</button> }</header>
        @for (g of ended(k); track g) { <p class="note bad">{{ g }}</p> }
        @if (mine.length) { <ul>@for (c of mine; track c['id']) { <li><div class="grow"><b>{{ c['name'] }}</b><small>{{ told(c) }}</small>@if (c['problem']) { <small class="err">{{ c['problem'] }}</small> }</div>@if (k === 'business' && c['reviews']) { <a class="btn small quiet" routerLink="/reviews">Reviews</a> }<button class="sw" role="switch" [attr.aria-checked]="!!c['enabled']" [attr.aria-label]="'Use ' + c['name']" (click)="flip(c)"><i></i></button><button class="icon" [attr.aria-label]="'Remove ' + c['name']" title="Remove" (click)="drop(c)"><sy-icon name="trash" [size]="15" /></button></li> }</ul> }
        @else { <div class="none"><ul class="facts">@for (t of n.facts; track t) { <li>{{ t }}</li> }</ul>@if (ready()?.[k]?.ready) { <p class="faint">Sign in as {{ n.with }}.</p><button class="btn main" (click)="signin(k)">Sign in with {{ k === 'business' || k === 'youtube' ? 'Google' : n.name }}</button> } @else { <p class="note warn">There is no app for {{ n.name }} yet. Ask your provider to add one, or use your own.</p> }</div> }
        <footer><button type="button" class="link" (click)="showOwn(k)">{{ isOwn(k) ? 'You use your own app. Change it' : 'Use your own app' }}</button></footer></article> }</div>
      @if (meta) { <p class="note" style="margin-top:16px">Facebook pages and Instagram accounts stand under <a routerLink="/accounts">Connected accounts</a>.</p> } } @else { <div class="skeleton" style="height:420px"></div> }</div>
    @if (own(); as r) { <sy-drawer [mid]="true" [width]="600" [title]="'Your own app for ' + nets[r['kind']].name" (close)="own.set(null)"><sy-netapp base="/net/apps" [row]="r" [back]="back()" [done]="saved" /></sy-drawer> }`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(430px,100%),1fr));gap:16px}article{display:flex;flex-direction:column}article>header{display:flex;gap:13px;align-items:center;padding:16px 18px;border-bottom:1px solid var(--line)}h2{margin:0;font-size:16px}small{display:block;color:var(--ink-3)}small.err{color:var(--bad)}ul{list-style:none;margin:0;padding:0}article>ul>li{display:flex;gap:10px;align-items:center;padding:11px 18px;border-bottom:1px solid var(--line)}article>.note{margin:12px 18px 4px}li .grow{min-width:0}li b{font-weight:600}
    .none{padding:16px 18px;display:grid;gap:12px;justify-items:start}.none p{margin:0}.facts{display:grid;gap:5px;color:var(--ink-2)}.facts li{padding-left:15px;position:relative}.facts li:before{content:'';position:absolute;left:0;top:.6em;width:5px;height:5px;border-radius:50%;background:var(--edge)}footer{margin-top:auto;padding:10px 18px 13px}.link{border:0;background:none;padding:0;color:var(--accent);cursor:pointer;font-size:13px}.link:hover{text-decoration:underline}`,
})
export class Channels {
  private api = inject(Api); private ui = inject(Ui); nets = NETS; kinds = Object.keys(NETS); meta = this.api.mod('meta') && this.api.can('meta.edit'); rows = signal<Row[] | null>(null); ready = signal<Row | null>(null); apps = signal<Row[]>([]); back = signal(''); own = signal<Row | null>(null);
  of = (k: string) => (this.rows() ?? []).filter((c) => c['kind'] === k); ended = (k: string) => [...new Set(this.of(k).filter((c) => c['login_problem'] || !c['login']).map((c) => c['login_problem'] || 'Nobody is signed in. Sign in again.'))] as string[];
  isOwn = (k: string) => !!this.apps().find((a) => a['provider'] === this.ready()?.[k]?.app)?.['set'];
  told = (c: Row) => { const l = []; if (c['posts']) l.push(c['posts'] === 1 ? '1 post from here' : c['posts'] + ' posts from here'); if (c['reviews']) l.push(c['reviews'] === 1 ? '1 review' : c['reviews'] + ' reviews'); if (!l.length) l.push(c['enabled'] ? 'Ready for the first post' : 'Off'); return l.join(', '); };
  load = () => { this.api.get('/r/net_channels?size=100').then((r) => this.rows.set(r.rows)).catch(this.ui.err); this.api.get('/net/channels/ready').then((r) => this.ready.set(r)).catch(this.ui.err); this.api.get('/net/apps').then((r) => { this.apps.set(r.rows); this.back.set(r.back); }).catch(() => 0); };
  saved = () => { this.own.set(null); this.load(); };
  constructor() { this.load(); inject(Live).on('changed', (e) => { if (e.res === 'net_channels') this.load(); }, inject(DestroyRef)); }
  async signin(k: string) { const x = this.ready()?.[k], r = x && (await this.ui.run(this.api.post('/net/signin', { provider: x.app, goal: x.goal }))); if (r) { signedFrom('/channels'); location.href = r.url; } }
  async flip(c: Row) { await this.ui.run(this.api.patch('/r/net_channels/' + c['id'], { enabled: !c['enabled'] }), c['enabled'] ? `${c['name']} is off.` : `${c['name']} is on.`); this.load(); }
  async drop(c: Row) { if (await this.ui.confirm(`Remove ${c['name']}?`, c['reviews'] ? 'Planned posts for it and its reviews are removed here. At Google, nothing changes.' : 'Planned posts for it are removed. What is published stays.', 'Remove')) { await this.ui.run(this.api.del('/r/net_channels/' + c['id']), 'Removed.'); this.load(); } }
  showOwn(k: string) { const p = this.ready()?.[k]?.app; this.own.set({ ...(this.apps().find((a) => a['provider'] === p) ?? { provider: p }), kind: k }); }
}
