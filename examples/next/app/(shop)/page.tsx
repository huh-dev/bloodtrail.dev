import Link from 'next/link';

const goods = [['House blend', 'Chocolate and hazelnut', '€9.00'], ['Ethiopia', 'Light roast, citrus', '€12.50'], ['Decaf', 'Mild, for the evening', '€10.00']];

export default function Shop() {
  return (
    <>
      <p className="note">A made-up shop, recorded by bloodtrail. Try to pay, then look at <Link href="/admin">the visits</Link>.</p>
      <header><Link className="name" href="/">Demo shop</Link><Link href="/checkout">Checkout</Link></header>
      <main>
        <h1>Coffee beans</h1>
        <ul className="goods">
          {goods.map(([name, taste, price]) => <li key={name}><div><h2>{name}</h2><p>{taste}</p></div><span className="price">{price}</span></li>)}
        </ul>
        <p className="end"><Link className="go main" href="/checkout">Go to checkout</Link></p>
      </main>
    </>
  );
}
