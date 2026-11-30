import type { ChangePayload, TadditorError } from './types';

export interface SelectionInfo {
  from: number;
  to: number;
  empty: boolean;
}

/** Payloads for the editor's public events. */
export interface TadditorEventMap {
  ready: undefined;
  change: ChangePayload;
  selection: SelectionInfo;
  focus: undefined;
  blur: undefined;
  error: TadditorError;
}

export type Unsubscribe = () => void;

/**
 * Small typed event emitter. The editor forwards its events here as well as to the matching
 * `on*` config callbacks, so hosts can choose either style.
 */
export class TadditorEmitter<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<(payload: never) => void>>();

  on<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void): Unsubscribe {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }

    set.add(listener as (payload: never) => void);
    return () => this.off(type, listener);
  }

  once<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void): Unsubscribe {
    const unsubscribe = this.on(type, (payload) => {
      unsubscribe();
      listener(payload);
    });

    return unsubscribe;
  }

  off<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void): void {
    const set = this.listeners.get(type);
    if (!set) return;

    set.delete(listener as (payload: never) => void);
    if (set.size === 0) this.listeners.delete(type);
  }

  emit<K extends keyof Events>(
    type: K,
    ...args: Events[K] extends undefined ? [] : [payload: Events[K]]
  ): void {
    const set = this.listeners.get(type);
    if (!set) return;

    for (const listener of [...set]) {
      (listener as (payload: unknown) => void)(args[0]);
    }
  }

  /** Returns how many listeners are registered for an event, mainly for tests. */
  listenerCount<K extends keyof Events>(type: K): number {
    return this.listeners.get(type)?.size ?? 0;
  }

  clear(): void {
    this.listeners.clear();
  }
}
