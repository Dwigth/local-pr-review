import type { Listener } from '../../types';

/** Observable state container; controllers extend it and React views subscribe via useStore. */
export abstract class Store<TState> {
  private readonly listeners = new Set<Listener>();
  private current: TState;

  protected constructor(initial: TState) {
    this.current = initial;
  }

  get state(): TState {
    return this.current;
  }

  readonly subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  protected setState(patch: Partial<TState>): void {
    this.current = { ...this.current, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}
