import { ChangeDetectionStrategy, Component, computed, inject, input, signal} from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-broadcasts', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="head"><div><h1>{{ names[view()][0] }}</h1><p>{{ names[view()][1] }}</p></div></div>
      @switch (view()) {
        @case ('p') {
          @if (!pages().length) { <div class="panel empty"><h3>No page connected</h3><p>Connect a Facebook page or an Instagram account first.</p><a class="btn main" routerLink="/accounts">Go to integrations</a></div> } @else {
          <div class="posts"><form class="panel pad stack" (ngSubmit)="publish()"><h2>New post</h2><div class="seg">@for (p of pages(); track p['id']) { <button type="button" [class.on]="page() === p['id']" (click)="page.set(p['id']); loadPosts()"><sy-icon [name]="p['channel']" [size]="15" />{{ p['name'] }}</button> }</div>
            <textarea class="in" rows="5" name="t" placeholder="What do you want to say?" aria-label="Text" [(ngModel)]="text"></textarea><label class="field"><span>Picture address{{ insta() ? ' (needed)' : '' }}</span><input class="in" name="i" placeholder="https://" [(ngModel)]="image"></label>
            @if (!insta()) { <label class="field"><span>Link</span><input class="in" name="l" placeholder="https://" [(ngModel)]="link"></label><label class="field"><span>Publish at (empty: now)</span><input class="in" type="datetime-local" name="a" [(ngModel)]="at"></label> }<button class="btn main" [disabled]="busy()">{{ at && !insta() ? 'Schedule' : 'Publish' }}</button></form>
            <section class="feed">@for (p of posts(); track p['id']) { <article class="panel">@if (p['image']) { <img [src]="p['image']" alt="" loading="lazy" referrerpolicy="no-referrer"> }<div class="pad"><p class="tx">{{ p['text'] || 'No text' }}</p><p class="faint">{{ p['at'] | ago }}, {{ p['likes'] }} likes, {{ p['comments'] }} comments @if (p['link']) { <a [href]="p['link']" target="_blank" rel="noopener noreferrer">Open</a> }</p></div></article> } @empty { <p class="faint">{{ posts() ? 'No posts yet.' : 'Loading posts' }}</p> }</section></div> } }
      }
    </div>
`,
  styles: `.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px}.wide{grid-column:1/-1}small{color:var(--ink-3)}.fun{display:grid;gap:6px}.fun div{display:grid;grid-template-columns:76px 1fr 78px;gap:10px;align-items:center;font-size:13.500px}.fun i{height:12px;background:var(--sunk);border-radius:0 4px 4px 0;overflow:hidden}.fun i b{display:block;height:100%;background:var(--s1);border-radius:0 4px 4px 0}.fun em{font-style:normal;text-align:right;font-weight:600}.posts{display:grid;grid-template-columns:380px 1fr;gap:18px;align-items:start}.feed{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}.feed img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px 12px 0 0;background:var(--sunk)}.tx{white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}@media(max-width:900px){.posts,.cards{grid-template-columns:1fr}}`,
})
export class Broadcasts {
  private api = inject(Api); private ui = inject(Ui); edit = this.api.can('meta.edit');
  view = input('p'); names: Record<string, string[]> = { p: ['Posts', 'Publish on Facebook and Instagram, and see how each post does.'] };
  accounts = signal<Row[]>([]); pages = computed(() => this.accounts().filter((a) => a['channel'] === 'facebook' || a['channel'] === 'instagram')); page = signal(0); posts = signal<Row[] | null>(null); busy = signal(false); insta = computed(() => this.pages().find((p) => p['id'] === this.page())?.['channel'] === 'instagram');
  text = ''; image = ''; link = ''; at = '';
  constructor() { this.api.get('/r/meta_accounts?size=100').then((r) => { this.accounts.set(r.rows); this.page.set(this.pages()[0]?.['id'] ?? 0); if (this.page() && this.view() === 'p') this.loadPosts(); }).catch(() => 0); }
  async loadPosts() { this.posts.set(null); const r = await this.api.get(`/meta/accounts/${this.page()}/posts`).catch(this.ui.err); this.posts.set(r?.rows ?? []); }
  async publish() { this.busy.set(true); const ok = await this.ui.run(this.api.post(`/meta/accounts/${this.page()}/posts`, { text: this.text, image: this.image, link: this.insta() ? '' : this.link, at: this.at && !this.insta() ? new Date(this.at).toISOString() : null }).then(() => true), this.at && !this.insta() ? 'Scheduled.' : 'Published.'); this.busy.set(false); if (ok) { this.text = this.image = this.link = this.at = ''; this.loadPosts(); } }
}
