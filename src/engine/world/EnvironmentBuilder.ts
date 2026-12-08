import * as THREE from 'three';
import { TRACKS } from '../../core/constants';
import type { QualityPreset } from '../../core/types';
import { createSeededRng } from '../../utils/math';
import { AssetManager } from '../AssetManager';
import { TrackSpline } from './TrackSpline';

export class EnvironmentBuilder {
  static build(spline: TrackSpline, preset: QualityPreset, assets: AssetManager): THREE.Group {
    const group = new THREE.Group();
    const meta = TRACKS[spline.trackId];

    // 1. Futuristic Gradient Skybox Dome (deep space -> neon purple -> cyber blue horizon)
    const skyGeo = assets.track(new THREE.SphereGeometry(1250, 32, 20));
    const skyMat = assets.track(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTopColor: { value: new THREE.Color('#020410') },
          uMidColor: { value: new THREE.Color('#1e1040') },
          uHorizonColor: { value: new THREE.Color('#0a2e5c') },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
            col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    group.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. Cyber Horizon Ground Grid
    const groundGeo = assets.track(new THREE.PlaneGeometry(2400, 2400));
    const groundTex = assets.createSkyGridTexture(meta.accentColor);
    const groundMat = assets.track(
      new THREE.MeshBasicMaterial({
        map: groundTex,
        color: 0xffffff,
      }),
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -18;
    group.add(ground);

    // 3. Multi-tier Instanced Futuristic Neon Skyline
    const buildingCount = preset.cityBuildingCount;
    const boxGeo = assets.track(new THREE.BoxGeometry(1, 1, 1));
    const buildingMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1122,
        roughness: 0.42,
        metalness: 0.72,
      }),
    );
    const instancedCity = new THREE.InstancedMesh(boxGeo, buildingMat, buildingCount);
    instancedCity.receiveShadow = true;

    // Upper setback spires (1 draw call)
    const instancedSpires = new THREE.InstancedMesh(boxGeo, buildingMat, buildingCount);

    // Glowing neon blue & purple roof crowns (1 draw call)
    const capGeo = assets.track(new THREE.BoxGeometry(1.03, 1, 1.03));
    const capMat = assets.track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );
    const instancedCaps = new THREE.InstancedMesh(capGeo, capMat, buildingCount);

    const rng = createSeededRng(spline.trackId === 'orbital-helix' ? 9921 : 4047);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [
      new THREE.Color('#00f0ff'), // Neon blue
      new THREE.Color('#a855f7'), // Neon purple
      new THREE.Color('#38bdf8'), // Sky cyan
    ];

    let placed = 0;
    let attempts = 0;
    const minClearanceSq = (spline.halfWidth + 24) ** 2;

    while (placed < buildingCount && attempts < buildingCount * 8) {
      attempts++;
      const x = (rng() - 0.5) * 980;
      const z = (rng() - 0.5) * 980;

      // Ensure building doesn't intersect track corridor
      let tooClose = false;
      for (let s = 0; s < spline.samples.length; s += 4) {
        const sp = spline.samples[s].point;
        const dx = sp.x - x;
        const dz = sp.z - z;
        if (dx * dx + dz * dz < minClearanceSq) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const width = 10 + rng() * 24;
      const depth = 10 + rng() * 24;
      const height = 28 + rng() * 145;
      const spireH = height * (0.14 + rng() * 0.2);

      // Base tower
      dummy.position.set(x, -18 + height * 0.5, z);
      dummy.scale.set(width, height, depth);
      dummy.updateMatrix();
      instancedCity.setMatrixAt(placed, dummy.matrix);

      // Upper setback spire
      dummy.position.set(x, -18 + height + spireH * 0.5, z);
      dummy.scale.set(width * 0.58, spireH, depth * 0.58);
      dummy.updateMatrix();
      instancedSpires.setMatrixAt(placed, dummy.matrix);

      // Glowing neon roof band
      dummy.position.set(x, -18 + height + 0.6, z);
      dummy.scale.set(width, 2.0, depth);
      dummy.updateMatrix();
      instancedCaps.setMatrixAt(placed, dummy.matrix);

      color.copy(palette[Math.floor(rng() * palette.length)]);
      instancedCaps.setColorAt(placed, color);
      placed++;
    }

    instancedCity.count = placed;
    instancedSpires.count = placed;
    instancedCaps.count = placed;
    instancedCity.instanceMatrix.needsUpdate = true;
    instancedSpires.instanceMatrix.needsUpdate = true;
    instancedCaps.instanceMatrix.needsUpdate = true;
    if (instancedCaps.instanceColor) instancedCaps.instanceColor.needsUpdate = true;

    group.add(instancedCity, instancedSpires, instancedCaps);

    // 4. Starfield / Ambient Cyber Particles
    const starCount = 850;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.46;
      const r = 680 + rng() * 280;
      starPositions[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPositions[i * 3 + 1] = Math.sin(phi) * r + 35;
      starPositions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const starGeo = assets.track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = assets.track(
      new THREE.PointsMaterial({
        color: 0xe0f2fe,
        size: 2.5,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.8,
      }),
    );
    group.add(new THREE.Points(starGeo, starMat));

    return group;
  }
}
