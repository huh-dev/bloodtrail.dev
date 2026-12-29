'use client';
import Link from 'next/link';

function pay() {
  // The bug to find: nobody ever set payment.card.
  const payment = {} as { card: { charge(): void } };
  payment.card.charge();
}

export default function Checkout() {
  return (
    <>
      <p className="note">Type anything: it is masked before it leaves your browser. The Pay button is broken on purpose.</p>
      <header><Link className="name" href="/">Demo shop</Link><Link href="/">Back to the shop</Link></header>
      <main>
        <h1>Checkout</h1>
        <form aria-label="Checkout" autoComplete="off">
          <label>Name <input name="name" /></label>
          <label>Email <input name="email" type="email" /></label>
          <label>Card number <input name="card" inputMode="numeric" /></label>
          <button className="main" type="button" onClick={pay}>Pay now</button>
        </form>
      </main>
    </>
  );
}
