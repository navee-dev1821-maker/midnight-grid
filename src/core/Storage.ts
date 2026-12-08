import { CAR_CATALOG } from './constants';
import type { GameSettings, PlayerProfile, QualityTier, RaceReward, TrackId } from './types';

const SETTINGS_KEY = 'midnight_grid_settings_v1';
const PROFILE_KEY = 'midnight_grid_profile_v1';
const BEST_LAP_PREFIX = 'midnight_grid_best_lap_v1_';

export function detectDefaultQuality(): QualityTier {
  if (typeof window === 'undefined') return 'medium';
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (isTouch && cores <= 4) return 'low';
  if (isTouch) return 'medium';
  return cores >= 6 ? 'high' : 'medium';
}

export function loadSettings(): GameSettings {
  const defaults: GameSettings = {
    quality: detectDefaultQuality(),
    aiDifficulty: 'medium',
    masterVolume: 0.7,
    muted: false,
    autoAccelerateMobile: true,
    touchControlsMode: 'auto',
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProfile(): PlayerProfile {
  const defaults: PlayerProfile = {
    xp: 0,
    level: 1,
    credits: 0,
    racesCompleted: 0,
    wins: 0,
    unlockedCarIds: [CAR_CATALOG[0].id],
    selectedCarId: CAR_CATALOG[0].id,
  };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...defaults,
      ...parsed,
      unlockedCarIds:
        Array.isArray(parsed.unlockedCarIds) && parsed.unlockedCarIds.length > 0
          ? parsed.unlockedCarIds
          : defaults.unlockedCarIds,
    };
  } catch {
    return defaults;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function xpForNextLevel(level: number): number {
  return level * 250;
}

export function applyRaceReward(
  profile: PlayerProfile,
  creditsEarned: number,
  xpEarned: number,
  isWin: boolean,
): { nextProfile: PlayerProfile; reward: RaceReward } {
  let xp = profile.xp + xpEarned;
  let level = profile.level;
  let leveledUp = false;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }

  const nextProfile: PlayerProfile = {
    ...profile,
    xp,
    level,
    credits: profile.credits + creditsEarned,
    racesCompleted: profile.racesCompleted + 1,
    wins: profile.wins + (isWin ? 1 : 0),
  };
  saveProfile(nextProfile);

  return {
    nextProfile,
    reward: {
      creditsEarned,
      xpEarned,
      leveledUp,
      newLevel: level,
    },
  };
}

export function loadBestLap(trackId: TrackId): number | null {
  try {
    const raw = localStorage.getItem(`${BEST_LAP_PREFIX}${trackId}`);
    if (!raw) return null;
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export function saveBestLapIfFaster(trackId: TrackId, lapMs: number): boolean {
  const current = loadBestLap(trackId);
  if (current === null || lapMs < current) {
    try {
      localStorage.setItem(`${BEST_LAP_PREFIX}${trackId}`, String(Math.round(lapMs)));
    } catch {
      // Ignore storage errors
    }
    return true;
  }
  return false;
}
