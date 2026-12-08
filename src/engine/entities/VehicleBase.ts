import * as THREE from 'three';
import { AssetManager } from '../AssetManager';
import type { VehiclePhysicsState } from '../physics/ArcadePhysics';
import { CheckpointSystem, type LapProgressState } from '../world/CheckpointSystem';

export class VehicleBase {
  readonly id: string;
  readonly name: string;
  readonly colorHex: string;
  readonly isPlayer: boolean;

  readonly root = new THREE.Group();
  readonly chassisGroup = new THREE.Group();
  readonly thrusterMeshes: THREE.Mesh[] = [];
  readonly thrusterMat: THREE.MeshBasicMaterial;
  readonly brakeLightMat: THREE.MeshStandardMaterial;

  readonly frontWheelPivots: THREE.Group[] = [];
  readonly wheelSpinGroups: THREE.Group[] = [];
  readonly wheelCorners: THREE.Group[] = [];

  physicsState!: VehiclePhysicsState;
  lapState: LapProgressState = CheckpointSystem.createInitialState();

  private readonly tmpEmitPos = new THREE.Vector3();
  private readonly tmpEmitVel = new THREE.Vector3();
  private readonly prevPos = new THREE.Vector3();
  private readonly prevQuat = new THREE.Quaternion();

  constructor(
    id: string,
    name: string,
    colorHex: string,
    isPlayer: boolean,
    assets: AssetManager,
  ) {
    this.id = id;
    this.name = name;
    this.colorHex = colorHex;
    this.isPlayer = isPlayer;

    const accent = new THREE.Color(colorHex);

    const hullMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.25,
        metalness: 0.85,
      }),
    );
    const carbonMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x070b14,
        roughness: 0.5,
        metalness: 0.6,
      }),
    );
    const canopyMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x020617,
        roughness: 0.08,
        metalness: 0.95,
        emissive: accent,
        emissiveIntensity: 0.2,
      }),
    );
    const neonMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 2.3,
        roughness: 0.2,
      }),
    );
    const headlightMat = assets.track(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
      }),
    );
    this.brakeLightMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0xff1e56,
        emissive: new THREE.Color(0xff1e56),
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );
    this.thrusterMat = assets.track(
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
      }),
    );

    // --- Sculpted Futuristic Supercar Body (suspended on chassisGroup) ---
    // Lower carbon floorpan & front splitter
    const floorGeo = assets.track(new THREE.BoxGeometry(2.15, 0.14, 4.75));
    const floor = new THREE.Mesh(floorGeo, carbonMat);
    floor.position.set(0, -0.2, 0.05);
    floor.castShadow = true;
    this.chassisGroup.add(floor);

    // Main sculpted fuselage
    const bodyGeo = assets.track(new THREE.BoxGeometry(1.85, 0.42, 4.35));
    const body = new THREE.Mesh(bodyGeo, hullMat);
    body.position.set(0, 0.05, 0);
    body.castShadow = true;
    this.chassisGroup.add(body);

    // Sloped aerodynamic nose
    const noseGeo = assets.track(new THREE.BoxGeometry(1.62, 0.26, 1.35));
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.position.set(0, -0.02, 1.95);
    nose.rotation.x = 0.16;
    nose.castShadow = true;
    this.chassisGroup.add(nose);

    // Panoramic cockpit canopy
    const canopyGeo = assets.track(new THREE.BoxGeometry(1.26, 0.38, 1.95));
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, 0.36, -0.05);
    canopy.castShadow = true;
    this.chassisGroup.add(canopy);

    // Rear engine bay deck
    const deckGeo = assets.track(new THREE.BoxGeometry(1.52, 0.22, 1.15));
    const deck = new THREE.Mesh(deckGeo, carbonMat);
    deck.position.set(0, 0.24, -1.45);
    this.chassisGroup.add(deck);

    // Side aero skirts & neon trim strips
    const skirtGeo = assets.track(new THREE.BoxGeometry(0.14, 0.16, 2.45));
    const stripGeo = assets.track(new THREE.BoxGeometry(0.06, 0.06, 2.5));
    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(skirtGeo, carbonMat);
      skirt.position.set(side * 1.02, -0.14, 0);
      this.chassisGroup.add(skirt);

      const strip = new THREE.Mesh(stripGeo, neonMat);
      strip.position.set(side * 1.09, -0.12, 0);
      this.chassisGroup.add(strip);
    }

    // Dual LED Headlight blades
    const headGeo = assets.track(new THREE.BoxGeometry(0.42, 0.07, 0.12));
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(headGeo, headlightMat);
      hl.position.set(side * 0.64, 0.02, 2.42);
      this.chassisGroup.add(hl);
    }

    // Full-width rear LED brake light bar
    const tailGeo = assets.track(new THREE.BoxGeometry(1.75, 0.09, 0.1));
    const tailBar = new THREE.Mesh(tailGeo, this.brakeLightMat);
    tailBar.position.set(0, 0.14, -2.18);
    this.chassisGroup.add(tailBar);

    // GT Rear Wing Spoiler + Endplates
    const wingPylonGeo = assets.track(new THREE.BoxGeometry(0.08, 0.34, 0.28));
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(wingPylonGeo, carbonMat);
      pylon.position.set(side * 0.62, 0.42, -1.92);
      this.chassisGroup.add(pylon);
    }
    const wingBladeGeo = assets.track(new THREE.BoxGeometry(2.22, 0.07, 0.42));
    const wingBlade = new THREE.Mesh(wingBladeGeo, hullMat);
    wingBlade.position.set(0, 0.6, -1.98);
    wingBlade.rotation.x = 0.08;
    wingBlade.castShadow = true;
    this.chassisGroup.add(wingBlade);

    const wingTipGeo = assets.track(new THREE.BoxGeometry(0.06, 0.24, 0.48));
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(wingTipGeo, neonMat);
      tip.position.set(side * 1.12, 0.58, -1.98);
      this.chassisGroup.add(tip);
    }

    // Dual Nitro Exhaust Thrusters
    const thrusterGeo = assets.track(new THREE.CylinderGeometry(0.18, 0.13, 0.32, 12));
    thrusterGeo.rotateX(Math.PI / 2);
    for (const xOffset of [-0.42, 0.42]) {
      const thruster = new THREE.Mesh(thrusterGeo, this.thrusterMat);
      thruster.position.set(xOffset, -0.08, -2.24);
      this.chassisGroup.add(thruster);
      this.thrusterMeshes.push(thruster);
    }

    this.root.add(this.chassisGroup);

    // --- 4 Animated Wheels (with steering pivots, spin, and neon rims) ---
    const tireGeo = assets.track(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 20));
    tireGeo.rotateZ(Math.PI / 2);
    const tireMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x0b0f19,
        roughness: 0.78,
        metalness: 0.15,
      }),
    );
    const rimGeo = assets.track(new THREE.CylinderGeometry(0.25, 0.25, 0.34, 12));
    rimGeo.rotateZ(Math.PI / 2);

    const wheelPositions: Array<{ x: number; z: number; isFront: boolean }> = [
      { x: 1.04, z: 1.48, isFront: true },   // Front Left (+X is left)
      { x: -1.04, z: 1.48, isFront: true },  // Front Right (-X is right)
      { x: 1.08, z: -1.42, isFront: false }, // Rear Left
      { x: -1.08, z: -1.42, isFront: false },// Rear Right
    ];

    for (const wp of wheelPositions) {
      const cornerGroup = new THREE.Group();
      cornerGroup.position.set(wp.x, -0.43, wp.z);

      const steerPivot = new THREE.Group();
      const spinGroup = new THREE.Group();

      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, neonMat);

      spinGroup.add(tire, rim);
      steerPivot.add(spinGroup);
      cornerGroup.add(steerPivot);
      this.root.add(cornerGroup);

      this.wheelCorners.push(cornerGroup);
      this.wheelSpinGroups.push(spinGroup);
      if (wp.isFront) {
        this.frontWheelPivots.push(steerPivot);
      }
    }
  }

  capturePreviousTransform(): void {
    this.prevPos.copy(this.physicsState.position);
    this.prevQuat.copy(this.physicsState.quaternion);
  }

  syncVisuals(alpha: number, _timeSec: number): void {
    this.root.position.lerpVectors(this.prevPos, this.physicsState.position, alpha);
    this.root.quaternion.slerpQuaternions(this.prevQuat, this.physicsState.quaternion, alpha);

    // Suspension heave, corner roll, and acceleration/brake pitch on chassis
    this.chassisGroup.position.y = this.physicsState.suspensionHeave;
    this.chassisGroup.rotation.z = this.physicsState.rollVisual;
    this.chassisGroup.rotation.x = this.physicsState.pitchVisual;

    // Front wheel steering animation
    const steerYaw = -this.physicsState.steerAngleVisual * 0.42;
    for (const pivot of this.frontWheelPivots) {
      pivot.rotation.y = steerYaw;
    }

    // All 4 wheels spin proportionally to forward speed
    for (const spinGroup of this.wheelSpinGroups) {
      spinGroup.rotation.x = this.physicsState.wheelSpinAngle;
    }

    // Brake light intensity flare
    this.brakeLightMat.emissiveIntensity = this.physicsState.isBraking ? 4.2 : 0.9;

    // Nitro thruster flame scale & color
    const speedRatio = Math.min(1.2, this.physicsState.speed / 100);
    const flameScale = 0.65 + speedRatio * 0.75 + (this.physicsState.isBoosting ? 0.85 : 0);
    this.thrusterMat.color.setHex(this.physicsState.isBoosting ? 0xff007f : 0x00f0ff);
    for (const t of this.thrusterMeshes) {
      t.scale.set(1, 1, flameScale);
    }
  }

  emitExhaustAndSparks(particles: { emit: (p: THREE.Vector3, v: THREE.Vector3, c: number, l?: number, s?: number) => void }): void {
    if (this.physicsState.isBoosting || this.physicsState.speed > 45) {
      this.tmpEmitPos.set(0, -0.05, -2.35).applyQuaternion(this.physicsState.quaternion).add(this.physicsState.position);
      this.tmpEmitVel
        .set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, -12)
        .applyQuaternion(this.physicsState.quaternion);
      particles.emit(
        this.tmpEmitPos,
        this.tmpEmitVel,
        this.physicsState.isBoosting ? 0xff007f : 0x00f0ff,
        this.physicsState.isBoosting ? 0.34 : 0.2,
        this.physicsState.isBoosting ? 1.35 : 0.85,
      );
    }

    if (this.physicsState.isDrifting && Math.abs(this.physicsState.driftDirection) > 0) {
      this.tmpEmitPos.set(this.physicsState.driftDirection * 1.1, -0.45, -1.45)
        .applyQuaternion(this.physicsState.quaternion)
        .add(this.physicsState.position);
      this.tmpEmitVel.set((Math.random() - 0.5) * 8, 2 + Math.random() * 4, -6)
        .applyQuaternion(this.physicsState.quaternion);
      particles.emit(this.tmpEmitPos, this.tmpEmitVel, 0xfacc15, 0.26, 0.9);
    }

    if (this.physicsState.hitWallIntensity > 0.1) {
      for (let i = 0; i < 4; i++) {
        this.tmpEmitVel.set((Math.random() - 0.5) * 18, 4 + Math.random() * 8, (Math.random() - 0.5) * 18);
        particles.emit(this.physicsState.position, this.tmpEmitVel, 0xffaa00, 0.38, 1.1);
      }
    }
  }
}
