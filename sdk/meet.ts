/*! Switchyard. The page of a video meeting: whoever has the link meets the others here, without an app. */
import { Inviter, SessionState, UserAgent, Web } from 'sip.js';

type Any = Record<string, any>;
const D = document, C: Any = JSON.parse(D.body.dataset['config']!), api = `/meet/${C['token']}/`, framed = parent !== window;
const ticket = new URLSearchParams(location.hash.slice(1)).get('h') ?? ''; if (ticket) history.replaceState(null, '', location.pathname);
const I: Record<string, string> = {
  mic: 'M12 4a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0v-5A2.500 2.500 0 0 0 12 4zM6 11.500a6 6 0 0 0 12 0M12 17.500V21', nomic: 'M4 4l16 16M9.500 9.500v2a2.500 2.500 0 0 0 3.800 2.100M14.500 11V6.500a2.500 2.500 0 0 0-4.700-1.200M6 11.500a6 6 0 0 0 9.300 5M18 11.500c0 .700-.100 1.300-.300 1.900M12 17.500V21',
  cam: 'M3.500 8a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2zM14.500 10.500l6-3v9l-6-3', nocam: 'M4 4l16 16M8 6h4.500a2 2 0 0 1 2 2v4.500M14.500 15.500V16a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V8c0-.700.300-1.300.800-1.600M16.500 9.500l4-2v9l-2-1',
  screen: 'M3.500 5h17v11.500h-17zM9 20h6M12 8v5.500M9.500 10.300L12 8l2.500 2.300', hand: 'M8 12V6.200a1.300 1.300 0 0 1 2.600 0V11M10.600 10.500V4.800a1.300 1.300 0 0 1 2.600 0v5.700M13.200 10.500V5.800a1.300 1.300 0 0 1 2.600 0V12M15.800 9.500a1.300 1.300 0 0 1 2.600 0V14a6.500 6.500 0 0 1-6.500 6.500c-3 0-4.400-1.500-5.900-4.200l-1.700-3a1.300 1.300 0 0 1 2.200-1.300L8 13.800',
  chat: 'M4 5h16v11H9.500L5.500 20v-4H4z', people: 'M9 11.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM3.500 19c0-3 2.500-4.800 5.500-4.800s5.500 1.800 5.500 4.800M15.500 5.500a3 3 0 0 1 0 5.600M17 14.500c2.100.500 3.500 2.100 3.500 4.500', more: 'M5.500 12h.01M12 12h.01M18.500 12h.01', end: 'M3 14.500c0-6 18-6 18 0v1.500l-4.500 1-1-3.500h-7l-1 3.500L3 16z',
  x: 'M6 6l12 12M18 6L6 18', send: 'M4 12l16-7.500-5 15.500-3.500-6.500z', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', rec: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', phone: 'M6.500 3.500h3l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2 2A15.500 15.500 0 0 1 4.500 5.500a2 2 0 0 1 2-2z', link: 'M10 13.500a4 4 0 0 0 6 .400l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10.500a4 4 0 0 0-6-.400l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500', turn: 'M4.500 12a7.500 7.500 0 0 1 13-5l2 2M19.500 4.500V9H15M19.500 12a7.500 7.500 0 0 1-13 5l-2-2M4.500 19.500V15H9', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 12h16', star: 'M12 3.500l2.600 5.500 6 .800-4.400 4.200 1.100 6-5.300-3-5.300 3 1.100-6-4.400-4.200 6-.800z',
};
const icon = (n: string, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"${n === 'more' ? ' style="stroke-width:3.4"' : ''}><path d="${I[n]}"/></svg>`;
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const links = (v: string) => esc(v).replace(/https?:\/\/[^\s<&]+(?:&#38;[^\s<&]+)*/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase() || '?';
const root = D.createElement('div'); root.style.height = '100%'; D.body.append(root);
const $ = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q);
const tell = (m: Any) => { if (framed) parent.postMessage({ symeet: m }, location.origin); };
const post = async (act: string, body: Any, signal?: AbortSignal) => {
  let r: Response; try { r = await fetch(api + act, { method: 'POST', body: JSON.stringify(body), signal }); } catch { throw { code: 'net', message: 'No connection. Check your internet and try again.' }; }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw { code: j.error?.code, field: j.error?.field, message: j.error?.message ?? 'This did not work. Try again.' }; return j;
};
const keep = `meet:${C['token']}`, saved = (): Any => { try { return JSON.parse(sessionStorage.getItem(keep) ?? '{}'); } catch { return {}; } };

// ── my own microphone and camera ──

const beside: boolean = C['beside'];
let view: 'lobby' | 'wait' | 'in' | 'over' = C['open'] || ticket ? 'lobby' : 'over', problem = '', busy = false, name = localStorage.getItem('meet-name') ?? C['who']?.name ?? '';
let mic = !beside, cam = !(beside && ticket), back = beside, micId = localStorage.getItem('meet-mic') ?? '', camId = localStorage.getItem('meet-cam') ?? '', outId = localStorage.getItem('meet-out') ?? '', devices: MediaDeviceInfo[] = [];
let sound: MediaStreamTrack | null = null, picture: MediaStreamTrack | null = null, noMic = '', noCam = '';
let ctx: AudioContext | undefined; const audio = () => (ctx ??= new AudioContext());
const why = (e: any, what: string) => e?.name === 'NotAllowedError' ? `The ${what} is blocked. Allow it in the address bar of your browser.` : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? `We found no ${what}.` : `The ${what} does not work. Another program may be using it.`;
const silence = () => audio().createMediaStreamDestination().stream.getAudioTracks()[0];
const black = () => { const c = Object.assign(D.createElement('canvas'), { width: 64, height: 36 }), g = c.getContext('2d')!; const t = c.captureStream(2).getVideoTracks()[0]; const i = setInterval(() => { g.fillRect(0, 0, 64, 36); if (t.readyState === 'ended') clearInterval(i); }, 500); g.fillRect(0, 0, 64, 36); return t; };
async function takeMic() {
  sound?.stop(); sound = null; noMic = '';
  try { sound = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(micId ? { deviceId: { ideal: micId } } : {}) } })).getAudioTracks()[0]; sound.enabled = mic; listen(); } catch (e) { noMic = why(e, 'microphone'); mic = false; }
  await put('audio', sound);
}
async function takeCam() {
  picture?.stop(); picture = null; noCam = '';
  if (cam) try { const t = (await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 }, ...(back ? { facingMode: { ideal: 'environment' } } : camId ? { deviceId: { ideal: camId } } : {}) } })).getVideoTracks()[0]; picture = t; t.addEventListener('ended', () => { if (picture === t) { picture = null; cam = false; tellMe(); draw(); } }); } catch (e) { noCam = why(e, 'camera'); cam = false; }
  await put('video', picture);
}
async function put(kind: 'audio' | 'video', t: MediaStreamTrack | null) { const s = pc()?.getSenders().find((x) => kinds.get(x) === kind); await s?.replaceTrack(t).catch(() => 0); }
async function look() { devices = await navigator.mediaDevices.enumerateDevices().catch(() => []); }
let level = 0, ear: AnalyserNode | undefined, earOf: MediaStreamAudioSourceNode | undefined;
function listen() { if (!sound) return; earOf?.disconnect(); const a = audio(); ear = a.createAnalyser(); ear.fftSize = 512; earOf = a.createMediaStreamSource(new MediaStream([sound])); earOf.connect(ear); }
setInterval(() => { const v = $('.vu span'); if (!v || !ear) return; const b = new Uint8Array(512); ear.getByteTimeDomainData(b); level = Math.max(level * 0.7, ...b.map((x) => Math.abs(x - 128))); v.style.width = mic ? `${Math.min(100, level * 1.6)}%` : '0'; }, 120);

// ── the line to Asterisk ──

/** The same as usual, but it names an address and a side at once. Otherwise Asterisk waits seconds before the first picture comes. */
class Lines extends Web.SessionDescriptionHandler {
  said = ''; // as Asterisk wrote it: browsers leave out the names of the channels when one asks them
  protected override updateDirection() { return Promise.resolve(); }
  protected override setRemoteTrack() { /* the library keeps one picture only, and stops the one before */ }
  override setDescription(sdp: string, o?: any, m?: any) { this.said = sdp; return super.setDescription(sdp, o, m); }
  override getDescription(o?: any, m?: any) { return super.getDescription(o, m).then((d) => ({ ...d, body: d.body.replace(/c=IN IP4 0\.0\.0\.0/g, 'c=IN IP4 192.0.2.1').replace(/a=setup:actpass/g, 'a=setup:active') })); }
}
type Line = { ua: UserAgent; call: Inviter; h?: Lines; gone: boolean };
let line: Line | undefined, shown: Line | undefined, screenTrack: MediaStreamTrack | null = null;
const kinds = new Map<RTCRtpSender, string>();
const pc = () => line?.h?.peerConnection as RTCPeerConnection | undefined;
const pictures = new Map<string, MediaStreamTrack>(); // by the channel of the person
const ears = Object.assign(new Audio(), { autoplay: true }); if (outId) (ears as any).setSinkId?.(outId).catch(() => 0);

async function connect(sign: Any, media: () => MediaStream, over: () => void): Promise<Line> {
  const l: Any = { gone: false };
  const ua = new UserAgent({
    uri: UserAgent.makeURI(`sip:${sign['user']}@switchyard`)!, authorizationUsername: sign['user'], authorizationPassword: sign['password'], logLevel: 'error', userAgentString: 'Switchyard meeting', transportOptions: { server: location.origin.replace(/^http/, 'ws') + '/sip-ws', keepAliveInterval: 20 },
    sessionDescriptionHandlerFactory: (session: any) => (l['h'] = new Lines(session.userAgent.getLogger('meet'), async () => media(), { iceGatheringTimeout: 800, peerConnectionConfiguration: { bundlePolicy: 'max-bundle', iceServers: sign['ice'] ?? [] } } as any)),
    delegate: { onDisconnect: (e) => { if (e) end(); } },
  });
  const end = () => { if (l['gone']) return; l['gone'] = true; over(); setTimeout(() => ua.stop().catch(() => 0), 300); };
  await ua.start(); const call = new Inviter(ua, UserAgent.makeURI('sip:meet@switchyard')!, { sessionDescriptionHandlerOptions: { constraints: { audio: true, video: true } } });
  Object.assign(l, { ua, call }); call.stateChange.addListener((s) => { if (s === SessionState.Terminated) end(); }); await call.invite(); return l as Line;
}
/** After every change Asterisk says in its answer which line carries the picture of whom. */
function match() {
  const p = pc(), sdp = line?.h?.said; if (!p || !sdp) return; const by = new Map<string, string>();
  for (const m of sdp.split(/\r?\n(?=m=)/).slice(1)) { const label = /^a=label:(.+)$/m.exec(m)?.[1].trim(), mid = /^a=mid:(.+)$/m.exec(m)?.[1].trim(); if (m.startsWith('m=video') && label && mid && !/^m=video 0 /.test(m) && !/^a=(inactive|recvonly)/m.test(m)) by.set(mid, label); }
  pictures.clear(); for (const t of p.getTransceivers()) { const l = t.mid && by.get(t.mid); if (l && t.receiver.track) pictures.set(l, t.receiver.track); } tiles();
}
async function join(sign: Any) {
  const media = () => new MediaStream([beside || !sound ? silence() : sound, picture ?? black()]);
  try {
    line = await connect(sign, media, () => { line = undefined; if (view === 'in') lost(); });
    const p = pc()!; for (const t of p.getTransceivers()) kinds.set(t.sender, t.receiver.track.kind);
    p.addEventListener('track', (e) => { if (e.track.kind === 'audio' && !beside) { ears.srcObject = new MediaStream([e.track]); ears.play().catch(() => 0); } });
    p.addEventListener('signalingstatechange', () => { if (p.signalingState === 'stable') match(); });
    for (const r of p.getReceivers()) if (r.track.kind === 'audio' && !beside) ears.srcObject = new MediaStream([r.track]);
    await new Promise<void>((ok, no) => { if (line?.call.state === SessionState.Established) return ok(); line?.call.stateChange.addListener((s) => s === SessionState.Established ? ok() : s === SessionState.Terminated ? no() : 0); });
    if (!picture) put('video', null); tries = 0; tellMe(); match(); quality();
  } catch { if (view === 'in') lost(); }
}
/** The more people, the smaller the picture that everybody sends. */
function quality() {
  const n = room['people']?.filter((x: Any) => x['cam'] && !x['phone']).length ?? 1, s = pc()?.getSenders().find((x) => kinds.get(x) === 'video'); if (!s) return;
  const p = s.getParameters(); if (!p.encodings?.length) return; const [rate, less] = n <= 2 ? [1_600_000, 1] : n <= 4 ? [800_000, 1.5] : n <= 9 ? [400_000, 2] : [200_000, 3];
  if (p.encodings[0].maxBitrate !== rate) { p.encodings[0].maxBitrate = rate; p.encodings[0].scaleResolutionDownBy = less; s.setParameters(p).catch(() => 0); }
}
let tries = 0;
async function lost() { // the network broke: come back by yourself, a few times
  if (view !== 'in' || leaving) return; const s = await post('state', { ...who(), now: true }).catch(() => null); if (view !== 'in' || leaving || line) return; if (s?.['state'] === 'sent') stopped = 'The host ended the meeting for you.'; if (stopped || tries >= 4) return over(stopped || 'The connection was lost.'); tries++; note('The connection was lost. We connect again.'); poll?.abort(); setTimeout(() => { if (view === 'in' && !line) enter(true); }, tries * 1200);
}

// ── what goes on in the room ──

let run: Any | null = saved()['id'] ? saved() : null, rev = 0, last = 0, room: Any = { people: [] }, chat: Any[] = [], asking: Any[] = [], host = false, calls = false, hosts = 0, since = 0, unread = 0, side: '' | 'chat' | 'people' = '', menu = false, big = 0, hand = false, leaving = false, stopped = '', poll: AbortController | undefined, stars = 0, rated = false, told = '';
const me = () => room['people'].find((x: Any) => x['id'] === run?.['id']);
const tellMe = () => { if (run && view === 'in') post('set', { ...who(), mic, cam, hand }).catch(() => 0); };
const who = () => ({ id: run?.['id'], key: run?.['key'] });

async function enter(again = false) {
  if (busy) return; busy = true; problem = ''; if (!again) draw();
  try {
    if (!('RTCPeerConnection' in window) || !navigator.mediaDevices) throw { message: 'This browser cannot hold video meetings. Open the link in Chrome, Edge, Firefox or Safari.' };
    const r = await post('enter', { name, ticket, w: innerWidth, again, ...(run ? who() : {}) }); run = r; host = r['host']; name = r['name']; rev = 0; last = again ? last : 0; stopped = ''; leaving = false; if (!again) { chat = []; room = { people: [] }; since = 0; }
    try { sessionStorage.setItem(keep, JSON.stringify(who())); if (!ticket) localStorage.setItem('meet-name', name); } catch { /* private window */ }
    view = r['state'] === 'asking' ? 'wait' : 'in'; audio().resume().catch(() => 0); busy = false; draw(); watch(run!); tell({ state: view });
  } catch (e: any) { busy = false; if (again) return e.code === 'net' ? lost() : over(e.message); problem = e.message; draw(); }
}
async function watch(mine: Any) {
  let first = true, misses = 0;
  while (run === mine && view !== 'over' && !leaving) {
    poll = new AbortController(); let s: Any;
    try { s = await post('state', { ...who(), rev, last, now: first }, poll.signal); misses = 0; } catch (e: any) {
      if (run !== mine || leaving) return; if (e.code === 'over') return over('This meeting is over for you.'); if (++misses > 12) return over('The connection was lost.'); await new Promise((r) => setTimeout(r, 1500)); continue;
    }
    if (run !== mine || leaving) return; first = false; rev = s['rev'] ?? rev;
    if (s['state'] === 'refused' || s['state'] === 'sent') { stopped = s['state'] === 'sent' ? 'The host ended the meeting for you.' : 'The host did not let you in, or the room is full or locked.'; return over(stopped); }
    if (s['state'] === 'left' && !line) return view === 'wait' ? over('You waited too long without an answer. Try again.') : over('The meeting is over.');
    hosts = s['hosts'] ?? 0; host = s['host'] ?? host; calls = s['calls'] ?? false;
    if (s['sign']) { const was = view; view = 'in'; if (was === 'wait') { beep(); tell({ state: 'in' }); } draw(); join(s['sign']); }
    if (s['asking']) { if (s['asking'].some((a: Any) => !asking.some((b) => b['id'] === a['id']))) beep(); asking = s['asking']; }
    if (s['chat']?.length) { for (const c of s['chat']) if (c['id'] > last) { chat.push(c); last = c['id']; if (c['who'] !== run!['id'] && side !== 'chat') unread++; } }
    if (s['room']) { const m = me(); room = s['room']; since = room['since'] ? Date.parse(room['since']) : 0; const n = me(); if (n && n['muted'] && !m?.['muted']) { mic = false; if (sound) sound.enabled = false; note('The host switched off your microphone. You can switch it on again.'); } quality(); }
    if (view === 'wait') { const w = $('.hosts'); if (w) w.textContent = waits(); } else if (view === 'in') live();
  }
}
const waits = () => hosts ? 'The host knows that you are here, and lets you in soon.' : 'The host is not here yet. Leave this page open, they hear that you wait.';
function beep() { try { const a = audio(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.08, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.5); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.5); } catch { /* no sound */ } }

function over(text: string) {
  if (view === 'over') return; told = since ? clock() : ''; view = 'over'; problem = text; stopFilm(); poll?.abort(); const l = line, s = shown; line = shown = undefined; for (const x of [l, s]) if (x && !x.gone) { x.gone = true; try { x.call.state === SessionState.Established ? x.call.bye() : x.call.cancel(); } catch { /* gone already */ } setTimeout(() => x.ua.stop().catch(() => 0), 400); }
  screenTrack?.stop(); screenTrack = null; sound?.stop(); picture?.stop(); sound = picture = null; ears.srcObject = null; side = ''; menu = false; cards.clear(); D.body.classList.remove('in'); draw(); tell({ state: 'over', meeting: room['meeting_id'] ?? 0 });
}
async function leave() { leaving = true; const t = 'You left the meeting.'; if (film) await stopFilm(); navigator.sendBeacon(api + 'bye', JSON.stringify(who())); over(t); }
addEventListener('pagehide', () => { if (run && (view === 'in' || view === 'wait')) navigator.sendBeacon(api + 'bye', JSON.stringify(who())); });
addEventListener('beforeunload', (e) => { if (film) e.preventDefault(); });
const act = async (what: string, more: Any = {}) => { try { await post('host', { ...who(), do: what, ...more }); return true; } catch (e: any) { note(e.message); return false; } };

// ── showing the screen ──

async function share() {
  if (shown) return unshare();
  if (!navigator.mediaDevices.getDisplayMedia) return note('This browser cannot show a screen. Use a computer.');
  let v: MediaStream; try { v = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } } }); } catch { return; }
  try {
    const sign = await post('screen', who()); const t = (screenTrack = v.getVideoTracks()[0]); t.contentHint = 'detail'; t.addEventListener('ended', unshare);
    shown = await connect(sign, () => new MediaStream([silence(), t]), () => { shown = undefined; screenTrack?.stop(); screenTrack = null; live(); }); live();
  } catch (e: any) { v.getTracks().forEach((t) => t.stop()); screenTrack = null; note(e.message ?? 'Your screen could not be shown.'); }
}
function unshare() { const s = shown; shown = undefined; screenTrack?.stop(); screenTrack = null; if (s) { s.gone = true; try { s.call.state === SessionState.Established ? s.call.bye() : s.call.cancel(); } catch { /* gone already */ } setTimeout(() => s.ua.stop().catch(() => 0), 400); } live(); }

// ── recording the picture ──

let film: { rec: MediaRecorder; stop: () => void; id: number; part: number; from: number; line: Promise<void>; close: AudioContext } | null = null;
async function startFilm() {
  if (!room['recording'] && !(await act('record'))) return; // everybody sees the sign, and the sound is kept as well
  const c = Object.assign(D.createElement('canvas'), { width: 1280, height: 720 }), g = c.getContext('2d')!, a = new AudioContext(), to = a.createMediaStreamDestination();
  if (ears.srcObject) a.createMediaStreamSource(ears.srcObject as MediaStream).connect(to); if (sound) a.createMediaStreamSource(new MediaStream([sound])).connect(to);
  const type = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)); if (!type) return note('This browser cannot record the picture. The sound is recorded.');
  const paint = () => {
    g.fillStyle = '#0b111d'; g.fillRect(0, 0, 1280, 720); const l = [...cards.values()].filter((t) => t.el.isConnected); const screen = l.find((t) => t.person['screen_of']), rest = l.filter((t) => t !== screen);
    const cell = (t: Card, x: number, y: number, w: number, h: number) => {
      g.fillStyle = '#1a2438'; g.fillRect(x, y, w, h); const v = t.video, full = !!t.person['screen_of'];
      if (!v.hidden && v.videoWidth > 2) { const k = (full ? Math.min : Math.max)(w / v.videoWidth, h / v.videoHeight), sw = Math.min(v.videoWidth, w / k), sh = Math.min(v.videoHeight, h / k), dw = sw * k, dh = sh * k; g.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
      else { g.fillStyle = '#dbe4f5'; g.font = `600 ${Math.round(h / 5)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initials(t.person['name']), x + w / 2, y + h / 2); }
      g.font = '500 16px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const n = t.person['name'] + (full ? ': screen' : ''); g.fillStyle = 'rgba(9,14,25,.74)'; g.fillRect(x + 8, y + h - 34, Math.min(w - 16, g.measureText(n).width + 16), 26); g.fillStyle = '#fff'; g.fillText(n, x + 16, y + h - 15, w - 32);
    };
    const box = screen ? { x: 1030, y: 0, w: 250, h: 720 } : { x: 0, y: 0, w: 1280, h: 720 }; if (screen) cell(screen, 4, 4, 1018, 712);
    const n = Math.max(1, rest.length), cols = screen ? 1 : Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), w = box.w / cols, h = Math.min(box.h / rows, w); const top = box.y + (box.h - h * rows) / 2; rest.forEach((t, i) => cell(t, box.x + (i % cols) * w + 4, top + Math.floor(i / cols) * h + 4, w - 8, h - 8));
  };
  const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),80)'], { type: 'text/javascript' })), clock = new Worker(url); clock.onmessage = paint; paint(); // a hidden page paints too
  const rec = new MediaRecorder(new MediaStream([...c.captureStream(12).getVideoTracks(), ...to.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 1_500_000 });
  const f = (film = { rec, id: 0, part: 0, from: Date.now(), line: Promise.resolve(), close: a, stop: () => { clock.terminate(); URL.revokeObjectURL(url); } });
  const send = (b: Blob, done: boolean) => { f.line = f.line.then(async () => { for (let i = 0; i < 4; i++) try { const r = await fetch(`${api}picture?id=${run!['id']}&rec=${f.id}&part=${f.part}&seconds=${Math.round((Date.now() - f.from) / 1000)}${done ? '&done=1' : ''}`, { method: 'POST', headers: { 'X-Key': run!['key'] }, body: b }); if (!r.ok) throw r.status; f.id = (await r.json())['rec']; f.part++; return; } catch { await new Promise((r) => setTimeout(r, 1000)); } }); };
  rec.ondataavailable = (e) => { if (e.data.size) send(e.data, rec.state === 'inactive'); }; rec.start(5000); live();
}
async function stopFilm() { const f = film; if (!f) return; film = null; await new Promise<void>((ok) => { f.rec.onstop = () => ok(); f.rec.stop(); }); f.stop(); f.close.close(); await Promise.race([f.line, new Promise((r) => setTimeout(r, 15000))]); if (view === 'in') live(); }

// ── what is on the page ──

const clock = () => { const s = Math.max(0, Math.floor((Date.now() - since) / 1000)), h = Math.floor(s / 3600); return `${h ? h + ':' : ''}${h ? String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
setInterval(() => { const c = $('.clock'); if (c) c.textContent = since ? clock() : ''; }, 1000);
let noteTimer: any; function note(text: string) { $('.toast')?.remove(); const r = $('.room'); if (!r) { problem = text; return; } r.insertAdjacentHTML('beforeend', `<div class="toast" role="status">${esc(text)}</div>`); clearTimeout(noteTimer); noteTimer = setTimeout(() => $('.toast')?.remove(), 5000); }
const key = (a: string, i: string, label: string, cls = '', more = '') => `<button type="button" class="k ${cls}" data-a="${a}" title="${label}" aria-label="${label}">${icon(i)}${more}</button>`;
const head = () => `<header>${C['logo'] ? `<img src="${esc(C['logo'])}" alt="${esc(C['company'])}">` : esc(C['company'])}</header>`;
const pick = (kind: string, a: string, now: string, label: string) => { const l = devices.filter((d) => d.kind === kind && d.deviceId); return l.length > 1 ? `<select data-d="${a}" aria-label="${label}">${l.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === now ? 'selected' : ''}>${esc(d.label || `${label} ${i + 1}`)}</option>`).join('')}</select>` : ''; };

function draw() {
  D.body.classList.toggle('in', view === 'in');
  if (view === 'in') { if (!$('.room')) frame(); return live(); }
  let b = '';
  if (view === 'lobby') {
    const when = C['starts'] ? new Date(C['starts']).toLocaleString([], { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
    b = `<div class="two"><div><div class="look"><p class="none" ${picture ? 'hidden' : ''}>${esc(noCam || 'Your camera is off.')}</p><video autoplay muted playsinline ${picture ? '' : 'hidden'}></video><div class="bar">${beside ? '' : key('mic', mic ? 'mic' : 'nomic', mic ? 'Switch the microphone off' : 'Switch the microphone on', mic ? '' : 'off')}${key('cam', cam ? 'cam' : 'nocam', cam ? 'Switch the camera off' : 'Switch the camera on', cam ? '' : 'off')}</div></div>${beside ? '' : '<div class="vu" title="How loud you are"><span></span></div>'}<div class="gear">${beside ? '' : pick('audioinput', 'mic', micId, 'Microphone')}${pick('videoinput', 'cam', camId, 'Camera')}</div></div>
    <form novalidate><h1>${beside ? 'Show it with your camera' : esc(C['room'])}</h1>${when ? `<p class="soft">${esc(when)}</p>` : ''}<p class="soft">${beside ? 'You stay on the phone. This page only shows the picture, and you hear nothing here.' : esc(C['welcome'] || `${C['company']} meets you here. You need no app.`)}</p>${problem ? `<p class="warn bad" role="alert">${esc(problem)}</p>` : ''}${noMic ? `<p class="warn">${esc(noMic)} The others cannot hear you.</p>` : ''}${ticket ? '' : `<label>Your name<input name="name" autocomplete="name" maxlength="60" value="${esc(name)}"></label>`}<button class="go" ${busy ? 'disabled' : ''}>${busy ? 'One moment' : ticket ? 'Start' : C['waiting'] ? 'Ask to join' : 'Join now'}</button>${C['by'] ? `<p class="fine">Video by ${esc(C['by'])}</p>` : ''}</form></div>`;
  } else if (view === 'wait') b = `<div class="one"><div class="spin" aria-hidden="true"></div><h1>You are in the waiting room</h1><p class="soft hosts" role="status">${waits()}</p><button class="plain" data-a="leave">Leave</button></div>`;
  else {
    const open = C['open'] || ticket; b = `<div class="one"><h1>${open ? esc(problem || 'The meeting is over.') : C['starts'] ? 'This meeting does not take place any more.' : 'This link no longer works.'}</h1>${told ? `<p class="soft">It took ${told}.</p>` : open ? '' : `<p class="soft">Ask ${esc(C['company'])} for a new link.</p>`}
    ${told && !host && C['rate'] ? (rated ? '<p>Thank you for your stars.</p>' : `<p>How was the meeting?</p><div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-a="star" data-v="${n}" aria-label="${n} of 5 stars" class="${n <= stars ? 'on' : ''}">${icon('star', 30)}</button>`).join('')}</div>`) : ''}${open && !(framed && ticket) ? '<div class="row"><button class="plain" data-a="again">Come back in</button></div>' : ''}</div>`;
  }
  const at = D.activeElement as HTMLInputElement | null, typing = at?.name === 'name' ? at.selectionStart ?? 0 : -1;
  root.innerHTML = `<div class="lobby">${head()}${b}</div>`; if (typing >= 0) { const i = $<HTMLInputElement>('[name=name]'); i?.focus(); i?.setSelectionRange(typing, typing); } const v = $<HTMLVideoElement>('.look video'); if (v && picture) { v.srcObject = new MediaStream([picture]); if (!back) v.style.transform = 'scaleX(-1)'; }
}
function frame() {
  root.innerHTML = `<div class="room"><header></header><div class="stage"><div class="grid"></div><div class="strip" hidden></div></div><aside class="side" hidden></aside><div class="foot"></div><div class="asks" aria-live="polite"></div></div>`; cards.clear();
}
type Card = { el: HTMLElement; video: HTMLVideoElement; person: Any; track?: MediaStreamTrack }; const cards = new Map<number, Card>();
const same = new WeakMap<Element, string>(); const fill = (q: string, h: string) => { const e = $(q)!; if (same.get(e) !== h) { same.set(e, h); e.innerHTML = h; } };
function live() {
  if (view !== 'in' || !$('.room')) return; const n = room['people'].filter((x: Any) => !x['screen_of']).length;
  fill('.room>header', `<b>${beside ? 'Picture beside the call' : esc(C['room'])}</b><span class="soft clock">${since ? clock() : ''}</span>${room['recording'] ? `<span class="sign rec" role="status">${film ? 'Picture and sound are recorded' : 'Recording'}</span>` : ''}${room['locked'] ? `<span class="sign">${icon('lock', 15)}Locked</span>` : ''}`);
  const canShare = !beside && !!navigator.mediaDevices.getDisplayMedia && (C['share'] === 'all' || C['share'] === 'host' && host), cams = devices.filter((d) => d.kind === 'videoinput').length;
  fill('.foot', `${beside ? '' : key('mic', mic ? 'mic' : 'nomic', mic ? 'Switch the microphone off' : 'Switch the microphone on', mic ? '' : 'off')}${key('cam', cam ? 'cam' : 'nocam', cam ? 'Switch the camera off' : 'Switch the camera on', cam ? '' : 'off')}${cams > 1 && matchMedia('(pointer:coarse)').matches ? key('turn', 'turn', 'Use the other camera') : ''}${canShare ? key('share', 'screen', shown ? 'Stop showing your screen' : 'Show your screen', shown ? 'on' : '') : ''}${beside ? '' : key('hand', 'hand', hand ? 'Lower your hand' : 'Raise your hand', hand ? 'on' : '') + key('people', 'people', 'People', side === 'people' ? 'on' : '', n > 1 ? `<i>${n}</i>` : '')}${C['chat'] ? key('chat', 'chat', 'Chat', side === 'chat' ? 'on' : '', unread ? `<i>${unread}</i>` : '') : ''}${key('more', 'more', 'More', menu ? 'on' : '')}${key('leave', 'end', 'Leave', 'end')}${menu ? options() : ''}`);
  fill('.asks', asking.map((a) => `<div class="ask"><div><b>${esc(a['name'])}</b><span class="soft">wants to come in</span></div><button class="plain" data-a="refuse" data-v="${a['id']}">No</button><button class="go" data-a="let" data-v="${a['id']}">Let in</button></div>`).join('') + (asking.length > 2 ? '<button class="go" data-a="let_all">Let everybody in</button>' : ''));
  panel(); tiles();
}
function options() {
  const b = (a: string, i: string, t: string, c = '') => `<button type="button" data-a="${a}" class="${c}">${icon(i, 20)}${t}</button>`;
  const gear = (beside ? '' : pick('audioinput', 'mic', micId, 'Microphone') + ((ears as any).setSinkId ? pick('audiooutput', 'out', outId, 'Speaker') : '')) + pick('videoinput', 'cam', camId, 'Camera');
  return `<div class="menu">${b('copy', 'link', 'Copy the link for others')}${host ? `${b('record', 'rec', room['recording'] ? 'Stop recording' : 'Record the sound')}${film || !('MediaRecorder' in window) ? '' : b('film', 'film', 'Record picture and sound')}${beside ? '' : b(room['locked'] ? 'unlock' : 'lock', 'lock', room['locked'] ? 'Let new people in again' : 'Let nobody else in') + b('mute_all', 'nomic', 'Switch off all microphones')}${calls ? b('phone', 'phone', 'Call somebody into the meeting') : ''}` : ''}${gear ? '<hr>' + gear.replace(/<select/g, '<label><select').replace(/<\/select>/g, '</select></label>') : ''}${host ? '<hr>' + b('end', 'x', 'End the meeting for everybody', 'bad') : ''}</div>`;
}
function panel() {
  const s = $('.side')!; s.hidden = !side; if (!side) { s.dataset['k'] = ''; return; }
  if (s.dataset['k'] !== side) { s.dataset['k'] = side; s.innerHTML = `<header><h2>${side === 'chat' ? 'Chat' : 'People'}</h2><button class="x" data-a="shut" aria-label="Close">${icon('x', 20)}</button></header><div class="list"></div>${side === 'chat' ? `<form data-f="say"><textarea name="text" rows="1" maxlength="2000" placeholder="Write to everybody" aria-label="Write to everybody"></textarea><button class="k on" aria-label="Send">${icon('send', 20)}</button></form>` : ''}`; if (side === 'chat') $<HTMLElement>('.side textarea')?.focus(); }
  const l = s.querySelector('.list')!, down = l.scrollHeight - l.scrollTop - l.clientHeight < 60;
  const h = side === 'chat' ? chat.map((c) => `<div class="msg"><b>${esc(c['who'] === run?.['id'] ? 'You' : c['name'])}</b><time>${new Date(c['at']).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time><p>${links(c['text'])}</p></div>`).join('') || '<p class="soft">Nobody has written yet.</p>'
    : room['people'].filter((x: Any) => !x['screen_of']).map((x: Any) => `<div class="p"><div>${esc(x['name'])}${x['id'] === run?.['id'] ? ' (you)' : ''}<span class="soft">${x['host'] ? ', host' : x['phone'] ? ', by phone' : ''}</span></div>${x['hand'] ? icon('hand', 19) : ''}${host && x['id'] !== run?.['id'] && x['mic'] ? `<button class="x" data-a="mute" data-v="${x['id']}" title="Switch off the microphone" aria-label="Switch off the microphone of ${esc(x['name'])}">${icon('mic', 19)}</button>` : icon(x['mic'] ? 'mic' : 'nomic', 19)}${host && x['id'] !== run?.['id'] ? `${!x['host'] && !x['phone'] ? `<button class="x" data-a="host" data-v="${x['id']}" title="Make a host" aria-label="Make ${esc(x['name'])} a host">${icon('star', 18)}</button>` : ''}<button class="x" data-a="kick" data-v="${x['id']}" title="Send out" aria-label="Send ${esc(x['name'])} out">${icon('x', 19)}</button>` : ''}</div>`).join('');
  if (same.get(l) !== h) { same.set(l, h); l.innerHTML = h; if (side === 'chat' && down) l.scrollTop = l.scrollHeight; }
}
function tiles() {
  const g = $('.grid'), s = $('.strip'); if (!g || !s) return; const l: Any[] = [...room['people']]; if (!me()) l.unshift({ id: run?.['id'] ?? 0, name, mic, cam }); // until the room knows me
  const mine = (p: Any) => p['id'] === run?.['id'], ids = new Set(l.map((p) => p['id'])); for (const [id, c] of cards) if (!ids.has(id)) { c.el.remove(); cards.delete(id); }
  for (const p of l) {
    let c = cards.get(p['id']); if (!c) { const el = D.createElement('button'); el.className = 'tile'; el.type = 'button'; el.dataset['a'] = 'big'; el.dataset['v'] = p['id']; el.innerHTML = '<div class="who"></div><video autoplay muted playsinline hidden></video><div class="name"></div>'; c = { el, video: el.querySelector('video')!, person: p }; cards.set(p['id'], c); }
    c.person = p; const own = mine(p), ownScreen = p['screen_of'] && p['screen_of'] === run?.['id'], m = own ? mic : p['mic'], on = p['screen_of'] ? true : own ? cam : p['cam'], t = own ? picture ?? undefined : ownScreen ? screenTrack ?? undefined : pictures.get(p['channel']);
    if (c.track !== t) { c.track = t; c.video.srcObject = t ? new MediaStream([t]) : null; if (t) c.video.play().catch(() => 0); } c.video.hidden = !(t && on && !p['phone']);
    c.el.classList.toggle('me', own); c.el.classList.toggle('back', back); c.el.classList.toggle('screen', !!p['screen_of']); c.el.classList.toggle('talks', !!p['talks'] && m);
    const label = p['screen_of'] ? `${icon('screen', 16)}<span>${esc(p['name'])}: screen</span>` : `${m || beside ? '' : icon('nomic', 16)}${p['phone'] ? icon('phone', 15) : ''}<span>${own ? 'You' : esc(p['name'])}</span>`; const n = c.el.querySelector('.name')!; if (same.get(n) !== label) { same.set(n, label); n.innerHTML = label; }
    const w = c.el.querySelector('.who')!; if (w.textContent !== initials(p['name'])) w.textContent = initials(p['name']); const h = c.el.querySelector('.hand'); if (p['hand'] && !h) c.el.insertAdjacentHTML('beforeend', `<div class="hand" title="Raised hand">${icon('hand', 18)}</div>`); else if (!p['hand']) h?.remove();
  }
  if (big && !cards.has(big)) big = 0; const first = big || l.find((p) => p['screen_of'])?.['id'] || 0; s.hidden = !first || l.length < 2;
  for (const p of l) { const el = cards.get(p['id'])!.el, to = first && p['id'] !== first ? s : g; if (el.parentElement !== to) { to.append(el); cards.get(p['id'])!.video.play().catch(() => 0); } } size();
}
function size() { // as large as they fit
  const g = $('.grid'); if (!g) return; const n = g.children.length, W = g.clientWidth, H = g.clientHeight; if (!n || !W || !H) return; const one = n === 1 && (g.children[0] as HTMLElement).classList.contains('screen'); let w = 0, h = 0;
  for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), cw = (W - 10 * (c - 1)) / c, ch = (H - 10 * (r - 1)) / r, x = Math.min(cw, ch * 16 / 9); const y = Math.min(ch, x * 3 / 4); if (x * y > w * h) { w = x; h = Math.min(ch, Math.max(x * 9 / 16, W < 600 ? y : 0)); } } if (one || n === 1 && W < 600) { w = W; h = H; }
  for (const e of g.children as any) { e.style.width = `${Math.floor(w)}px`; e.style.height = `${Math.floor(h)}px`; }
}
new ResizeObserver(size).observe(root); addEventListener('resize', size);

// ── what people press ──

const todo: Record<string, (v: number) => any> = {
  mic: async () => { mic = !mic; if (mic && !sound) await takeMic(); if (sound) sound.enabled = mic; else if (noMic) note(noMic); tellMe(); draw(); },
  cam: async () => { cam = !cam; await takeCam(); if (noCam) note(noCam); tellMe(); draw(); },
  turn: async () => { back = !back; camId = ''; cam = true; await takeCam(); tellMe(); draw(); },
  share, hand: () => { hand = !hand; tellMe(); live(); }, people: () => { side = side === 'people' ? '' : 'people'; menu = false; live(); size(); }, chat: () => { side = side === 'chat' ? '' : 'chat'; unread = 0; menu = false; live(); size(); }, shut: () => { side = ''; live(); size(); },
  more: async () => { menu = !menu; await look(); live(); }, leave, again: () => { view = 'lobby'; problem = ''; told = ''; stars = 0; rated = false; cam = !(beside && ticket); mic = !beside; begin(); }, big: (v) => { big = big === v ? 0 : v; tiles(); },
  copy: async () => { menu = false; live(); await navigator.clipboard.writeText(location.origin + location.pathname).then(() => note('The link is copied.'), () => note(location.origin + location.pathname)); },
  record: async () => { menu = false; if (film) await stopFilm(); await act('record'); live(); }, film: () => { menu = false; startFilm(); live(); }, lock: () => { menu = false; act('lock'); }, unlock: () => { menu = false; act('unlock'); }, mute_all: () => { menu = false; act('mute_all'); live(); },
  phone: () => { menu = false; live(); const n = prompt('Which number shall we call into the meeting?'); if (n?.trim()) act('call', { phone: n }).then((ok) => ok && note('It rings there now.')); }, end: async () => { menu = false; if (!confirm('End the meeting for everybody?')) return live(); if (film) await stopFilm(); leaving = true; await act('end'); over('You ended the meeting.'); },
  let: (v) => { asking = asking.filter((a) => a['id'] !== v); act('let', { who: v }); live(); }, refuse: (v) => { asking = asking.filter((a) => a['id'] !== v); act('refuse', { who: v }); live(); }, let_all: () => { asking = []; act('let_all'); live(); },
  mute: (v) => act('mute', { who: v }), host: (v) => act('host', { who: v }), kick: (v) => act('kick', { who: v }), star: async (v) => { stars = v; draw(); await post('rate', { ...who(), stars: v }).catch(() => 0); rated = true; draw(); },
};
root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) todo[b.dataset['a']!]?.(Number(b.dataset['v'] ?? 0)); else if (menu && !(e.target as HTMLElement).closest('.menu')) { menu = false; live(); } });
root.addEventListener('change', async (e) => { const t = e.target as HTMLSelectElement, d = t.dataset?.['d']; if (!d) return; try { localStorage.setItem(`meet-${d}`, t.value); } catch { /* private window */ } if (d === 'mic') { micId = t.value; await takeMic(); } else if (d === 'cam') { camId = t.value; back = false; cam = true; await takeCam(); } else { outId = t.value; (ears as any).setSinkId(outId).catch(() => 0); } tellMe(); draw(); });
root.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.name === 'name') name = t.value; });
root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && (e.target as HTMLElement).matches('.side textarea')) { e.preventDefault(); (e.target as HTMLTextAreaElement).form!.requestSubmit(); } });
root.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target as HTMLFormElement;
  if (f.dataset['f'] === 'say') { const t = f.elements.namedItem('text') as HTMLTextAreaElement, text = t.value; if (!text.trim()) return; t.value = ''; await post('say', { ...who(), text }).catch((x) => { t.value = text; note(x.message); }); return; }
  enter();
});
addEventListener('keydown', (e) => { if (view !== 'in' || (e.target as HTMLElement).closest?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'm' && !beside) todo['mic'](0); if (e.key === 'v') todo['cam'](0); if (e.key === 'Escape' && (menu || side)) { menu = false; side = ''; live(); size(); } });
async function begin() { draw(); if (!navigator.mediaDevices?.getUserMedia) { noMic = 'This browser has no camera and microphone for websites.'; return draw(); } await Promise.all([beside ? 0 : takeMic(), takeCam()]); await look(); if (view === 'lobby') draw(); }
navigator.mediaDevices?.addEventListener?.('devicechange', look);
if (view === 'lobby') begin(); else draw(); tell({ state: 'ready' });
