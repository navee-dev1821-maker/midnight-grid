import type { AIDifficulty, CarSpec, QualityPreset, QualityTier, TrackId } from './types';

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DELTA = 0.1;
export const TOTAL_LAPS = 3;
export const HUD_SYNC_INTERVAL = 1 / 30; // 30 Hz max React UI updates

export const TRACK_HALF_WIDTH = 11.5;
export const VEHICLE_RADIUS = 1.65;
export const VEHICLE_HOVER_HEIGHT = 0.85;

export const PHYSICS_CONFIG = {
  maxSpeed: 108,         // ~388 km/h displayed
  boostMaxSpeed: 142,    // ~511 km/h displayed
  acceleration: 62,
  boostAcceleration: 98,
  brakeDecel: 85,
  reverseMaxSpeed: 28,
  drag: 0.42,
  lateralGrip: 9.5,
  driftLateralGrip: 3.4,
  steerRate: 2.35,
  driftSteerMultiplier: 1.38,
  boostDrainPerSec: 28,
  boostRegenBase: 4.5,
  boostRegenDrift: 18,
  boostPadImpulse: 28,
  boostPadDuration: 1.15,
  wallRestitution: 0.35,
  wallScrapeFactor: 0.84,
} as const;

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  low: {
    tier: 'low',
    maxDpr: 1.0,
    bloomEnabled: false,
    bloomStrength: 0,
    bloomRadius: 0,
    bloomThreshold: 1,
    shadowsEnabled: false,
    cityBuildingCount: 160,
    particleCount: 120,
    underglowLights: false,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    bloomEnabled: true,
    bloomStrength: 0.72,
    bloomRadius: 0.45,
    bloomThreshold: 0.82,
    shadowsEnabled: false,
    cityBuildingCount: 300,
    particleCount: 240,
    underglowLights: true,
  },
  high: {
    tier: 'high',
    maxDpr: 2.0,
    bloomEnabled: true,
    bloomStrength: 0.9,
    bloomRadius: 0.55,
    bloomThreshold: 0.78,
    shadowsEnabled: true,
    cityBuildingCount: 460,
    particleCount: 400,
    underglowLights: true,
  },
};

export interface TrackMeta {
  id: TrackId;
  name: string;
  subtitle: string;
  accentColor: string;
  secondaryColor: string;
}

export const TRACKS: Record<TrackId, TrackMeta> = {
  'cyber-circuit': {
    id: 'cyber-circuit',
    name: 'CYBER CIRCUIT',
    subtitle: 'High-speed neon loop through Neo-Veridia',
    accentColor: '#00f0ff',
    secondaryColor: '#ff007f',
  },
  'orbital-helix': {
    id: 'orbital-helix',
    name: 'ORBITAL HELIX',
    subtitle: 'Elevated skyway with sweeping banked hairpins',
    accentColor: '#a855f7',
    secondaryColor: '#22d3ee',
  },
  'hyperion-spire': {
    id: 'hyperion-spire',
    name: 'HYPERION SPIRE',
    subtitle: 'Technical chicane circuit through neon towers',
    accentColor: '#38bdf8',
    secondaryColor: '#c084fc',
  },
};

export const CHAMPIONSHIP_TRACKS: TrackId[] = ['cyber-circuit', 'orbital-helix', 'hyperion-spire'];

export const CHAMPIONSHIP_POINTS = [15, 10, 7, 5, 3, 1] as const;

export const CAR_CATALOG: CarSpec[] = [
  {
    id: 'apex-01',
    name: 'APEX-01',
    subtitle: 'Balanced street-spec cyber coupe',
    color: '#00f0ff',
    cost: 0,
    speedMult: 1.0,
    accelMult: 1.0,
    handlingMult: 1.0,
    nitroMult: 1.0,
  },
  {
    id: 'valkyrie-gt',
    name: 'VALKYRIE GT',
    subtitle: 'High-downforce cornering specialist',
    color: '#a855f7',
    cost: 350,
    speedMult: 1.03,
    accelMult: 1.06,
    handlingMult: 1.12,
    nitroMult: 1.05,
  },
  {
    id: 'hyper-nova',
    name: 'HYPER NOVA',
    subtitle: 'Twin-turbine straight-line interceptor',
    color: '#38bdf8',
    cost: 750,
    speedMult: 1.08,
    accelMult: 1.1,
    handlingMult: 1.04,
    nitroMult: 1.14,
  },
  {
    id: 'eclipse-x',
    name: 'ECLIPSE-X',
    subtitle: 'Prototype championship hypercar',
    color: '#ff007f',
    cost: 1300,
    speedMult: 1.12,
    accelMult: 1.15,
    handlingMult: 1.14,
    nitroMult: 1.2,
  },
];

export const AI_DIFFICULTY_CONFIG: Record<
  AIDifficulty,
  { speedScale: number; cornerSkill: number; overtakeAggression: number; boostChance: number }
> = {
  easy: { speedScale: 0.78, cornerSkill: 0.75, overtakeAggression: 0.4, boostChance: 0.15 },
  medium: { speedScale: 0.93, cornerSkill: 0.9, overtakeAggression: 0.75, boostChance: 0.55 },
  hard: { speedScale: 1.05, cornerSkill: 1.0, overtakeAggression: 1.0, boostChance: 0.9 },
};

export const AI_RACER_PROFILES = [
  { id: 'ai-1', name: 'VORTEX-09', color: '#ff007f', baseSkill: 0.98 },
  { id: 'ai-2', name: 'SPECTRE-X', color: '#facc15', baseSkill: 0.95 },
  { id: 'ai-3', name: 'KINETIX-7', color: '#a855f7', baseSkill: 0.92 },
  { id: 'ai-4', name: 'NOVA-R3', color: '#22c55e', baseSkill: 0.89 },
  { id: 'ai-5', name: 'PHANTOM-Z', color: '#fb923c', baseSkill: 0.86 },
] as const;
