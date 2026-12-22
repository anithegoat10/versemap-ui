import HomeView from '../components/HomeView';
import { getPins, getStoryIds } from '../lib/cachedPins';
import { buildHome, pickFeatured } from '../lib/discover';

export default async function HomePage() {
  const [pins, storyIds] = await Promise.all([getPins(), getStoryIds()]);
  return <HomeView initial={buildHome(pins, pickFeatured(pins, storyIds))} />;
}
