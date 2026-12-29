import type {
  CursorPhysicsReadout,
  GeodesicTraceResult,
  KerrMetrics,
  PhotonFate,
} from '@/types/blackHole';

/** 1 gravitational radius r_g = GM/c^2 corresponds to 0.5 scene units (so r_s = 2 r_g = 1.0). */
export const RG_TO_SCENE = 0.5;
export const SCENE_TO_RG = 2.0;
export const SCHWARZSCHILD_SCENE = 1.0;

/** Physical constants in SI units for solar-mass-scaled telemetry */
const SOLAR_SCHWARZSCHILD_KM = 2.95325; // 2*G*M_sun / c^2
const HAWKING_TEMP_SOLAR_K = 6.169e-8; // hbar*c^3 / (8*pi*G*M_sun*k_B)
const ISCO_FREQ_SOLAR_HZ = 2198.0; // approx prograde ISCO frequency for 1 M_sun at a*=0

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Exact Boyer-Lindquist outer event horizon radius r_+ / r_g = 1 + sqrt(1 - a*^2)
 */
export function computeEventHorizonRg(spin: number): number {
  const a = clamp(spin, 0, 0.999);
  return 1 + Math.sqrt(Math.max(0, 1 - a * a));
}

/**
 * Exact equatorial static limit / ergosphere radius in r_g:
 * r_E(theta) = 1 + sqrt(1 - a*^2 * cos^2(theta)), where theta is polar angle from spin axis (+Y).
 */
export function computeErgosphereRadiusRg(polarThetaRad: number, spin: number): number {
  const a = clamp(spin, 0, 0.999);
  const cosTheta = Math.cos(polarThetaRad);
  return 1 + Math.sqrt(Math.max(0, 1 - a * a * cosTheta * cosTheta));
}

/**
 * Exact Bardeen-Press-Teukolsky equatorial photon orbit radii and critical impact parameters.
 */
export function computeKerrMetrics(spin: number, massSolar: number): KerrMetrics {
  const a = clamp(spin, 0, 0.998);
  const safeMass = Math.max(1, massSolar);

  const rPlusRg = computeEventHorizonRg(a);
  const rPlusScene = rPlusRg * RG_TO_SCENE;

  // Prograde & retrograde equatorial photon spheres: 2 * (1 + cos(2/3 * acos(+-a*)))
  const rPhotonProRg = 2 * (1 + Math.cos((2 / 3) * Math.acos(-a)));
  const rPhotonRetroRg = 2 * (1 + Math.cos((2 / 3) * Math.acos(a)));

  // Bardeen-Press-Teukolsky prograde & retrograde ISCO
  const cbrtTerm = Math.cbrt(Math.max(1e-8, 1 - a * a));
  const z1 = 1 + cbrtTerm * (Math.cbrt(1 + a) + Math.cbrt(Math.max(0, 1 - a)));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  const rIscoProRg = 3 + z2 - Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2)));
  const rIscoRetroRg = 3 + z2 + Math.sqrt(Math.max(0, (3 - z1) * (3 + z1 + 2 * z2)));

  const bCritSchwarzschildRg = 3 * Math.sqrt(3);

  // Critical equatorial impact parameter |xi_c| from Bardeen (1973)
  const computeCritB = (rPh: number, fallbackSign: number): number => {
    if (a < 1e-4) {
      return bCritSchwarzschildRg - fallbackSign * 2 * a;
    }
    const num = rPh * rPh * (rPh - 3) + a * a * (rPh + 1);
    const den = a * (rPh - 1);
    return Math.abs(-num / den);
  };

  const bCritProRg = computeCritB(rPhotonProRg, 1);
  const bCritRetroRg = computeCritB(rPhotonRetroRg, -1);

  const schwarzschildRadiusKm = SOLAR_SCHWARZSCHILD_KM * safeMass;
  const hawkingTempK = (HAWKING_TEMP_SOLAR_K / safeMass) * Math.sqrt(Math.max(0.02, 1 - a * a));
  const iscoFrequencyHz =
    (ISCO_FREQ_SOLAR_HZ / safeMass) * (Math.pow(6 / rIscoProRg, 1.5) * (1 + 0.12 * a));
  const horizonOmegaDimless = a / (2 * rPlusRg);

  return {
    rPlusRg,
    rPlusScene,
    rPhotonProRg,
    rPhotonRetroRg,
    rIscoProRg,
    rIscoRetroRg,
    rErgosphereEqRg: 2.0,
    bCritProRg,
    bCritRetroRg,
    bCritSchwarzschildRg,
    schwarzschildRadiusKm,
    hawkingTempK,
    iscoFrequencyHz,
    horizonOmegaDimless,
  };
}

/**
 * Gravitational time-dilation lapse factor d(tau)/dt_inf for a ZAMO observer
 * in the Kerr equatorial plane outside r_+ (exact Boyer-Lindquist lapse sqrt(Sigma*Delta/A)).
 */
export function computeTimeDilation(radiusInRg: number, spin: number): number {
  const a = clamp(spin, 0, 0.998);
  const rPlus = computeEventHorizonRg(a);
  const r = Math.max(radiusInRg, rPlus + 0.002);
  const r2 = r * r;
  const a2 = a * a;
  const delta = Math.max(0, r2 - 2 * r + a2);
  const bigA = Math.max(1e-6, (r2 + a2) * (r2 + a2) - a2 * delta);
  const lapseSq = Math.max(0.00025, (r2 * delta) / bigA);
  return clamp(Math.sqrt(lapseSq), 0.015, 1.0);
}

/**
 * Inner luminous accretion disk radius in scene units, matching Bardeen-Press-Teukolsky ISCO
 * while keeping a subtle plunge safety margin at near-extremal spin.
 */
export function computeDiskInnerScene(spin: number): number {
  const a = clamp(spin, 0, 0.998);
  const rHorizonScene = computeEventHorizonRg(a) * RG_TO_SCENE;
  const rIscoScene = computeKerrMetrics(a, 100).rIscoProRg * RG_TO_SCENE;
  return Math.max(rIscoScene, rHorizonScene * 1.42);
}

/**
 * Evaluates null geodesic acceleration in scene units (r_s = 1.0, r_g = 0.5):
 *   d^2x / dlambda^2 = -1.5 * r_eff * |x x v|^2 / r^5 * x + Kerr spin-orbit & Lense-Thirring twist.
 * Synchronized identically with the GLSL raymarcher.
 */
export function computeGeodesicAccel(
  px: number,
  py: number,
  pz: number,
  vx: number,
  vy: number,
  vz: number,
  spin: number,
  lensingStrength: number
): [number, number, number] {
  const r2 = px * px + py * py + pz * pz;
  const r = Math.sqrt(r2);
  if (r < 0.05) return [0, 0, 0];

  // Angular momentum vector h = pos x dir
  const hx = py * vz - pz * vy;
  const hy = pz * vx - px * vz;
  const hz = px * vy - py * vx;
  const h2 = hx * hx + hy * hy + hz * hz;

  // Physical photon axial angular momentum L_y^phys = -hy (backward march reversal)
  const sPro = clamp(-hy / Math.max(r, 0.001), -1, 1);

  // Asymmetric Kerr photon-sphere potential shift: prograde contracts (~2.3 r_g), retrograde expands (~7.0 r_g)
  const a = clamp(spin, 0, 0.998);
  const kerrFactor =
    sPro >= 0 ? 1.0 - 0.52 * a * sPro : 1.0 + 0.36 * a * (-sPro);

  const r5 = r2 * r2 * r;
  const radialScale = (-1.5 * SCHWARZSCHILD_SCENE * lensingStrength * kerrFactor * h2) / Math.max(r5, 1e-4);

  let ax = px * radialScale;
  let ay = py * radialScale;
  let az = pz * radialScale;

  // Lense-Thirring frame-dragging twist inside strong field (around +Y axis)
  if (a > 0.001) {
    const rXZ = Math.hypot(px, pz);
    if (rXZ > 0.01) {
      // Backward ray experiences opposite azimuthal twist (-phi_pro) where phi_pro = (z, 0, -x)/rXZ
      const dragMag = (0.42 * a * lensingStrength) / Math.max(r2 * r, 0.16);
      ax -= (pz / rXZ) * dragMag;
      az += (px / rXZ) * dragMag;
    }
  }

  return [ax, ay, az];
}

export interface TraceOptions {
  spin: number;
  lensingStrength: number;
  maxSteps?: number;
  escapeRadiusScene?: number;
  stepScale?: number;
  diskOuterScene?: number;
}

function normalizeVec3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/**
 * Integrates a 3D null geodesic trajectory using 4th-order Runge-Kutta (RK4)
 * in black-hole local coordinates (r_g = 0.5, r_s = 1.0).
 */
export function traceNullGeodesic(
  origin: [number, number, number],
  direction: [number, number, number],
  options: TraceOptions
): GeodesicTraceResult {
  const {
    spin,
    lensingStrength,
    maxSteps = 180,
    escapeRadiusScene = 22.0,
    stepScale = 0.14,
    diskOuterScene = 6.8,
  } = options;

  const a = clamp(spin, 0, 0.998);
  const rHorizon = computeEventHorizonRg(a) * RG_TO_SCENE;
  const rDiskInner = computeDiskInnerScene(a);

  let [vx, vy, vz] = normalizeVec3(direction[0], direction[1], direction[2]);
  const initVx = vx;
  const initVy = vy;
  const initVz = vz;

  let px = origin[0];
  let py = origin[1];
  let pz = origin[2];

  // If origin starts outside escapeRadiusScene, jump analytically onto sphere boundary
  const startR = Math.hypot(px, py, pz);
  if (startR > escapeRadiusScene) {
    const bDot = px * vx + py * vy + pz * vz;
    const cVal = startR * startR - escapeRadiusScene * escapeRadiusScene;
    const disc = bDot * bDot - cVal;
    if (disc > 0) {
      const tEnter = Math.max(0, -bDot - Math.sqrt(disc));
      px += vx * tEnter;
      py += vy * tEnter;
      pz += vz * tEnter;
    }
  }

  const points: Array<[number, number, number]> = [[px, py, pz]];
  let minRadiusScene = Math.hypot(px, py, pz);
  let captured = false;
  let diskCrossings = 0;
  let accumAngle = 0;

  for (let i = 0; i < maxSteps; i += 1) {
    const r = Math.hypot(px, py, pz);
    if (r < minRadiusScene) minRadiusScene = r;

    if (r <= rHorizon * 1.02) {
      captured = true;
      break;
    }

    const dotOut = px * vx + py * vy + pz * vz;
    if (i > 4 && r > escapeRadiusScene && dotOut > 0) {
      break;
    }

    const dt = clamp((r - rHorizon * 0.88) * stepScale, 0.022, 0.44);

    // 4th-order Runge-Kutta (RK4) Integration
    const k1v = computeGeodesicAccel(px, py, pz, vx, vy, vz, a, lensingStrength);

    const p2x = px + vx * (0.5 * dt);
    const p2y = py + vy * (0.5 * dt);
    const p2z = pz + vz * (0.5 * dt);
    const [v2x, v2y, v2z] = normalizeVec3(
      vx + k1v[0] * (0.5 * dt),
      vy + k1v[1] * (0.5 * dt),
      vz + k1v[2] * (0.5 * dt)
    );
    const k2v = computeGeodesicAccel(p2x, p2y, p2z, v2x, v2y, v2z, a, lensingStrength);

    const p3x = px + v2x * (0.5 * dt);
    const p3y = py + v2y * (0.5 * dt);
    const p3z = pz + v2z * (0.5 * dt);
    const [v3x, v3y, v3z] = normalizeVec3(
      vx + k2v[0] * (0.5 * dt),
      vy + k2v[1] * (0.5 * dt),
      vz + k2v[2] * (0.5 * dt)
    );
    const k3v = computeGeodesicAccel(p3x, p3y, p3z, v3x, v3y, v3z, a, lensingStrength);

    const p4x = px + v3x * dt;
    const p4y = py + v3y * dt;
    const p4z = pz + v3z * dt;
    const [v4x, v4y, v4z] = normalizeVec3(
      vx + k3v[0] * dt,
      vy + k3v[1] * dt,
      vz + k3v[2] * dt
    );
    const k4v = computeGeodesicAccel(p4x, p4y, p4z, v4x, v4y, v4z, a, lensingStrength);

    const nextX = px + (dt / 6) * (vx + 2 * v2x + 2 * v3x + v4x);
    const nextY = py + (dt / 6) * (vy + 2 * v2y + 2 * v3y + v4y);
    const nextZ = pz + (dt / 6) * (vz + 2 * v2z + 2 * v3z + v4z);

    const [nvx, nvy, nvz] = normalizeVec3(
      vx + (dt / 6) * (k1v[0] + 2 * k2v[0] + 2 * k3v[0] + k4v[0]),
      vy + (dt / 6) * (k1v[1] + 2 * k2v[1] + 2 * k3v[1] + k4v[1]),
      vz + (dt / 6) * (k1v[2] + 2 * k2v[2] + 2 * k3v[2] + k4v[2])
    );

    // Track cumulative azimuthal turn around center for multi-orbit detection
    const crossStep = Math.hypot(
      vy * nvz - vz * nvy,
      vz * nvx - vx * nvz,
      vx * nvy - vy * nvx
    );
    accumAngle += Math.asin(clamp(crossStep, -1, 1));

    // Analytic equatorial disk plane crossing check (y = 0)
    if ((py <= 0 && nextY > 0) || (py >= 0 && nextY < 0)) {
      const tHit = clamp(-py / (nextY - py || 1e-6), 0, 1);
      const hx = px + (nextX - px) * tHit;
      const hz = pz + (nextZ - pz) * tHit;
      const rXZ = Math.hypot(hx, hz);
      if (rXZ >= rDiskInner && rXZ <= diskOuterScene) {
        diskCrossings += 1;
      }
    }

    px = nextX;
    py = nextY;
    pz = nextZ;
    vx = nvx;
    vy = nvy;
    vz = nvz;

    points.push([px, py, pz]);
  }

  const dotFinal = clamp(initVx * vx + initVy * vy + initVz * vz, -1, 1);
  const directAngle = Math.acos(dotFinal);
  const deflectionRad = Math.max(directAngle, accumAngle);

  return {
    points,
    captured,
    minRadiusScene,
    minRadiusRg: minRadiusScene * SCENE_TO_RG,
    deflectionRad,
    deflectionDeg: (deflectionRad * 180) / Math.PI,
    orbitTurns: accumAngle / (Math.PI * 2),
    diskCrossings,
  };
}

/**
 * Computes live physics telemetry under the cursor reticle for interactive inspection.
 */
export function computeCursorPhysics(
  camPos: [number, number, number],
  rayDir: [number, number, number],
  spin: number,
  accretionRate: number,
  lensingStrength: number,
  diskTempScale: number
): CursorPhysicsReadout {
  const dLen = Math.hypot(rayDir[0], rayDir[1], rayDir[2]) || 1;
  const dx = rayDir[0] / dLen;
  const dy = rayDir[1] / dLen;
  const dz = rayDir[2] / dLen;

  // Impact parameter b = |camPos x rayDir|
  const cx = camPos[1] * dz - camPos[2] * dy;
  const cy = camPos[2] * dx - camPos[0] * dz;
  const cz = camPos[0] * dy - camPos[1] * dx;
  const impactParamScene = Math.hypot(cx, cy, cz);
  const impactParamRg = impactParamScene * SCENE_TO_RG;

  const diskOuterScene = 4.3 + (6.8 - 4.3) * clamp(accretionRate / 1.4, 0, 1);
  const rDiskInner = computeDiskInnerScene(spin);

  // Fast RK4 geodesic trace for cursor physics
  const trace = traceNullGeodesic(camPos, [dx, dy, dz], {
    spin,
    lensingStrength,
    maxSteps: 110,
    escapeRadiusScene: 20.0,
    stepScale: 0.17,
    diskOuterScene,
  });

  const metrics = computeKerrMetrics(spin, 100);
  const nearPhoton =
    !trace.captured &&
    (trace.orbitTurns >= 0.42 ||
      trace.minRadiusRg < metrics.rPhotonProRg * 1.32 ||
      trace.deflectionDeg > 130);

  const fate: PhotonFate = trace.captured
    ? 'captured'
    : nearPhoton
      ? 'photon-ring'
      : 'deflected';

  // Approximate first equatorial disk crossing Doppler g-factor if it crossed the disk
  let dopplerG: number | null = null;
  let diskTempK: number | null = null;

  if (trace.points.length > 1) {
    for (let i = 0; i < trace.points.length - 1; i += 1) {
      const p0 = trace.points[i];
      const p1 = trace.points[i + 1];
      if ((p0[1] <= 0 && p1[1] > 0) || (p0[1] >= 0 && p1[1] < 0)) {
        const tHit = clamp(-p0[1] / (p1[1] - p0[1] || 1e-6), 0, 1);
        const hx = p0[0] + (p1[0] - p0[0]) * tHit;
        const hz = p0[2] + (p1[2] - p0[2]) * tHit;
        const rXZ = Math.hypot(hx, hz);
        if (rXZ >= rDiskInner && rXZ <= diskOuterScene) {
          const segX = p1[0] - p0[0];
          const segY = p1[1] - p0[1];
          const segZ = p1[2] - p0[2];
          const segLen = Math.hypot(segX, segY, segZ) || 1;
          const rvx = segX / segLen;
          const rvz = segZ / segLen;

          // Prograde orbital tangent (z, 0, -x) / rXZ
          const orbX = hz / Math.max(rXZ, 0.001);
          const orbZ = -hx / Math.max(rXZ, 0.001);
          const cosTheta = -(orbX * rvx + orbZ * rvz);

          const rRg = rXZ * SCENE_TO_RG;
          const beta = clamp(Math.sqrt(0.48 / Math.max(rXZ + 0.2, 0.45)) * (1 + 0.18 * spin), 0.06, 0.74);
          const gamma = 1 / Math.sqrt(Math.max(0.14, 1 - beta * beta));
          const doppler = 1 / Math.max(0.25, gamma * (1 - beta * cosTheta));
          const gravRedshift = computeTimeDilation(rRg, spin);

          dopplerG = doppler * gravRedshift;
          const radialT = clamp((rXZ - rDiskInner) / Math.max(0.4, diskOuterScene - rDiskInner), 0, 1);
          const emitTemp = 10600 + (2250 - 10600) * Math.pow(radialT, 0.62);
          diskTempK = clamp(emitTemp * Math.pow(dopplerG, 0.88) * diskTempScale, 1900, 40000);
          break;
        }
      }
    }
  }

  return {
    impactParamRg,
    closestApproachRg: trace.minRadiusRg,
    fate,
    deflectionDeg: trace.deflectionDeg,
    timeDilation: computeTimeDilation(trace.minRadiusRg, spin),
    dopplerG,
    diskTempK,
  };
}
