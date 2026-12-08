import * as THREE from 'three';
import { clamp, damp } from '../../utils/math';

export type CameraMode = 'chase' | 'far' | 'hood';

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'chase';
  private currentPos = new THREE.Vector3(0, 6, -12);
  private currentLookAt = new THREE.Vector3(0, 1, 10);
  private shakeIntensity = 0;
  private shakeTime = 0;
  private currentFov = 68;

  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly right = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(68, aspect, 0.4, 1600);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  cycleMode(): CameraMode {
    this.mode = this.mode === 'chase' ? 'far' : this.mode === 'far' ? 'hood' : 'chase';
    return this.mode;
  }

  addShake(amount: number): void {
    this.shakeIntensity = Math.min(1.4, this.shakeIntensity + amount);
  }

  snapTo(targetPos: THREE.Vector3, targetQuat: THREE.Quaternion): void {
    this.forward.set(0, 0, 1).applyQuaternion(targetQuat);
    this.up.set(0, 1, 0).applyQuaternion(targetQuat);
    this.currentPos.copy(targetPos).addScaledVector(this.forward, -10).addScaledVector(this.up, 3.6);
    this.currentLookAt.copy(targetPos).addScaledVector(this.forward, 14);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  update(
    targetPos: THREE.Vector3,
    targetQuat: THREE.Quaternion,
    speedNorm: number,
    isBoosting: boolean,
    steerInput: number,
    dt: number,
  ): void {
    this.forward.set(0, 0, 1).applyQuaternion(targetQuat);
    this.up.set(0, 1, 0).applyQuaternion(targetQuat);
    this.right.set(1, 0, 0).applyQuaternion(targetQuat);

    const distBack = this.mode === 'far' ? 14.0 : this.mode === 'hood' ? -0.5 : 9.6;
    const heightUp = this.mode === 'far' ? 5.2 : this.mode === 'hood' ? 1.55 : 3.45;
    const lookAhead = this.mode === 'hood' ? 28 : 16;

    this.desiredPos
      .copy(targetPos)
      .addScaledVector(this.forward, -distBack - speedNorm * 1.4)
      .addScaledVector(this.up, heightUp)
      .addScaledVector(this.right, -steerInput * 1.1);

    this.desiredLook
      .copy(targetPos)
      .addScaledVector(this.forward, lookAhead)
      .addScaledVector(this.up, 1.1);

    const posLambda = this.mode === 'hood' ? 28 : 11;
    const lookLambda = this.mode === 'hood' ? 30 : 14;

    this.currentPos.x = damp(this.currentPos.x, this.desiredPos.x, posLambda, dt);
    this.currentPos.y = damp(this.currentPos.y, this.desiredPos.y, posLambda, dt);
    this.currentPos.z = damp(this.currentPos.z, this.desiredPos.z, posLambda, dt);

    this.currentLookAt.x = damp(this.currentLookAt.x, this.desiredLook.x, lookLambda, dt);
    this.currentLookAt.y = damp(this.currentLookAt.y, this.desiredLook.y, lookLambda, dt);
    this.currentLookAt.z = damp(this.currentLookAt.z, this.desiredLook.z, lookLambda, dt);

    // Dynamic FOV expansion with speed & boost
    const targetFov = clamp(66 + speedNorm * 15 + (isBoosting ? 9 : 0), 65, 92);
    this.currentFov = damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Impact / boost shake
    this.camera.position.copy(this.currentPos);
    if (this.shakeIntensity > 0.005) {
      this.shakeTime += dt * 45;
      this.camera.position.x += Math.sin(this.shakeTime * 1.7) * this.shakeIntensity * 0.35;
      this.camera.position.y += Math.cos(this.shakeTime * 2.3) * this.shakeIntensity * 0.25;
      this.shakeIntensity = damp(this.shakeIntensity, 0, 9, dt);
    }

    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.currentLookAt);
  }
}
