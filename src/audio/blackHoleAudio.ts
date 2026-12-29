'use client';

type AudioContextConstructor = typeof AudioContext;

export interface BlackHoleAudioParams {
  spin: number;
  accretionRate: number;
  timeDilation: number;
  cameraAzimuth: number;
  jetIntensity: number;
  activeChapter: number;
  paused: boolean;
}

class BlackHoleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // 1. Gravitational redshift sub-bass + Kerr beat pair
  private subOscA: OscillatorNode | null = null;
  private subOscB: OscillatorNode | null = null;
  private subOscOctave: OscillatorNode | null = null;
  private subFilter: BiquadFilterNode | null = null;
  private subGain: GainNode | null = null;

  // 2. Angle-reactive stereo accretion plasma (approaching vs receding limb)
  private leftNoiseFilter: BiquadFilterNode | null = null;
  private leftGain: GainNode | null = null;
  private leftPanner: StereoPannerNode | null = null;

  private rightNoiseFilter: BiquadFilterNode | null = null;
  private rightGain: GainNode | null = null;
  private rightPanner: StereoPannerNode | null = null;

  // 3. Ergosphere frame-dragging shimmer
  private ergoOscA: OscillatorNode | null = null;
  private ergoOscB: OscillatorNode | null = null;
  private ergoGain: GainNode | null = null;

  private enabled = false;
  private initialized = false;
  private lastParams: BlackHoleAudioParams = {
    spin: 0.998,
    accretionRate: 1.05,
    timeDilation: 0.92,
    cameraAzimuth: 0,
    jetIntensity: 0.0,
    activeChapter: 0,
    paused: false,
  };

  init(): void {
    if (typeof window === 'undefined' || this.initialized) return;

    const AudioCtx: AudioContextConstructor | undefined =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: AudioContextConstructor })
        .webkitAudioContext;

    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.012;
    compressor.release.value = 0.25;
    compressor.connect(ctx.destination);

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(compressor);
    this.masterGain = masterGain;

    // 1. Sub-graves gravitacionales (Shepard-layered sub + Kerr beat)
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 180;
    subFilter.Q.value = 1.6;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;
    subFilter.connect(subGain);
    subGain.connect(masterGain);

    const subOscA = ctx.createOscillator();
    subOscA.type = 'sine';
    subOscA.frequency.value = 32.7;

    const subOscB = ctx.createOscillator();
    subOscB.type = 'triangle';
    subOscB.frequency.value = 33.4;

    const subOscOctave = ctx.createOscillator();
    subOscOctave.type = 'sine';
    subOscOctave.frequency.value = 65.4;

    const oscAGain = ctx.createGain();
    oscAGain.gain.value = 0.55;
    const oscBGain = ctx.createGain();
    oscBGain.gain.value = 0.22;
    const oscOctGain = ctx.createGain();
    oscOctGain.gain.value = 0.25;

    subOscA.connect(oscAGain).connect(subFilter);
    subOscB.connect(oscBGain).connect(subFilter);
    subOscOctave.connect(oscOctGain).connect(subFilter);

    subOscA.start();
    subOscB.start();
    subOscOctave.start();

    this.subOscA = subOscA;
    this.subOscB = subOscB;
    this.subOscOctave = subOscOctave;
    this.subFilter = subFilter;
    this.subGain = subGain;

    // 2. Ruido rosa para flujo de plasma estereofónico (lado aproximándose vs alejándose)
    const bufferSize = ctx.sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
    }

    const noiseLeftSrc = ctx.createBufferSource();
    noiseLeftSrc.buffer = noiseBuffer;
    noiseLeftSrc.loop = true;

    const leftFilter = ctx.createBiquadFilter();
    leftFilter.type = 'bandpass';
    leftFilter.frequency.value = 580;
    leftFilter.Q.value = 1.35;

    const leftGain = ctx.createGain();
    leftGain.gain.value = 0.18;

    const leftPanner = ctx.createStereoPanner();
    leftPanner.pan.value = -0.62;

    noiseLeftSrc.connect(leftFilter).connect(leftGain).connect(leftPanner).connect(masterGain);
    noiseLeftSrc.start();

    const noiseRightSrc = ctx.createBufferSource();
    noiseRightSrc.buffer = noiseBuffer;
    noiseRightSrc.loop = true;
    // Offset loop slightly to avoid phase cancellation
    noiseRightSrc.loopStart = 0.7;

    const rightFilter = ctx.createBiquadFilter();
    rightFilter.type = 'bandpass';
    rightFilter.frequency.value = 210;
    rightFilter.Q.value = 1.65;

    const rightGain = ctx.createGain();
    rightGain.gain.value = 0.14;

    const rightPanner = ctx.createStereoPanner();
    rightPanner.pan.value = 0.62;

    noiseRightSrc.connect(rightFilter).connect(rightGain).connect(rightPanner).connect(masterGain);
    noiseRightSrc.start(0, 1.3);

    this.leftNoiseFilter = leftFilter;
    this.leftGain = leftGain;
    this.leftPanner = leftPanner;
    this.rightNoiseFilter = rightFilter;
    this.rightGain = rightGain;
    this.rightPanner = rightPanner;

    // 3. Resonancia armónica de la ergosfera
    const ergoOscA = ctx.createOscillator();
    ergoOscA.type = 'sine';
    ergoOscA.frequency.value = 110;

    const ergoOscB = ctx.createOscillator();
    ergoOscB.type = 'sine';
    ergoOscB.frequency.value = 164.81;

    const ergoGain = ctx.createGain();
    ergoGain.gain.value = 0;

    ergoOscA.connect(ergoGain);
    ergoOscB.connect(ergoGain);
    ergoGain.connect(masterGain);

    ergoOscA.start();
    ergoOscB.start();

    this.ergoOscA = ergoOscA;
    this.ergoOscB = ergoOscB;
    this.ergoGain = ergoGain;

    this.initialized = true;
    this.applyParameters();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled && !this.initialized) {
      this.init();
    }
    if (this.ctx && enabled && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.applyParameters();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  update(params: Partial<BlackHoleAudioParams>): void {
    this.lastParams = { ...this.lastParams, ...params };
    this.applyParameters();
  }

  /**
   * Synthesizes an authentic LIGO GW150914-style inspiral -> merger -> ringdown chirp.
   */
  triggerGravitationalChirp(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const chirpOsc = ctx.createOscillator();
    chirpOsc.type = 'sine';
    chirpOsc.frequency.setValueAtTime(42, now);
    chirpOsc.frequency.exponentialRampToValueAtTime(115, now + 0.62);
    chirpOsc.frequency.exponentialRampToValueAtTime(285, now + 0.96);
    chirpOsc.frequency.exponentialRampToValueAtTime(175, now + 1.45);
    chirpOsc.frequency.exponentialRampToValueAtTime(140, now + 2.35);

    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'triangle';
    overtoneOsc.frequency.setValueAtTime(84, now);
    overtoneOsc.frequency.exponentialRampToValueAtTime(520, now + 0.96);
    overtoneOsc.frequency.exponentialRampToValueAtTime(280, now + 2.1);

    const chirpGain = ctx.createGain();
    chirpGain.gain.setValueAtTime(0.001, now);
    chirpGain.gain.exponentialRampToValueAtTime(0.14, now + 0.55);
    chirpGain.gain.exponentialRampToValueAtTime(0.58, now + 0.95);
    chirpGain.gain.exponentialRampToValueAtTime(0.18, now + 1.28);
    chirpGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.22;

    const chirpFilter = ctx.createBiquadFilter();
    chirpFilter.type = 'lowpass';
    chirpFilter.frequency.setValueAtTime(620, now);
    chirpFilter.Q.value = 1.8;

    chirpOsc.connect(chirpFilter);
    overtoneOsc.connect(overtoneGain).connect(chirpFilter);
    chirpFilter.connect(chirpGain).connect(this.masterGain);

    chirpOsc.start(now);
    overtoneOsc.start(now);
    chirpOsc.stop(now + 2.5);
    overtoneOsc.stop(now + 2.5);

    chirpOsc.onended = () => {
      chirpOsc.disconnect();
      overtoneOsc.disconnect();
      overtoneGain.disconnect();
      chirpFilter.disconnect();
      chirpGain.disconnect();
    };
  }

  private applyParameters(): void {
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const tc = 0.24;
    const raw = this.lastParams;
    const spin = Number.isFinite(raw.spin) ? Math.min(0.998, Math.max(0, raw.spin)) : 0.9;
    const accretionRate = Number.isFinite(raw.accretionRate) ? raw.accretionRate : 1.0;
    const timeDilation = Number.isFinite(raw.timeDilation) ? raw.timeDilation : 0.9;
    const cameraAzimuth = Number.isFinite(raw.cameraAzimuth) ? raw.cameraAzimuth : 0;
    const jetIntensity = Number.isFinite(raw.jetIntensity) ? Math.max(0, raw.jetIntensity) : 0;
    const activeChapter = raw.activeChapter;
    const paused = raw.paused;

    const targetMaster = this.enabled && !paused ? 0.34 : 0;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, tc);

    // Gravitational redshift shifts fundamental down as timeDilation drops
    const lapseClamped = Math.min(1, Math.max(0.22, timeDilation));
    const fundamental = 26.5 + lapseClamped * 14.5;
    const kerrBeatHz = 0.35 + spin * 1.9;

    this.subOscA?.frequency.setTargetAtTime(fundamental, now, tc);
    this.subOscB?.frequency.setTargetAtTime(fundamental + kerrBeatHz, now, tc);
    this.subOscOctave?.frequency.setTargetAtTime(fundamental * 2.0, now, tc);

    if (this.subFilter) {
      const subCutoff = 85 + lapseClamped * 140 + jetIntensity * 55;
      this.subFilter.frequency.setTargetAtTime(subCutoff, now, tc);
    }

    // Angle-reactive stereo plasma panning & Doppler brightness (swaps cleanly on 180 deg orbits)
    const cosAz = Math.cos(cameraAzimuth);
    const sinAz = Math.sin(cameraAzimuth);
    const plasmaLevel = Math.min(1.4, Math.max(0.08, accretionRate));

    if (this.leftNoiseFilter && this.leftGain && this.leftPanner) {
      const leftBright = 420 + spin * 540 + Math.max(0, cosAz) * 260;
      this.leftNoiseFilter.frequency.setTargetAtTime(leftBright, now, tc);
      this.leftGain.gain.setTargetAtTime(0.11 * plasmaLevel * (0.8 + 0.25 * cosAz), now, tc);
      this.leftPanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, -0.58 * cosAz - 0.14 * sinAz)), now, tc);
    }

    if (this.rightNoiseFilter && this.rightGain && this.rightPanner) {
      const rightWarm = 175 + lapseClamped * 110;
      this.rightNoiseFilter.frequency.setTargetAtTime(rightWarm, now, tc);
      this.rightGain.gain.setTargetAtTime(0.085 * plasmaLevel, now, tc);
      this.rightPanner.pan.setTargetAtTime(Math.max(-1, Math.min(1, 0.58 * cosAz - 0.14 * sinAz)), now, tc);
    }

    // Ergosphere harmonic resonance rises during Kerr & Time Dilation acts or high spin
    if (this.ergoGain && this.ergoOscA && this.ergoOscB) {
      const actBoost = activeChapter === 3 || activeChapter === 4 ? 1.0 : 0.45;
      const ergoLevel = spin * 0.048 * actBoost * (1.25 - lapseClamped * 0.45);
      this.ergoGain.gain.setTargetAtTime(Math.max(0, ergoLevel), now, tc);
      this.ergoOscA.frequency.setTargetAtTime(98 + spin * 26, now, tc);
      this.ergoOscB.frequency.setTargetAtTime((98 + spin * 26) * 1.498, now, tc);
    }
  }
}

export const blackHoleAudio = new BlackHoleAudioEngine();
