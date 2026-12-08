import * as THREE from 'three';
import { PHYSICS_CONFIG, VEHICLE_HOVER_HEIGHT } from '../../core/constants';
import type { CarSpec, InputState } from '../../core/types';
import { clamp, damp, wrapAngle } from '../../utils/math';
import { TrackSpline } from '../world/TrackSpline';

export interface VehiclePhysicsState {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  headingYaw: number;
  trackT: number;
  lateralOffset: number;
  speed: number;
  forwardSpeed: number;
  boostEnergy: number;
  boostPadTimer: number;
  isBoosting: boolean;
  isDrifting: boolean;
  isBraking: boolean;
  driftDirection: number;
  wrongWay: boolean;
  steerAngleVisual: number;
  rollVisual: number;
  pitchVisual: number;
  suspensionHeave: number;
  suspensionVel: number;
  wheelSpinAngle: number;
  hitWallIntensity: number;
  hitBoostPad: boolean;
}

export class ArcadePhysics {
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly left = new THREE.Vector3();
  private readonly localVel = new THREE.Vector3();
  private readonly toVehicle = new THREE.Vector3();
  private readonly targetBasis = new THREE.Matrix4();
  private readonly targetQuat = new THREE.Quaternion();
  private readonly yawQuat = new THREE.Quaternion();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);

  static createInitialState(spline: TrackSpline, t: number, lateralOffset: number): VehiclePhysicsState {
    const sample = spline.sampleAt(t);
    const pos = sample.point
      .clone()
      .addScaledVector(sample.right, lateralOffset)
      .addScaledVector(sample.up, VEHICLE_HOVER_HEIGHT);

    const left = sample.right.clone().negate();
    const basis = new THREE.Matrix4().makeBasis(left, sample.up, sample.tangent);
    const quat = new THREE.Quaternion().setFromRotationMatrix(basis);

    return {
      position: pos,
      velocity: new THREE.Vector3(),
      quaternion: quat,
      headingYaw: 0, // relative offset to track tangent
      trackT: t,
      lateralOffset,
      speed: 0,
      forwardSpeed: 0,
      boostEnergy: 100,
      boostPadTimer: 0,
      isBoosting: false,
      isDrifting: false,
      isBraking: false,
      driftDirection: 0,
      wrongWay: false,
      steerAngleVisual: 0,
      rollVisual: 0,
      pitchVisual: 0,
      suspensionHeave: 0,
      suspensionVel: 0,
      wheelSpinAngle: 0,
      hitWallIntensity: 0,
      hitBoostPad: false,
    };
  }

  step(state: VehiclePhysicsState, input: InputState, spline: TrackSpline, dt: number, spec?: CarSpec): void {
    const speedMult = spec?.speedMult ?? 1;
    const accelMult = spec?.accelMult ?? 1;
    const handlingMult = spec?.handlingMult ?? 1;
    const nitroMult = spec?.nitroMult ?? 1;

    state.hitWallIntensity = 0;
    state.hitBoostPad = false;

    const { t } = spline.findClosestT(state.position, state.trackT);
    state.trackT = t;
    const sample = spline.sampleAt(t);

    // Compute lateral offset along track right vector
    this.toVehicle.subVectors(state.position, sample.point);
    state.lateralOffset = this.toVehicle.dot(sample.right);

    // Boost pad detection
    if (spline.isOnBoostPad(t, state.lateralOffset)) {
      if (state.boostPadTimer <= 0.1) {
        state.hitBoostPad = true;
      }
      state.boostPadTimer = PHYSICS_CONFIG.boostPadDuration;
      state.boostEnergy = Math.min(100, state.boostEnergy + 18 * dt * 10);
    }
    if (state.boostPadTimer > 0) {
      state.boostPadTimer = Math.max(0, state.boostPadTimer - dt);
    }

    // Boost activation
    const wantsBoost = input.boost && state.boostEnergy > 1.5;
    state.isBoosting = wantsBoost || state.boostPadTimer > 0;
    if (wantsBoost) {
      state.boostEnergy = Math.max(0, state.boostEnergy - (PHYSICS_CONFIG.boostDrainPerSec / nitroMult) * dt);
    }

    // Handbrake / Drift state (Spacebar)
    const forwardSpeed = state.velocity.dot(sample.tangent);
    const handbrakeActive = input.drift && state.speed > 10;
    const canDrift = handbrakeActive && Math.abs(input.steer) > 0.12;
    state.isDrifting = handbrakeActive;
    state.isBraking = input.brake > 0.1 || handbrakeActive;
    if (canDrift) {
      state.driftDirection = Math.sign(input.steer);
      state.boostEnergy = Math.min(100, state.boostEnergy + PHYSICS_CONFIG.boostRegenDrift * dt);
    } else {
      state.driftDirection = 0;
      state.boostEnergy = Math.min(100, state.boostEnergy + PHYSICS_CONFIG.boostRegenBase * dt);
    }

    // Steering relative to track tangent
    const speedFactor = clamp(state.speed / 35, 0.25, 1.0);
    const highSpeedDamp = clamp(1.15 - (state.speed / PHYSICS_CONFIG.boostMaxSpeed) * 0.35, 0.72, 1.0);
    const steerMult = state.isDrifting ? PHYSICS_CONFIG.driftSteerMultiplier : 1.0;
    const steerDelta =
      -input.steer * PHYSICS_CONFIG.steerRate * handlingMult * speedFactor * highSpeedDamp * steerMult * dt;
    state.headingYaw = clamp(wrapAngle(state.headingYaw + steerDelta), -1.15, 1.15);

    // Gentle auto-alignment toward track tangent when not steering
    if (Math.abs(input.steer) < 0.08 && !state.isDrifting) {
      state.headingYaw = damp(state.headingYaw, 0, 1.8, dt);
    }

    // Construct right-handed vehicle orientation from track frame + headingYaw
    this.left.copy(sample.right).negate();
    this.targetBasis.makeBasis(this.left, sample.up, sample.tangent);
    this.targetQuat.setFromRotationMatrix(this.targetBasis);
    this.yawQuat.setFromAxisAngle(this.worldUp, state.headingYaw);
    this.targetQuat.multiply(this.yawQuat);
    state.quaternion.slerp(this.targetQuat, 1 - Math.exp(-16 * dt));

    this.forward.set(0, 0, 1).applyQuaternion(state.quaternion).normalize();
    this.right.set(-1, 0, 0).applyQuaternion(state.quaternion).normalize();

    // Decompose velocity into forward & lateral components
    const fwdVel = state.velocity.dot(this.forward);
    const latVel = state.velocity.dot(this.right);

    let nextFwd = fwdVel;
    const maxSpd = (state.isBoosting ? PHYSICS_CONFIG.boostMaxSpeed : PHYSICS_CONFIG.maxSpeed) * speedMult;
    const accel = (state.isBoosting ? PHYSICS_CONFIG.boostAcceleration : PHYSICS_CONFIG.acceleration) * accelMult;

    if (input.throttle > 0) {
      nextFwd += accel * input.throttle * dt;
    }
    if (state.boostPadTimer > 0 && nextFwd < PHYSICS_CONFIG.boostMaxSpeed * 0.92) {
      nextFwd += PHYSICS_CONFIG.boostPadImpulse * dt * 2.2;
    }
    if (input.brake > 0) {
      if (nextFwd > 2) {
        nextFwd -= PHYSICS_CONFIG.brakeDecel * input.brake * dt;
      } else {
        nextFwd -= PHYSICS_CONFIG.acceleration * 0.7 * input.brake * dt;
      }
    }

    // Handbrake slightly scrubs forward speed when held straight, or induces powerslide in turns
    if (handbrakeActive) {
      nextFwd -= Math.sign(nextFwd) * 18 * dt;
    }

    // Aerodynamic drag
    nextFwd -= nextFwd * PHYSICS_CONFIG.drag * dt;
    nextFwd = clamp(nextFwd, -PHYSICS_CONFIG.reverseMaxSpeed, maxSpd);
    state.forwardSpeed = nextFwd;

    // Lateral grip (lower while drifting for arcade powerslide)
    const grip = state.isDrifting ? PHYSICS_CONFIG.driftLateralGrip : PHYSICS_CONFIG.lateralGrip;
    const nextLat = damp(latVel, 0, grip, dt);

    this.localVel.set(0, 0, 0)
      .addScaledVector(this.forward, nextFwd)
      .addScaledVector(this.right, nextLat);
    state.velocity.copy(this.localVel);

    // Integrate position
    state.position.addScaledVector(state.velocity, dt);

    // Snap hover height smoothly to track surface plane
    const updatedSample = spline.sampleAt(state.trackT);
    this.toVehicle.subVectors(state.position, updatedSample.point);
    const heightAboveTrack = this.toVehicle.dot(updatedSample.up);
    const targetHeight = VEHICLE_HOVER_HEIGHT;
    const correctedHeight = damp(heightAboveTrack, targetHeight, 22, dt);
    state.position.addScaledVector(updatedSample.up, correctedHeight - heightAboveTrack);

    state.speed = state.velocity.length();
    state.wrongWay = state.speed > 12 && forwardSpeed < -6;

    // Wheel spin (radius ~ 0.42m)
    state.wheelSpinAngle = (state.wheelSpinAngle + (nextFwd / 0.42) * dt) % (Math.PI * 2);

    // Suspension spring-damper heave (reacts to speed bumps, boost, and braking)
    const roadMicroBump = Math.sin(state.trackT * 420) * Math.min(1, state.speed / 90) * 0.025;
    const springK = 140;
    const damperC = 14;
    const targetHeave = roadMicroBump - (state.isBraking ? 0.04 : 0) + (state.isBoosting ? 0.03 : 0);
    const springForce = (targetHeave - state.suspensionHeave) * springK - state.suspensionVel * damperC;
    state.suspensionVel += springForce * dt;
    state.suspensionHeave = clamp(state.suspensionHeave + state.suspensionVel * dt, -0.18, 0.18);

    // Visual steering, roll & pitch (squat on accel/nitro, dive on brake)
    state.steerAngleVisual = damp(state.steerAngleVisual, input.steer, 14, dt);
    const targetRoll = -input.steer * 0.24 * speedFactor + (canDrift ? -state.driftDirection * 0.12 : 0);
    state.rollVisual = damp(state.rollVisual, targetRoll, 10, dt);

    const accelPitch = (input.throttle > 0.1 ? -0.045 : 0) + (state.isBoosting ? -0.04 : 0) + (state.isBraking ? 0.065 : 0);
    state.pitchVisual = damp(state.pitchVisual, accelPitch, 11, dt);
  }
}
