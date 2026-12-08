import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AI_RACER_PROFILES, CAR_CATALOG, CHAMPIONSHIP_POINTS, CHAMPIONSHIP_TRACKS } from '../core/constants';
import { applyRaceReward, loadProfile } from '../core/Storage';
import { AssetManager } from '../engine/AssetManager';
import { AIVehicle } from '../engine/entities/AIVehicle';
import { VehicleBase } from '../engine/entities/VehicleBase';
import { touchInputBridge } from '../engine/input/TouchInput';
import { ArcadePhysics } from '../engine/physics/ArcadePhysics';
import { CollisionSystem } from '../engine/physics/CollisionSystem';
import { CameraRig } from '../engine/rendering/CameraRig';
import { CheckpointSystem } from '../engine/world/CheckpointSystem';
import { TrackSpline } from '../engine/world/TrackSpline';

describe('TrackSpline', () => {
  it('samples closed circuit with valid unit frames', () => {
    const spline = new TrackSpline('cyber-circuit');
    const s0 = spline.sampleAt(0);
    const sHalf = spline.sampleAt(0.5);

    expect(s0.tangent.length()).toBeCloseTo(1, 3);
    expect(s0.right.length()).toBeCloseTo(1, 3);
    expect(s0.up.length()).toBeCloseTo(1, 3);
    expect(s0.point.distanceTo(sHalf.point)).toBeGreaterThan(50);
  });

  it('finds closest t near hintT', () => {
    const spline = new TrackSpline('orbital-helix');
    const target = spline.sampleAt(0.35);
    const { t, distanceSq } = spline.findClosestT(target.point, 0.34);
    expect(Math.abs(t - 0.35)).toBeLessThan(0.02);
    expect(distanceSq).toBeLessThan(1);
  });
});

describe('CheckpointSystem', () => {
  it('requires sequential checkpoints before counting a lap', () => {
    const state = CheckpointSystem.createInitialState();
    state.lastT = 0.95;

    // Crossing finish line without checkpoints should NOT count a lap
    let res = CheckpointSystem.update(state, 0.02, 5000, 3);
    expect(res.lapCompleted).toBe(false);
    expect(state.lap).toBe(1);

    // Hit checkpoints 0.25, 0.5, 0.75 in order
    CheckpointSystem.update(state, 0.27, 10000, 3);
    CheckpointSystem.update(state, 0.52, 15000, 3);
    CheckpointSystem.update(state, 0.77, 20000, 3);
    state.lastT = 0.95;

    res = CheckpointSystem.update(state, 0.02, 25000, 3);
    expect(res.lapCompleted).toBe(true);
    expect(res.lapTimeMs).toBe(25000);
    expect(state.lap).toBe(2);
  });
});

describe('ArcadePhysics & CollisionSystem', () => {
  it('accelerates forward, spins wheels, and clamps inside track bounds', () => {
    const spline = new TrackSpline('cyber-circuit');
    const physics = new ArcadePhysics();
    const state = ArcadePhysics.createInitialState(spline, 0.1, 0);

    for (let i = 0; i < 60; i++) {
      physics.step(
        state,
        { throttle: 1, brake: 0, steer: 0, drift: false, boost: false },
        spline,
        1 / 60,
      );
      CollisionSystem.resolveTrackBounds(state, spline);
    }

    expect(state.speed).toBeGreaterThan(30);
    expect(state.wheelSpinAngle).not.toBe(0);
    expect(state.pitchVisual).toBeLessThan(0); // nose lifts under acceleration
    expect(Math.abs(state.lateralOffset)).toBeLessThanOrEqual(spline.halfWidth);
  });

  it('applies braking, handbrake, and nitro boost', () => {
    const spline = new TrackSpline('cyber-circuit');
    const physics = new ArcadePhysics();
    const state = ArcadePhysics.createInitialState(spline, 0.1, 0);

    // Accelerate with nitro boost
    for (let i = 0; i < 45; i++) {
      physics.step(
        state,
        { throttle: 1, brake: 0, steer: 0.5, drift: false, boost: true },
        spline,
        1 / 60,
      );
    }
    expect(state.isBoosting).toBe(true);
    expect(state.boostEnergy).toBeLessThan(100);
    expect(state.steerAngleVisual).toBeGreaterThan(0.2);

    const speedAfterBoost = state.speed;

    // Apply brake + handbrake
    for (let i = 0; i < 20; i++) {
      physics.step(
        state,
        { throttle: 0, brake: 1, steer: 0, drift: true, boost: false },
        spline,
        1 / 60,
      );
    }
    expect(state.isBraking).toBe(true);
    expect(state.speed).toBeLessThan(speedAfterBoost);
    expect(state.pitchVisual).toBeGreaterThan(0); // nose dives under braking
  });

  it('separates overlapping vehicles on collision', () => {
    const spline = new TrackSpline('cyber-circuit');
    const a = ArcadePhysics.createInitialState(spline, 0.2, -0.5);
    const b = ArcadePhysics.createInitialState(spline, 0.2, 0.5);
    const initialDist = a.position.distanceTo(b.position);

    CollisionSystem.resolveVehicleCollisions([a, b]);
    const separatedDist = a.position.distanceTo(b.position);
    expect(separatedDist).toBeGreaterThan(initialDist);
  });
});

describe('VehicleBase, CameraRig & TouchInput', () => {
  it('animates front wheel steering, wheel spin, suspension, and brake lights', () => {
    const assets = new AssetManager();
    const spline = new TrackSpline('cyber-circuit');
    const vehicle = new VehicleBase('test', 'TEST-CAR', '#00f0ff', true, assets);
    vehicle.physicsState = ArcadePhysics.createInitialState(spline, 0.1, 0);
    vehicle.capturePreviousTransform();

    vehicle.physicsState.steerAngleVisual = 0.8;
    vehicle.physicsState.wheelSpinAngle = 1.25;
    vehicle.physicsState.isBraking = true;
    vehicle.physicsState.pitchVisual = 0.05;
    vehicle.physicsState.rollVisual = -0.15;
    vehicle.syncVisuals(1, 0.5);

    expect(vehicle.frontWheelPivots.length).toBe(2);
    expect(vehicle.wheelSpinGroups.length).toBe(4);
    expect(vehicle.frontWheelPivots[0].rotation.y).toBeCloseTo(-0.8 * 0.42, 4);
    expect(vehicle.wheelSpinGroups[0].rotation.x).toBeCloseTo(1.25, 4);
    expect(vehicle.chassisGroup.rotation.x).toBeCloseTo(0.05, 4);
    expect(vehicle.chassisGroup.rotation.z).toBeCloseTo(-0.15, 4);
    expect(vehicle.brakeLightMat.emissiveIntensity).toBeGreaterThan(3);

    assets.disposeAll();
  });

  it('smoothly follows vehicle and expands FOV during nitro boost', () => {
    const rig = new CameraRig(16 / 9);
    const targetPos = new THREE.Vector3(0, 4, 20);
    const targetQuat = new THREE.Quaternion();
    rig.snapTo(targetPos, targetQuat);

    const baseFov = rig.camera.fov;
    targetPos.set(0, 4, 45);
    for (let i = 0; i < 20; i++) {
      rig.update(targetPos, targetQuat, 1.1, true, 0, 1 / 60);
    }

    expect(rig.camera.position.z).toBeGreaterThan(10);
    expect(rig.camera.fov).toBeGreaterThan(baseFov);
    expect(rig.cycleMode()).toBe('far');
    expect(rig.cycleMode()).toBe('hood');
    expect(rig.cycleMode()).toBe('chase');
  });

  it('handles mobile touch steering, brake, handbrake, and nitro', () => {
    touchInputBridge.reset();
    expect(touchInputBridge.isActive()).toBe(false);

    touchInputBridge.setSteer(-1);
    touchInputBridge.setBrake(1);
    touchInputBridge.setDrift(true);
    touchInputBridge.setBoost(true);

    const state = touchInputBridge.read();
    expect(touchInputBridge.isActive()).toBe(true);
    expect(state.steer).toBe(-1);
    expect(state.brake).toBe(1);
    expect(state.drift).toBe(true);
    expect(state.boost).toBe(true);

    touchInputBridge.reset();
    expect(touchInputBridge.isActive()).toBe(false);
  });
});

describe('Phase 4 AI Opponent System', () => {
  it('defines 5 distinct AI opponent profiles', () => {
    expect(AI_RACER_PROFILES.length).toBe(5);
    const ids = new Set(AI_RACER_PROFILES.map((p) => p.id));
    expect(ids.size).toBe(5);
  });

  it('steers along waypoints, overtakes blockers, and scales by difficulty', () => {
    const assets = new AssetManager();
    const spline = new TrackSpline('cyber-circuit');

    const ai = new AIVehicle('ai-1', 'VORTEX-09', '#ff007f', 0.96, 0, assets);
    ai.physicsState = ArcadePhysics.createInitialState(spline, 0.1, 0);
    ai.physicsState.speed = 65;

    const blocker = new VehicleBase('player', 'PLAYER', '#00f0ff', true, assets);
    blocker.physicsState = ArcadePhysics.createInitialState(spline, 0.12, 0.2);

    const easyInput = ai.computeInput(spline, 0.12, 0.1, [ai, blocker], 'easy', 1 / 60);
    const hardInput = ai.computeInput(spline, 0.25, 0.1, [ai, blocker], 'hard', 1 / 60);

    expect(hardInput.throttle).toBeGreaterThan(easyInput.throttle);
    expect(hardInput.boost).toBe(true);
    expect(Math.abs(hardInput.steer)).toBeGreaterThan(0);

    assets.disposeAll();
  });

  it('computes dynamic race progress across laps', () => {
    const lap1 = CheckpointSystem.createInitialState();
    lap1.lap = 1;
    const lap2 = CheckpointSystem.createInitialState();
    lap2.lap = 2;

    const p1 = CheckpointSystem.computeTotalProgress(lap1, 0.85);
    const p2 = CheckpointSystem.computeTotalProgress(lap2, 0.15);
    expect(p2).toBeGreaterThan(p1);
  });
});

describe('Phase 5 Game Modes, Garage & Career Progression', () => {
  it('supports all 3 circuits including hyperion-spire', () => {
    expect(CHAMPIONSHIP_TRACKS).toEqual(['cyber-circuit', 'orbital-helix', 'hyperion-spire']);
    expect(CHAMPIONSHIP_POINTS.length).toBe(6);

    const spire = new TrackSpline('hyperion-spire');
    expect(spire.length).toBeGreaterThan(500);
    expect(spire.boostPads.length).toBe(4);
  });

  it('applies CarSpec performance multipliers in ArcadePhysics', () => {
    const spline = new TrackSpline('cyber-circuit');
    const physics = new ArcadePhysics();
    const baseCar = CAR_CATALOG[0];
    const hyperCar = CAR_CATALOG[3];

    const sBase = ArcadePhysics.createInitialState(spline, 0.1, 0);
    const sHyper = ArcadePhysics.createInitialState(spline, 0.1, 0);

    for (let i = 0; i < 60; i++) {
      physics.step(sBase, { throttle: 1, brake: 0, steer: 0, drift: false, boost: false }, spline, 1 / 60, baseCar);
      physics.step(sHyper, { throttle: 1, brake: 0, steer: 0, drift: false, boost: false }, spline, 1 / 60, hyperCar);
    }

    expect(sHyper.speed).toBeGreaterThan(sBase.speed);
  });

  it('awards XP, levels up, and increments credits & wins', () => {
    const profile = loadProfile();
    const { nextProfile, reward } = applyRaceReward(profile, 350, 300, true);

    expect(reward.creditsEarned).toBe(350);
    expect(reward.leveledUp).toBe(true);
    expect(nextProfile.level).toBe(profile.level + 1);
    expect(nextProfile.credits).toBe(profile.credits + 350);
    expect(nextProfile.wins).toBe(profile.wins + 1);
  });
});
