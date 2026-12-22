import type { Metadata } from 'next';
import TripView from '../../components/TripView';

export const metadata: Metadata = {
  title: 'My Trip',
  description: 'The landmarks you saved, on one map and in walking order.',
};

export default function MyTripPage() {
  return (
    <div className="page pt-10 md:pt-14">
      <h1 className="title text-[42px] leading-[1.05] md:text-[60px] xl:text-[72px]">My Trip</h1>
      <TripView />
    </div>
  );
}
