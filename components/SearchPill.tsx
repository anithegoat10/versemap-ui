import Form from 'next/form';
import type { MusicCity } from '../lib/discover';
import { SearchIcon } from './icons';

const FIELD =
  'flex min-w-0 flex-1 flex-col justify-center rounded-[26px] px-5 py-2.5 focus-within:bg-mist md:rounded-[30px] lg:px-7';
const INPUT = 'w-full truncate bg-transparent leading-6 placeholder:text-muted focus:outline-none';

export default function SearchPill({ cities, artists }: { cities: MusicCity[]; artists: string[] }) {
  return (
    <Form
      action="/explore"
      role="search"
      className="flex flex-1 flex-col gap-1 rounded-[32px] bg-white p-2.5 shadow-float md:h-20 md:flex-row md:items-stretch md:rounded-[40px]"
    >
      <label className={FIELD}>
        <span className="text-sm leading-5 font-semibold">Destination</span>
        <input name="city" list="home-cities" autoComplete="off" placeholder="City, area or country" className={INPUT} />
      </label>
      <span aria-hidden="true" className="mx-5 h-px bg-line md:mx-0 md:my-3 md:h-auto md:w-px" />
      <label className={FIELD}>
        <span className="text-sm leading-5 font-semibold">Artist or song</span>
        <input name="q" aria-keyshortcuts="/" list="home-artists" autoComplete="off" placeholder="Pink Floyd, Penny Lane" className={INPUT} />
      </label>
      <button type="submit" className="btn btn-solid min-h-14 md:min-h-0 md:rounded-[30px] md:px-8">
        <SearchIcon />
        Explore
      </button>
      <datalist id="home-cities">
        {cities.map((city) => (
          <option key={city.name} value={city.name} />
        ))}
      </datalist>
      <datalist id="home-artists">
        {artists.map((artist) => (
          <option key={artist} value={artist} />
        ))}
      </datalist>
    </Form>
  );
}
