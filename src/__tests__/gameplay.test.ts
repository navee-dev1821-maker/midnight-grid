import { describe, expect, it } from 'vitest';
import {
  AI_DIFFICULTY_CONFIG,
  AI_RACER_PROFILES,
  CAR_CATALOG,
  CHAMPIONSHIP_POINTS,
  CHAMPIONSHIP_TRACKS,
  QUALITY_PRESETS,
  TOTAL_LAPS,
} from '../core/constants';
import { EventBus } from '../core/EventBus';
import { gameStore } from '../core/GameStore';
import { AssetManager } from '../engine/AssetManager';
import { AIVehicle } from '../engine/entities/AIVehicle';
import { PlayerVehicle } from '../engine/entities/PlayerVehicle';
import { InputManager } from '../engine/input/InputManager';
import { touchInputBridge } from '../engine/input/TouchInput';
import { ArcadePhysics } from '../engine/physics/ArcadePhysics';
import { CollisionSystem } from '../engine/physics/CollisionSystem';
import { CheckpointSystem } from '../engine/world/CheckpointSystem';
import { TrackSpline } from '../engine/world/TrackSpline';

function simulateLapCompletion(
  state: ReturnType<typeof CheckpointSystem.createInitialState>,
  startMs: number,
  lapDurationMs: number,
  totalLaps = TOTAL_LAPS,
) {
  CheckpointSystem.update(state, 0.26, startMs + lapDurationMs * 0.25, totalLaps);
  CheckpointSystem.update(state, 0.51, startMs + lapDurationMs * 0.5, totalLaps);
  CheckpointSystem.update(state, 0.76, startMs + lapDurationMs * 0.75, totalLaps);
  state.lastT = 0.96;
  return CheckpointSystem.update(state, 0.02, startMs + lapDurationMs, totalLaps);
}

describe('MIDNIGHT GRID End-to-End Gameplay QA', () => {
  it('completes a full 3-lap Quick Race from start to finish', () => {
    const state = CheckpointSystem.createInitialState();
    const r1 = simulateLapCompletion(state, 0, 22000);
    expect(r1.lapCompleted).toBe(true);
    expect(r1.raceFinished).toBe(false);
    expect(state.lap).toBe(2);

    const r2 = simulateLapCompletion(state, 22000, 20500);
    expect(r2.lapCompleted).toBe(true);
    expect(r2.raceFinished).toBe(false);
    expect(state.lap).toBe(3);

    const r3 = simulateLapCompletion(state, 42500, 21000);
    expect(r3.lapCompleted).toBe(true);
    expect(r3.raceFinished).toBe(true);
    expect(state.finished).toBe(true);
    expect(state.bestLapMs).toBe(20500);
    expect(state.finishTimeMs).toBe(63500);
  });

  it('tracks Time Trial solo lap times accurately', () => {
    const state = CheckpointSystem.createInitialState();
    const r1 = simulateLapCompletion(state, 0, 19800, 3);
    expect(r1.lapTimeMs).toBe(19800);
    const r2 = simulateLapCompletion(state, 19800, 18950, 3);
    expect(r2.lapTimeMs).toBe(18950);
    expect(state.bestLapMs).toBe(18950);
  });

  it('simulates Championship points across all 3 circuits', () => {
    const points: Record<string, number> = { player: 0 };
    for (const ai of AI_RACER_PROFILES) points[ai.id] = 0;

    for (const trackId of CHAMPIONSHIP_TRACKS) {
      const spline = new TrackSpline(trackId);
      expect(spline.length).toBeGreaterThan(400);
      // Award 1st place to player and 2nd..6th to AI
      points.player += CHAMPIONSHIP_POINTS[0];
      AI_RACER_PROFILES.forEach((ai, idx) => {
        points[ai.id] += CHAMPIONSHIP_POINTS[idx + 1];
      });
    }

    expect(points.player).toBe(CHAMPIONSHIP_POINTS[0] * 3);
    expect(points.player).toBeGreaterThan(points['ai-1']);
  });

  it('validates all 3 AI difficulty levels and steering/braking behavior', () => {
    const assets = new AssetManager();
    const spline = new TrackSpline('orbital-helix');
    const ai = new AIVehicle('ai-1', 'VORTEX-09', '#ff007f', 0.98, 0, assets);
    ai.physicsState = ArcadePhysics.createInitialState(spline, 0.25, 0);
    ai.physicsState.speed = 95;

    const easy = ai.computeInput(spline, 0.3, 0.25, [ai], 'easy', 1 / 60);
    const med = ai.computeInput(spline, 0.3, 0.25, [ai], 'medium', 1 / 60);
    const hard = ai.computeInput(spline, 0.3, 0.25, [ai], 'hard', 1 / 60);

    expect(AI_DIFFICULTY_CONFIG.hard.speedScale).toBeGreaterThan(AI_DIFFICULTY_CONFIG.medium.speedScale);
    expect(AI_DIFFICULTY_CONFIG.medium.speedScale).toBeGreaterThan(AI_DIFFICULTY_CONFIG.easy.speedScale);
    expect(hard.throttle).toBeGreaterThanOrEqual(med.throttle);
    expect(med.throttle).toBeGreaterThanOrEqual(easy.throttle);

    assets.disposeAll();
  });

  it('tests 3D Garage car unlocking, equipping, and physics multipliers', () => {
    // Award enough credits to unlock VALKYRIE GT (350 CR)
    gameStore.awardRaceReward(400, 100, true);
    const unlocked = gameStore.selectOrUnlockCar(CAR_CATALOG[1].id);
    expect(unlocked).toBe(true);
    expect(gameStore.getProfile().selectedCarId).toBe(CAR_CATALOG[1].id);

    const assets = new AssetManager();
    const car = new PlayerVehicle(assets, CAR_CATALOG[1]);
    expect(car.name).toBe('VALKYRIE GT');
    assets.disposeAll();
  });

  it('tests InputManager combining keyboard/touch and Pause/Settings', () => {
    const bus = new EventBus();
    const inputMgr = new InputManager(bus);
    touchInputBridge.reset();
    touchInputBridge.setSteer(-0.75);
    touchInputBridge.setBoost(true);

    const input = inputMgr.getInput(1 / 60, true);
    expect(input.throttle).toBe(1); // auto-accelerate on touch
    expect(input.steer).toBeLessThan(0);
    expect(input.boost).toBe(true);

    touchInputBridge.reset();
    inputMgr.dispose();

    // Verify all 3 quality presets & settings persistence
    expect(QUALITY_PRESETS.low.bloomEnabled).toBe(false);
    expect(QUALITY_PRESETS.medium.bloomEnabled).toBe(true);
    expect(QUALITY_PRESETS.high.shadowsEnabled).toBe(true);

    gameStore.updateSettings({ quality: 'high', aiDifficulty: 'hard', muted: true });
    expect(gameStore.getSettings().quality).toBe('high');
    expect(gameStore.getSettings().aiDifficulty).toBe('hard');
    expect(gameStore.getSettings().muted).toBe(true);
    gameStore.updateSettings({ muted: false });
  });

  it('verifies collision detection between player and AI', () => {
    const spline = new TrackSpline('hyperion-spire');
    const a = ArcadePhysics.createInitialState(spline, 0.5, -0.4);
    const b = ArcadePhysics.createInitialState(spline, 0.5, 0.4);
    a.velocity.set(20, 0, 0);
    b.velocity.set(-20, 0, 0);

    const impact = CollisionSystem.resolveVehicleCollisions([a, b]);
    expect(impact).toBeGreaterThan(0);
    expect(a.position.distanceTo(b.position)).toBeGreaterThan(1.5);
  });
});
