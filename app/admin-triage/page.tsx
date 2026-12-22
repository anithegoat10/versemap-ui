import type { Metadata } from 'next';
import AdminQueue from '../../components/AdminQueue';

export const metadata: Metadata = { title: 'Review queue', robots: { index: false } };

export default function AdminTriagePage() {
  return (
    <div className="page pt-10 md:pt-14">
      <AdminQueue />
    </div>
  );
}
