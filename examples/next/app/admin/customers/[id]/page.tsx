import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ReplayPlayer } from 'bloodtrail/react';
import { mayWatch, trail } from '@/lib/bloodtrail';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ visit?: string }> };

// A page of the shop's own admin, with the replays built in. The list is the shop's, only the player is bloodtrail's.
export default async function Customer({ params, searchParams }: Props) {
  // `trail.visits` does not ask `authorize`, so ask here.
  if (!await mayWatch()) notFound();
  const { id } = await params, { visit } = await searchParams;
  const visits = (await trail.visits({ user: id })).filter(v => !v.trashed), open = visits.find(v => v.id === visit);
  return (
    <>
      <header><span className="name">Shop admin</span><Link href="/admin">All visits</Link></header>
      <main>
        <h1>Customer {id}</h1>
        {!visits.length && <p>No visits yet. <Link href="/">Go to the shop</Link>, click around and come back.</p>}
        <ul className="visits">
          {visits.map(v => (
            <li key={v.id}>
              <Link href={`?visit=${v.id}`} scroll={false} aria-current={v === open ? 'true' : undefined}>{new Date(v.first).toISOString().slice(0, 16).replace('T', ' ')} UTC</Link>
              <span>{v.pages} {v.pages === 1 ? 'page' : 'pages'}</span>
              <span>{v.errors ? 'Something broke' : v.rages ? 'Rage clicks' : 'No problems'}</span>
            </li>
          ))}
        </ul>
        {open && <ReplayPlayer className="replay" theme="light" visit={open.id} style={{ height: 600 }} />}
      </main>
    </>
  );
}
