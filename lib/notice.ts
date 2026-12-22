import { createStore } from './store';

export interface Notice {
  text: string;
  isError: boolean;
  action?: { label: string; run: () => void };
}

export const noticeStore = createStore<Notice | null>(null);

export function notify(text: string, action?: Notice['action']) {
  noticeStore.set({ text, isError: false, action });
}

export function notifyError(text: string) {
  noticeStore.set({ text, isError: true });
}
