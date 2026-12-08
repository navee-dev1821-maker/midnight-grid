import * as THREE from 'three';
import { AI_DIFFICULTY_CONFIG, PHYSICS_CONFIG } from '../../core/constants';
import type { AIDifficulty, InputState } from '../../core/types';
import { clamp, damp, wrap01 } from '../../utils/math';
import { AssetManager } from '../AssetManager';
import { TrackSpline } from '../world/TrackSpline';
import { VehicleBase } from './VehicleBase';

export class AIVehicle extends VehicleBase {
  readonly baseSkill: number;
  private preferredLane: number;
  private targetLane: number;
  private laneTimer = 0;

  private readonly lookaheadDir = new THREE.Vector3();
  private readonly targetPos = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();

  constructor(
    id: string,
    name: string,
    colorHex: string,
    baseSkill: number,
    initialLane: number,
    assets: AssetManager,
  ) {
    super(id, name, colorHex, false, assets);
    this.baseSkill = baseSkill;
    this.preferredLane = initialLane;
    this.targetLane = initialLane;
  }

  computeInput(
    spline: TrackSpline,
    playerProgress: number,
    ownProgress: number,
    allRacers: readonly VehicleBase[],
    difficulty: AIDifficulty,
    dt: number,
  ): InputState {
    const diff = AI_DIFFICULTY_CONFIG[difficulty];
    const maxSafeLane = spline.halfWidth - 2.6;

    this.laneTimer -= dt;
    if (this.laneTimer <= 0) {
      this.laneTimer = 2.2 + Math.random() * 2.5;
      this.preferredLane = clamp((Math.random() - 0.5) * (maxSafeLane * 1.4), -maxSafeLane, maxSafeLane);
    }

    let desiredLane = this.preferredLane;
    let overtaking = false;

    // 1. Overtaking & Side-by-Side Collision Avoidance
    for (let i = 0; i < allRacers.length; i++) {
      const other = allRacers[i];
      if (other.id === this.id) continue;

      let deltaT = other.physicsState.trackT - this.physicsState.trackT;
      if (deltaT < -0.5) deltaT += 1;
      if (deltaT > 0.5) deltaT -= 1;

      const latDiff = other.physicsState.lateralOffset - this.physicsState.lateralOffset;
      const absLat = Math.abs(latDiff);

      // Ahead within overtaking window
      if (deltaT > 0.002 && deltaT < 0.045 && absLat < 3.8) {
        const spaceRight = maxSafeLane - other.physicsState.lateralOffset;
        const spaceLeft = other.physicsState.lateralOffset + maxSafeLane;
        const passDir = spaceRight >= spaceLeft ? 1 : -1;
        desiredLane = clamp(
          other.physicsState.lateralOffset + passDir * 4.4 * diff.overtakeAggression,
          -maxSafeLane,
          maxSafeLane,
        );
        overtaking = true;
      } else if (deltaT >= -0.012 && deltaT <= 0.015 && absLat < 3.6) {
        // Side-by-side collision avoidance repulsion
        const pushDir = latDiff >= 0 ? -1 : 1;
        desiredLane = clamp(this.physicsState.lateralOffset + pushDir * 3.2, -maxSafeLane, maxSafeLane);
      }
    }

    this.targetLane = damp(this.targetLane, desiredLane, 6.5, dt);

    // 2. Waypoint-based Lookahead & Corner Curvature Braking
    const lookT = wrap01(this.physicsState.trackT + 0.032);
    const farT = wrap01(this.physicsState.trackT + 0.068);
    const nearSample = spline.sampleAt(lookT);
    const farSample = spline.sampleAt(farT);

    this.targetPos.copy(nearSample.point).addScaledVector(nearSample.right, this.targetLane);
    this.lookaheadDir.subVectors(this.targetPos, this.physicsState.position).normalize();
    this.forward.set(0, 0, 1).applyQuaternion(this.physicsState.quaternion).normalize();
    this.right.set(-1, 0, 0).applyQuaternion(this.physicsState.quaternion).normalize();

    const steerError = this.lookaheadDir.dot(this.right);
    const steer = clamp(steerError * 2.55, -1, 1);

    // Measure upcoming corner sharpness via tangent dot product
    const cornerAlignment = clamp(nearSample.tangent.dot(farSample.tangent), 0, 1);
    const cornerSharpness = 1 - cornerAlignment; // 0 = straight, >0.15 = sharp corner
    const targetCornerSpeed =
      PHYSICS_CONFIG.maxSpeed * clamp(1 - cornerSharpness * (2.1 - diff.cornerSkill * 0.6), 0.45, 1.0);

    // 3. Throttle, Braking & Nitro Boost
    const gap = playerProgress - ownProgress;
    const rubberBand = clamp(1 + gap * 0.45, 0.85, 1.1);
    let throttle = clamp(this.baseSkill * diff.speedScale * rubberBand, 0.62, 1.0);
    let brake = 0;

    if (this.physicsState.speed > targetCornerSpeed && cornerSharpness > 0.08) {
      throttle = 0.15;
      brake = clamp((this.physicsState.speed - targetCornerSpeed) / 30, 0.2, 0.9);
    }

    const straightEnough = cornerSharpness < 0.05;
    const wantsBoost =
      straightEnough &&
      this.physicsState.boostEnergy > 35 &&
      (overtaking || gap > 0.08) &&
      diff.boostChance > 0.2;

    const drift = Math.abs(steer) > 0.72 && this.physicsState.speed > 58 && cornerSharpness > 0.09;

    return {
      throttle,
      brake,
      steer,
      drift,
      boost: wantsBoost,
    };
  }
}
