# Switchyard dialer SDK

The phone of the call centre inside any web page: a CRM, a help desk, a shop admin. One script, no framework.

## Set up

1. In the panel open **Integrations, API keys**. Add a key with the scope `dialer`. Under *Allowed websites* enter the origin of your site, such as `https://crm.example.com`.
2. On **your server**, exchange the key for a token of the signed-in agent. The key must never reach the browser.

```js
app.post('/dialer-token', requireLogin, async (req, res) => {
  const r = await fetch('https://calls.example.com/v1/dialer/token', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.DIALER_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent_email: req.user.email }),   // or { extension: '101' }
  });
  res.status(r.status).json(await r.json());                 // { token, expires_in: 3600 }
});
```

3. On the page:

```html
<script src="https://calls.example.com/sdk/dialer.js"></script>
<script>
  const phone = Switchyard.dialer({
    url: 'https://calls.example.com',
    token: () => fetch('/dialer-token', { method: 'POST' }).then((r) => r.json()).then((j) => j.token),
    clickToCall: true,
  });
  phone.on('incoming', (call) => openCustomer(call.number));
  phone.on('ended', (call) => logCall(call));
</script>
<button data-phone="+923005551000">Call Rabia</button>
```

A token lives for one hour. The dialer asks your function for the next one by itself.

## Options

| Option | Meaning |
|---|---|
| `url` | Address of the call centre. Needed. |
| `token` | A function (or text) that gives a token. Needed. |
| `container` | Element or selector to draw into. Without it the dialer floats at the bottom right. |
| `ui: false` | No window. Build your own with the methods and events. |
| `theme` | `light`, `dark` or `auto`. |
| `accent` | A colour of your brand. |
| `clickToCall` | Every element with `data-phone` starts a call. |
| `open` | Start opened. `false` also keeps it closed when a call arrives. |

## Methods

`dial(number)`, `answer()`, `decline()`, `hangup()`, `hold()`, `resume()`, `mute(on?)`, `key(digit)`, `park()`,
`pauseRecording()`, `resumeRecording()`,
`transfer(to, talkFirst?)` where `to` is a number, `{ user: id }` or `{ queue: id }`, `handOver()`, `joinAll()`, `backToCaller()`,
`directory()`, `setState('available' | 'break' | 'offline', reason?)`, `save(callId, { outcomeId, notes, tags, callbackAt })`, `show(open)`, `destroy()`.

Methods that talk to the server return a promise. It fails with an error that has a `code` and a readable `message`.

Read `phone.call`, `phone.state`, `phone.phone`, `phone.muted` and `phone.desk` (outcomes, breaks, queues) at any time.

## Card details

The recording goes silent while a customer gives card details, and nobody can listen in. The dialer does it by itself:

- while the cursor is in a card field: `autocomplete="cc-number"` and its relatives, names such as `card_number` or `cvv`, frames of payment services such as Stripe, and everything inside an element with `data-card`;
- on the pages that your administrator entered under Call centre, Recording rules.

It goes on a few seconds after the person has left the field or the page. `pauseRecording()` and `resumeRecording()` do the same by hand.
Without the dialer, your server can send `POST /v1/calls/{id}/recording`.

## Events

`on(event, fn)` returns a function that stops listening.

| Event | You get |
|---|---|
| `ready` | `{ extension }` when the phone can take calls |
| `state` | `{ state, reason }` |
| `incoming`, `outgoing` | the call |
| `answered`, `changed`, `ended` | the call |
| `saved` | `{ callId, outcome, notes }` |
| `error` | `{ code, message }` |

A call has `id, direction, number, name, contactId, status, queue, startedAt, connectedAt, recording, recordingPausedAt, recordingGoesOnAt, consult, consultTo, orderNumber, variables`.

## Good to know

- The page must use `https` (or `localhost`), or the browser gives no microphone.
- With a content security policy, allow the call centre in `script-src` and `connect-src` (both `https:` and `wss:`), and `media-src blob:`.
- The dialer lives in a shadow root. Your styles cannot break it, and it cannot break yours.
- The token can only use the desk of that one agent. It cannot read reports, settings or other agents' calls. Revoking the API key ends it at once.
- Only one tab can hold the phone. When it closes, the next tab takes over.

Build it with `npm run sdk`. Try it at `/sdk/demo.html`.
