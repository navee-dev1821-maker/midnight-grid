import type { GameMode, GamePhase, TrackId } from './types';

export interface EngineEvents {
  'phase:changed': { phase: GamePhase };
  'lap:completed': { lap: number; lapTimeMs: number; isBest: boolean };
  'race:finished': { rank: number; totalTimeMs: number; bestLapMs: number | null };
  'collision:wall': { intensity: number };
  'collision:vehicle': { intensity: number };
  'boost:pad': Record<string, never>;
  'camera:toggle': Record<string, never>;
  'race:reset-vehicle': Record<string, never>;
  'race:start': { trackId: TrackId; mode: GameMode };
  'race:restart': Record<string, never>;
  'race:pause': Record<string, never>;
  'race:resume': Record<string, never>;
  'race:quit': Record<string, never>;
  'championship:next-round': Record<string, never>;
  'garage:open': Record<string, never>;
  'garage:close': Record<string, never>;
  'garage:preview-car': { carId: string };
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<keyof EngineEvents, Set<Listener<unknown>>>();

  on<K extends keyof EngineEvents>(event: K, listener: Listener<EngineEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      set?.delete(listener as Listener<unknown>);
    };
  }

  emit<K extends keyof EngineEvents>(event: K, payload: EngineEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      (listener as Listener<EngineEvents[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
