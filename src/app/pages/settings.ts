import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { KIT } from '../kit';

@Component({
  selector: 'sy-settings', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Company settings</h1><p>Basics that apply everywhere.</p></div></div>
      <form class="panel pad stack" style="max-width:640px" (ngSubmit)="save()"><label class="field"><span>Company name</span><input class="in" name="n" required [(ngModel)]="c.name"></label>
          <div class="two"><label class="field"><span>Time zone</span><input class="in" name="z" list="zones" [(ngModel)]="c.timezone"></label><label class="field"><span>Country code for phone numbers</span><input class="in" name="cc" inputmode="numeric" [(ngModel)]="c.country_code"></label></div><label class="field" style="max-width:200px"><span>Currency</span><input class="in" name="cu" list="curs" maxlength="3" pattern="[A-Z]{3}" placeholder="USD" [(ngModel)]="c.settings.currency"></label><datalist id="curs">@for (z of curs; track z) { <option [value]="z"></option> }</datalist><datalist id="zones">@for (z of zones; track z) { <option [value]="z"></option> }</datalist>
          <label class="field"><span>Language of spoken announcements</span><select class="in" name="l" [(ngModel)]="c.settings.lang">@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></label>
          <label class="field"><span>Said before a recorded call (empty: nothing)</span><textarea class="in" rows="2" name="r" [(ngModel)]="c.settings.record_note" placeholder="This call is recorded for quality."></textarea></label><p class="help">Many countries require you to tell callers that you record. Ask someone who knows your local law.</p>
          <button class="btn main" style="justify-self:start">Save</button></form><p class="help" style="margin-top:14px"><a routerLink="/getting-started">Getting started</a> shows what is still to do in your company.</p></div>`,
  styles: '.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
})
export class Settings {
  private api = inject(Api); private ui = inject(Ui); zones: string[] = (Intl as any).supportedValuesOf?.('timeZone') ?? [];
  curs = ['PKR', 'INR', 'AED', 'SAR', 'USD', 'EUR', 'GBP', 'BDT', 'TRY'];
  langs = [['en', 'English'], ['ur', 'Urdu'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['tr', 'Turkish']];
  c: any = (() => { const c = this.api.me()!['company']; return { name: c.name, timezone: c.timezone, country_code: c.country_code, settings: { lang: 'en', record_note: '', currency: '', ...c.settings } }; })();
  async save() { if (await this.ui.run(this.api.put('/company', this.c).then(() => true), 'Saved.')) this.api.me.update((m) => ({ ...m!, company: { ...m!['company'], ...this.c } })); }
}
