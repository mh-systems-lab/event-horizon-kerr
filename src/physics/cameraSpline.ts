const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export interface CameraKeyframe {
  t: number;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

export interface CameraPoseSample {
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

export const CHAPTER_SCROLL_RANGES: ReadonlyArray<[number, number]> = [
  [0.0, 0.17],
  [0.17, 0.35],
  [0.35, 0.54],
  [0.54, 0.74],
  [0.74, 0.9],
  [0.9, 1.0],
];

export const COVER_CAMERA_POSE: CameraPoseSample = {
  position: [0.75, 2.0, 12.2],
  lookAt: [0, -0.32, 0],
  fov: 40,
};

const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  { t: 0.0, position: [0.0, 2.5, 13.4], lookAt: [0, -0.36, 0], fov: 40 },
  { t: 0.16, position: [-0.65, 1.5, 10.6], lookAt: [0, -0.32, 0], fov: 38 },
  { t: 0.27, position: [-0.35, 1.25, 9.2], lookAt: [0, -0.28, 0], fov: 36 },
  { t: 0.44, position: [-3.85, 1.5, 7.0], lookAt: [-0.2, -0.25, 0], fov: 44 },
  { t: 0.62, position: [1.75, 5.4, 6.8], lookAt: [0, -0.22, 0], fov: 46 },
  { t: 0.74, position: [-1.4, 1.45, 6.2], lookAt: [0.45, -0.3, 0], fov: 49 },
  { t: 0.84, position: [-1.75, 1.15, 5.5], lookAt: [0.55, -0.3, 0], fov: 51 },
  { t: 0.91, position: [-0.75, 2.55, 14.5], lookAt: [1.15, -0.75, 0], fov: 44 },
  { t: 1.0, position: [-0.85, 2.75, 15.1], lookAt: [1.2, -0.85, 0], fov: 44 },
];

function catmullRomScalar(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

function catmullRomVec3(
  v0: readonly [number, number, number],
  v1: readonly [number, number, number],
  v2: readonly [number, number, number],
  v3: readonly [number, number, number],
  u: number
): [number, number, number] {
  return [
    catmullRomScalar(v0[0], v1[0], v2[0], v3[0], u),
    catmullRomScalar(v0[1], v1[1], v2[1], v3[1], u),
    catmullRomScalar(v0[2], v1[2], v2[2], v3[2], u),
  ];
}

/**
 * Evaluates a smooth Catmull-Rom 3D camera trajectory & dynamic FOV across global scroll [0, 1].
 */
export function sampleCameraSpline(globalProgress: number): CameraPoseSample {
  const t = clamp(globalProgress, 0, 1);

  let segIdx = 0;
  for (let i = 0; i < CAMERA_KEYFRAMES.length - 1; i += 1) {
    if (t >= CAMERA_KEYFRAMES[i].t && t <= CAMERA_KEYFRAMES[i + 1].t) {
      segIdx = i;
      break;
    }
  }

  const k1 = CAMERA_KEYFRAMES[segIdx];
  const k2 = CAMERA_KEYFRAMES[segIdx + 1];
  const k0 = CAMERA_KEYFRAMES[Math.max(0, segIdx - 1)];
  const k3 = CAMERA_KEYFRAMES[Math.min(CAMERA_KEYFRAMES.length - 1, segIdx + 2)];

  const span = Math.max(1e-5, k2.t - k1.t);
  const localT = clamp((t - k1.t) / span, 0, 1);
  // Subtle smoothstep easing inside each segment to avoid abrupt derivative jumps
  const u = localT * localT * (3 - 2 * localT);

  return {
    position: catmullRomVec3(k0.position, k1.position, k2.position, k3.position, u),
    lookAt: catmullRomVec3(k0.lookAt, k1.lookAt, k2.lookAt, k3.lookAt, u),
    fov: clamp(catmullRomScalar(k0.fov, k1.fov, k2.fov, k3.fov, u), 30, 62),
  };
}

export function resolveChapterFromProgress(globalProgress: number): {
  activeChapter: number;
  chapterProgress: number;
} {
  const t = clamp(globalProgress, 0, 1);
  for (let i = 0; i < CHAPTER_SCROLL_RANGES.length; i += 1) {
    const [start, end] = CHAPTER_SCROLL_RANGES[i];
    if (t >= start && (t < end || i === CHAPTER_SCROLL_RANGES.length - 1)) {
      return {
        activeChapter: i,
        chapterProgress: clamp((t - start) / Math.max(0.001, end - start), 0, 1),
      };
    }
  }
  return { activeChapter: 0, chapterProgress: 0 };
}
