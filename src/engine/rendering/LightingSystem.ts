import * as THREE from 'three';
import type { QualityPreset } from '../../core/types';

export class LightingSystem {
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private dirTarget = new THREE.Object3D();
  private purpleFillLight: THREE.DirectionalLight;
  private playerUnderglow: THREE.PointLight;

  constructor(scene: THREE.Scene, preset: QualityPreset) {
    // Neon blue sky + deep purple ground bounce
    this.hemiLight = new THREE.HemisphereLight(0x00d8ff, 0x3b0764, 1.25);
    scene.add(this.hemiLight);

    // Primary cool neon-blue key light with realistic soft shadows
    this.dirLight = new THREE.DirectionalLight(0xbae6fd, 1.85);
    this.dirLight.position.set(110, 190, 95);
    this.dirLight.castShadow = preset.shadowsEnabled;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.04;
    this.dirLight.shadow.camera.near = 20;
    this.dirLight.shadow.camera.far = 480;
    const d = 140;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    scene.add(this.dirLight);
    scene.add(this.dirTarget);
    this.dirLight.target = this.dirTarget;

    // Secondary neon-purple rim light for futuristic contrast
    this.purpleFillLight = new THREE.DirectionalLight(0xa855f7, 0.95);
    this.purpleFillLight.position.set(-140, 85, -120);
    scene.add(this.purpleFillLight);

    this.playerUnderglow = new THREE.PointLight(0x00f0ff, preset.underglowLights ? 6.0 : 0, 20, 1.5);
    scene.add(this.playerUnderglow);
  }

  applyQuality(preset: QualityPreset): void {
    this.dirLight.castShadow = preset.shadowsEnabled;
    this.playerUnderglow.intensity = preset.underglowLights ? 6.0 : 0;
  }

  updatePlayerLight(position: THREE.Vector3, isBoosting: boolean, enabled: boolean): void {
    // Keep directional shadow frustum centered near the player for crisp RTX 3050 shadows
    this.dirTarget.position.copy(position);
    this.dirLight.position.set(position.x + 110, position.y + 190, position.z + 95);

    if (!enabled) {
      this.playerUnderglow.intensity = 0;
      return;
    }
    this.playerUnderglow.position.set(position.x, position.y + 0.65, position.z);
    this.playerUnderglow.color.setHex(isBoosting ? 0xa855f7 : 0x00f0ff);
    this.playerUnderglow.intensity = isBoosting ? 9.5 : 6.0;
  }
}
