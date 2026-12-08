import { TOTAL_LAPS } from '../../core/constants';

export interface LapProgressState {
  lap: number;
  maxCheckpointIndex: number;
  lastT: number;
  finished: boolean;
  finishTimeMs: number;
  lapStartTimeMs: number;
  bestLapMs: number | null;
}

const CHECKPOINT_THRESHOLDS = [0.25, 0.5, 0.75] as const;

export class CheckpointSystem {
  static createInitialState(): LapProgressState {
    return {
      lap: 1,
      maxCheckpointIndex: -1,
      lastT: 0,
      finished: false,
      finishTimeMs: 0,
      lapStartTimeMs: 0,
      bestLapMs: null,
    };
  }

  /**
   * Advances checkpoint/lap state given current spline parameter `t` in [0, 1).
   * Returns `{ lapCompleted, lapTimeMs, raceFinished }` when a lap finishes.
   */
  static update(
    state: LapProgressState,
    currentT: number,
    raceTimeMs: number,
    totalLaps = TOTAL_LAPS,
  ): { lapCompleted: boolean; lapTimeMs: number; raceFinished: boolean } {
    if (state.finished) {
      return { lapCompleted: false, lapTimeMs: 0, raceFinished: false };
    }

    // Sequential checkpoint gating prevents reverse-crossing or lap skipping
    const nextIdx = state.maxCheckpointIndex + 1;
    if (nextIdx < CHECKPOINT_THRESHOLDS.length) {
      const targetT = CHECKPOINT_THRESHOLDS[nextIdx];
      if (currentT >= targetT && currentT < targetT + 0.18) {
        state.maxCheckpointIndex = nextIdx;
      }
    }

    // Detect forward wrap across finish line (e.g., 0.96 -> 0.02)
    const crossedFinish = state.lastT > 0.82 && currentT < 0.18;
    state.lastT = currentT;

    if (crossedFinish && state.maxCheckpointIndex === CHECKPOINT_THRESHOLDS.length - 1) {
      const lapTimeMs = raceTimeMs - state.lapStartTimeMs;
      state.lapStartTimeMs = raceTimeMs;
      state.maxCheckpointIndex = -1;

      if (state.bestLapMs === null || lapTimeMs < state.bestLapMs) {
        state.bestLapMs = lapTimeMs;
      }

      if (state.lap >= totalLaps) {
        state.finished = true;
        state.finishTimeMs = raceTimeMs;
        return { lapCompleted: true, lapTimeMs, raceFinished: true };
      }

      state.lap += 1;
      return { lapCompleted: true, lapTimeMs, raceFinished: false };
    }

    return { lapCompleted: false, lapTimeMs: 0, raceFinished: false };
  }

  static computeTotalProgress(state: LapProgressState, currentT: number): number {
    if (state.finished) return TOTAL_LAPS + 1;
    // Handle initial start just behind the line (e.g. t = 0.97 on lap 1 before crossing 0)
    const adjustedT = state.lap === 1 && state.maxCheckpointIndex === -1 && currentT > 0.85 ? currentT - 1 : currentT;
    return (state.lap - 1) + adjustedT;
  }
}
