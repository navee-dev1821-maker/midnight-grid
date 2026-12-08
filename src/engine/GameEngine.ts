import * as THREE from 'three';
import {
  AI_RACER_PROFILES,
  CAR_CATALOG,
  CHAMPIONSHIP_POINTS,
  CHAMPIONSHIP_TRACKS,
  FIXED_DT,
  HUD_SYNC_INTERVAL,
  MAX_FRAME_DELTA,
  PHYSICS_CONFIG,
  QUALITY_PRESETS,
  TOTAL_LAPS,
} from '../core/constants';
import { EventBus } from '../core/EventBus';
import { gameStore } from '../core/GameStore';
import { loadBestLap, saveBestLapIfFaster } from '../core/Storage';
import type {
  CarSpec,
  ChampionshipState,
  GameMode,
  GamePhase,
  RacerTelemetry,
  RaceReward,
  TrackId,
} from '../core/types';
import { AssetManager } from './AssetManager';
import { AudioEngine } from './audio/AudioEngine';
import { SoundEffects } from './audio/SoundEffects';
import { AIVehicle } from './entities/AIVehicle';
import { ParticleSystem } from './entities/ParticleSystem';
import { PlayerVehicle } from './entities/PlayerVehicle';
import { VehicleBase } from './entities/VehicleBase';
import { InputManager } from './input/InputManager';
import { ArcadePhysics } from './physics/ArcadePhysics';
import { CollisionSystem } from './physics/CollisionSystem';
import { CameraRig } from './rendering/CameraRig';
import { LightingSystem } from './rendering/LightingSystem';
import { PostProcessing } from './rendering/PostProcessing';
import { RenderPipeline } from './rendering/RenderPipeline';
import { CheckpointSystem } from './world/CheckpointSystem';
import { EnvironmentBuilder } from './world/EnvironmentBuilder';
import { TrackMeshBuilder } from './world/TrackMeshBuilder';
import { TrackSpline } from './world/TrackSpline';

export class GameEngine {
  readonly bus = new EventBus();

  private scene = new THREE.Scene();
  private assets = new AssetManager();
  private renderPipeline: RenderPipeline;
  private postProcessing: PostProcessing;
  private lighting: LightingSystem;
  private cameraRig: CameraRig;
  private inputManager: InputManager;
  private audioEngine = new AudioEngine();
  private sfx = new SoundEffects(this.audioEngine);
  private physics = new ArcadePhysics();

  private worldGroup = new THREE.Group();
  private spline!: TrackSpline;
  private particles!: ParticleSystem;
  private player!: PlayerVehicle;
  private aiRacers: AIVehicle[] = [];
  private allRacers: VehicleBase[] = [];

  private phase: GamePhase = 'menu';
  private mode: GameMode = 'quick-race';
  private trackId: TrackId = 'cyber-circuit';
  private previewCarId: string = gameStore.getProfile().selectedCarId;
  private countdownTimer = 3;
  private lastCountdownInt = 4;
  private raceTimeMs = 0;

  private championship: ChampionshipState = {
    active: false,
    roundIndex: 0,
    tracks: [...CHAMPIONSHIP_TRACKS],
    pointsByRacer: {},
  };
  private lastReward: RaceReward | null = null;

  private rafId = 0;
  private lastFrameMs = 0;
  private accumulator = 0;
  private hudSyncTimer = 0;
  private simTimeSec = 0;
  private fps = 60;
  private attractT = 0;
  private garageAngle = 0;
  private resizeObserver: ResizeObserver | null = null;
  private unsubSettings: () => void;

  constructor(private container: HTMLElement) {
    const settings = gameStore.getSettings();
    const preset = QUALITY_PRESETS[settings.quality];

    this.scene.background = new THREE.Color(0x040612);
    this.scene.fog = new THREE.FogExp2(0x050817, 0.0022);
    this.scene.add(this.worldGroup);

    this.renderPipeline = new RenderPipeline(container, preset);
    if (preset.tier !== 'low') {
      this.scene.environment = this.assets.createNeonEnvMap(this.renderPipeline.renderer);
    }
    const { width, height } = this.renderPipeline.getSize();
    this.cameraRig = new CameraRig(width / height);
    this.lighting = new LightingSystem(this.scene, preset);
    this.postProcessing = new PostProcessing(
      this.renderPipeline.renderer,
      this.scene,
      this.cameraRig.camera,
      preset,
      width,
      height,
    );

    this.inputManager = new InputManager(this.bus);
    this.audioEngine.setVolume(settings.masterVolume, settings.muted);

    this.buildTrackAndRacers(this.trackId, this.mode);
    this.bindEvents();

    this.unsubSettings = gameStore.subscribeSettings(() => {
      const next = gameStore.getSettings();
      const nextPreset = QUALITY_PRESETS[next.quality];
      this.renderPipeline.applyQuality(nextPreset);
      this.postProcessing.applyQuality(nextPreset);
      this.lighting.applyQuality(nextPreset);
      this.scene.environment =
        nextPreset.tier !== 'low'
          ? (this.scene.environment ?? this.assets.createNeonEnvMap(this.renderPipeline.renderer))
          : null;
      this.audioEngine.setVolume(next.masterVolume, next.muted);
    });

    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.container);
    }
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.lastFrameMs = performance.now();
    this.publishTelemetry();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private getCarSpec(carId: string): CarSpec {
    return CAR_CATALOG.find((c) => c.id === carId) ?? CAR_CATALOG[0];
  }

  private bindEvents(): void {
    this.bus.on('race:start', ({ trackId, mode }) => {
      this.startNewSession(trackId, mode);
    });
    this.bus.on('race:restart', () => {
      this.startRace(this.trackId, this.mode);
    });
    this.bus.on('championship:next-round', () => {
      if (!this.championship.active) return;
      const nextIdx = this.championship.roundIndex + 1;
      if (nextIdx < this.championship.tracks.length) {
        this.championship.roundIndex = nextIdx;
        this.startRace(this.championship.tracks[nextIdx], 'championship');
      }
    });
    this.bus.on('garage:open', () => {
      this.previewCarId = gameStore.getProfile().selectedCarId;
      this.rebuildPlayerCarForPreview(this.previewCarId);
      this.setPhase('garage');
    });
    this.bus.on('garage:close', () => {
      this.previewCarId = gameStore.getProfile().selectedCarId;
      this.rebuildPlayerCarForPreview(this.previewCarId);
      this.setPhase('menu');
    });
    this.bus.on('garage:preview-car', ({ carId }) => {
      this.previewCarId = carId;
      this.rebuildPlayerCarForPreview(carId);
    });
    this.bus.on('race:pause', () => {
      if (this.phase === 'racing' || this.phase === 'countdown') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('racing');
      }
    });
    this.bus.on('race:resume', () => {
      if (this.phase === 'paused') {
        this.setPhase('racing');
      }
    });
    this.bus.on('race:quit', () => {
      this.championship.active = false;
      this.setPhase('menu');
      this.sfx.updateEngine(0, false, false, false, false);
      this.publishTelemetry();
    });
    this.bus.on('camera:toggle', () => {
      this.cameraRig.cycleMode();
    });
    this.bus.on('race:reset-vehicle', () => {
      if (this.phase !== 'racing') return;
      const t = this.player.physicsState.trackT;
      this.player.physicsState = ArcadePhysics.createInitialState(this.spline, t, 0);
      this.player.capturePreviousTransform();
    });
  }

  private rebuildPlayerCarForPreview(carId: string): void {
    const spec = this.getCarSpec(carId);
    const oldState = this.player.physicsState;
    this.worldGroup.remove(this.player.root);
    this.player = new PlayerVehicle(this.assets, spec);
    this.player.physicsState = oldState ?? ArcadePhysics.createInitialState(this.spline, 0.986, 0);
    this.player.capturePreviousTransform();
    this.player.syncVisuals(1, 0);
    this.worldGroup.add(this.player.root);
    this.allRacers = [this.player, ...this.aiRacers];
  }

  private buildTrackAndRacers(trackId: TrackId, mode: GameMode): void {
    this.trackId = trackId;
    this.mode = mode;
    this.worldGroup.clear();
    this.assets.disposeAll();

    const preset = QUALITY_PRESETS[gameStore.getSettings().quality];
    this.scene.environment =
      preset.tier !== 'low' ? this.assets.createNeonEnvMap(this.renderPipeline.renderer) : null;
    this.spline = new TrackSpline(trackId);

    const trackMesh = TrackMeshBuilder.build(this.spline, this.assets);
    const envMesh = EnvironmentBuilder.build(this.spline, preset, this.assets);
    this.worldGroup.add(trackMesh, envMesh);

    this.particles = new ParticleSystem(this.worldGroup, preset.particleCount, this.assets);

    const playerSpec = this.getCarSpec(gameStore.getProfile().selectedCarId);
    this.player = new PlayerVehicle(this.assets, playerSpec);

    if (mode === 'time-trial') {
      this.aiRacers = [];
    } else {
      this.aiRacers = AI_RACER_PROFILES.map(
        (p, idx) => new AIVehicle(p.id, p.name, p.color, p.baseSkill, (idx - 2) * 3.2, this.assets),
      );
    }
    this.allRacers = [this.player, ...this.aiRacers];

    for (const racer of this.allRacers) {
      this.worldGroup.add(racer.root);
    }

    this.resetRacersToGrid();
  }

  private resetRacersToGrid(): void {
    const gridOffsets = [
      { t: 0.986, lat: -3.8 },
      { t: 0.986, lat: 3.8 },
      { t: 0.974, lat: -3.8 },
      { t: 0.974, lat: 3.8 },
      { t: 0.962, lat: -3.8 },
      { t: 0.962, lat: 3.8 },
    ];

    this.allRacers.forEach((racer, idx) => {
      const slot = this.mode === 'time-trial' ? { t: 0.986, lat: 0 } : (gridOffsets[idx] ?? { t: 0.96, lat: 0 });
      racer.physicsState = ArcadePhysics.createInitialState(this.spline, slot.t, slot.lat);
      racer.lapState = CheckpointSystem.createInitialState();
      racer.lapState.lastT = slot.t;
      racer.capturePreviousTransform();
      racer.syncVisuals(1, 0);
    });

    this.cameraRig.snapTo(this.player.physicsState.position, this.player.physicsState.quaternion);
  }

  private startNewSession(trackId: TrackId, mode: GameMode): void {
    if (mode === 'championship') {
      this.championship = {
        active: true,
        roundIndex: 0,
        tracks: [...CHAMPIONSHIP_TRACKS],
        pointsByRacer: { player: 0 },
      };
      for (const ai of AI_RACER_PROFILES) {
        this.championship.pointsByRacer[ai.id] = 0;
      }
      this.startRace(this.championship.tracks[0], 'championship');
    } else {
      this.championship.active = false;
      this.startRace(trackId, mode);
    }
  }

  startRace(trackId: TrackId, mode: GameMode = this.mode): void {
    this.audioEngine.unlock();
    this.sfx.startEngineHum();
    this.lastReward = null;

    const needsRebuild = trackId !== this.trackId || mode !== this.mode;
    if (needsRebuild) {
      this.buildTrackAndRacers(trackId, mode);
    } else {
      this.rebuildPlayerCarForPreview(gameStore.getProfile().selectedCarId);
      this.resetRacersToGrid();
    }

    this.raceTimeMs = 0;
    this.countdownTimer = 3.0;
    this.lastCountdownInt = 4;
    this.setPhase('countdown');
    this.publishTelemetry();
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    this.bus.emit('phase:changed', { phase: next });
    if (next !== 'racing') {
      this.sfx.updateEngine(0, false, false, false, false);
    }
    this.publishTelemetry();
  }

  private loop = (nowMs: number): void => {
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min((nowMs - this.lastFrameMs) / 1000, MAX_FRAME_DELTA);
    this.lastFrameMs = nowMs;
    if (rawDt > 0) {
      this.fps = Math.round(this.fps * 0.9 + (1 / rawDt) * 0.1);
    }

    if (this.phase === 'menu') {
      this.updateAttractCamera(rawDt);
      this.postProcessing.render();
      return;
    }

    if (this.phase === 'garage') {
      this.updateGarageCamera(rawDt);
      this.postProcessing.render();
      return;
    }

    if (this.phase === 'paused') {
      this.postProcessing.render();
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= rawDt;
      const ceilVal = Math.max(0, Math.ceil(this.countdownTimer));
      if (ceilVal !== this.lastCountdownInt) {
        this.lastCountdownInt = ceilVal;
        this.sfx.playBeep(ceilVal === 0);
      }
      if (this.countdownTimer <= 0) {
        this.setPhase('racing');
      }
    }

    if (this.phase === 'racing' || this.phase === 'finished') {
      this.accumulator += rawDt;
      while (this.accumulator >= FIXED_DT) {
        this.fixedStep(FIXED_DT);
        this.accumulator -= FIXED_DT;
        this.simTimeSec += FIXED_DT;
      }

      const alpha = this.accumulator / FIXED_DT;
      for (const racer of this.allRacers) {
        racer.syncVisuals(alpha, this.simTimeSec);
      }

      const speedNorm = Math.min(1.3, this.player.physicsState.speed / PHYSICS_CONFIG.maxSpeed);
      const settings = gameStore.getSettings();
      const input = this.phase === 'racing'
        ? this.inputManager.getInput(rawDt, settings.autoAccelerateMobile)
        : { throttle: 0, brake: 0, steer: 0, drift: false, boost: false };

      this.cameraRig.update(
        this.player.root.position,
        this.player.root.quaternion,
        speedNorm,
        this.player.physicsState.isBoosting,
        input.steer,
        rawDt,
      );

      this.lighting.updatePlayerLight(
        this.player.root.position,
        this.player.physicsState.isBoosting,
        QUALITY_PRESETS[settings.quality].underglowLights,
      );

      this.sfx.updateEngine(
        speedNorm,
        this.player.physicsState.isBoosting,
        this.player.physicsState.isDrifting,
        this.player.physicsState.isBraking,
        this.phase === 'racing',
      );
    }

    this.particles.update(rawDt);
    this.postProcessing.render();

    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= HUD_SYNC_INTERVAL) {
      this.hudSyncTimer = 0;
      this.publishTelemetry();
    }
  };

  private fixedStep(dt: number): void {
    if (this.phase === 'racing') {
      this.raceTimeMs += dt * 1000;
    }

    const settings = gameStore.getSettings();
    const playerInput = this.phase === 'racing'
      ? this.inputManager.getInput(dt, settings.autoAccelerateMobile)
      : { throttle: 0.45, brake: 0, steer: 0, drift: false, boost: false };

    const playerProgress = CheckpointSystem.computeTotalProgress(
      this.player.lapState,
      this.player.physicsState.trackT,
    );

    for (const racer of this.allRacers) {
      racer.capturePreviousTransform();
    }

    this.physics.step(this.player.physicsState, playerInput, this.spline, dt, this.player.spec);
    CollisionSystem.resolveTrackBounds(this.player.physicsState, this.spline);

    if (this.player.physicsState.hitWallIntensity > 0.08) {
      this.cameraRig.addShake(this.player.physicsState.hitWallIntensity * 0.75);
      this.sfx.playCollision(this.player.physicsState.hitWallIntensity);
      this.bus.emit('collision:wall', { intensity: this.player.physicsState.hitWallIntensity });
    }
    if (this.player.physicsState.hitBoostPad) {
      this.cameraRig.addShake(0.35);
      this.sfx.playBoostPad();
      this.bus.emit('boost:pad', {});
    }

    for (const ai of this.aiRacers) {
      const ownProgress = CheckpointSystem.computeTotalProgress(ai.lapState, ai.physicsState.trackT);
      const aiInput = ai.computeInput(
        this.spline,
        playerProgress,
        ownProgress,
        this.allRacers,
        settings.aiDifficulty,
        dt,
      );
      this.physics.step(ai.physicsState, aiInput, this.spline, dt);
      CollisionSystem.resolveTrackBounds(ai.physicsState, this.spline);
    }

    const impact = CollisionSystem.resolveVehicleCollisions(this.allRacers.map((r) => r.physicsState));
    if (impact > 0.1) {
      this.cameraRig.addShake(impact * 0.5);
      this.sfx.playCollision(impact);
      this.bus.emit('collision:vehicle', { intensity: impact });
    }

    for (const racer of this.allRacers) {
      racer.emitExhaustAndSparks(this.particles);
      const lapRes = CheckpointSystem.update(
        racer.lapState,
        racer.physicsState.trackT,
        this.raceTimeMs,
        TOTAL_LAPS,
      );

      if (racer.isPlayer && lapRes.lapCompleted) {
        const isBest = saveBestLapIfFaster(this.trackId, lapRes.lapTimeMs);
        this.sfx.playBeep(true);
        this.bus.emit('lap:completed', {
          lap: racer.lapState.lap,
          lapTimeMs: lapRes.lapTimeMs,
          isBest,
        });

        if (lapRes.raceFinished) {
          this.handlePlayerRaceFinished();
        }
      }
    }
  }

  private handlePlayerRaceFinished(): void {
    const ranks = this.computeRanks();
    const playerRank = ranks.find((r) => r.isPlayer)?.rank ?? 1;

    // Award Championship points if active
    if (this.championship.active) {
      for (const r of ranks) {
        const pts = CHAMPIONSHIP_POINTS[r.rank - 1] ?? 1;
        this.championship.pointsByRacer[r.id] = (this.championship.pointsByRacer[r.id] ?? 0) + pts;
      }
    }

    // Calculate credits & XP rewards
    const baseCredits =
      this.mode === 'time-trial'
        ? 120
        : Math.max(80, 320 - (playerRank - 1) * 50);
    const isFinalRound =
      this.championship.active && this.championship.roundIndex === this.championship.tracks.length - 1;
    const champBonus = isFinalRound && playerRank <= 2 ? 350 : 0;
    const creditsEarned = baseCredits + champBonus;
    const xpEarned = Math.round(creditsEarned * 0.85);
    const isWin = this.mode !== 'time-trial' && playerRank === 1;

    this.lastReward = gameStore.awardRaceReward(creditsEarned, xpEarned, isWin);
    this.setPhase('finished');
    this.bus.emit('race:finished', {
      rank: playerRank,
      totalTimeMs: this.raceTimeMs,
      bestLapMs: this.player.lapState.bestLapMs,
    });
  }

  private computeRanks(): RacerTelemetry[] {
    const list: RacerTelemetry[] = this.allRacers.map((r) => ({
      id: r.id,
      name: r.name,
      color: r.colorHex,
      isPlayer: r.isPlayer,
      trackT: r.physicsState.trackT,
      lateralOffset: r.physicsState.lateralOffset,
      lap: r.lapState.lap,
      totalProgress: CheckpointSystem.computeTotalProgress(r.lapState, r.physicsState.trackT),
      rank: 1,
      finished: r.lapState.finished,
      finishTimeMs: r.lapState.finishTimeMs,
    }));

    list.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });

    list.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    return list;
  }

  private updateAttractCamera(dt: number): void {
    this.attractT = (this.attractT + dt * 0.025) % 1;
    const sample = this.spline.sampleAt(this.attractT);
    const ahead = this.spline.sampleAt((this.attractT + 0.03) % 1);
    this.cameraRig.camera.position
      .copy(sample.point)
      .addScaledVector(sample.up, 16)
      .addScaledVector(sample.right, Math.sin(this.attractT * Math.PI * 4) * 14);
    this.cameraRig.camera.lookAt(ahead.point);
  }

  private updateGarageCamera(dt: number): void {
    this.garageAngle += dt * 0.55;
    const target = this.player.root.position;
    const radius = 6.2;
    const camX = target.x + Math.cos(this.garageAngle) * radius;
    const camZ = target.z + Math.sin(this.garageAngle) * radius;
    const camY = target.y + 1.85;
    this.cameraRig.camera.position.set(camX, camY, camZ);
    this.cameraRig.camera.lookAt(target.x, target.y + 0.25, target.z);
    this.lighting.updatePlayerLight(
      this.player.root.position,
      false,
      QUALITY_PRESETS[gameStore.getSettings().quality].underglowLights,
    );
  }

  private publishTelemetry(): void {
    const racers = this.computeRanks();
    const playerInfo = racers.find((r) => r.isPlayer);
    const storedBest = loadBestLap(this.trackId);
    const sessionBest = this.player.lapState.bestLapMs;
    const bestLapMs =
      storedBest !== null && sessionBest !== null
        ? Math.min(storedBest, sessionBest)
        : sessionBest ?? storedBest;

    gameStore.publishTelemetry({
      phase: this.phase,
      mode: this.mode,
      trackId: this.trackId,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      speedKmh: Math.round(this.player.physicsState.speed * 3.6),
      boostEnergy: Math.round(this.player.physicsState.boostEnergy),
      isBoosting: this.player.physicsState.isBoosting,
      isDrifting: this.player.physicsState.isDrifting,
      wrongWay: this.player.physicsState.wrongWay,
      lap: this.player.lapState.lap,
      totalLaps: TOTAL_LAPS,
      rank: playerInfo?.rank ?? 1,
      totalRacers: racers.length,
      lapTimeMs: Math.max(0, this.raceTimeMs - this.player.lapState.lapStartTimeMs),
      totalTimeMs: this.raceTimeMs,
      bestLapMs,
      fps: this.fps,
      racers,
      championship: {
        ...this.championship,
        pointsByRacer: { ...this.championship.pointsByRacer },
      },
      lastReward: this.lastReward,
    });
  }

  private onResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderPipeline.resize(width, height);
    this.postProcessing.resize(width, height);
    this.cameraRig.setAspect(width / height);
  };

  private onVisibilityChange = (): void => {
    if (document.hidden && (this.phase === 'racing' || this.phase === 'countdown')) {
      this.setPhase('paused');
    }
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.unsubSettings();
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.inputManager.dispose();
    this.sfx.dispose();
    this.audioEngine.dispose();
    this.postProcessing.dispose();
    this.renderPipeline.dispose();
    this.assets.disposeAll();
    this.bus.clear();
  }
}
