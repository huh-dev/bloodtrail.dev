# bloodtrail

Session replay for your own app. When something breaks, see what the visitor did just before.

bloodtrail is a package, not a service. Your app gets a recorder, a replay player, a dashboard and one server route. Recordings go to your own storage and nowhere else.

- **Private by default.** Everything people type is masked in their browser, before it is sent.
- **Steps, not just video.** Pages, clicks, rage clicks and errors are marked on the timeline.
- **It asks.** When something breaks, the visitor can write what happened. You read it next to the replay.
- **Fits your app.** Your sign-in decides who can watch. The player goes on any page, such as a support ticket.

## Add it to a Next.js app

```sh
npm install bloodtrail
```

**1. The server route.** `authorize` decides who may watch, so check your own session there.

```ts
// app/api/bloodtrail/[...path]/route.ts
import { createBloodtrail, fileStorage } from 'bloodtrail/server';
import { getSession } from '@/lib/session'; // yours

const trail = createBloodtrail({
  storage: fileStorage('data'),
  authorize: async () => (await getSession())?.role === 'admin',
});

export const GET = trail.handler;
export const POST = trail.handler;
export const DELETE = trail.handler;
```

If your middleware requires sign-in, let `POST /api/bloodtrail/trail` through, or visitors who are not signed in are not recorded.

**2. The recorder**, in the layout around the pages you want recorded:

```tsx
import { BloodtrailRecorder } from 'bloodtrail/react';

<BloodtrailRecorder user={session?.userId ?? null} />
```

**3. The dashboard**, on an admin page:

```tsx
import { ReplayDashboard } from 'bloodtrail/react';

<ReplayDashboard style={{ height: '100dvh' }} />
```

Or play a single visit anywhere: `<ReplayPlayer visit={ticket.visitId} style={{ height: 600 }} />`.

There is a complete app in [`examples/next`](examples/next).

## Other apps

The handler takes a web `Request` and returns a `Response`, so it works as it is in Hono, Bun, Remix, SvelteKit and Astro. For Express and plain Node, wrap it:

```js
import { createBloodtrail, fileStorage, toNode } from 'bloodtrail/server';

const trail = createBloodtrail({ storage: fileStorage('data'), authorize: request => isAdmin(request) });
app.use('/api/bloodtrail', toNode(trail.handler));
```

In the browser, without React:

```js
import { start } from 'bloodtrail';
import { mountDashboard, mountPlayer } from 'bloodtrail/player';

start();
mountDashboard(document.querySelector('#visits'));
```

Without a bundler, serve the folder `node_modules/bloodtrail/dist/browser` and import `recorder.js` and `player.js` from it. [`examples/node`](examples/node) does that.

## Recorder

| | |
|---|---|
| `start({ endpoint, user, ask })` | Starts recording, or carries on with this tab's visit |
| `stop()` | Stops, and forgets the visit in this tab |
| `identify(user)` | Says who it is once you know, or `null` when they sign out. Someone else starts a new visit |
| `report()` | Opens "Did something go wrong?" from a button of your own |
| `currentVisit()` | The id of the visit, to keep with a support ticket or an error report |

`<BloodtrailRecorder>` takes the same options as `start`, and `enabled`.

`user` is sent by the browser. Use it to find visits, not as proof of who someone was.

**Consent.** Nothing is recorded until you call `start()` or `enabled` is true. If you need consent, wait for it: `<BloodtrailRecorder enabled={hasConsent} />`.

## Privacy

- Everything typed is masked before it is sent. The one exception is what a visitor writes in bloodtrail's own question: that is kept, with email addresses and long numbers taken out.
- Query strings and `#` parts are cut from page addresses and error messages, since they often carry tokens.
- **Text on the page is recorded unless you mark it.** `data-trail-mask` hides the text in an element, and `data-trail-block` leaves the element out.
- Browsers that send Global Privacy Control are not recorded.
- No cookies are set, and no IP addresses are stored. An id for the visit is kept in the tab's `sessionStorage`.

You still have to tell your visitors, and in many places ask them. That part is yours.

## Server

`createBloodtrail(options)`:

| Option | Default | |
|---|---|---|
| `storage` | required | Where recordings are kept |
| `authorize(request)` | required | Who may watch and delete |
| `path` | `/api/bloodtrail` | Where the handler is mounted. Set the same `endpoint` in the browser |
| `origins` | none | Other sites that may send recordings |
| `keepDays` | 14 | Older visits are deleted |
| `maxVisits` | 500 | Only the latest are kept |
| `maxVisitBytes` | 20 MB | A longer visit stops being recorded |

It returns `handler`, and `visits({ user })`, `read(id)`, `remove(id)` and `sweep()` for your own code. Those do not call `authorize`. Old visits are deleted while there is traffic; if there might be none, call `sweep()` from a daily job.

Recording is open to anyone who can open your app, as with any analytics. Add your own rate limit to `POST /api/bloodtrail/trail` if you need one.

### Storage

**Files**, for one server process with a disk that stays:

```ts
fileStorage('data')
```

Keep the folder out of git and out of what your web server serves.

**Postgres**, for serverless hosting or several servers. Run `postgresSchema` once as a migration:

```ts
import { postgresSchema, postgresStorage } from 'bloodtrail/server';

postgresStorage((text, params) => pool.query(text, params))
```

**Anything else**: write an object with the five functions in [`Storage`](src/server/storage.ts).

## Look

The player and dashboard use your page's font and follow the system's light or dark setting. Set `theme="light"` or `theme="dark"` to choose, and these in your CSS:

```css
.replay { --bloodtrail-accent: #0a5; --bloodtrail-font: Inter, sans-serif; }
```

They live in a shadow root, so your styles and theirs do not mix. Recorded pages play in a sandboxed frame where their scripts cannot run.

## Work on it

```sh
npm install
npm run demo    # a shop to record on http://localhost:3000, the dashboard on /admin
npm test
```

MIT. Recording and replay are done by [rrweb](https://github.com/rrweb-io/rrweb).
