bloodtrail is an open source npm package (MIT) that adds session replay to other people's web apps: a recorder, a player, a dashboard and a server handler. `README.md` is what users read, so keep it in step with the code.

Run `npm run check`, `npm test` and `npm run build` after edits. `npm run demo` starts a demo shop on http://localhost:3000 with the dashboard on `/admin`. Its Pay button is broken on purpose.

- `src/recorder.ts` (`bloodtrail`): runs in visitors' browsers. Anything private must be masked here, before it leaves the browser. Keep it small, and safe to import on a server.
- `src/ui/` (`bloodtrail/player`): the player and the dashboard, plain DOM in a shadow root. Styles are in `styles.ts`. They must work inside any app, so use container queries, never `document` styles or the address bar.
- `src/react.tsx` (`bloodtrail/react`): thin wrappers. No logic that non-React users would miss.
- `src/server/` (`bloodtrail/server`): the handler (web `Request` to `Response`), file and Postgres storage, the Node adapter. `visits.ts` checks what the recorder sends. Do not compress in the handler: Next.js would compress it again.
- `test/`: `storage.ts` holds what every storage has to do; new storages run it too.
- `examples/node`: no framework, no bundler. `examples/next`: Next.js.
- `site/`: the public front page, plain static files. Its replay is drawn in `site.js`, so keep the steps and wording there in line with `examples/node` and `src/ui/player.ts`.

Decisions: rrweb does the recording and is pinned to an exact version. `authorize` has no default, so nobody publishes recordings by accident. A visit is one browser tab, until 30 minutes without activity. Never commit `data/`.
