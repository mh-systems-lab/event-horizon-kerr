export type BlackHoleChapterId =
  | 'shadow-lensing'
  | 'photon-sphere'
  | 'doppler-disk'
  | 'kerr-ergosphere'
  | 'time-dilation'
  | 'free-observatory';

export type BlackHolePresetId =
  | 'gargantua'
  | 'sgr-a'
  | 'm87'
  | 'schwarzschild'
  | 'cygnus-x1';

export type DepthLevel = 'essential' | 'astrophysics';

export type QualityMode = 'auto' | 'ultra' | 'balanced';

export interface KerrMetrics {
  /** Event horizon outer radius r_+ in units of r_g (= GM/c^2, where Schwarzschild r_s = 2 r_g) */
  rPlusRg: number;
  /** Scene-unit outer horizon radius (r_g = 0.5 scene units, so r_s = 1.0) */
  rPlusScene: number;
  /** Prograde equatorial photon sphere radius in r_g */
  rPhotonProRg: number;
  /** Retrograde equatorial photon sphere radius in r_g */
  rPhotonRetroRg: number;
  /** Prograde ISCO radius in r_g */
  rIscoProRg: number;
  /** Retrograde ISCO radius in r_g */
  rIscoRetroRg: number;
  /** Equatorial ergosphere static-limit radius (always 2 r_g) */
  rErgosphereEqRg: number;
  /** Critical prograde impact parameter in r_g */
  bCritProRg: number;
  /** Critical retrograde impact parameter in r_g */
  bCritRetroRg: number;
  /** Schwarzschild shadow critical impact parameter (3*sqrt(3) r_g ~ 5.196 r_g) */
  bCritSchwarzschildRg: number;
  /** Physical Schwarzschild radius in km for selected mass */
  schwarzschildRadiusKm: number;
  /** Physical Hawking temperature in Kelvin */
  hawkingTempK: number;
  /** Orbital frequency at prograde ISCO in Hz */
  iscoFrequencyHz: number;
  /** Horizon frame-dragging angular velocity (dimensionless Omega_H * M) */
  horizonOmegaDimless: number;
}

export interface BlackHolePreset {
  id: BlackHolePresetId;
  name: string;
  catalogTag: string;
  massLabel: string;
  massSolar: number;
  spin: number;
  accretionRate: number;
  lensingStrength: number;
  diskTempScale: number;
  jetIntensity: number;
  cameraInclinationDeg: number;
  summary: string;
}

export interface GeodesicTraceResult {
  points: Array<[number, number, number]>;
  captured: boolean;
  minRadiusScene: number;
  minRadiusRg: number;
  deflectionRad: number;
  deflectionDeg: number;
  orbitTurns: number;
  diskCrossings: number;
}

export type PhotonFate = 'captured' | 'photon-ring' | 'deflected';

export interface CursorPhysicsReadout {
  impactParamRg: number;
  closestApproachRg: number;
  fate: PhotonFate;
  deflectionDeg: number;
  timeDilation: number;
  dopplerG: number | null;
  diskTempK: number | null;
}

export interface AnatomicalLayer {
  id: string;
  name: string;
  radiusFraction: number;
  formula: string;
  color: string;
  temperature: string;
  process: string;
  description: string;
}

export interface DeepDiveSection {
  subtitle: string;
  content: string;
  equation?: string;
  equationLabel?: string;
}

export interface BlackHoleChapterData {
  index: number;
  id: BlackHoleChapterId;
  actLabel: string;
  eyebrow: string;
  title: string;
  poeticSubtitle: string;
  scrollRange: [number, number];
  accentColor: string;
  telemetryTag: string;
  essentialSummary: string;
  essentialBullets: string[];
  astrophysicsSummary: string;
  astrophysicsEquation: string;
  astrophysicsEquationNote: string;
  deepDiveTitle: string;
  deepDiveIntro: string;
  deepDiveSections: DeepDiveSection[];
  anatomicalLayers: AnatomicalLayer[];
  comparisonNote: string;
}
