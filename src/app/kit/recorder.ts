import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { Icon } from '../core/icons';
import { Ui } from '../core/ui';
import { PIPES } from '../core/util';

/** Records with the microphone of this computer, lets people listen, and gives the file on. */
@Component({
  selector: 'sy-recorder', imports: [Icon, ...PIPES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (on()) { <button type="button" class="btn danger" (click)="stop()"><i></i>Stop, {{ secs() | clock }}</button> }
    @else { <button type="button" class="btn" (click)="start()"><sy-icon name="mic" [size]="16" />{{ url() ? 'Record again' : 'Record now' }}</button> }
    @if (url() && !on()) { <audio controls [src]="url()"></audio><button type="button" class="btn main" (click)="made.emit(file!)">Use this recording</button> }`,
  styles: ':host{display:flex;gap:10px;align-items:center;flex-wrap:wrap}audio{height:36px;max-width:260px}i{width:9px;height:9px;border-radius:50%;background:currentColor;animation:pulse 1s infinite}',
})
export class Recorder {
  private ui = inject(Ui); made = output<File>(); on = signal(false); secs = signal(0); url = signal(''); file?: File;
  private rec?: MediaRecorder; private t: any;
  constructor() { inject(DestroyRef).onDestroy(() => { this.stop(); URL.revokeObjectURL(this.url()); }); }
  async start() {
    let s: MediaStream; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { this.ui.say('The browser may not use your microphone. Allow it in the address bar and try again.', 'error'); return; }
    const parts: Blob[] = [], r = (this.rec = new MediaRecorder(s));
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = () => { s.getTracks().forEach((x) => x.stop()); URL.revokeObjectURL(this.url()); this.file = new File(parts, 'greeting.webm', { type: r.mimeType }); this.url.set(URL.createObjectURL(this.file)); };
    r.start(); this.secs.set(0); this.on.set(true); this.t = setInterval(() => { this.secs.update((n) => n + 1); if (this.secs() >= 120) this.stop(); }, 1000);
  }
  stop() { clearInterval(this.t); this.on.set(false); if (this.rec?.state === 'recording') this.rec.stop(); }
}
