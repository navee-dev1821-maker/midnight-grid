import * as THREE from 'three';
import { AssetManager } from '../AssetManager';

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  size: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
}

export class ParticleSystem {
  private mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private cursor = 0;
  private readonly dummy = new THREE.Object3D();

  constructor(parent: THREE.Object3D, maxParticles: number, assets: AssetManager) {
    const geo = assets.track(new THREE.BoxGeometry(0.32, 0.32, 0.32));
    const mat = assets.track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      }),
    );

    this.mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        size: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(0x00f0ff),
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, new THREE.Color(0x00f0ff));
    }

    parent.add(this.mesh);
  }

  emit(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    colorHex: number,
    maxLife = 0.35,
    size = 1.0,
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;

    p.active = true;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.pos.copy(origin);
    p.vel.copy(velocity);
    p.color.setHex(colorHex);
  }

  update(dt: number): void {
    let anyColorChanged = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.pos.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      this.dummy.position.copy(p.pos);
      this.dummy.scale.setScalar(p.size * t);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
      anyColorChanged = true;
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (anyColorChanged && this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}
