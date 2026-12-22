import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get: () => T;
  set: (next: T) => void;
  /** Selectors must return a stored value, not a new object. */
  use: <S>(select: (value: T) => S) => S;
}

/** State shared by the whole app, outside React so any event handler can use it. */
export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  return {
    get: () => value,
    set(next) {
      value = next;
      listeners.forEach((listener) => listener());
    },
    use: (select) =>
      useSyncExternalStore(subscribe, () => select(value), () => select(initial)),
  };
}
