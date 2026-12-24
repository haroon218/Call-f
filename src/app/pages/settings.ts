import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Api } from '../core/api';
import { Ui } from '../core/ui';
import { Row } from '../core/util';
import { KIT } from '../kit';

@Component({
  selector: 'sy-settings', imports: KIT, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page"><div class="head"><div><h1>Settings</h1><p>{{ about[tab()] }}</p></div></div>
      <div class="tabs">@for (t of tabs; track t[0]) { <button [class.on]="tab() === t[0]" (click)="tab.set(t[0])">{{ t[1] }}</button> }</div>
      @switch (tab()) {
        @case ('company') { <form class="panel pad stack" style="max-width:640px" (ngSubmit)="save()"><label class="field"><span>Company name</span><input class="in" name="n" required [(ngModel)]="c.name"></label>
          <div class="two"><label class="field"><span>Time zone</span><input class="in" name="z" list="zones" [(ngModel)]="c.timezone"></label><label class="field"><span>Country code for phone numbers</span><input class="in" name="cc" inputmode="numeric" [(ngModel)]="c.country_code"></label></div><label class="field" style="max-width:200px"><span>Currency</span><input class="in" name="cu" list="curs" maxlength="3" pattern="[A-Z]{3}" placeholder="USD" [(ngModel)]="c.settings.currency"></label><datalist id="curs">@for (z of curs; track z) { <option [value]="z"></option> }</datalist><datalist id="zones">@for (z of zones; track z) { <option [value]="z"></option> }</datalist>
          <label class="field"><span>Language of spoken announcements</span><select class="in" name="l" [(ngModel)]="c.settings.lang">@for (l of langs; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></label>
          <label class="field"><span>Said before a recorded call (empty: nothing)</span><textarea class="in" rows="2" name="r" [(ngModel)]="c.settings.record_note" placeholder="This call is recorded for quality."></textarea></label><p class="help">Many countries require you to tell callers that you record. Ask someone who knows your local law.</p>
          <button class="btn main" style="justify-self:start">Save</button></form> }
        @case ('outcomes') { <sy-table res="dispositions" start="position" /> } @case ('breaks') { <sy-table res="break_reasons" /> } @case ('stages') { <sy-table res="stages" start="position" /> } @case ('products') { <sy-table res="products" /> } @case ('audit') { <sy-table res="audit_logs" start="-created_at" /> }
      }</div>`,
  styles: '.tabs{margin-bottom:16px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
})
export class Settings {
  private api = inject(Api); private ui = inject(Ui); tab = signal('company'); zones: string[] = (Intl as any).supportedValuesOf?.('timeZone') ?? [];
  about: Row = { company: 'Basics that apply everywhere.', outcomes: 'What agents choose at the end of a call.', breaks: 'Reasons for a break, and how long it may last.', stages: 'The steps of your sales pipeline.', products: 'What you sell, for quotes.', audit: 'Who changed what, and when. Nobody can edit this list.' };
  tabs = [['company', 'Company'], ['outcomes', 'Call outcomes'], ['breaks', 'Breaks'], ...(this.api.can('deals.edit') ? [['stages', 'Deal stages'], ['products', 'Products']] : []), ...(this.api.can('audit.view') ? [['audit', 'Audit log']] : [])];
  curs = ['PKR', 'INR', 'AED', 'SAR', 'USD', 'EUR', 'GBP', 'BDT', 'TRY'];
  langs = [['en', 'English'], ['ur', 'Urdu'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['tr', 'Turkish']];
  c: any = (() => { const c = this.api.me()!['company']; return { name: c.name, timezone: c.timezone, country_code: c.country_code, settings: { lang: 'en', record_note: '', currency: '', ...c.settings } }; })();
  async save() { if (await this.ui.run(this.api.put('/company', this.c).then(() => true), 'Saved.')) this.api.me.update((m) => ({ ...m!, company: { ...m!['company'], ...this.c } })); }
}
