import { create } from 'zustand';
import { BLACK_HOLE_PRESETS } from '@/data/blackHoleData';
import { blackHoleAudio } from '@/audio/blackHoleAudio';
import { clamp } from '@/physics/kerrPhysics';
import type { BlackHolePresetId, DepthLevel, QualityMode } from '@/types/blackHole';

export interface BlackHoleMotionRef {
  globalProgress: number;
  activeChapter: number;
  chapterProgress: number;
  scrollVelocity: number;
  pointerNDC: { x: number; y: number };
  pointerClient: { x: number; y: number };
  isPointerOverCanvas: boolean;
  chirpPulse: number;
  cameraPosition: [number, number, number];
  cameraForward: [number, number, number];
  cameraRight: [number, number, number];
  cameraUp: [number, number, number];
  cameraFovDeg: number;
  cameraAspect: number;
  cameraRadiusRg: number;
  cameraAzimuth: number;
  effectiveLapse: number;
  adaptiveQuality: number;
  currentFps: number;
  hasUserOrbited: boolean;
}

/**
 * Zero-allocation 60fps mutable telemetry & camera bridge shared between
 * Lenis, Three.js SceneDirector, WebGL shaders, and the cursor physics reticle.
 */
export const bhMotionRef: BlackHoleMotionRef = {
  globalProgress: 0,
  activeChapter: 0,
  chapterProgress: 0,
  scrollVelocity: 0,
  pointerNDC: { x: 0, y: 0 },
  pointerClient: { x: -9999, y: -9999 },
  isPointerOverCanvas: false,
  chirpPulse: 0,
  cameraPosition: [0.75, 2.0, 12.2],
  cameraForward: [0, -0.18, -0.98],
  cameraRight: [1, 0, 0],
  cameraUp: [0, 0.98, -0.18],
  cameraFovDeg: 40,
  cameraAspect: 16 / 9,
  cameraRadiusRg: 24.8,
  cameraAzimuth: 0,
  effectiveLapse: 0.94,
  adaptiveQuality: 1.0,
  currentFps: 60,
  hasUserOrbited: false,
};

export interface BlackHoleStoreState {
  isLoaded: boolean;
  hasEntered: boolean;
  activeChapter: number;
  depthLevel: DepthLevel;

  activePresetId: BlackHolePresetId;
  massSolar: number;
  spin: number;
  accretionRate: number;
  lensingStrength: number;
  diskTempScale: number;
  jetIntensity: number;
  probeRadiusRg: number;

  showGeodesics: boolean;
  showErgosphere: boolean;
  showReticle: boolean;
  motionPaused: boolean;
  audioEnabled: boolean;
  reducedMotion: boolean;
  qualityMode: QualityMode;

  deepDiveChapterIndex: number | null;
  cameraResetCount: number;
  chirpCount: number;
  targetInclinationDeg: number | null;

  setLoaded: (loaded: boolean) => void;
  enterExperience: () => void;
  setActiveChapter: (chapter: number) => void;
  setDepthLevel: (level: DepthLevel) => void;

  applyPreset: (presetId: BlackHolePresetId) => void;
  setSpin: (spin: number) => void;
  setAccretionRate: (rate: number) => void;
  setLensingStrength: (strength: number) => void;
  setDiskTempScale: (scale: number) => void;
  setJetIntensity: (intensity: number) => void;
  setProbeRadiusRg: (radiusRg: number) => void;
  setTargetInclinationDeg: (deg: number | null) => void;

  toggleGeodesics: () => void;
  setShowGeodesics: (show: boolean) => void;
  toggleErgosphere: () => void;
  setShowErgosphere: (show: boolean) => void;
  toggleReticle: () => void;
  toggleMotionPaused: () => void;
  toggleAudio: () => void;
  setReducedMotion: (reduced: boolean) => void;
  setQualityMode: (mode: QualityMode) => void;

  openDeepDive: (chapterIndex: number) => void;
  closeDeepDive: () => void;
  requestCameraReset: () => void;
  triggerChirp: () => void;
}

const DEFAULT_PRESET = BLACK_HOLE_PRESETS[0]; // Gargantua

export const useBlackHoleStore = create<BlackHoleStoreState>((set, get) => ({
  isLoaded: false,
  hasEntered: false,
  activeChapter: 0,
  depthLevel: 'essential',

  activePresetId: DEFAULT_PRESET.id,
  massSolar: DEFAULT_PRESET.massSolar,
  spin: DEFAULT_PRESET.spin,
  accretionRate: DEFAULT_PRESET.accretionRate,
  lensingStrength: DEFAULT_PRESET.lensingStrength,
  diskTempScale: DEFAULT_PRESET.diskTempScale,
  jetIntensity: DEFAULT_PRESET.jetIntensity,
  probeRadiusRg: 2.4,

  showGeodesics: false,
  showErgosphere: false,
  showReticle: true,
  motionPaused: false,
  audioEnabled: false,
  reducedMotion: false,
  qualityMode: 'auto',

  deepDiveChapterIndex: null,
  cameraResetCount: 0,
  chirpCount: 0,
  targetInclinationDeg: null,

  setLoaded: (loaded) => set({ isLoaded: loaded }),

  enterExperience: () => {
    const audioActive = blackHoleAudio.isEnabled() || get().audioEnabled;
    set({ hasEntered: true, audioEnabled: audioActive });
    if (audioActive) {
      blackHoleAudio.init();
      blackHoleAudio.setEnabled(true);
      const st = get();
      blackHoleAudio.update({
        spin: st.spin,
        accretionRate: st.accretionRate,
        timeDilation: bhMotionRef.effectiveLapse,
        cameraAzimuth: bhMotionRef.cameraAzimuth,
        jetIntensity: st.jetIntensity,
        activeChapter: st.activeChapter,
        paused: st.motionPaused,
      });
    }
  },

  setActiveChapter: (chapter) => {
    const clamped = clamp(Math.round(chapter), 0, 5);
    if (get().activeChapter !== clamped) {
      set({ activeChapter: clamped });
      const st = get();
      blackHoleAudio.update({
        activeChapter: clamped,
        spin: st.spin,
        accretionRate: st.accretionRate,
        timeDilation: bhMotionRef.effectiveLapse,
        paused: st.motionPaused,
      });
    }
  },

  setDepthLevel: (level) => set({ depthLevel: level }),

  applyPreset: (presetId) => {
    const preset = BLACK_HOLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    set({
      activePresetId: preset.id,
      massSolar: preset.massSolar,
      spin: preset.spin,
      accretionRate: preset.accretionRate,
      lensingStrength: preset.lensingStrength,
      diskTempScale: preset.diskTempScale,
      jetIntensity: preset.jetIntensity,
      targetInclinationDeg: preset.cameraInclinationDeg,
    });
    blackHoleAudio.update({
      spin: preset.spin,
      accretionRate: preset.accretionRate,
      jetIntensity: preset.jetIntensity,
    });
  },

  setSpin: (spin) => {
    const val = clamp(spin, 0, 0.998);
    set({ spin: val });
    blackHoleAudio.update({ spin: val });
  },

  setAccretionRate: (rate) => {
    const val = clamp(rate, 0.05, 1.5);
    set({ accretionRate: val });
    blackHoleAudio.update({ accretionRate: val });
  },

  setLensingStrength: (strength) =>
    set({ lensingStrength: clamp(strength, 0.25, 2.2) }),

  setDiskTempScale: (scale) =>
    set({ diskTempScale: clamp(scale, 0.5, 1.6) }),

  setJetIntensity: (intensity) => {
    const val = clamp(intensity, 0, 1.2);
    set({ jetIntensity: val });
    blackHoleAudio.update({ jetIntensity: val });
  },

  setProbeRadiusRg: (radiusRg) =>
    set({ probeRadiusRg: clamp(radiusRg, 1.05, 16.0) }),

  setTargetInclinationDeg: (deg) => set({ targetInclinationDeg: deg }),

  toggleGeodesics: () => set((s) => ({ showGeodesics: !s.showGeodesics })),
  setShowGeodesics: (show) => set({ showGeodesics: show }),
  toggleErgosphere: () => set((s) => ({ showErgosphere: !s.showErgosphere })),
  setShowErgosphere: (show) => set({ showErgosphere: show }),
  toggleReticle: () => set((s) => ({ showReticle: !s.showReticle })),

  toggleMotionPaused: () =>
    set((s) => {
      const nextPaused = !s.motionPaused;
      blackHoleAudio.update({ paused: nextPaused });
      return { motionPaused: nextPaused };
    }),

  toggleAudio: () =>
    set((s) => {
      const nextEnabled = !s.audioEnabled;
      if (nextEnabled) {
        blackHoleAudio.init();
      }
      blackHoleAudio.setEnabled(nextEnabled);
      blackHoleAudio.update({
        spin: s.spin,
        accretionRate: s.accretionRate,
        timeDilation: bhMotionRef.effectiveLapse,
        cameraAzimuth: bhMotionRef.cameraAzimuth,
        jetIntensity: s.jetIntensity,
        activeChapter: s.activeChapter,
        paused: s.motionPaused,
      });
      return { audioEnabled: nextEnabled };
    }),

  setReducedMotion: (reduced) => set({ reducedMotion: reduced }),
  setQualityMode: (mode) => set({ qualityMode: mode }),

  openDeepDive: (chapterIndex) =>
    set({ deepDiveChapterIndex: clamp(Math.round(chapterIndex), 0, 5) }),

  closeDeepDive: () => set({ deepDiveChapterIndex: null }),

  requestCameraReset: () =>
    set((s) => ({
      cameraResetCount: s.cameraResetCount + 1,
      targetInclinationDeg: null,
    })),

  triggerChirp: () => {
    bhMotionRef.chirpPulse = 1.0;
    blackHoleAudio.triggerGravitationalChirp();
    set((s) => ({ chirpCount: s.chirpCount + 1 }));
  },
}));
