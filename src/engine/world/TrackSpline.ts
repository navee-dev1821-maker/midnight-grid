import * as THREE from 'three';
import { TRACK_HALF_WIDTH } from '../../core/constants';
import type { TrackId } from '../../core/types';
import { clamp, wrap01 } from '../../utils/math';

export interface TrackSample {
  t: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  bankAngle: number;
}

export interface BoostPad {
  tStart: number;
  tEnd: number;
  lateralCenter: number;
  halfWidth: number;
}

const SAMPLE_COUNT = 600;

function getTrackControlPoints(trackId: TrackId): THREE.Vector3[] {
  if (trackId === 'hyperion-spire') {
    return [
      new THREE.Vector3(0, 5, 0),
      new THREE.Vector3(0, 6, 115),
      new THREE.Vector3(95, 16, 200),
      new THREE.Vector3(195, 22, 130),
      new THREE.Vector3(145, 14, 30),
      new THREE.Vector3(245, 28, -50),
      new THREE.Vector3(210, 32, -195),
      new THREE.Vector3(75, 18, -235),
      new THREE.Vector3(-45, 26, -155),
      new THREE.Vector3(-125, 12, -80),
      new THREE.Vector3(-60, 5, -35),
    ];
  }

  if (trackId === 'orbital-helix') {
    return [
      new THREE.Vector3(0, 6, 0),
      new THREE.Vector3(0, 8, 120),
      new THREE.Vector3(65, 22, 230),
      new THREE.Vector3(190, 34, 250),
      new THREE.Vector3(280, 26, 150),
      new THREE.Vector3(240, 14, 30),
      new THREE.Vector3(140, 24, -50),
      new THREE.Vector3(210, 38, -170),
      new THREE.Vector3(120, 28, -280),
      new THREE.Vector3(-40, 14, -240),
      new THREE.Vector3(-120, 8, -130),
      new THREE.Vector3(-50, 6, -55),
    ];
  }

  // 'cyber-circuit'
  return [
    new THREE.Vector3(0, 4, 0),
    new THREE.Vector3(0, 4, 130),
    new THREE.Vector3(85, 10, 235),
    new THREE.Vector3(220, 16, 220),
    new THREE.Vector3(275, 10, 95),
    new THREE.Vector3(210, 4, -25),
    new THREE.Vector3(260, 14, -155),
    new THREE.Vector3(165, 20, -255),
    new THREE.Vector3(20, 10, -240),
    new THREE.Vector3(-95, 6, -150),
    new THREE.Vector3(-85, 4, -55),
  ];
}

function getBoostPadDefinitions(trackId: TrackId): BoostPad[] {
  if (trackId === 'hyperion-spire') {
    return [
      { tStart: 0.06, tEnd: 0.085, lateralCenter: 0, halfWidth: 3.2 },
      { tStart: 0.30, tEnd: 0.325, lateralCenter: -3.2, halfWidth: 3.0 },
      { tStart: 0.58, tEnd: 0.605, lateralCenter: 3.2, halfWidth: 3.0 },
      { tStart: 0.84, tEnd: 0.865, lateralCenter: 0, halfWidth: 3.2 },
    ];
  }
  if (trackId === 'orbital-helix') {
    return [
      { tStart: 0.08, tEnd: 0.105, lateralCenter: 0, halfWidth: 3.2 },
      { tStart: 0.28, tEnd: 0.305, lateralCenter: -3.5, halfWidth: 3.0 },
      { tStart: 0.54, tEnd: 0.565, lateralCenter: 3.5, halfWidth: 3.0 },
      { tStart: 0.80, tEnd: 0.825, lateralCenter: 0, halfWidth: 3.2 },
    ];
  }
  return [
    { tStart: 0.07, tEnd: 0.095, lateralCenter: 0, halfWidth: 3.2 },
    { tStart: 0.33, tEnd: 0.355, lateralCenter: 3.5, halfWidth: 3.0 },
    { tStart: 0.61, tEnd: 0.635, lateralCenter: -3.5, halfWidth: 3.0 },
    { tStart: 0.86, tEnd: 0.885, lateralCenter: 0, halfWidth: 3.2 },
  ];
}

export class TrackSpline {
  readonly trackId: TrackId;
  readonly curve: THREE.CatmullRomCurve3;
  readonly length: number;
  readonly halfWidth = TRACK_HALF_WIDTH;
  readonly samples: TrackSample[] = [];
  readonly boostPads: BoostPad[];

  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpPrev = new THREE.Vector3();
  private readonly tmpNext = new THREE.Vector3();

  constructor(trackId: TrackId) {
    this.trackId = trackId;
    this.curve = new THREE.CatmullRomCurve3(getTrackControlPoints(trackId), true, 'catmullrom', 0.45);
    this.length = this.curve.getLength();
    this.boostPads = getBoostPadDefinitions(trackId);
    this.buildSamples();
  }

  private buildSamples(): void {
    const rawTangents: THREE.Vector3[] = [];
    const points: THREE.Vector3[] = [];

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const t = i / SAMPLE_COUNT;
      points.push(this.curve.getPointAt(t));
      rawTangents.push(this.curve.getTangentAt(t).normalize());
    }

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const prevTan = rawTangents[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
      const nextTan = rawTangents[(i + 2) % SAMPLE_COUNT];
      const tangent = rawTangents[i];

      // Curvature sign around worldUp gives natural corner banking
      this.tmpPrev.copy(prevTan).setY(0).normalize();
      this.tmpNext.copy(nextTan).setY(0).normalize();
      const crossY = this.tmpPrev.z * this.tmpNext.x - this.tmpPrev.x * this.tmpNext.z;
      const bankAngle = clamp(crossY * 2.2, -0.26, 0.26);

      const right = new THREE.Vector3().crossVectors(tangent, this.worldUp).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      if (Math.abs(bankAngle) > 0.001) {
        right.applyAxisAngle(tangent, bankAngle).normalize();
        up.applyAxisAngle(tangent, bankAngle).normalize();
      }

      this.samples.push({
        t: i / SAMPLE_COUNT,
        point: points[i],
        tangent,
        right,
        up,
        bankAngle,
      });
    }
  }

  sampleAt(t: number): TrackSample {
    const wrapped = wrap01(t);
    const idxFloat = wrapped * SAMPLE_COUNT;
    const i0 = Math.floor(idxFloat) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const alpha = idxFloat - Math.floor(idxFloat);

    const s0 = this.samples[i0];
    const s1 = this.samples[i1];

    return {
      t: wrapped,
      point: new THREE.Vector3().lerpVectors(s0.point, s1.point, alpha),
      tangent: new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, alpha).normalize(),
      right: new THREE.Vector3().lerpVectors(s0.right, s1.right, alpha).normalize(),
      up: new THREE.Vector3().lerpVectors(s0.up, s1.up, alpha).normalize(),
      bankAngle: s0.bankAngle + (s1.bankAngle - s0.bankAngle) * alpha,
    };
  }

  /**
   * Fast windowed closest-point search around `hintT` to prevent jumping
   * to overlapping segments on crossovers or tight hairpins.
   */
  findClosestT(position: THREE.Vector3, hintT?: number): { t: number; distanceSq: number } {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintT !== undefined) {
      const centerIdx = Math.floor(wrap01(hintT) * SAMPLE_COUNT) % SAMPLE_COUNT;
      const windowRadius = Math.floor(SAMPLE_COUNT * 0.06); // ±6% of track
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (centerIdx + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
        const dSq = this.samples[idx].point.distanceToSquared(position);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback to global search only if unexpectedly far from hint
      if (bestDistSq < 1800) {
        return { t: this.samples[bestIdx].t, distanceSq: bestDistSq };
      }
    }

    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const dSq = this.samples[i].point.distanceToSquared(position);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return { t: this.samples[bestIdx].t, distanceSq: bestDistSq };
  }

  isOnBoostPad(t: number, lateralOffset: number): boolean {
    const wt = wrap01(t);
    for (const pad of this.boostPads) {
      if (wt >= pad.tStart && wt <= pad.tEnd) {
        if (Math.abs(lateralOffset - pad.lateralCenter) <= pad.halfWidth) {
          return true;
        }
      }
    }
    return false;
  }
}
