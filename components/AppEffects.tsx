'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { audioStore, toggleAudio } from '../lib/audio';
import { loadPins, watchPins } from '../lib/pinStore';
import { checkSpotify, readSpotifyReturn } from '../lib/spotify';
import { loadTrip, watchTrip } from '../lib/trip';

/** Space plays or pauses the current preview. / goes to the search box, where the page has one. */
function handleShortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target as HTMLElement;
  if (target.closest('input:not([type=range]), textarea, select, [contenteditable]')) return;

  if (event.key === ' ') {
    const { pin } = audioStore.get();
    // Space already presses a focused button.
    if (!pin || target.closest('button, summary')) return;
    event.preventDefault();
    toggleAudio(pin);
  } else if (event.key === '/' && !document.querySelector('dialog[open]')) {
    // Pages you left stay in the document, hidden.
    const boxes = [...document.querySelectorAll<HTMLInputElement>('[aria-keyshortcuts="/"]')];
    const box = boxes.find((input) => input.checkVisibility());
    if (!box) return;
    event.preventDefault();
    box.focus();
    box.select();
  }
}

/** Starts everything that outlives a single page. Renders nothing. */
export default function AppEffects() {
  const router = useRouter();

  useEffect(() => {
    loadTrip();
    loadPins();
    const stopTrip = watchTrip();
    const stopPins = watchPins();
    const returnTo = readSpotifyReturn();
    if (returnTo) router.replace(returnTo);
    checkSpotify();
    return () => {
      stopTrip();
      stopPins();
    };
  }, [router]);

  useEffect(() => {
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, []);

  return null;
}
