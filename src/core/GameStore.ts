import { CAR_CATALOG, CHAMPIONSHIP_TRACKS, TOTAL_LAPS } from './constants';
import { applyRaceReward, loadProfile, loadSettings, saveProfile, saveSettings } from './Storage';
import type {
  GameMode,
  GameSettings,
  PlayerProfile,
  RaceReward,
  TelemetrySnapshot,
  TrackId,
} from './types';

type Subscriber = () => void;

function createInitialTelemetry(): TelemetrySnapshot {
  return {
    phase: 'menu',
    mode: 'quick-race',
    trackId: 'cyber-circuit',
    countdownValue: 3,
    speedKmh: 0,
    boostEnergy: 100,
    isBoosting: false,
    isDrifting: false,
    wrongWay: false,
    lap: 1,
    totalLaps: TOTAL_LAPS,
    rank: 1,
    totalRacers: 6,
    lapTimeMs: 0,
    totalTimeMs: 0,
    bestLapMs: null,
    fps: 60,
    racers: [],
    championship: {
      active: false,
      roundIndex: 0,
      tracks: [...CHAMPIONSHIP_TRACKS],
      pointsByRacer: {},
    },
    lastReward: null,
  };
}

class GameStoreImpl {
  private telemetry: TelemetrySnapshot = createInitialTelemetry();
  private settings: GameSettings = loadSettings();
  private profile: PlayerProfile = loadProfile();

  private telemetryListeners = new Set<Subscriber>();
  private settingsListeners = new Set<Subscriber>();
  private profileListeners = new Set<Subscriber>();

  getTelemetry = (): TelemetrySnapshot => this.telemetry;
  getSettings = (): GameSettings => this.settings;
  getProfile = (): PlayerProfile => this.profile;

  publishTelemetry(next: TelemetrySnapshot): void {
    this.telemetry = next;
    for (const cb of this.telemetryListeners) cb();
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    for (const cb of this.settingsListeners) cb();
  }

  setTrackId(trackId: TrackId): void {
    this.telemetry = { ...this.telemetry, trackId };
    for (const cb of this.telemetryListeners) cb();
  }

  setMode(mode: GameMode): void {
    this.telemetry = { ...this.telemetry, mode };
    for (const cb of this.telemetryListeners) cb();
  }

  awardRaceReward(creditsEarned: number, xpEarned: number, isWin: boolean): RaceReward {
    const { nextProfile, reward } = applyRaceReward(this.profile, creditsEarned, xpEarned, isWin);
    this.profile = nextProfile;
    for (const cb of this.profileListeners) cb();
    return reward;
  }

  selectOrUnlockCar(carId: string): boolean {
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car) return false;

    const unlocked = this.profile.unlockedCarIds.includes(carId);
    if (unlocked) {
      this.profile = { ...this.profile, selectedCarId: carId };
      saveProfile(this.profile);
      for (const cb of this.profileListeners) cb();
      return true;
    }

    if (this.profile.credits >= car.cost) {
      this.profile = {
        ...this.profile,
        credits: this.profile.credits - car.cost,
        unlockedCarIds: [...this.profile.unlockedCarIds, carId],
        selectedCarId: carId,
      };
      saveProfile(this.profile);
      for (const cb of this.profileListeners) cb();
      return true;
    }

    return false;
  }

  subscribeTelemetry = (cb: Subscriber): () => void => {
    this.telemetryListeners.add(cb);
    return () => this.telemetryListeners.delete(cb);
  };

  subscribeSettings = (cb: Subscriber): () => void => {
    this.settingsListeners.add(cb);
    return () => this.settingsListeners.delete(cb);
  };

  subscribeProfile = (cb: Subscriber): () => void => {
    this.profileListeners.add(cb);
    return () => this.profileListeners.delete(cb);
  };
}

export const gameStore = new GameStoreImpl();
