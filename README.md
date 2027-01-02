<div align="center">

<img src=".github/banner.png" alt="bloodtrail: session replay for your own app. When something breaks, watch the clicks that led to it." width="100%">

[Website](https://bloodtrail.dev) · [Docs](https://bloodtrail.dev/docs/) · [Privacy](https://bloodtrail.dev/privacy/) · [Report a bug](https://github.com/huh-dev/bloodtrail.dev/issues)

[![License: MIT](https://img.shields.io/badge/license-MIT-DC1F3A)](LICENSE)
![Recorder: 15 kB gzipped](https://img.shields.io/badge/recorder-15_kB_gzipped-DC1F3A)

</div>

Something breaks for a visitor, and all you have is an error message. bloodtrail shows you the clicks that led to it. It is a package, not a service: your app gets a recorder, a replay player and one server route. Watch in the dashboard that comes with it, or [build the replays into your own](#in-your-own-dashboard). Recordings go to your own storage and nowhere else.

## Quick start

This is for Next.js. For anything else, see [other apps](#other-apps).

```bash
npm install bloodtrail
```

**1. Add the server route.** `authorize` decides who may watch, so check your own session there.

```ts
// lib/bloodtrail.ts
import { createBloodtrail, fileStorage } from 'bloodtrail/server';
import { getSession } from '@/lib/session'; // yours

export const trail = createBloodtrail({
  storage: fileStorage('data'),
  authorize: async () => (await getSession())?.role === 'admin',
});
```

```ts
// app/api/bloodtrail/[...path]/route.ts
import { trail } from '@/lib/bloodtrail';

export const GET = trail.handler;
export const POST = trail.handler;
export const PATCH = trail.handler;
export const DELETE = trail.handler;
```

`fileStorage` writes to a folder, so keep `data` out of git. On serverless hosting, use [Postgres](#storage) instead.

If your middleware requires sign-in, let `POST /api/bloodtrail/trail` through, or visitors who are not signed in are not recorded.

**2. Add the recorder** to the layout around the pages you want recorded. Leave your admin pages out.

```tsx
import { BloodtrailRecorder } from 'bloodtrail/react';

<BloodtrailRecorder user={session?.userId ?? null} />
```

**3. Choose where to watch.** The dashboard is optional. If you have none of your own, put ours on an admin page:

```tsx
import { ReplayDashboard } from 'bloodtrail/react';

<ReplayDashboard style={{ height: '100dvh' }} />
```

If you already have a dashboard, leave ours out and put the player [in your own](#in-your-own-dashboard).

Open your app in one tab and click around. The visit is there a few seconds later. If it is not, see [what to check](https://bloodtrail.dev/docs/#if-no-visits-show-up).

There is a complete app in [`examples/next`](examples/next), with both.

## How it works

1. **Records the visit.** The recorder reads the page once, then sends only what changes, with the pointer, the scrolling and the clicks. It follows one browser tab. After 30 minutes without the visitor doing anything, the visit is over.
2. **Masks what people type.** Every character becomes a star in their browser, before anything is sent.
3. **Notices trouble.** It marks errors, requests that failed, and rage clicks: three clicks on the same thing within a second. It also shows what throws no error: a button that does nothing, a slow page, click or request, a form that was filled in and never sent, and a page they went straight back from.
4. **Asks the visitor.** When something breaks, they can write what happened. You read it next to the replay.
5. **Shows you the steps.** Everything the visitor did is on one row below the replay. A button pressed 19 times is one stop, with a mark for each press. Click one that broke to see why: the request that failed, the error, and the code that led to it. One button copies it all for your coding agent.
6. **Cleans up.** Visits are deleted after 14 days, and no more than 500 are kept. You can change both.

## Other apps

| | |
| --- | --- |
| **Works as it is** | Next.js, Remix, SvelteKit, Astro, Hono, Bun, and others where a web `Request` goes in and a `Response` comes out |
| **With `toNode`** | Express, Connect and plain Node |
| **Pages** | React 18 or later, any other framework, or no bundler at all |

The server part needs Node.js 20 or later. For Express and plain Node, wrap the handler:

```js
import { createBloodtrail, fileStorage, toNode } from 'bloodtrail/server';

const trail = createBloodtrail({
  storage: fileStorage('data'),
  authorize: request => isAdmin(request.headers.get('cookie')), // yours
});

app.use('/api/bloodtrail', toNode(trail.handler));
```

In the browser, without React:

```js
// On the pages you want recorded
import { start } from 'bloodtrail';
start();
```

```js
// On your admin page. Give #visits a height, and the dashboard fills it.
import { mountDashboard } from 'bloodtrail/player';
mountDashboard(document.querySelector('#visits'));
```

Without a bundler, serve the folder `node_modules/bloodtrail/dist/browser` and import `recorder.js` and `player.js` from it. [`examples/node`](examples/node) does that. The [docs](https://bloodtrail.dev/docs/) have the code for each server.

## Recorder

| | |
| --- | --- |
| `start({ endpoint, user, ask, record, share, atLeast, console })` | Starts recording, or carries on with this tab's visit |
| `stop()` | Stops, and forgets the visit in this tab |
| `identify(user)` | Says who it is once you know, or `null` when they sign out. Someone else starts a new visit |
| `moment(name)` | Names something that happened, such as a declined payment. It is a step of the visit, and a [moment](#all-of-it-or-only-the-moments) to record |
| `report()` | Opens "Did something go wrong?" from a button of your own |
| `currentVisit()` | The id of the visit, to keep with a support ticket or an error report |

`<BloodtrailRecorder>` takes the same options as `start`, and `enabled`.

`user` is sent by the browser. Use it to find visits, not as proof of who someone was.

### All of it, or only the moments

A visit is recorded from start to end. If you only want what led to a problem, record the moments:

```tsx
<BloodtrailRecorder record="moments" />
```

A moment is an error, a request that failed on your server, a rage click, a message from the visitor, or your own `moment('Payment declined')`. You get the 30 seconds before it and the 10 after it. To change that, give the seconds: `record={{ before: 60, after: 15 }}`.

Until there is a moment, the page and what happens on it stay in the visitor's browser, and what is too old is thrown away. Only the steps are sent, such as pages and clicks, so the dashboard still counts every visit. A visit without a moment has its steps and no replay, and `visit.replay` says `'none'`. The dashboard lists those by themselves, under "steps".

To not save those at all, pick that in the settings of the dashboard, or set `keepSteps: false` on the [server](#server). Their steps then wait in the visitor's browser, and are only sent if something happens after all. The dashboard cannot count such visits.

You can record all of one page and only the moments of another: `record={pathname === '/checkout' ? 'all' : 'moments'}`.

### Fewer visits

On a busy site, record a share of the visits, and leave out those that were over at once:

```tsx
<BloodtrailRecorder share={0.1} atLeast={5} />
```

`share` is a number from 0 to 1, here one visit in ten. It is drawn once for each tab, and a visit that is being recorded goes on. `atLeast` is in seconds, until the visitor last did something. Until a visit is that long it waits in their browser, and it is sent at once if something goes wrong or you name a `moment()`. The dashboard does not count visits that are left out.

### The console

`<BloodtrailRecorder console />` also shows what your page writes with `console.error`. It is off by default, since a console can hold anything. Only words are sent, never what is in an object, and without email addresses, long numbers and query strings.

**Consent.** Nothing is recorded until you call `start()` or `enabled` is true. If you need consent, wait for it: `<BloodtrailRecorder enabled={hasConsent} />`.

## Player and dashboard

The dashboard starts with an overview of the last 14 days, or of as many as are kept: how many visits went fine this week and the week before, on which days there were problems, the problems themselves and the latest replays. Each problem unfolds to what its visits have in common, such as "all 9 on iOS", when other visits mostly do not. From there you go to all visits with the same problem, or to every replay. The list of replays can be searched, filtered by what happened, when, and the browser and system, and grouped by problem, visitor, day, browser, or phone or desktop. A visit you delete goes to the trash, where you can restore it or delete it for good.

If the dashboard has a page to itself, `back="/admin"` puts a button in it that leads back to your app.

To play a single visit anywhere, such as on a support ticket:

```tsx
import { ReplayPlayer } from 'bloodtrail/react';

<ReplayPlayer visit={ticket.visitId} style={{ height: 600 }} />
```

Without React, use `mountPlayer` from `bloodtrail/player`.

### In your own dashboard

You do not need ours. `trail.visits()` gives you the visits to list the way you like, and `<ReplayPlayer>` plays the one that is picked, with its controls, the steps and why it broke. This is a customer's page in Next.js:

```tsx
// app/admin/customers/[id]/page.tsx
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ReplayPlayer } from 'bloodtrail/react';
import { trail } from '@/lib/bloodtrail';
import { getSession } from '@/lib/session'; // yours

export default async function Customer({ params, searchParams }) {
  if ((await getSession())?.role !== 'admin') notFound();
  const { id } = await params, { visit } = await searchParams;
  const visits = (await trail.visits({ user: id })).filter(v => !v.trashed);

  return (
    <>
      {visits.map(v => (
        <Link key={v.id} href={`?visit=${v.id}`}>
          {new Date(v.first).toLocaleString()} {v.errors > 0 && 'Something broke'}
        </Link>
      ))}
      {visit && <ReplayPlayer visit={visit} style={{ height: 600 }} />}
    </>
  );
}
```

`trail.visits` does not call `authorize`, so check who is asking first, as above. `user` is what you gave the recorder. Without it you get every visit. The player still fetches from the server route, so keep that.

Each visit says when it was, how many `pages`, `clicks`, `errors` and `rages` it had, and what the visitor wrote in `report`. To delete one, call `trail.remove(id)`. The [docs](https://bloodtrail.dev/docs/#in-your-own-dashboard) show it for other servers and without React.

Both work from the keyboard: space plays and pauses, the arrow keys move through the replay and the list of visits, and `?` in the dashboard shows the rest.

### Look

The player and dashboard come with their own typeface, 19 kB that is only loaded where they are, and follow the system's light or dark setting. Set `theme="light"` or `theme="dark"` to choose, and these in your CSS. With a font of your own, theirs is not loaded. Give its name: `inherit` does not work here.

```css
.replay { --bloodtrail-accent: #0a5; --bloodtrail-font: Inter, sans-serif; }
```

In the dashboard's settings each viewer can choose light or dark, plain bars instead of the blood, and turn the keyboard shortcuts off. They can also hide the list of visits beside a replay, and pick what it is grouped by. That is kept in their browser. The settings also show how many visits are kept, and how near that is to `maxVisits` and `keepDays`. For everyone, you can pick there after how many days visits are deleted.

They live in a shadow root, so your styles and theirs do not mix. Recorded pages play in a sandboxed frame where their scripts cannot run.

## Privacy

- Everything typed is masked before it is sent. The one exception is what a visitor writes in bloodtrail's own question: that is kept, with email addresses and long numbers taken out. In a replay you see where someone is typing and stars for the text. Numbers, dates, choices and sliders just say "hidden".
- A recording shows when keys were pressed and how many characters there are, never which. For passwords and fields in `data-trail-mask` it shows only the length, once the visitor leaves the field.
- What your page writes in the console is only sent if you [ask for it](#the-console).
- Query strings and `#` parts are cut from the addresses of pages and requests, error messages and stack traces, since they often carry tokens.
- Of a request, only one that failed, or that the visitor waited over 3 seconds for, is noted: its method, address, status and how long it took. What was sent or answered, and the headers, are never read.
- What is in a page but not shown on it is not sent: hidden fields, `<meta>` tags, the title, scripts and `onclick` handlers. They often carry tokens too.
- **Text on the page is recorded unless you mark it.** `data-trail-mask` hides the text in an element, also in `title`, `alt` and the like, and `data-trail-block` leaves the element out. A page that repeats what someone types, such as a preview or a code editor that draws its own text, has it as text on the page, so mark that too.
- With [`record="moments"`](#all-of-it-or-only-the-moments), the page itself is only sent when something goes wrong.
- Browsers that send Global Privacy Control are not recorded.
- No cookies are set, and no IP addresses are stored. An id for the visit is kept in the tab's `sessionStorage`, with what has not been sent yet.

You still have to tell your visitors, and in many places ask them. That part is yours.

## Server

`createBloodtrail(options)`:

| Option | Default | |
| --- | --- | --- |
| `storage` | required | Where recordings are kept |
| `authorize(request)` | required | Who may watch and delete |
| `path` | `/api/bloodtrail` | Where the handler is mounted. Set the same `endpoint` in the browser |
| `origins` | none | Other sites that may send recordings |
| `keepDays` | the dashboard's setting, 14 at first | Older visits are deleted, also from the trash |
| `maxVisits` | 500 | No more than this are kept. The latest half always stays; of the older ones, those without a problem or a moment of your own go first |
| `maxVisitBytes` | 20 MB | A longer visit stops being recorded |
| `keepSteps` | the dashboard's setting | `false` saves nothing of a visit with [only steps](#all-of-it-or-only-the-moments) |
| `sourceMap(script)` | none | Finds the source map of a script, so errors show [your own code](#source-maps) |
| `repo` | none | Your repo, such as `you/your-app` on GitHub. Adds a button that opens an issue with the problem filled in |
| `onProblem(visit, problem)` | none | Called when something goes wrong, so you can [tell yourself](#hear-of-a-problem) |

It returns `handler`, and `visits({ user })`, `read(id)`, `remove(id)`, `settings({ keepSteps, keepDays })` and `sweep()` for your own code. Those do not call `authorize`. `visits` also returns those in the trash, which have `trashed`, and `remove` deletes for good. Old visits are deleted while there is traffic; if there might be none, call `sweep()` from a daily job.

Recording is open to anyone who can open your app, as with any analytics. Add your own rate limit to `POST /api/bloodtrail/trail` if you need one.

### Hear of a problem

`onProblem` is called once for each problem in a visit, after it is saved. Send it on to Slack or by mail:

```ts
const told = new Map();

createBloodtrail({
  // …
  async onProblem(visit, problem) {
    // At most once an hour for the same problem, however many visitors have it.
    if (Date.now() - (told.get(problem.id) ?? 0) < 3600e3) return;
    told.set(problem.id, Date.now());
    await sendToSlack(`${problem.text} (visit ${visit.id})`); // yours
  },
});
```

`problem` has a `kind` (`broke`, `rage` or `wrote`), the `text` of the error, of what was clicked or of what the visitor wrote, and what was clicked `after` which it broke. Its `id` is the same for the same problem in every visit and browser; what a visitor wrote has an id of its own. What someone writes after something broke belongs to that, and is not a second call.

With several servers, or on serverless hosting, keep `told` in your database. The server waits at most 2 seconds for `onProblem`, and an error in it never costs the recording. The text comes from a browser, and anyone can send a recording, so do not trust it.

### Source maps

Your build makes one long line of your code, and that is what an error points to. With source maps the player shows your own files and the line that broke. If the maps are on the server, next to the scripts, say which folder and where it is served:

```ts
import { createBloodtrail, fileSourceMaps } from 'bloodtrail/server';

createBloodtrail({
  // …
  sourceMap: fileSourceMaps('dist'), // Vite
  // sourceMap: fileSourceMaps('.next/static', '/_next/static'), // Next.js
});
```

They are read when you open a visit, never while recording. The [docs](https://bloodtrail.dev/docs/#source-maps) say how to turn them on in Vite and Next.js, and how to keep them from your visitors.

### Storage

**Files**, for one server process with a disk that stays:

```ts
fileStorage('data')
```

Keep the folder out of git and out of what your web server serves.

**Postgres**, for serverless hosting or several servers. Run `postgresSchema` once as a migration, and again if you have the tables from 0.1.1 or before: it adds one for the settings.

```ts
import { postgresSchema, postgresStorage } from 'bloodtrail/server';

postgresStorage((text, params) => pool.query(text, params))
```

**DigitalOcean Spaces, Wasabi or S3**, for one server process without a disk that stays: the docs have [a storage to copy into your app](https://bloodtrail.dev/docs/#buckets).

**Anything else**: write an object with the functions in [`Storage`](src/server/storage.ts).

## Updating

```bash
npm install bloodtrail@latest
```

Then build and deploy your app. The recorder, the player, the dashboard and the server route are one package, so they are always updated together. What changed is under [releases](https://github.com/huh-dev/bloodtrail.dev/releases).

Nothing updates by itself in a running app: the dashboard never loads code from us. To be told of new versions, let Dependabot or Renovate watch the package.

## Supported browsers

| | Chrome and Edge | Firefox | Safari |
| --- | --- | --- | --- |
| **Visitors who are recorded** | 90 | 101 | 16.4 |
| **Player and dashboard** | 111 | 121 | 17.4 |

These versions and later. Only Chrome is tested automatically.

## Run it locally

You need Node.js 24 and npm.

```bash
git clone https://github.com/huh-dev/bloodtrail.dev.git
cd bloodtrail.dev
npm install
npm run demo
```

The demo is a small shop at [localhost:3000](http://localhost:3000), with the dashboard at [localhost:3000/admin](http://localhost:3000/admin). Its Pay button is broken on purpose, so press it a few times and then watch yourself do it. The dashboard starts with made-up visits from the last two weeks, so there is something to watch right away.

## Contributing

**Found a bug?** [Open an issue](https://github.com/huh-dev/bloodtrail.dev/issues) with the browser, the server you use and how to make it happen.

**Found a way to see what should be masked, or to watch without permission?** Please [report it in private](SECURITY.md), not in an issue.

**Changing the code?** Run `npm run check`, `npm test` and `npm run build` before you open a pull request. If you change the recorder or how replays are drawn, run `npm run test:browser` too. It needs Chrome, and `npm install --no-save playwright-core`.

If bloodtrail helps you, you can [sponsor the project](https://buymeacoffee.com/huh_dev).

## License

[MIT](LICENSE). The recorder is bloodtrail's own. Replays are drawn by [rrweb](https://github.com/rrweb-io/rrweb), the icons are from [bloodicons](https://bloodicons.com), and [THIRD-PARTY.md](THIRD-PARTY.md) has the licenses of what is included.
