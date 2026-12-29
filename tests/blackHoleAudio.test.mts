import test from 'node:test';
import assert from 'node:assert/strict';

type AudioCall = { method: string; args: unknown[] };

function createMockAudioParam(initial = 0) {
  const calls: AudioCall[] = [];
  return {
    value: initial,
    calls,
    setValueAtTime(v: number, t: number) {
      assert.ok(Number.isFinite(v) && Number.isFinite(t), 'AudioParam value/time must be finite');
      this.value = v;
      calls.push({ method: 'setValueAtTime', args: [v, t] });
    },
    setTargetAtTime(v: number, t: number, tc: number) {
      assert.ok(Number.isFinite(v) && Number.isFinite(t) && Number.isFinite(tc), 'AudioParam target must be finite');
      this.value = v;
      calls.push({ method: 'setTargetAtTime', args: [v, t, tc] });
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      assert.ok(Number.isFinite(v) && v > 0 && Number.isFinite(t), 'Exponential ramp must be > 0 and finite');
      this.value = v;
      calls.push({ method: 'exponentialRampToValueAtTime', args: [v, t] });
    },
  };
}

function createMockNode(kind: string) {
  return {
    kind,
    disconnected: false,
    connect(dest: unknown) {
      return dest;
    },
    disconnect() {
      this.disconnected = true;
    },
  };
}

class MockAudioContext {
  currentTime = 1.0;
  sampleRate = 48000;
  state: 'suspended' | 'running' = 'suspended';
  createdOscillators: Array<Record<string, unknown>> = [];
  createdGains: Array<Record<string, unknown>> = [];
  createdPanners: Array<Record<string, unknown>> = [];

  resume() {
    this.state = 'running';
    return Promise.resolve();
  }

  createDynamicsCompressor() {
    return {
      ...createMockNode('compressor'),
      threshold: createMockAudioParam(-16),
      knee: createMockAudioParam(18),
      ratio: createMockAudioParam(4),
      attack: createMockAudioParam(0.012),
      release: createMockAudioParam(0.25),
    };
  }

  createGain() {
    const g = { ...createMockNode('gain'), gain: createMockAudioParam(1) };
    this.createdGains.push(g);
    return g;
  }

  createBiquadFilter() {
    return {
      ...createMockNode('filter'),
      type: 'lowpass',
      frequency: createMockAudioParam(350),
      Q: createMockAudioParam(1),
    };
  }

  createOscillator() {
    const osc = {
      ...createMockNode('oscillator'),
      type: 'sine',
      frequency: createMockAudioParam(440),
      onended: null as null | (() => void),
      start() {},
      stop() {},
    };
    this.createdOscillators.push(osc);
    return osc;
  }

  createBuffer(channels: number, length: number) {
    const data = new Float32Array(length);
    return {
      duration: length / this.sampleRate,
      numberOfChannels: channels,
      getChannelData: () => data,
    };
  }

  createBufferSource() {
    return {
      ...createMockNode('bufferSource'),
      buffer: null,
      loop: false,
      loopStart: 0,
      start() {},
    };
  }

  createStereoPanner() {
    const p = { ...createMockNode('panner'), pan: createMockAudioParam(0) };
    this.createdPanners.push(p);
    return p;
  }
}

test('BlackHoleAudioEngine synthesizes redshift sub-bass, azimuth-swapped stereo plasma, and self-cleaning LIGO chirp', async () => {
  const mockCtx = new MockAudioContext();
  (globalThis as unknown as { window: Record<string, unknown> }).window = {
    AudioContext: function () {
      return mockCtx;
    },
  };

  const { blackHoleAudio } = await import('../src/audio/blackHoleAudio.ts');

  blackHoleAudio.init();
  blackHoleAudio.setEnabled(true);
  assert.equal(mockCtx.state, 'running');
  assert.equal(blackHoleAudio.isEnabled(), true);

  // Sub oscillators + ergosphere oscillators = 5 persistent oscillators
  assert.equal(mockCtx.createdOscillators.length, 5);
  const subOscA = mockCtx.createdOscillators[0] as { frequency: ReturnType<typeof createMockAudioParam> };
  const masterGain = mockCtx.createdGains[0] as { gain: ReturnType<typeof createMockAudioParam> };
  const [leftPanner, rightPanner] = mockCtx.createdPanners as Array<{ pan: ReturnType<typeof createMockAudioParam> }>;

  // High lapse (far from horizon) vs low lapse (gravitational redshift)
  blackHoleAudio.update({ timeDilation: 0.95, cameraAzimuth: 0, spin: 0.998, paused: false });
  const freqFar = subOscA.frequency.value;
  const panLeftAt0 = leftPanner.pan.value;
  const panRightAt0 = rightPanner.pan.value;
  assert.ok(panLeftAt0 < 0 && panRightAt0 > 0, `Expected L < 0 and R > 0 at azimuth 0, got ${panLeftAt0}, ${panRightAt0}`);

  blackHoleAudio.update({ timeDilation: 0.25, cameraAzimuth: Math.PI, spin: 0.998, paused: false });
  const freqNear = subOscA.frequency.value;
  const panLeftAtPi = leftPanner.pan.value;
  const panRightAtPi = rightPanner.pan.value;
  assert.ok(freqNear < freqFar, `Expected gravitational redshift (${freqNear} < ${freqFar})`);
  assert.ok(panLeftAtPi > 0 && panRightAtPi < 0, `Expected stereo swap at azimuth pi, got ${panLeftAtPi}, ${panRightAtPi}`);

  // NaN input resilience
  blackHoleAudio.update({ spin: Number.NaN, timeDilation: Number.POSITIVE_INFINITY, cameraAzimuth: Number.NaN });
  assert.ok(Number.isFinite(subOscA.frequency.value));

  // Pause mutes master gain smoothly
  blackHoleAudio.update({ paused: true });
  assert.equal(masterGain.gain.value, 0);

  // Trigger LIGO chirp & verify cleanup onended
  blackHoleAudio.update({ paused: false });
  const oscBeforeChirp = mockCtx.createdOscillators.length;
  blackHoleAudio.triggerGravitationalChirp();
  assert.equal(mockCtx.createdOscillators.length, oscBeforeChirp + 2);
  const chirpOsc = mockCtx.createdOscillators[oscBeforeChirp] as {
    onended: null | (() => void);
    disconnected: boolean;
  };
  assert.ok(typeof chirpOsc.onended === 'function');
  chirpOsc.onended?.();
  assert.equal(chirpOsc.disconnected, true);

  blackHoleAudio.setEnabled(false);
});
