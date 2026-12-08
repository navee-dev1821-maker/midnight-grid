import * as THREE from 'three';
import { PHYSICS_CONFIG, VEHICLE_RADIUS } from '../../core/constants';
import { TrackSpline } from '../world/TrackSpline';
import type { VehiclePhysicsState } from './ArcadePhysics';

export class CollisionSystem {
  private static readonly toVehicle = new THREE.Vector3();
  private static readonly delta = new THREE.Vector3();

  /**
   * Keeps each vehicle inside the track guardrails with arcade bounce & scrape friction.
   */
  static resolveTrackBounds(state: VehiclePhysicsState, spline: TrackSpline): void {
    const sample = spline.sampleAt(state.trackT);
    this.toVehicle.subVectors(state.position, sample.point);
    const lateral = this.toVehicle.dot(sample.right);
    const maxOffset = spline.halfWidth - VEHICLE_RADIUS;

    if (Math.abs(lateral) > maxOffset) {
      const sign = Math.sign(lateral);
      const penetration = Math.abs(lateral) - maxOffset;
      state.position.addScaledVector(sample.right, -sign * penetration);
      state.lateralOffset = sign * maxOffset;

      const outwardVel = state.velocity.dot(sample.right) * sign;
      if (outwardVel > 0) {
        state.velocity.addScaledVector(
          sample.right,
          -sign * outwardVel * (1 + PHYSICS_CONFIG.wallRestitution),
        );
        state.velocity.multiplyScalar(PHYSICS_CONFIG.wallScrapeFactor);
        state.headingYaw *= 0.65;
        state.hitWallIntensity = Math.min(1, outwardVel / 35);
        state.suspensionVel -= state.hitWallIntensity * 1.4;
      }
    }
  }

  /**
   * Pairwise elastic sphere-like separation between racers.
   * Returns impact intensity (> 0 if collision occurred).
   */
  static resolveVehicleCollisions(states: VehiclePhysicsState[]): number {
    let maxImpact = 0;
    const minDist = VEHICLE_RADIUS * 2;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < states.length; i++) {
      for (let j = i + 1; j < states.length; j++) {
        const a = states[i];
        const b = states[j];
        this.delta.subVectors(b.position, a.position);
        const distSq = this.delta.lengthSq();
        if (distSq > 0.0001 && distSq < minDistSq) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          this.delta.divideScalar(dist); // normal from A to B

          a.position.addScaledVector(this.delta, -overlap);
          b.position.addScaledVector(this.delta, overlap);

          const relVel = b.velocity.clone().sub(a.velocity).dot(this.delta);
          if (relVel < 0) {
            const impulse = -relVel * 0.65;
            a.velocity.addScaledVector(this.delta, -impulse);
            b.velocity.addScaledVector(this.delta, impulse);
            maxImpact = Math.max(maxImpact, Math.min(1, Math.abs(relVel) / 40));
          }
        }
      }
    }
    return maxImpact;
  }
}
