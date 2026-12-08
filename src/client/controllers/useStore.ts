import { useSyncExternalStore } from 'react';
import type { Store } from './Store';

/** Subscribes a component to a controller and re-renders on every state change. */
export function useStore<TState>(store: Store<TState>): TState {
  return useSyncExternalStore(store.subscribe, () => store.state);
}
