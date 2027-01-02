/*! Switchyard. The call window for visitors of a website: one call, without a phone. */
import { Inviter, SessionState, UserAgent } from 'sip.js';

type Any = Record<string, any>;
const C: Any = JSON.parse(document.body.dataset['config']!), D = document, api = `/webcall/${C['id']}/`;
const I: Record<string, string> = {
  phone: 'M6.500 3.500h3l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2 2A15.500 15.500 0 0 1 4.500 5.500a2 2 0 0 1 2-2z', end: 'M3 14.500c0-6 18-6 18 0v1.500l-4.500 1-1-3.500h-7l-1 3.500L3 16z', down: 'M6 9l6 6 6-6', x: 'M6 6l12 12M18 6L6 18',
  mic: 'M12 4a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0v-5A2.500 2.500 0 0 0 12 4zM6 11.500a6 6 0 0 0 12 0M12 17.500V21', off: 'M4 4l16 16M9.500 9.500v2a2.500 2.500 0 0 0 3.800 2.100M14.500 11V6.500a2.500 2.500 0 0 0-4.700-1.200M6 11.500a6 6 0 0 0 9 5.200M18 11.500a6 6 0 0 1-.6 2.600M12 17.500V21',
  camera: 'M4 7h3l2-2.500h6L17 7h3v12H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', keys: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01', star: 'M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6-5.300-3-5.300 3 1.100-6-4.400-4.200 6-.8z', ok: 'M5 12.500l4.500 4.500L19 7.500',
};
const icon = (n: string, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"${n === 'keys' ? ' style="stroke-width:3"' : ''}><path d="${I[n]}"/></svg>`;
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FIELDS: Record<string, [string, string, string]> = { name: ['Your name', 'text', 'name'], phone: ['Phone number', 'tel', 'tel'], email: ['Email address', 'email', 'email'] };

let view: 'form' | 'calling' | 'over' | 'back' | 'sent' = C['open'] ? 'form' : 'back';
let page: Any = {}, who: Any | null = null, known: Any = C['who'] ?? {}, typed: Any = { ...known }, bad: Any = {}, problem = '', busy = false;
let run: Any | null = null, state = 'calling', place = 0, by = '', since = 0, muted = false, pad = false, weak = false, stars = 0, rated = false, talked = false, told = '', ending = false, camera = '';
let ua: UserAgent | undefined, call: Inviter | undefined, timers: any[] = []; const audio = Object.assign(new Audio(), { autoplay: true });

const paint = () => { const h = D.documentElement; h.dataset['look'] = C['look']; h.style.setProperty('--al', C['light']); h.style.setProperty('--ad', C['dark']); };
const root = D.createElement('main'); D.body.append(root); if (C['framed']) D.body.classList.add('in');
const say = (m: unknown) => { if (C['framed'] && parent !== window) parent.postMessage({ sycall: m }, '*'); };
const clock = () => { const s = Math.max(0, Math.floor((Date.now() - since) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const post = async (act: string, body: Any) => {
  let r: Response; try { r = await fetch(api + act, { method: 'POST', body: JSON.stringify(body) }); } catch { throw { message: 'No connection. Check your internet and try again.' }; }
  if (r.status === 204) return {}; const j = await r.json().catch(() => ({})); if (!r.ok) throw { code: j.error?.code, field: j.error?.field, message: j.error?.message ?? 'This did not work. Try again.' }; return j;
};

addEventListener('message', (e) => {
  if (e.source !== parent || !e.data?.sycall || typeof e.data.sycall !== 'object') return;
  if (C['preview']) { if (e.origin === location.origin) { Object.assign(C, e.data.sycall); typed = {}; view = C['open'] ? 'form' : 'back'; paint(); draw(); } return; }
  const m: Any = e.data.sycall; page = { page: m['page'], title: m['title'] }; who = m['who']?.signature ? m['who'] : null; chat = m['chat'] ?? null;
  const a: Any = m['about'] ?? {}; for (const k of ['name', 'phone', 'email', 'topic']) if (typeof a[k] === 'string' && a[k]) typed[k] = a[k];
  if (who) known = { name: who['name'], email: who['email'], phone: who['phone'], sure: true };
  else if (chat) { for (const k of ['name', 'phone', 'email']) typed[k] ||= chat[k] ?? ''; }
  if (view === 'form' || view === 'back') draw();
});
let chat: Any | null = null;

function fields(back: boolean) {
  const need = new Set<string>(C['must']); let l: string[] = [...C['ask']]; if (back) { need.add('phone'); need.delete('email'); l = ['name', 'phone']; }
  if (known['sure']) l = l.filter((k) => !known[k] && need.has(k) || k === 'phone' && back && !known['phone']);
  return (C['topics'].length ? `<label for="topic">What is it about?<select id="topic" name="topic" ${bad['topic'] ? 'aria-invalid="true"' : ''}><option value="">Choose</option>${C['topics'].map((t: string) => `<option${typed['topic'] === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${bad['topic'] ? `<span class="err" role="alert">${esc(bad['topic'])}</span>` : ''}</label>` : '')
    + l.map((k) => `<label for="${k}"><span>${FIELDS[k][0]}${need.has(k) ? '' : ' <i>optional</i>'}</span><input id="${k}" name="${k}" type="${FIELDS[k][1]}" autocomplete="${FIELDS[k][2]}" maxlength="150" value="${esc(typed[k])}" ${bad[k] ? 'aria-invalid="true"' : ''}>${bad[k] ? `<span class="err" role="alert">${esc(bad[k])}</span>` : ''}</label>`).join('')
    + (back ? `<label for="note"><span>What is it about? <i>optional</i></span><textarea id="note" name="note" maxlength="300">${esc(typed['note'])}</textarea></label>`.replace('What is it about?', C['topics'].length ? 'Anything we should know?' : 'What is it about?') : '') + '<div class="trap" aria-hidden="true"><input name="company" tabindex="-1" autocomplete="off"></div>';
}

function draw() {
  const at = (D.activeElement as HTMLElement)?.id, head = `<header><b>${esc(C['title'])}</b>${C['framed'] ? `<button type="button" data-a="close" aria-label="${view === 'calling' ? 'Make the window small, the call goes on' : 'Close'}">${icon(view === 'calling' ? 'down' : 'x')}</button>` : ''}</header>`; if (C['preview'] && !C['title']) return;
  const wrong = problem ? `<p class="warn bad" role="alert">${esc(problem)}</p>` : ''; let b = '';
  if (view === 'form') b = `<section><p>${esc(C['welcome'])}</p>${wrong}<form novalidate>${known['sure'] && known['name'] ? `<p class="soft">You are signed in as <b>${esc(known['name'])}</b>.</p>` : ''}${fields(false)}<button class="go" ${busy ? 'disabled' : ''}>${icon('phone')}${busy ? 'One moment' : 'Call now'}</button></form>${C['notice'] ? `<p class="fine">${esc(C['notice'])}</p>` : ''}<p class="fine">Your browser asks for the microphone. It is only used during the call.</p></section>`;
  if (view === 'back') b = C['closed'] === 'callback' ? `<section><p>${esc(C['open'] ? 'Leave your number, and we call you.' : C['away'])}</p>${wrong}<form novalidate>${fields(true)}<button class="go" ${busy ? 'disabled' : ''}>Call me back</button></form>${C['open'] ? '<button class="plain" type="button" data-a="again">Back to the call</button>' : ''}</section>` : `<section class="call"><div class="face">${icon('phone', 34)}</div><p>${esc(C['away'])}</p></section>`;
  if (view === 'sent') b = `<section class="call"><div class="face">${icon('ok', 36)}</div><h1>We call you back</h1><p class="soft">${C['open'] ? 'As soon as somebody is free.' : 'When we are open again.'}</p></section>`;
  if (view === 'calling') {
    const t = state === 'talking' || state === 'held';
    b = `<section class="call ${t ? '' : 'wait'}"><div class="face">${icon('phone', 34)}</div><h1 aria-live="polite">${esc(ending ? 'The call ends' : state === 'talking' ? by || 'You are connected' : state === 'held' ? 'One moment, please' : state === 'waiting' ? place > 1 ? `You are number ${place} in line` : 'You are next' : 'Calling')}</h1><p class="${t ? 'time' : 'soft'}" id="t">${t ? clock() : esc(state === 'waiting' ? 'Somebody will be with you soon.' : 'Connecting you')}</p>${state === 'held' ? '<p class="soft">You are on hold.</p>' : ''}${camera && t ? `<div class="show"><p>${esc(by || 'We')} would like to see what you see.</p><a id="camera" href="${esc(camera)}" target="_blank" rel="noopener">${icon('camera')}Show your camera</a></div>` : ''}
      <div class="tools"><button type="button" id="mute" data-a="mute" aria-pressed="${muted}">${icon(muted ? 'off' : 'mic')}${muted ? 'Unmute' : 'Mute'}</button><button type="button" id="pad" data-a="pad" aria-pressed="${pad}">${icon('keys')}Keypad</button><button type="button" id="end" class="end" data-a="end">${icon('end')}End</button></div>
      ${pad ? `<div class="keys">${'123456789*0#'.split('').map((k) => `<button type="button" id="k${k}" data-a="key" data-v="${k}">${k}</button>`).join('')}</div>` : ''}${weak ? '<p class="warn">Your connection is weak. Stay close to the router, or close other programs.</p>' : ''}</section>`;
  }
  if (view === 'over') b = `<section class="call"><div class="face">${icon(talked ? 'ok' : 'phone', 34)}</div><h1>${talked ? 'Thank you for your call' : 'The call has ended'}</h1>${told ? `<p class="soft">${told} minutes</p>` : ''}${wrong}
      ${talked && C['rate'] ? rated ? '<p>Thank you for your answer.</p>' : `<p id="q">How did we do?</p><div class="stars" role="group" aria-labelledby="q">${[1, 2, 3, 4, 5].map((n) => `<button type="button" id="s${n}" data-a="star" data-v="${n}" aria-label="${n} of 5 stars" class="${n <= stars ? 'on' : ''}">${icon('star', 32)}</button>`).join('')}</div>` : ''}
      <button class="plain" type="button" data-a="again" style="padding:0 22px;margin-top:12px">Call again</button>${!talked && C['closed'] === 'callback' ? '<button class="plain" type="button" data-a="back" style="padding:0 22px">Have us call you</button>' : ''}</section>`;
  root.innerHTML = head + b + (C['by'] ? `<footer>With ${esc(C['by'])}</footer>` : '');
  if (at) D.getElementById(at)?.focus({ preventScroll: true });
}

root.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.name && t.name !== 'company') { typed[t.name] = t.value; delete bad[t.name]; } });
root.addEventListener('submit', async (e) => {
  e.preventDefault(); if (busy || C['preview']) return; const f = new FormData(e.target as HTMLFormElement), b: Any = { ...page, w: screen.width, who, chat, company: f.get('company') };
  for (const k of ['name', 'phone', 'email', 'topic', 'note']) b[k] = typed[k] ?? '';
  busy = true; bad = {}; problem = ''; draw();
  const no = (x: any) => { if (x.field && (FIELDS[x.field] || x.field === 'topic')) bad = { [x.field]: x.message }; else problem = x.message; if (x.code === 'busy' && C['closed'] === 'callback') view = 'back'; };
  if (view === 'back') { try { await post('callback', b); view = 'sent'; } catch (x) { no(x); } busy = false; draw(); return; }
  try {
    const mic = await listen(); const p = await post('start', b).catch((x) => { mic.getTracks().forEach((t) => t.stop()); throw x; }); mic.getTracks().forEach((t) => t.stop());
    busy = false; await dial(p);
  } catch (x) { busy = false; no(x); draw(); }
});
root.addEventListener('click', (e) => {
  const t = (e.target as Element).closest('[data-a]') as HTMLElement | null; if (!t) return; const v = t.dataset['v'] ?? '';
  switch (t.dataset['a']) {
    case 'close': say('close'); break;
    case 'mute': muted = !muted; (call?.sessionDescriptionHandler as any)?.peerConnection?.getSenders().forEach((s: RTCRtpSender) => s.track && (s.track.enabled = !muted)); draw(); break;
    case 'pad': pad = !pad; draw(); break;
    case 'key': (call?.sessionDescriptionHandler as any)?.sendDtmf(v, { duration: 120, interToneGap: 60 }); break;
    case 'end': hang(); break;
    case 'star': stars = +v; draw(); post('rate', { id: run!['id'], key: run!['key'], stars }).then(() => { rated = true; draw(); D.querySelector<HTMLElement>('[data-a=again]')?.focus(); }, (x) => { problem = x.message; draw(); }); break;
    case 'again': view = 'form'; problem = ''; bad = {}; draw(); break;
    case 'back': view = 'back'; problem = ''; bad = {}; draw(); break;
  }
});

async function listen(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw { message: 'This browser cannot make calls. Open the page in Chrome, Edge, Firefox or Safari.' };
  try { return await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e: any) {
    throw { message: e?.name === 'NotAllowedError' ? 'We cannot hear you: the microphone is blocked. Allow it in the address bar of your browser, then call again.' : e?.name === 'NotFoundError' ? 'We found no microphone. Connect one, then call again.' : 'The microphone does not work. Another program may be using it.' };
  }
}

async function dial(p: Any) {
  run = p; view = 'calling'; state = 'calling'; place = 0; by = camera = ''; since = 0; muted = pad = weak = rated = talked = ending = false; stars = 0; told = ''; draw(); say({ state: 'calling' });
  ua = new UserAgent({ uri: UserAgent.makeURI(`sip:${p['user']}@switchyard`)!, authorizationUsername: p['user'], authorizationPassword: p['password'], transportOptions: { server: location.origin.replace(/^http/, 'ws') + '/sip-ws', keepAliveInterval: 20 }, sessionDescriptionHandlerFactoryOptions: { iceGatheringTimeout: 800, peerConnectionConfiguration: { iceServers: p['ice'] ?? [] } }, logLevel: 'error', userAgentString: 'Switchyard web call', delegate: { onDisconnect: (e) => { if (e) over('The connection was lost.'); } } });
  try {
    await ua.start(); const c = (call = new Inviter(ua, UserAgent.makeURI('sip:call@switchyard')!, { sessionDescriptionHandlerOptions: { constraints: { audio: true, video: false } } }));
    c.stateChange.addListener((s) => {
      if (s === SessionState.Established) { audio.srcObject = (c.sessionDescriptionHandler as any).remoteMediaStream; audio.play().catch(() => 0); }
      if (s === SessionState.Terminated) over('');
    });
    await c.invite({ requestDelegate: { onReject: (r) => over(r.message.statusCode === 486 || r.message.statusCode === 503 ? 'All lines are busy. Try again in a few minutes.' : 'The call did not get through. Try again.') } });
  } catch { over('The call did not get through. Try again.'); return; }
  timers = [setInterval(ask, 1500), setInterval(() => { const t = D.getElementById('t'); if (t && since && (state === 'talking' || state === 'held')) t.textContent = clock(); }, 500), setInterval(look, 4000)];
}
async function ask() {
  const mine = run; if (!mine || view !== 'calling') return; const s = await post('state', { id: mine['id'], key: mine['key'] }).catch(() => null); if (!s || mine !== run || view !== 'calling' || s['status'] === 'ended') return;
  const was = [state, place, by, camera].join(); state = s['status']; place = s['place'] ?? 0; by = s['with'] ?? by; camera = s['camera'] ?? '';
  if (state === 'talking' && !since) { since = Date.now(); talked = true; } if (was !== [state, place, by, camera].join()) { draw(); say({ state, since }); }
}
let lost = 0, got = 0;
async function look() { // says so when the connection is bad
  const pc: RTCPeerConnection | undefined = (call?.sessionDescriptionHandler as any)?.peerConnection; if (!pc) return; let l = 0, g = 0, rtt = 0;
  (await pc.getStats()).forEach((r: any) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') { l = r.packetsLost; g = r.packetsReceived; } if (r.type === 'candidate-pair' && r.nominated) rtt = r.currentRoundTripTime ?? 0; });
  const share = (l - lost) / Math.max(1, l - lost + g - got), is = share > 0.08 || rtt > 0.6; lost = l; got = g; if (is !== weak && view === 'calling') { weak = is; draw(); }
}
function hang() {
  const c = call; if (!c || ending) return; ending = true; draw();
  if (c.state === SessionState.Established) c.bye().catch(() => over('')); else if (c.state === SessionState.Establishing) c.cancel().catch(() => over('')); else over('');
  setTimeout(() => { if (call === c && view === 'calling') over(''); }, 3000);
}
function over(why: string) {
  if (view !== 'calling') return; timers.forEach(clearInterval); timers = []; if (since) told = clock(); view = 'over'; problem = why; audio.srcObject = null; const u = ua; ua = undefined; call = undefined; lost = got = 0;
  if (!talked && run) { const r = run; setTimeout(() => post('state', { id: r['id'], key: r['key'] }).then((s: Any) => { if (s['talked'] && run === r && view === 'over') { talked = true; problem = ''; draw(); } }, () => 0), 500); }
  if (!talked && run) post('bye', { id: run['id'], key: run['key'] }).catch(() => 0); setTimeout(() => u?.stop().catch(() => 0), 300); draw(); say({ state: 'ended' }); D.querySelector<HTMLElement>('.stars button, [data-a=again]')?.focus();
}
addEventListener('pagehide', () => { if (view === 'calling') { call?.state === SessionState.Established ? call.bye() : call?.cancel?.(); } });
addEventListener('beforeunload', (e) => { if (view === 'calling' && !C['framed']) e.preventDefault(); });
draw(); say('ready');
