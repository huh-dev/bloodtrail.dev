import type { ReactNode } from 'react';
import { BloodtrailRecorder } from 'bloodtrail/react';

// Only the shop is recorded, not the admin pages.
export default function ShopLayout({ children }: { children: ReactNode }) {
  return <><BloodtrailRecorder user="demo-customer" />{children}</>;
}
