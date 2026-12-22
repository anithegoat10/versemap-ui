import { notifyError } from './notice';
import { findPinMedia } from './pinData';
import { createStore } from './store';
import type { NormalizedPin } from './types';

interface AudioState {
  pin: NormalizedPin | null;
  status: 'idle' | 'loading' | 'playing' | 'paused';
  time: number;
  duration: number;
}

const IDLE: AudioState = { pin: null, status: 'idle', time: 0, duration: 30 };
export const audioStore = createStore<AudioState>(IDLE);

// One element for the whole app, so two previews can never overlap. Reusing it also
// keeps the permission to play that iOS grants on the first tap.
let player: HTMLAudioElement | null = null;
const foundUrls = new Map<string, string>();

function update(change: Partial<AudioState>) {
  audioStore.set({ ...audioStore.get(), ...change });
}

function getPlayer(): HTMLAudioElement {
  if (player) return player;
  const audio = new Audio();
  audio.ontimeupdate = () => {
    if (audioStore.get().status === 'playing') {
      update({ time: audio.currentTime, duration: audio.duration || 30 });
    }
  };
  audio.onended = () => audioStore.set(IDLE);
  audio.onpause = () => {
    if (audioStore.get().status === 'playing') update({ status: 'paused' });
  };
  player = audio;
  return audio;
}

export function stopAudio() {
  audioStore.set(IDLE);
  player?.pause();
}

/** Moves to another second of the preview. */
export function seekAudio(seconds: number) {
  if (!player || !Number.isFinite(player.duration)) return;
  player.currentTime = seconds;
  update({ time: seconds });
}

export async function toggleAudio(pin: NormalizedPin) {
  const audio = getPlayer();
  const current = audioStore.get();

  if (current.pin?.id === pin.id && current.status === 'playing') {
    audio.pause();
    return;
  }
  if (current.pin?.id === pin.id && current.status === 'loading') return;

  const isResume = current.pin?.id === pin.id && current.status === 'paused';
  if (!isResume) {
    audio.pause();
    audioStore.set({ ...IDLE, pin, status: 'loading' });

    let url = pin.audioUrl ?? foundUrls.get(pin.id) ?? null;
    if (!url) {
      const found = await findPinMedia(pin);
      if (audioStore.get().pin?.id !== pin.id) return;
      if (!found.audio) {
        audioStore.set(IDLE);
        notifyError(
          found.status === 200
            ? `Apple Music has no preview of ${pin.songOrAlbum || pin.title}. Try the full song link on its page.`
            : `The preview could not load (${found.status ? `HTTP ${found.status}` : 'no connection'}). Wait a minute and try again.`
        );
        return;
      }
      url = found.audio;
      foundUrls.set(pin.id, url);
    }

    audio.src = url;
    audio.onloadedmetadata = () => {
      update({ duration: audio.duration });
      if (0 < pin.previewSeekSeconds && pin.previewSeekSeconds < audio.duration - 5) {
        audio.currentTime = pin.previewSeekSeconds;
      }
    };
  }

  try {
    await audio.play();
    if (audioStore.get().pin?.id === pin.id) update({ status: 'playing' });
  } catch (error) {
    // Pressing another preview, or leaving the page, aborts this one. That is not a failure.
    if (audioStore.get().pin?.id !== pin.id || (error as DOMException).name === 'AbortError') return;
    if ((error as DOMException).name === 'NotAllowedError') {
      update({ status: 'paused' });
      notifyError('Your browser held the sound back. Press play once more.');
      return;
    }
    audioStore.set(IDLE);
    notifyError('This preview would not play. Apple may have moved it. Try the full song link on its page.');
  }
}
