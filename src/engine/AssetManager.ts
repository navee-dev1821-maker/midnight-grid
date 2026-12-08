import * as THREE from 'three';

/**
 * Tracks procedural textures, materials, and geometries for clean disposal
 * when switching tracks or unmounting the engine.
 */
export class AssetManager {
  private disposables = new Set<{ dispose: () => void }>();

  track<T extends { dispose: () => void }>(resource: T): T {
    this.disposables.add(resource);
    return resource;
  }

  createAsphaltTexture(accentHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Deep carbon base
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle micro-grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Center dashed lane guide
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.55;
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(253, y, 6, 36);
    }

    // Edge shoulder stripes
    ctx.globalAlpha = 0.85;
    ctx.fillRect(8, 0, 8, 512);
    ctx.fillRect(496, 0, 8, 512);

    // Start/Finish checkered texture helper
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return this.track(tex);
  }

  createStartLineTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const size = 16;
    for (let y = 0; y < 64; y += size) {
      for (let x = 0; x < 256; x += size) {
        const even = ((x / size) + (y / size)) % 2 === 0;
        ctx.fillStyle = even ? '#e0f2fe' : '#090d1a';
        ctx.fillRect(x, y, size, size);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.track(tex);
  }

  createBoostPadTexture(accentHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#071324';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let y = 50; y <= 210; y += 64) {
      ctx.beginPath();
      ctx.moveTo(40, y + 36);
      ctx.lineTo(128, y);
      ctx.lineTo(216, y + 36);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.track(tex);
  }

  createSkyGridTexture(accentHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#03050d';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(90, 90);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.track(tex);
  }

  createNeonEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#040718');

    const stripGeo = new THREE.BoxGeometry(18, 1.4, 1.4);
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const purpleMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const pinkMat = new THREE.MeshBasicMaterial({ color: 0xff007f });

    const s1 = new THREE.Mesh(stripGeo, cyanMat);
    s1.position.set(0, 8, -14);
    const s2 = new THREE.Mesh(stripGeo, purpleMat);
    s2.position.set(14, 6, 6);
    s2.rotation.y = Math.PI / 2;
    const s3 = new THREE.Mesh(stripGeo, pinkMat);
    s3.position.set(-14, 6, 6);
    s3.rotation.y = Math.PI / 2;
    envScene.add(s1, s2, s3);

    const renderTarget = pmrem.fromScene(envScene, 0.04);
    stripGeo.dispose();
    cyanMat.dispose();
    purpleMat.dispose();
    pinkMat.dispose();
    pmrem.dispose();

    return this.track(renderTarget.texture);
  }

  disposeAll(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.clear();
  }
}
