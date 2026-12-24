import { ChangeDetectionStrategy, Component, inject, input, model, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';

let n = 0;

/** A voice of the AI. The service offers its list when it has one, and any other name can be typed. */
@Component({
  selector: 'sy-voice', imports: [FormsModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<input class="in" [attr.list]="id" [ngModel]="value()" (ngModelChange)="value.set($event)" [ngModelOptions]="{ standalone: true }" placeholder="The usual one" aria-label="Voice" autocomplete="off" maxlength="100"><datalist [id]="id">@for (v of list(); track v.id) { <option [value]="v.id">{{ v.name }}</option> }</datalist>@if (name()) { <small class="help">{{ name() }}</small> }`,
  styles: ':host{display:block}',
})
export class Voice implements OnInit {
  private api = inject(Api); value = model<string>(''); from = input('/ai/voice/names'); id = 'voices-' + ++n; list = signal<{ id: string; name: string }[]>([]);
  name = () => this.list().find((v) => v.id === this.value())?.name;
  ngOnInit() { this.api.get(this.from()).then((l) => this.list.set(l ?? [])).catch(() => 0); }
}
