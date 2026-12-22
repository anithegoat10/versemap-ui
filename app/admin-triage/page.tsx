import type { Metadata } from 'next';
import TriageStudio from '../../components/triage/TriageStudio';

export const metadata: Metadata = { title: 'Review queue', robots: { index: false } };

export default function AdminTriagePage() {
  return (
    <div className="page pt-8 md:pt-10">
      <TriageStudio />
    </div>
  );
}
