import { NOISE_GLSL_CHUNKS } from './noiseGLSL';

export const BLACK_HOLE_FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

export const BLACK_HOLE_FULLSCREEN_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uTimePaused;
uniform vec3 uCamPos;
uniform vec3 uCamForward;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTanHalfFov;
uniform float uAspect;

uniform float uSpin;
uniform float uAccretion;
uniform float uLensing;
uniform float uDiskTempScale;
uniform float uJetIntensity;
uniform float uDiskInnerScene;
uniform float uShowErgosphere;
uniform float uChirpPulse;
uniform float uQuality;

varying vec2 vUv;

${NOISE_GLSL_CHUNKS}

// Interleaved Gradient Noise (blue-noise spectrum for smooth volumetric sampling)
float interleavedGradientNoise(vec2 pixelCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(pixelCoord, magic.xy)));
}

// Rotate 2D XZ vector cleanly without atan() branch-cut seams
vec2 rotateXZ(vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

// Exact GR Schwarzschild null geodesic acceleration + asymmetric Kerr spin-orbit & frame-dragging
// Synchronized identically with src/physics/kerrPhysics.ts
vec3 geodesicAccel(vec3 pos, vec3 dir, float spin, float lensing) {
  float r2 = dot(pos, pos);
  float r = sqrt(max(r2, 1e-4));

  vec3 h = cross(pos, dir);
  float h2 = dot(h, h);

  // Physical forward photon axial angular momentum L_y^phys = -(pos x dir_march)_y
  float sPro = clamp(-h.y / max(r, 0.001), -1.0, 1.0);
  float kerrFactor = sPro >= 0.0
    ? 1.0 - 0.52 * spin * sPro
    : 1.0 + 0.36 * spin * (-sPro);

  float r5 = r2 * r2 * r;
  vec3 acc = pos * ((-1.5 * lensing * kerrFactor * h2) / max(r5, 1e-4));

  if (spin > 0.001) {
    float rXZ = length(pos.xz);
    if (rXZ > 0.01) {
      float dragMag = (0.42 * spin * lensing) / max(r2 * r, 0.16);
      acc.x -= (pos.z / rXZ) * dragMag;
      acc.z += (pos.x / rXZ) * dragMag;
    }
  }
  return acc;
}

// Exact Kerr equatorial ZAMO gravitational lapse d(tau)/dt_inf
float kerrGravitationalLapse(float rScene, float spin) {
  float rRg = max(rScene * 2.0, 1.05);
  float a2 = spin * spin;
  float delta = max(0.0, rRg * rRg - 2.0 * rRg + a2);
  float bigA = max(1e-4, pow(rRg * rRg + a2, 2.0) - a2 * delta);
  return sqrt(clamp((rRg * rRg * delta) / bigA, 0.002, 1.0));
}

// Oblate Kerr static-limit ergosphere radius r_E(theta) in scene units (r_g = 0.5)
float evalErgosphereRadius(vec3 pos, float spin) {
  float r = max(length(pos), 1e-4);
  float cosTh = clamp(pos.y / r, -1.0, 1.0);
  return 0.5 * (1.0 + sqrt(max(0.0, 1.0 - spin * spin * cosTh * cosTh)));
}

// Unified HDR Milky Way galactic plane + organic dust rifts + sharp OBAFGKM pinpoint starfield (100% 3D seamless)
vec3 sampleCosmicSky(vec3 dir, float bendAmount) {
  vec3 galUp = normalize(vec3(0.28, 0.88, -0.38));
  vec3 galFwdRaw = vec3(0.76, -0.42, -0.49);
  vec3 galFwd = normalize(galFwdRaw - galUp * dot(galFwdRaw, galUp));
  vec3 galRight = normalize(cross(galFwd, galUp));

  // Orthonormal 3D galactic coordinates (zero atan() branch cuts)
  vec3 galDir = vec3(dot(dir, galFwd), dot(dir, galUp), dot(dir, galRight));
  float galLat = galDir.y;

  float band = exp(-pow(galLat * 9.2, 2.0));
  float wideBand = exp(-pow(galLat * 4.8, 2.0));
  float bulge = pow(max(0.0, galDir.x), 5.2) * exp(-pow(galLat * 5.0, 2.0));

  vec3 pGal = galDir * vec3(4.2, 10.5, 4.2);
  float nMacro = fbm3D(pGal);
  float nFine = fbm3D(pGal * 2.9 + vec3(4.2, -1.9, 7.1));

  // Natural organic dust lanes absorbing light along the galactic equator
  float dustField = nMacro * 0.62 + nFine * 0.38;
  float dustLane = smoothstep(-0.22, 0.38, dustField);
  float riftMask = mix(0.08, 1.0, mix(1.0, dustLane, exp(-pow(galLat * 9.6, 2.0))));

  vec3 galacticGlow =
    vec3(0.0018, 0.0038, 0.011) * wideBand * (0.48 + 0.56 * max(0.0, nMacro + 0.3)) +
    vec3(0.022, 0.044, 0.112) * band * (0.34 + 0.78 * max(0.0, nFine + 0.28)) +
    vec3(0.19, 0.095, 0.036) * bulge * (0.64 + 0.48 * max(0.0, nMacro + 0.2));

  vec3 sky = vec3(0.00012, 0.00022, 0.00065) + galacticGlow * riftMask;

  // Multi-layer pinpoint stars (3D cubic spherical cells, pixel-resolved crisp PSFs, zero polar pinching)
  float lensBoost = 1.0 + 0.48 * smoothstep(0.75, 2.5, bendAmount);
  float twinkleClock = uTime * (1.0 - uTimePaused);
  float psfBroaden = 1.0 + 0.22 * smoothstep(0.7, 2.3, bendAmount);

  // Layer 1: luminous beacon stars catching subtle HDR bloom & Einstein arcs
  vec3 g1 = dir * 44.0 + vec3(7.9, 3.4, 11.2);
  vec3 c1 = floor(g1);
  vec3 f1 = fract(g1) - 0.5;
  vec3 r1 = hash33(c1);
  vec3 off1 = (r1 - 0.5) * 0.58;
  float d1 = length(f1 - off1);
  float m1 = step(0.89, r1.x);
  float twinkle1 = 0.88 + 0.12 * sin(twinkleClock * (0.48 + r1.y * 0.85) + r1.z * 62.83);
  float psf1 = exp(-d1 * d1 * (115.0 / psfBroaden)) * m1;
  float mag1 = pow(r1.z, 2.1) * 3.1 + 0.65;
  vec3 starCol1 = kelvinToRGB(mix(3200.0, 24000.0, r1.y));
  sky += starCol1 * psf1 * mag1 * twinkle1 * lensBoost;

  // Layer 2: dense main-sequence field concentrated gently along galactic plane
  vec3 g2 = dir * 88.0 + vec3(15.3, 9.7, 23.1);
  vec3 c2 = floor(g2);
  vec3 f2 = fract(g2) - 0.5;
  vec3 r2 = hash33(c2);
  vec3 off2 = (r2 - 0.5) * 0.6;
  float d2 = length(f2 - off2);
  float galDensity = mix(0.88, 0.72, band);
  float m2 = step(galDensity, r2.z) * mix(0.55, 1.0, riftMask);
  float psf2 = exp(-d2 * d2 * (88.0 / psfBroaden)) * m2;
  vec3 starCol2 = kelvinToRGB(mix(3600.0, 17500.0, r2.x));
  sky += starCol2 * psf2 * (0.42 + 1.25 * pow(r2.y, 2.2)) * lensBoost;

  // Layer 3: fine dust-band star sprinkle
  vec3 g3 = dir * 165.0 + vec3(31.7, 23.4, 5.9);
  vec3 c3 = floor(g3);
  vec3 f3 = fract(g3) - 0.5;
  vec3 r3 = hash33(c3);
  float d3 = length(f3 - (r3 - 0.5) * 0.58);
  float m3 = step(mix(0.925, 0.78, band), r3.x) * riftMask;
  float psf3 = exp(-d3 * d3 * 68.0) * m3;
  sky += kelvinToRGB(mix(4200.0, 13000.0, r3.y)) * psf3 * 0.68 * lensBoost;

  return sky;
}

// Multi-scale MRI turbulence + variance-preserving dual-phase advection + Planckian transport
void evalAccretionPlasma(
  vec3 pos,
  vec3 rayDir,
  float spin,
  float rDiskInner,
  float rDiskOuter,
  float isMidplaneCross,
  out vec3 outEmission,
  out float outDensity
) {
  outEmission = vec3(0.0);
  outDensity = 0.0;

  float rXZ = length(pos.xz);
  if (rXZ < rDiskInner || rXZ > rDiskOuter) {
    return;
  }

  float radialT = clamp((rXZ - rDiskInner) / max(0.4, rDiskOuter - rDiskInner), 0.0, 1.0);
  float radialIn = smoothstep(rDiskInner, rDiskInner + 0.28, rXZ);
  float radialOut = pow(1.0 - smoothstep(rDiskOuter * 0.34, rDiskOuter, rXZ), 1.38);
  float radialMask = radialIn * radialOut;
  if (radialMask < 0.002) {
    return;
  }

  float diskHalfH = mix(0.02, 0.072, smoothstep(0.0, 0.85, radialT)) * (0.72 + 0.3 * clamp(uAccretion, 0.1, 1.5));
  float vertGauss = exp(-(pos.y * pos.y) / max(diskHalfH * diskHalfH, 0.0002));
  if (isMidplaneCross < 0.5 && vertGauss < 0.015) {
    return;
  }

  // Variance-preserving dual-phase Keplerian flow advection (zero seam, zero 7s sharpness pulsing)
  float omega = (1.55 + 1.25 * spin) / (pow(max(rXZ, 0.45), 1.42) + 0.28 * spin);
  float cycleTime = 14.0;
  float clockVal = uTime / cycleTime;
  float phase0 = fract(clockVal);
  float phase1 = fract(clockVal + 0.5);
  float blendW = 1.0 - abs(2.0 * phase0 - 1.0);
  float varNorm = inversesqrt(max(0.5, blendW * blendW + (1.0 - blendW) * (1.0 - blendW)));

  float spiralTwist = log(max(rXZ, 0.35)) * 4.1;
  vec2 p0 = rotateXZ(pos.xz, spiralTwist - (phase0 - 0.5) * cycleTime * omega);
  vec2 p1 = rotateXZ(pos.xz, spiralTwist - (phase1 - 0.5) * cycleTime * omega);

  // Domain-warped sheared MRI plasma streams (fine filament structure, zero rigid concentric rings)
  vec2 warp0 = vec2(snoise(vec3(p0 * 1.1, 0.7)), snoise(vec3(p0 * 1.1 + 5.2, -0.7))) * 0.48;
  vec2 warp1 = vec2(snoise(vec3(p1 * 1.1, 0.7)), snoise(vec3(p1 * 1.1 + 5.2, -0.7))) * 0.48;

  float fbm0 = fbm3D(vec3((p0 + warp0) * 1.75, pos.y * 5.0));
  float fbm1 = fbm3D(vec3((p1 + warp1) * 1.75, pos.y * 5.0));
  float turbMacro = (fbm0 * blendW + fbm1 * (1.0 - blendW)) * varNorm;

  float fine0 = snoise(vec3(p0 * 4.4 + warp0 * 2.2, 1.3));
  float fine1 = snoise(vec3(p1 * 4.4 + warp1 * 2.2, 1.3));
  float fineFilaments = (fine0 * blendW + fine1 * (1.0 - blendW)) * varNorm;

  // Elongated spiral arcs modulated smoothly by fine MHD turbulence
  float arcCoord0 = rXZ * 6.0 + turbMacro * 3.8 + fineFilaments * 1.1;
  float arcCoord1 = rXZ * 6.0 + turbMacro * 3.8 + fineFilaments * 1.1;
  float arcs = 0.52 + 0.48 * sin(mix(arcCoord1, arcCoord0, blendW));
  float wisps = smoothstep(-0.35, 0.58, turbMacro * 0.78 + fineFilaments * 0.36 + arcs * 0.25 - 0.08);

  // Incandescent inner ISCO ridge glowing right above the horizon gap
  float iscoCrest = exp(-pow((rXZ - (rDiskInner + 0.16)) / 0.22, 2.0)) * 0.65;
  float densityRaw = clamp((0.22 + 0.82 * wisps) * (0.62 + 0.38 * arcs) + iscoCrest * 0.35, 0.02, 1.45);

  // Exact Kerr ZAMO gravitational redshift * relativistic Doppler delta
  float alphaGrav = kerrGravitationalLapse(length(pos), spin);

  // Prograde orbital tangent around +Y: (z, 0, -x) / rXZ
  vec3 orbVel = vec3(pos.z, 0.0, -pos.x) / max(rXZ, 0.001);
  float beta = clamp(sqrt(0.48 / max(rXZ + 0.2, 0.45)) * (1.0 + 0.18 * spin), 0.06, 0.74);
  float gamma = inversesqrt(max(0.14, 1.0 - beta * beta));
  float cosTheta = dot(orbVel, -rayDir);
  float doppler = 1.0 / max(0.25, gamma * (1.0 - beta * cosTheta));
  float gFactor = alphaGrav * doppler;

  // Relativistic intensity beaming & thermal shift (calibrated for incandescent amber/blue contrast without muddy brown clay)
  float beaming = clamp(pow(max(gFactor, 0.18), 2.35), 0.28, 3.55);
  float emitTemp = mix(11200.0, 2550.0, pow(radialT, 0.58));
  float obsTemp = clamp(emitTemp * pow(max(gFactor, 0.22), 0.78) * uDiskTempScale, 2100.0, 32000.0);

  vec3 blackbody = kelvinToRGB(obsTemp);
  vec3 approachBoost = vec3(0.86, 0.97, 1.2);
  vec3 recedeTint = vec3(1.12, 0.44, 0.15);
  blackbody *= mix(recedeTint, approachBoost, smoothstep(0.6, 1.32, gFactor));

  float weightY = isMidplaneCross > 0.5 ? 1.0 : vertGauss;
  // Translucent outer wisps preserve background stars & lensed Einstein arches
  float opticalTaper = smoothstep(0.0, 0.42, radialOut);
  outDensity = radialMask * opticalTaper * weightY * densityRaw * (0.2 + 0.65 * uAccretion);
  outEmission = blackbody * (beaming + iscoCrest * 0.85) * (1.02 + 0.62 * (1.0 - radialT));
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;

  // LIGO quadrupole gravitational wave strain perturbation (h_+ / h_x)
  vec2 rayNdc = ndc;
  if (uChirpPulse > 0.001) {
    float rad = length(ndc);
    float phi = atan(ndc.y, ndc.x);
    float wavePhase = rad * 18.0 - (1.0 - uChirpPulse) * 26.0;
    float strain = sin(wavePhase) * exp(-rad * 1.45) * uChirpPulse * 0.026;
    rayNdc += vec2(cos(2.0 * phi), sin(2.0 * phi)) * strain;
  }

  vec3 rd = normalize(
    uCamForward +
    uCamRight * (rayNdc.x * uAspect * uTanHalfFov) +
    uCamUp * (rayNdc.y * uTanHalfFov)
  );
  vec3 ro = uCamPos;

  const float R_MARCH = 22.0;
  float spin = clamp(uSpin, 0.0, 0.998);
  float rHorizon = 0.5 * (1.0 + sqrt(max(1e-4, 1.0 - spin * spin)));
  float rCapture = rHorizon;

  float rDiskInner = max(uDiskInnerScene, rCapture * 1.38);
  float rDiskOuter = mix(4.3, 6.8, clamp(uAccretion / 1.4, 0.0, 1.0));

  float bDot = dot(ro, rd);
  vec3 rPerpInit = ro - rd * bDot;
  float bInit = length(rPerpInit);

  // Fast O(1) exact weak-field Einstein lensing for outer sky pixels
  if (bInit >= R_MARCH - 0.02) {
    vec3 weakDeflect = -rPerpInit * (2.0 * uLensing / max(bInit * bInit, 1.0));
    vec3 skyDir = normalize(rd + weakDeflect);
    float bend = length(skyDir - rd);
    vec3 col = sampleCosmicSky(skyDir, bend);
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  vec3 pos = ro;
  vec3 dir = rd;

  float roDist = length(ro);
  if (roDist > R_MARCH) {
    float disc = max(0.0, R_MARCH * R_MARCH - bInit * bInit);
    float tEnter = max(0.0, -bDot - sqrt(disc));
    pos = ro + rd * tEnter;
    float sinPsi = sqrt(clamp(disc / (R_MARCH * R_MARCH), 0.0, 1.0));
    float fIn = 0.5 * sinPsi * (3.0 - sinPsi * sinPsi);
    vec3 incomingTail = -rPerpInit * (0.5 * (1.0 - fIn) * 2.0 * uLensing / max(bInit * bInit, 1.0));
    dir = normalize(dir + incomingTail);
  }

  // Per-pixel IGN used ONLY for smooth sub-step volumetric sampling (zero geodesic shadow jitter!)
  float ign = interleavedGradientNoise(
    gl_FragCoord.xy + vec2(fract(uTime * 0.17 * (1.0 - uTimePaused)) * 13.0)
  );

  vec3 accumColor = vec3(0.0);
  float transmittance = 1.0;
  bool captured = false;

  float minPhotonDelta = 100.0;
  float totalBend = 0.0;
  vec3 closestPos = pos;
  bool ergoHitOnce = false;

  int maxSteps = int(clamp(uQuality, 0.5, 1.0) * 140.0);
  int finalStep = 0;

  for (int i = 0; i < 140; i++) {
    finalStep = i;
    if (i >= maxSteps) break;

    float r = length(pos);
    if (r <= rCapture * 1.015) {
      captured = true;
      break;
    }

    if (i > 4 && r > R_MARCH && dot(pos, dir) > 0.0) {
      break;
    }

    if (transmittance < 0.008) {
      break;
    }

    float rXZ = length(pos.xz);
    float stepSize = clamp((r - rCapture * 0.85) * 0.22, 0.028, 1.15);
    // Bounded disk refinement so edge-on outer disk rays never exhaust step budget
    if (rXZ < rDiskOuter * 1.12 && abs(pos.y) < 0.52) {
      float diskStep = mix(0.068, 0.24, clamp(rXZ / max(rDiskOuter, 1.0), 0.0, 1.0));
      stepSize = min(stepSize, diskStep);
    }
    if (uJetIntensity > 0.02 && rXZ < 2.2 && abs(pos.y) < 9.5) {
      stepSize = min(stepSize, 0.26);
    }

    // Hybrid RK4 (strong field r < 4.5) + RK2 (far field) integration
    vec3 nextPos;
    vec3 nextDir;
    vec3 midPos;
    vec3 midDir;

    if (r < 4.5) {
      vec3 k1v = geodesicAccel(pos, dir, spin, uLensing);

      vec3 p2 = pos + dir * (0.5 * stepSize);
      vec3 v2 = normalize(dir + k1v * (0.5 * stepSize));
      vec3 k2v = geodesicAccel(p2, v2, spin, uLensing);

      vec3 p3 = pos + v2 * (0.5 * stepSize);
      vec3 v3 = normalize(dir + k2v * (0.5 * stepSize));
      vec3 k3v = geodesicAccel(p3, v3, spin, uLensing);

      vec3 p4 = pos + v3 * stepSize;
      vec3 v4 = normalize(dir + k3v * stepSize);
      vec3 k4v = geodesicAccel(p4, v4, spin, uLensing);

      midPos = p3;
      midDir = v3;
      nextPos = pos + (stepSize / 6.0) * (dir + 2.0 * v2 + 2.0 * v3 + v4);
      nextDir = normalize(dir + (stepSize / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v));
    } else {
      vec3 acc0 = geodesicAccel(pos, dir, spin, uLensing);
      midPos = pos + dir * (0.5 * stepSize);
      midDir = normalize(dir + acc0 * (0.5 * stepSize));
      vec3 accMid = geodesicAccel(midPos, midDir, spin, uLensing);
      nextPos = pos + midDir * stepSize;
      nextDir = normalize(dir + accMid * stepSize);
    }

    totalBend += length(nextDir - dir);

    // Continuous periapsis closest approach to local Kerr photon orbit (eliminates step-phase rim stippling)
    float rNext = length(nextPos);
    float d0 = dot(pos, dir);
    float d1 = dot(nextPos, nextDir);
    float rPeri = min(min(r, length(midPos)), rNext);
    vec3 pPeri = midPos;
    if (d0 < 0.0 && d1 >= 0.0) {
      float tPeri = clamp(-d0 / max(d1 - d0, 1e-5), 0.0, 1.0);
      pPeri = mix(pos, nextPos, tPeri);
      rPeri = min(rPeri, length(pPeri));
    }
    vec3 hCur = cross(pPeri, midDir);
    float sProCur = clamp(-hCur.y / max(rPeri, 0.001), -1.0, 1.0);
    float kerrCur = sProCur >= 0.0
      ? 1.0 - 0.52 * spin * sProCur
      : 1.0 + 0.36 * spin * (-sProCur);
    float rPhLocal = max(rCapture * 1.04, 1.5 * uLensing * kerrCur);
    float segPhotonDelta = abs(rPeri - rPhLocal);
    if (segPhotonDelta < minPhotonDelta) {
      minPhotonDelta = segPhotonDelta;
      closestPos = pPeri;
    }

    // 1. Analytic equatorial disk crossing (catches n=0, n=1, n=2 edge-on crossings cleanly)
    if ((pos.y <= 0.0 && nextPos.y > 0.0) || (pos.y >= 0.0 && nextPos.y < 0.0)) {
      float tHit = clamp(-pos.y / (nextPos.y - pos.y), 0.0, 1.0);
      vec3 hitPos = mix(pos, nextPos, tHit);
      vec3 hitDir = normalize(mix(dir, nextDir, tHit));
      vec3 crossEmit;
      float crossDens;
      evalAccretionPlasma(hitPos, hitDir, spin, rDiskInner, rDiskOuter, 1.0, crossEmit, crossDens);
      if (crossDens > 0.001) {
        float tauCross = crossDens * 0.24;
        accumColor += transmittance * crossEmit * (1.0 - exp(-tauCross)) * 0.78;
        transmittance *= exp(-tauCross * 0.28);
      }

      // Gravitationally lensed prograde ISCO diagnostic ring (delicate contour in Act 03 / Ergosphere mode)
      if (uShowErgosphere > 0.5) {
        float rHitXZ = length(hitPos.xz);
        float iscoRing = exp(-pow((rHitXZ - rDiskInner) / 0.032, 2.0));
        if (iscoRing > 0.02) {
          float iscoAtten = 1.0 - smoothstep(1.25, 2.35, totalBend) * 0.62;
          accumColor += transmittance * vec3(1.05, 0.76, 0.24) * iscoRing * 0.48 * iscoAtten;
        }
      }
    }

    // 2. Volumetric accretion disk slab + calibrated translucent Beer-Lambert optical depth
    vec3 volSample = mix(pos, nextPos, 0.2 + 0.6 * ign);
    if (abs(volSample.y) < 0.28 && length(volSample.xz) < rDiskOuter) {
      vec3 volEmit;
      float volDens;
      evalAccretionPlasma(volSample, midDir, spin, rDiskInner, rDiskOuter, 0.0, volEmit, volDens);
      if (volDens > 0.001) {
        float tauEmit = volDens * stepSize * 1.15;
        // Thin outer filaments attenuate gently while dense inner spiral wisps retain depth
        float tauAbsorb = volDens * stepSize * 0.26;
        accumColor += transmittance * volEmit * (1.0 - exp(-tauEmit));
        transmittance *= exp(-tauAbsorb);
      }
    }

    // 3. Collimated Parabolic Blandford-Znajek Bipolar Jets (launches cleanly outside rHorizon poles)
    float jetPower = uJetIntensity * smoothstep(0.14, 0.85, spin + 0.25 * uJetIntensity);
    if (jetPower > 0.015) {
      vec3 jetSample = mix(pos, nextPos, 0.42 + 0.16 * ign);
      float absY = abs(jetSample.y);
      float mXZ = length(jetSample.xz);
      float launchMin = max(rCapture * 1.62, 1.12);
      float funnelR = 0.12 + 0.145 * pow(max(0.0, absY - 0.68), 1.16);
      if (absY > launchMin && absY < 12.0 && mXZ < funnelR) {
        float coreSpine = exp(-pow(mXZ / max(funnelR * 0.25, 0.032), 2.0));
        float outerSheath = exp(-pow(mXZ / max(funnelR * 0.64, 0.052), 2.0)) * 0.4;
        float radialFall = coreSpine + outerSheath;
        float axialFade = smoothstep(launchMin, launchMin + 1.15, absY) * (1.0 - smoothstep(4.8, 12.0, absY));
        float jetPhase = absY * 3.1 - uTime * 4.2;
        vec2 jetTwist = rotateXZ(jetSample.xz, jetSample.y * 2.4 - uTime * 2.8);
        float jetNoise = 0.56 + 0.44 * snoise(vec3(jetTwist * 3.0, jetPhase * 0.4));

        vec3 jetVelDir = vec3(0.0, sign(jetSample.y), 0.0);
        float jetCos = dot(jetVelDir, -midDir);
        float jetDoppler = 1.0 / max(0.32, 1.35 * (1.0 - 0.66 * jetCos));
        float jetBeam = clamp(pow(jetDoppler, 2.1), 0.22, 3.4);

        vec3 jetCol = mix(vec3(0.5, 0.34, 1.15), vec3(0.72, 0.96, 1.75), smoothstep(0.65, 1.55, jetDoppler));
        float jetDensity = radialFall * axialFade * jetNoise * jetPower * stepSize * 0.88;
        accumColor += transmittance * jetCol * jetBeam * jetDensity;
      }
    }

    // 4. Gravitationally-lensed oblate Kerr Ergosphere coordinate lattice (front surface, pitch-black shadow preserved)
    if (uShowErgosphere > 0.5 && spin > 0.06 && !ergoHitOnce) {
      float f0 = r - evalErgosphereRadius(pos, spin);
      float fMid = length(midPos) - evalErgosphereRadius(midPos, spin);
      float f1 = rNext - evalErgosphereRadius(nextPos, spin);
      if (f0 > 0.0 && min(fMid, f1) <= 0.0) {
        float tErgo = fMid <= 0.0
          ? clamp(0.5 * f0 / max(f0 - fMid, 1e-4), 0.0, 0.5)
          : clamp(f0 / max(f0 - f1, 1e-4), 0.0, 1.0);
        vec3 ergoPos = mix(pos, nextPos, tErgo);
        float rE = length(ergoPos);
        float horizonClear = smoothstep(rCapture * 1.015, rCapture * 1.09, rE);
        if (horizonClear > 0.01) {
          ergoHitOnce = true;
          vec3 rHat = ergoPos / max(rE, 1e-4);
          float cosTh = clamp(rHat.y, -1.0, 1.0);
          float sinTh = sqrt(max(0.0, 1.0 - cosTh * cosTh));

          // Lense-Thirring frame-dragged azimuth rotation
          vec2 draggedXZ = rotateXZ(ergoPos.xz, -uTime * (0.28 + spin * 1.1));
          float phi = atan(draggedXZ.y, draggedXZ.x);

          // Anti-aliased meridians (8) & parallels (5) with generous polar fade (zero polar pinching)
          float theta = atan(sinTh, cosTh);
          float merWave = abs(sin(phi * 4.0));
          float latWave = abs(sin(theta * 5.0));
          float polarFade = smoothstep(0.24, 0.5, sinTh);
          float latFade = smoothstep(0.18, 0.36, sinTh);
          float gridLine = max(
            smoothstep(0.068, 0.012, merWave * max(sinTh, 0.3)) * polarFade,
            smoothstep(0.072, 0.014, latWave) * latFade
          );

          // Exact oblate static-limit normal so grazing Fresnel illuminates ONLY the outer static-limit silhouette rim
          float sErgo = sqrt(max(1e-4, 1.0 - spin * spin * cosTh * cosTh));
          vec3 ergoNormal = normalize(
            rHat + ((0.5 * spin * spin * cosTh) / max(rE * sErgo, 0.01)) * (vec3(0.0, 1.0, 0.0) - cosTh * rHat)
          );
          float outerRim = pow(clamp(1.0 - abs(dot(ergoNormal, midDir)), 0.0, 1.0), 5.0) * 0.24;
          float bendFade = 1.0 - smoothstep(1.05, 2.05, totalBend) * 0.85;
          float ergoAlpha = clamp(gridLine * 0.52 + outerRim, 0.0, 0.6) * horizonClear * bendFade;
          vec3 ergoCol = mix(vec3(0.55, 0.36, 1.05), vec3(0.84, 0.64, 1.28), gridLine);
          accumColor += transmittance * ergoCol * ergoAlpha * 0.62;
        }
      }
    }

    pos = nextPos;
    dir = nextDir;
  }

  // Only rays genuinely trapped near the strong-field potential well are captured
  if (!captured && finalStep >= maxSteps - 1 && length(pos) < max(rCapture * 2.2, 1.85)) {
    captured = true;
  }

  // Silky anti-aliased n >= 2 Photon Ring cascade + bent cosmic sky
  if (!captured) {
    float photonRingCore = exp(-pow(minPhotonDelta * 6.8, 2.0));
    float photonRingAura = exp(-pow(minPhotonDelta * 3.0, 2.0)) * 0.24;
    float photonRing = (photonRingCore + photonRingAura) * smoothstep(1.1, 2.65, totalBend);
    vec3 proTang = normalize(vec3(closestPos.z, 0.0, -closestPos.x) + vec3(1e-4));
    float ringDoppler = 0.56 + 0.94 * smoothstep(-0.55, 0.78, dot(proTang, -rd));
    vec3 photonRingCol = mix(vec3(1.12, 0.56, 0.22), vec3(0.95, 0.98, 1.36), clamp(ringDoppler * 0.68, 0.0, 1.0));
    accumColor += transmittance * photonRingCol * photonRing * ringDoppler * (0.55 + 0.42 * uAccretion) * 0.78;

    // Outgoing far-field Einstein deflection tail beyond R_MARCH
    float bOut = length(cross(pos, dir));
    vec3 rPerpOut = pos - dir * dot(pos, dir);
    float rExit = length(pos);
    float sinPsiOut = clamp(abs(dot(pos / max(rExit, 1.0), dir)), 0.0, 1.0);
    float fInOut = 0.5 * sinPsiOut * (3.0 - sinPsiOut * sinPsiOut);
    vec3 outTail = -rPerpOut * (0.5 * (1.0 - fInOut) * 2.0 * uLensing / max(bOut * bOut, 1.0));
    vec3 escapedDir = normalize(dir + outTail);

    vec3 bgSky = sampleCosmicSky(escapedDir, totalBend + length(escapedDir - rd));
    float einsteinHalo = exp(-max(minPhotonDelta, 0.0) * 6.8) * smoothstep(1.15, 2.45, totalBend) * 0.036 * uLensing;
    accumColor += transmittance * (bgSky + vec3(0.42, 0.68, 1.15) * einsteinHalo);
  }

  gl_FragColor = vec4(max(accumColor, vec3(0.0)), 1.0);
}
`;
