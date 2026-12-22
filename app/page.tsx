import HomeView from '../components/HomeView';
import { getPins } from '../lib/cachedPins';
import { buildHome } from '../lib/discover';

export default async function HomePage() {
  return <HomeView initial={buildHome(await getPins())} />;
}
