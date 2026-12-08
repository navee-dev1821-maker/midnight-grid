import * as THREE from 'three';
import type { QualityPreset } from '../../core/types';

export class RenderPipeline {
  readonly renderer: THREE.WebGLRenderer;
  private width = 1;
  private height = 1;
  private maxDpr = 1.5;

  constructor(container: HTMLElement, preset: QualityPreset) {
    this.maxDpr = preset.maxDpr;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !preset.bloomEnabled,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = preset.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  }

  applyQuality(preset: QualityPreset): void {
    this.maxDpr = preset.maxDpr;
    this.renderer.shadowMap.enabled = preset.shadowsEnabled;
    this.resize(this.width, this.height);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
  }

  getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  dispose(): void {
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
