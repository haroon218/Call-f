const $ = (id) => document.getElementById(id); let phone;
const log = (type, e) => { $('log').textContent = new Date().toLocaleTimeString() + '  ' + type + '  ' + JSON.stringify(e) + '\n' + $('log').textContent; };
$('f').addEventListener('submit', (ev) => {
  ev.preventDefault(); phone?.destroy();
  phone = Switchyard.dialer({ url: location.origin, open: true, clickToCall: true, token: async () => {
    const r = await fetch('/v1/dialer/token', { method: 'POST', headers: { Authorization: 'Bearer ' + $('key').value.trim(), 'Content-Type': 'application/json' }, body: JSON.stringify({ agent_email: $('email').value.trim() }) });
    const j = await r.json(); if (!r.ok) { log('error', j.error); throw new Error(j.error.message); } return j.token; } });
  for (const t of ['ready', 'state', 'incoming', 'outgoing', 'answered', 'ended', 'saved', 'error']) phone.on(t, (e) => log(t, e));
  window.phone = phone;
});
