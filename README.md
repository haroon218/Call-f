# Switchyard web app and dialer SDK

The Angular app of Switchyard: agent desk with a browser phone, live floor, call-flow builder, CRM, order confirmation, dialer campaigns, WhatsApp, Messenger, Instagram and ads, reports, and the platform pages for the owner. The server is in [call-b](https://github.com/haroon218/Call-b).

```sh
npm ci
npm run build     # also builds the dialer SDK; the server serves dist/call-f/browser
npm start         # development server on :4200, passes API calls to :8080
```

| Folder | Holds |
|---|---|
| `src/app/core` | Sign-in and API, live events, browser phone, agent state, icons |
| `src/app/kit` | Tables and forms made from the server's schema, charts, call panel, contact view |
| `src/app/pages` | One file for each page |
| `sdk` | The dialer for other websites: [how to use it](sdk/README.md) |
| `tests` | Browser tests with real calls. Start `call-b/scripts/dev-up.sh --seed` and `call-b/tests/world/up.sh` first, then `node tests/calls.cjs` |
| `tests/handbook` | Makes the handbook as a PDF from the running panel: `fill.py`, `stories.cjs`, `collect.cjs admin`, `collect.cjs super`, then `build.py OUT.pdf`. Words are in `guide.md`, `pages.txt` and `parts.json` |
