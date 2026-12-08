import { AudioEngine } from './AudioEngine';

const BASS_NOTES = [55, 55, 65.41, 73.42]; // A1, A1, C2, D2
const ARP_NOTES = [220, 261.63, 329.63, 392, 440, 392, 329.63, 261.63];

export class SoundEffects {
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineOsc3: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private noiseSource: AudioBufferSourceNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private wasBoosting = false;
  private started = false;

  constructor(private audio: AudioEngine) {}

  startEngineHum(): void {
    const ctx = this.audio.unlock();
    const master = this.audio.getMasterGain();
    if (!ctx || !master || this.started) return;

    // 3-harmonic futuristic turbine engine
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc3 = ctx.createOscillator();
    this.engineFilter = ctx.createBiquadFilter();
    this.engineGain = ctx.createGain();

    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'triangle';
    this.engineOsc3.type = 'sine';
    this.engineOsc1.frequency.value = 65;
    this.engineOsc2.frequency.value = 130;
    this.engineOsc3.frequency.value = 195;

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 4.0;
    this.engineGain.gain.value = 0.0;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineOsc3.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(master);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineOsc3.start();

    // Continuous tire screech / braking noise channel
    const bufferSize = ctx.sampleRate * 1.5;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.noiseSource = ctx.createBufferSource();
    this.noiseSource.buffer = noiseBuf;
    this.noiseSource.loop = true;

    this.tireFilter = ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 1400;
    this.tireFilter.Q.value = 2.8;

    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;

    this.noiseSource.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(master);
    this.noiseSource.start();

    this.startMusicLoop();
    this.started = true;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const stepMs = 117; // ~128 BPM 16th-note pulse
    this.musicTimer = window.setInterval(() => {
      const ctx = this.audio.getContext();
      const master = this.audio.getMasterGain();
      if (!ctx || !master || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const step = this.musicStep++;

      // Synthwave Arp note
      const arpFreq = ARP_NOTES[step % ARP_NOTES.length];
      const arpOsc = ctx.createOscillator();
      const arpGain = ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(arpFreq, now);
      arpGain.gain.setValueAtTime(0.032, now);
      arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      arpOsc.connect(arpGain);
      arpGain.connect(master);
      arpOsc.start(now);
      arpOsc.stop(now + 0.12);

      // Driving bass every 4 steps
      if (step % 4 === 0) {
        const bassFreq = BASS_NOTES[Math.floor(step / 16) % BASS_NOTES.length];
        const bassOsc = ctx.createOscillator();
        const bassFilter = ctx.createBiquadFilter();
        const bassGain = ctx.createGain();
        bassOsc.type = 'sawtooth';
        bassOsc.frequency.setValueAtTime(bassFreq, now);
        bassFilter.type = 'lowpass';
        bassFilter.frequency.setValueAtTime(240, now);
        bassGain.gain.setValueAtTime(0.065, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        bassOsc.connect(bassFilter);
        bassFilter.connect(bassGain);
        bassGain.connect(master);
        bassOsc.start(now);
        bassOsc.stop(now + 0.4);
      }
    }, stepMs);
  }

  updateEngine(
    speedNorm: number,
    isBoosting: boolean,
    isDrifting: boolean,
    isBraking: boolean,
    active: boolean,
  ): void {
    const ctx = this.audio.getContext();
    if (
      !ctx ||
      !this.started ||
      !this.engineOsc1 ||
      !this.engineOsc2 ||
      !this.engineOsc3 ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.tireFilter ||
      !this.tireGain
    ) {
      return;
    }

    const now = ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.tireGain.gain.setTargetAtTime(0, now, 0.06);
      this.wasBoosting = false;
      return;
    }

    if (isBoosting && !this.wasBoosting) {
      this.playBoostPad();
    }
    this.wasBoosting = isBoosting;

    const baseFreq = 58 + speedNorm * 155 + (isBoosting ? 48 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.05);
    this.engineOsc3.frequency.setTargetAtTime(baseFreq * 3.01, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(280 + speedNorm * 1450 + (isBoosting ? 700 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.055 + speedNorm * 0.065, now, 0.08);

    // Tire drift screech & brake hiss
    const tireTarget = isDrifting && speedNorm > 0.2 ? 0.055 : isBraking && speedNorm > 0.25 ? 0.032 : 0;
    this.tireFilter.frequency.setTargetAtTime(isDrifting ? 1750 : 950, now, 0.05);
    this.tireGain.gain.setTargetAtTime(tireTarget, now, 0.05);
  }

  playBeep(high = false): void {
    const ctx = this.audio.unlock();
    const master = this.audio.getMasterGain();
    if (!ctx || !master) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.35 : 0.18));

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playBoostPad(): void {
    const ctx = this.audio.getContext();
    const master = this.audio.getMasterGain();
    if (!ctx || !master) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.3);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playCollision(intensity: number): void {
    const ctx = this.audio.getContext();
    const master = this.audio.getMasterGain();
    if (!ctx || !master || intensity < 0.08) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    gain.gain.setValueAtTime(Math.min(0.26, intensity * 0.26), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.started) {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineOsc3?.stop();
      this.noiseSource?.stop();
      this.started = false;
    }
  }
}
