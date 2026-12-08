import * as THREE from 'three';
import { TRACKS } from '../../core/constants';
import { AssetManager } from '../AssetManager';
import { TrackSpline } from './TrackSpline';

export class TrackMeshBuilder {
  static build(spline: TrackSpline, assets: AssetManager): THREE.Group {
    const group = new THREE.Group();
    const meta = TRACKS[spline.trackId];
    const neonBlue = new THREE.Color('#00f0ff');
    const neonPurple = new THREE.Color('#a855f7');

    const segments = 320;
    const hw = spline.halfWidth;
    const deckThickness = 1.4;

    // 1. Roadbed + underside deck geometry
    const roadPositions: number[] = [];
    const roadNormals: number[] = [];
    const roadUvs: number[] = [];
    const roadIndices: number[] = [];

    const deckPositions: number[] = [];
    const deckNormals: number[] = [];
    const deckIndices: number[] = [];

    // 2. Left & Right raised barriers + neon emissive strips
    const barrierPositions: number[] = [];
    const barrierNormals: number[] = [];
    const barrierIndices: number[] = [];

    const stripPositions: number[] = [];
    const stripNormals: number[] = [];
    const stripIndices: number[] = [];

    const tmpLeft = new THREE.Vector3();
    const tmpRight = new THREE.Vector3();
    const tmpLeftBot = new THREE.Vector3();
    const tmpRightBot = new THREE.Vector3();
    const tmpRailTop = new THREE.Vector3();
    const tmpStripLow = new THREE.Vector3();
    const tmpStripHigh = new THREE.Vector3();

    for (let i = 0; i <= segments; i++) {
      const t = (i % segments) / segments;
      const sample = spline.sampleAt(t);

      tmpLeft.copy(sample.point).addScaledVector(sample.right, -hw);
      tmpRight.copy(sample.point).addScaledVector(sample.right, hw);
      tmpLeftBot.copy(tmpLeft).addScaledVector(sample.up, -deckThickness);
      tmpRightBot.copy(tmpRight).addScaledVector(sample.up, -deckThickness);

      // Road surface
      roadPositions.push(tmpLeft.x, tmpLeft.y, tmpLeft.z);
      roadPositions.push(tmpRight.x, tmpRight.y, tmpRight.z);
      roadNormals.push(sample.up.x, sample.up.y, sample.up.z);
      roadNormals.push(sample.up.x, sample.up.y, sample.up.z);
      const vCoord = (i / segments) * 70;
      roadUvs.push(0, vCoord, 1, vCoord);

      // Solid underside & side fascia of elevated track
      deckPositions.push(
        tmpLeft.x, tmpLeft.y, tmpLeft.z,
        tmpLeftBot.x, tmpLeftBot.y, tmpLeftBot.z,
        tmpRightBot.x, tmpRightBot.y, tmpRightBot.z,
        tmpRight.x, tmpRight.y, tmpRight.z,
      );
      deckNormals.push(
        -sample.right.x, -sample.right.y, -sample.right.z,
        -sample.up.x, -sample.up.y, -sample.up.z,
        -sample.up.x, -sample.up.y, -sample.up.z,
        sample.right.x, sample.right.y, sample.right.z,
      );

      // Structural dark-metallic barrier wall (height 1.25m)
      const railHeight = 1.25;
      tmpRailTop.copy(tmpLeft).addScaledVector(sample.up, railHeight);
      barrierPositions.push(tmpLeft.x, tmpLeft.y, tmpLeft.z, tmpRailTop.x, tmpRailTop.y, tmpRailTop.z);
      tmpRailTop.copy(tmpRight).addScaledVector(sample.up, railHeight);
      barrierPositions.push(tmpRight.x, tmpRight.y, tmpRight.z, tmpRailTop.x, tmpRailTop.y, tmpRailTop.z);

      barrierNormals.push(
        sample.right.x, sample.right.y, sample.right.z,
        sample.right.x, sample.right.y, sample.right.z,
        -sample.right.x, -sample.right.y, -sample.right.z,
        -sample.right.x, -sample.right.y, -sample.right.z,
      );

      // Glowing neon light strip mounted along upper inner barrier
      tmpStripLow.copy(tmpLeft).addScaledVector(sample.up, 0.72).addScaledVector(sample.right, 0.06);
      tmpStripHigh.copy(tmpLeft).addScaledVector(sample.up, 1.05).addScaledVector(sample.right, 0.06);
      stripPositions.push(tmpStripLow.x, tmpStripLow.y, tmpStripLow.z, tmpStripHigh.x, tmpStripHigh.y, tmpStripHigh.z);

      tmpStripLow.copy(tmpRight).addScaledVector(sample.up, 0.72).addScaledVector(sample.right, -0.06);
      tmpStripHigh.copy(tmpRight).addScaledVector(sample.up, 1.05).addScaledVector(sample.right, -0.06);
      stripPositions.push(tmpStripLow.x, tmpStripLow.y, tmpStripLow.z, tmpStripHigh.x, tmpStripHigh.y, tmpStripHigh.z);

      stripNormals.push(
        sample.right.x, sample.right.y, sample.right.z,
        sample.right.x, sample.right.y, sample.right.z,
        -sample.right.x, -sample.right.y, -sample.right.z,
        -sample.right.x, -sample.right.y, -sample.right.z,
      );

      if (i < segments) {
        const rBase = i * 2;
        roadIndices.push(rBase, rBase + 1, rBase + 2, rBase + 1, rBase + 3, rBase + 2);

        const d = i * 4;
        const nd = (i + 1) * 4;
        // Left fascia, bottom, right fascia
        deckIndices.push(d, d + 1, nd, d + 1, nd + 1, nd);
        deckIndices.push(d + 1, d + 2, nd + 1, d + 2, nd + 2, nd + 1);
        deckIndices.push(d + 2, d + 3, nd + 2, d + 3, nd + 3, nd + 2);

        const b = i * 4;
        const nb = (i + 1) * 4;
        barrierIndices.push(b, nb, b + 1, b + 1, nb, nb + 1);
        barrierIndices.push(b + 2, b + 3, nb + 2, b + 3, nb + 3, nb + 2);
        stripIndices.push(b, nb, b + 1, b + 1, nb, nb + 1);
        stripIndices.push(b + 2, b + 3, nb + 2, b + 3, nb + 3, nb + 2);
      }
    }

    const roadGeo = assets.track(new THREE.BufferGeometry());
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);

    const roadTex = assets.createAsphaltTexture(meta.accentColor);
    const roadMat = assets.track(
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.38,
        metalness: 0.35,
        side: THREE.DoubleSide,
      }),
    );
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    const deckGeo = assets.track(new THREE.BufferGeometry());
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
    deckGeo.setAttribute('normal', new THREE.Float32BufferAttribute(deckNormals, 3));
    deckGeo.setIndex(deckIndices);
    const deckMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1224,
        roughness: 0.55,
        metalness: 0.75,
        side: THREE.DoubleSide,
      }),
    );
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    group.add(deckMesh);

    const barrierGeo = assets.track(new THREE.BufferGeometry());
    barrierGeo.setAttribute('position', new THREE.Float32BufferAttribute(barrierPositions, 3));
    barrierGeo.setAttribute('normal', new THREE.Float32BufferAttribute(barrierNormals, 3));
    barrierGeo.setIndex(barrierIndices);
    const barrierMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x111a2e,
        roughness: 0.35,
        metalness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    const barrierMesh = new THREE.Mesh(barrierGeo, barrierMat);
    barrierMesh.castShadow = true;
    barrierMesh.receiveShadow = true;
    group.add(barrierMesh);

    const stripGeo = assets.track(new THREE.BufferGeometry());
    stripGeo.setAttribute('position', new THREE.Float32BufferAttribute(stripPositions, 3));
    stripGeo.setAttribute('normal', new THREE.Float32BufferAttribute(stripNormals, 3));
    stripGeo.setIndex(stripIndices);
    const stripColor = spline.trackId === 'orbital-helix' ? neonPurple : neonBlue;
    const stripMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: stripColor,
        emissive: stripColor,
        emissiveIntensity: 2.1,
        roughness: 0.15,
        side: THREE.DoubleSide,
      }),
    );
    group.add(new THREE.Mesh(stripGeo, stripMat));

    // 3. Instanced Support Pylons under elevated track (1 draw call)
    const pylonCount = 40;
    const pylonGeo = assets.track(new THREE.BoxGeometry(2.2, 1, 2.2));
    const pylonMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: 0x0d1528,
        roughness: 0.5,
        metalness: 0.7,
      }),
    );
    const pylons = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonCount);
    pylons.castShadow = true;
    pylons.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const groundY = -18;
    for (let i = 0; i < pylonCount; i++) {
      const s = spline.sampleAt(i / pylonCount);
      const topY = s.point.y - deckThickness;
      const h = Math.max(2, topY - groundY);
      dummy.position.set(s.point.x, groundY + h * 0.5, s.point.z);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      pylons.setMatrixAt(i, dummy.matrix);
    }
    pylons.instanceMatrix.needsUpdate = true;
    group.add(pylons);

    // 4. Boost Pads
    const boostTex = assets.createBoostPadTexture('#00ffcc');
    const boostMat = assets.track(
      new THREE.MeshStandardMaterial({
        map: boostTex,
        emissive: new THREE.Color('#00ffcc'),
        emissiveMap: boostTex,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );

    for (const pad of spline.boostPads) {
      const tMid = (pad.tStart + pad.tEnd) * 0.5;
      const sample = spline.sampleAt(tMid);
      const padLen = Math.max(8, (pad.tEnd - pad.tStart) * spline.length);
      const padGeo = assets.track(new THREE.PlaneGeometry(pad.halfWidth * 2, padLen));
      const padMesh = new THREE.Mesh(padGeo, boostMat);

      const pos = sample.point
        .clone()
        .addScaledVector(sample.right, pad.lateralCenter)
        .addScaledVector(sample.up, 0.08);

      const basis = new THREE.Matrix4().makeBasis(
        sample.right.clone().negate(),
        sample.tangent,
        sample.up,
      );
      padMesh.position.copy(pos);
      padMesh.quaternion.setFromRotationMatrix(basis);
      group.add(padMesh);
    }

    // 5. Start / Finish Checkered Line + Neon Arch
    const startSample = spline.sampleAt(0);
    const startLineTex = assets.createStartLineTexture();
    const startLineGeo = assets.track(new THREE.PlaneGeometry(hw * 2 - 0.8, 4.2));
    const startLineMat = assets.track(
      new THREE.MeshStandardMaterial({
        map: startLineTex,
        roughness: 0.35,
      }),
    );
    const startLine = new THREE.Mesh(startLineGeo, startLineMat);
    startLine.position.copy(startSample.point).addScaledVector(startSample.up, 0.06);
    const startLineBasis = new THREE.Matrix4().makeBasis(
      startSample.right.clone().negate(),
      startSample.tangent,
      startSample.up,
    );
    startLine.quaternion.setFromRotationMatrix(startLineBasis);
    startLine.receiveShadow = true;
    group.add(startLine);

    const archGroup = new THREE.Group();
    const archColor = new THREE.Color(meta.secondaryColor);
    const archMat = assets.track(
      new THREE.MeshStandardMaterial({
        color: archColor,
        emissive: archColor,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );

    const pillarGeo = assets.track(new THREE.BoxGeometry(1.4, 11, 1.4));
    const leftPillar = new THREE.Mesh(pillarGeo, archMat);
    leftPillar.position.set(-hw - 0.5, 5.5, 0);
    leftPillar.castShadow = true;
    const rightPillar = new THREE.Mesh(pillarGeo, archMat);
    rightPillar.position.set(hw + 0.5, 5.5, 0);
    rightPillar.castShadow = true;

    const topBeamGeo = assets.track(new THREE.BoxGeometry(hw * 2 + 2.5, 1.6, 1.8));
    const topBeam = new THREE.Mesh(topBeamGeo, archMat);
    topBeam.position.set(0, 11.2, 0);
    topBeam.castShadow = true;

    archGroup.add(leftPillar, rightPillar, topBeam);
    const archBasis = new THREE.Matrix4().makeBasis(
      startSample.right.clone().negate(),
      startSample.up,
      startSample.tangent,
    );
    archGroup.position.copy(startSample.point);
    archGroup.quaternion.setFromRotationMatrix(archBasis);
    group.add(archGroup);

    return group;
  }
}
