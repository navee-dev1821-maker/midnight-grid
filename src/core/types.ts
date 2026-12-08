export type GamePhase = 'menu' | 'garage' | 'countdown' | 'racing' | 'paused' | 'finished';

export type GameMode = 'quick-race' | 'time-trial' | 'championship';

export type QualityTier = 'low' | 'medium' | 'high';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type TrackId = 'cyber-circuit' | 'orbital-helix' | 'hyperion-spire';

export interface CarSpec {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  cost: number;
  speedMult: number;
  accelMult: number;
  handlingMult: number;
  nitroMult: number;
}

export interface PlayerProfile {
  xp: number;
  level: number;
  credits: number;
  racesCompleted: number;
  wins: number;
  unlockedCarIds: string[];
  selectedCarId: string;
}

export interface ChampionshipState {
  active: boolean;
  roundIndex: number; // 0..2
  tracks: TrackId[];
  pointsByRacer: Record<string, number>;
}

export interface RaceReward {
  creditsEarned: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
}

export interface QualityPreset {
  tier: QualityTier;
  maxDpr: number;
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  shadowsEnabled: boolean;
  cityBuildingCount: number;
  particleCount: number;
  underglowLights: boolean;
}

export interface InputState {
  throttle: number; // 0..1
  brake: number;    // 0..1
  steer: number;    // -1 (left) .. +1 (right)
  drift: boolean;
  boost: boolean;
}

export interface RacerTelemetry {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  trackT: number;
  lateralOffset: number;
  lap: number;
  totalProgress: number;
  rank: number;
  finished: boolean;
  finishTimeMs: number;
}

export interface TelemetrySnapshot {
  phase: GamePhase;
  mode: GameMode;
  trackId: TrackId;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  speedKmh: number;
  boostEnergy: number; // 0..100
  isBoosting: boolean;
  isDrifting: boolean;
  wrongWay: boolean;
  lap: number;
  totalLaps: number;
  rank: number;
  totalRacers: number;
  lapTimeMs: number;
  totalTimeMs: number;
  bestLapMs: number | null;
  fps: number;
  racers: RacerTelemetry[];
  championship: ChampionshipState;
  lastReward: RaceReward | null;
}

export interface GameSettings {
  quality: QualityTier;
  aiDifficulty: AIDifficulty;
  masterVolume: number; // 0..1
  muted: boolean;
  autoAccelerateMobile: boolean;
  touchControlsMode: 'auto' | 'always' | 'off';
}
