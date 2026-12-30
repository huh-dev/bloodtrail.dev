# Demo shop, Next.js

In the main folder, run `npm install` and `npm run build`. Then, here:

```sh
npm install
npm run dev
```

The shop is on http://localhost:3000. There are two ways to watch the visits, and you need only one:

- `/admin` is bloodtrail's own dashboard.
- `/admin/customers/demo-customer` is a page of the shop's own admin, with its own list and look, that plays the visits of one customer. The code is in `app/admin/customers/[id]/page.tsx`.

Recordings can only be watched in development until you put your own check in `lib/bloodtrail.ts`.
