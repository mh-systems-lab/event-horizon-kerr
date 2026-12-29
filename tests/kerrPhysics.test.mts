import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCursorPhysics,
  computeDiskInnerScene,
  computeErgosphereRadiusRg,
  computeEventHorizonRg,
  computeKerrMetrics,
  computeTimeDilation,
  traceNullGeodesic,
} from '../src/physics/kerrPhysics.ts';
import {
  resolveChapterFromProgress,
  sampleCameraSpline,
} from '../src/physics/cameraSpline.ts';
import { BLACK_HOLE_PRESETS } from '../src/data/blackHoleData.ts';

test('Schwarzschild limit (a* = 0) yields exact analytical GR horizons, lapse, and ISCO', () => {
  const m = computeKerrMetrics(0, 10);
  assert.ok(Math.abs(m.rPlusRg - 2.0) < 1e-6, `Expected r_+ = 2 r_g, got ${m.rPlusRg}`);
  assert.ok(Math.abs(m.rPhotonProRg - 3.0) < 1e-6, `Expected r_ph = 3 r_g, got ${m.rPhotonProRg}`);
  assert.ok(Math.abs(m.rIscoProRg - 6.0) < 1e-6, `Expected r_ISCO = 6 r_g, got ${m.rIscoProRg}`);
  assert.ok(
    Math.abs(m.bCritProRg - 3 * Math.sqrt(3)) < 1e-5,
    `Expected b_crit = 3*sqrt(3), got ${m.bCritProRg}`
  );
  assert.ok(Math.abs(m.schwarzschildRadiusKm - 29.5325) < 1e-3);

  // Exact ZAMO lapse reduces to sqrt(1 - 2/r) at a*=0
  const lapse4 = computeTimeDilation(4.0, 0);
  assert.ok(Math.abs(lapse4 - Math.sqrt(1 - 2.0 / 4.0)) < 1e-6);
});

test('Extremal Kerr (a* = 0.998) contracts prograde horizon, photon orbit & ISCO monotonically', () => {
  const m0 = computeKerrMetrics(0, 100);
  const mMid = computeKerrMetrics(0.7, 100);
  const mMax = computeKerrMetrics(0.998, 100);

  assert.ok(mMax.rPlusRg < mMid.rPlusRg && mMid.rPlusRg < m0.rPlusRg);
  assert.ok(mMax.rIscoProRg < 1.3 && mMax.rIscoProRg > 1.2, `Expected ISCO ~1.24, got ${mMax.rIscoProRg}`);
  assert.ok(mMax.rPhotonProRg < 1.15 && mMax.rPhotonProRg > 1.0, `Expected r_ph+ ~1.07, got ${mMax.rPhotonProRg}`);
  assert.ok(mMax.bCritProRg < m0.bCritProRg);
  assert.ok(mMax.bCritRetroRg > m0.bCritRetroRg);

  // Disk inner scene boundary tracks ISCO contraction smoothly
  assert.ok(computeDiskInnerScene(0.998) < computeDiskInnerScene(0.5));
  assert.ok(computeDiskInnerScene(0.5) < computeDiskInnerScene(0));
  assert.ok(Math.abs(computeDiskInnerScene(0) - 3.0) < 1e-5);
});

test('Ergosphere matches 2 r_g at equator and touches r_+ at poles', () => {
  const a = 0.92;
  const rEq = computeErgosphereRadiusRg(Math.PI / 2, a);
  const rPole = computeErgosphereRadiusRg(0, a);
  const rPlus = computeEventHorizonRg(a);

  assert.ok(Math.abs(rEq - 2.0) < 1e-6);
  assert.ok(Math.abs(rPole - rPlus) < 1e-6);
});

test('Exact Kerr ZAMO time dilation vanishes near r_+ and approaches 1 far away', () => {
  const lapseFar = computeTimeDilation(1000, 0.9);
  const lapseNear = computeTimeDilation(1.5, 0.9);
  const rPlus = computeEventHorizonRg(0.9);
  const lapseHoriz = computeTimeDilation(rPlus, 0.9);

  assert.ok(lapseFar > 0.998);
  assert.ok(lapseNear > lapseHoriz && lapseNear < 0.5);
  assert.ok(lapseHoriz < 0.1);
});

test('RK4 null geodesic matches weak-field Einstein deflection 2*r_s/b and captures inside b_crit', () => {
  // Weak field ray at b = 10 scene units (20 r_g): analytical deflection = 2 * 1.0 / 10 = 0.2 rad
  const weakRay = traceNullGeodesic([10, 0, 20], [0, 0, -1], {
    spin: 0,
    lensingStrength: 1.0,
    maxSteps: 260,
    escapeRadiusScene: 24,
  });
  assert.equal(weakRay.captured, false);
  const expectedWeakRad = 2.0 / 10.0;
  assert.ok(
    Math.abs(weakRay.deflectionRad - expectedWeakRad) < 0.035,
    `Weak deflection ${weakRay.deflectionRad.toFixed(4)} vs analytical ${expectedWeakRad.toFixed(4)}`
  );

  // Strong field captured ray at b = 1.5 scene units (3.0 r_g < b_crit = 5.196 r_g)
  const capturedRay = traceNullGeodesic([1.5, 0, 14], [0, 0, -1], {
    spin: 0,
    lensingStrength: 1.0,
    maxSteps: 220,
    escapeRadiusScene: 18,
  });
  assert.equal(capturedRay.captured, true);
  assert.ok(capturedRay.minRadiusRg <= 2.1);

  // Critical grazing ray just outside b_crit (~2.68 scene units = 5.36 r_g)
  const grazingRay = traceNullGeodesic([2.68, 0.12, 14], [0, 0, -1], {
    spin: 0,
    lensingStrength: 1.0,
    maxSteps: 280,
    escapeRadiusScene: 18,
  });
  assert.equal(grazingRay.captured, false);
  assert.ok(
    grazingRay.deflectionDeg > 140,
    `Expected strong photon deflection > 140 deg, got ${grazingRay.deflectionDeg}`
  );
});

test('Kerr D-shaped shadow asymmetry: prograde rays escape closer than retrograde rays', () => {
  // At b = -2.2 scene (left prograde side at x < 0, moving toward -Z from +Z) vs +2.8 scene (right retrograde)
  const progradeRay = traceNullGeodesic([-2.2, 0.08, 14], [0, 0, -1], {
    spin: 0.998,
    lensingStrength: 1.0,
    maxSteps: 260,
    escapeRadiusScene: 18,
  });
  const retrogradeRay = traceNullGeodesic([2.8, 0.08, 14], [0, 0, -1], {
    spin: 0.998,
    lensingStrength: 1.0,
    maxSteps: 260,
    escapeRadiusScene: 18,
  });

  assert.equal(progradeRay.captured, false, 'Expected prograde ray at b=4.4 r_g to escape');
  assert.equal(retrogradeRay.captured, true, 'Expected retrograde ray at b=5.6 r_g to be captured');
});

test('Cursor physics reticle detects captured center, Doppler asymmetry, and all 5 presets', () => {
  const centerReadout = computeCursorPhysics([0, 0.5, 10], [0, -0.05, -1], 0.9, 1.0, 1.0, 1.0);
  assert.equal(centerReadout.fate, 'captured');

  // Approaching left limb (-x) vs receding right limb (+x)
  const leftDiskReadout = computeCursorPhysics([0, 2.2, 10], [-0.26, -0.22, -0.94], 0.9, 1.0, 1.0, 1.0);
  const rightDiskReadout = computeCursorPhysics([0, 2.2, 10], [0.26, -0.22, -0.94], 0.9, 1.0, 1.0, 1.0);
  assert.equal(leftDiskReadout.fate, 'deflected');
  assert.ok(leftDiskReadout.impactParamRg > 4.0);
  assert.ok(leftDiskReadout.dopplerG !== null && rightDiskReadout.dopplerG !== null);
  assert.ok(
    leftDiskReadout.dopplerG > rightDiskReadout.dopplerG,
    `Expected approaching Doppler g (${leftDiskReadout.dopplerG}) > receding (${rightDiskReadout.dopplerG})`
  );

  for (const preset of BLACK_HOLE_PRESETS) {
    const m = computeKerrMetrics(preset.spin, preset.massSolar);
    const r = computeCursorPhysics(
      [0, 2.0, 12],
      [-0.28, -0.18, -0.94],
      preset.spin,
      preset.accretionRate,
      preset.lensingStrength,
      preset.diskTempScale
    );
    assert.ok(Number.isFinite(m.rIscoProRg) && Number.isFinite(r.deflectionDeg));
  }
});

test('Camera Catmull-Rom spline is smooth, finite, and covers all 6 chapters', () => {
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const pose = sampleCameraSpline(t);
    assert.ok(pose.position.every(Number.isFinite));
    assert.ok(pose.lookAt.every(Number.isFinite));
    assert.ok(pose.fov >= 30 && pose.fov <= 62);
  }
  assert.equal(resolveChapterFromProgress(0.05).activeChapter, 0);
  assert.equal(resolveChapterFromProgress(0.25).activeChapter, 1);
  assert.equal(resolveChapterFromProgress(0.45).activeChapter, 2);
  assert.equal(resolveChapterFromProgress(0.65).activeChapter, 3);
  assert.equal(resolveChapterFromProgress(0.82).activeChapter, 4);
  assert.equal(resolveChapterFromProgress(0.95).activeChapter, 5);
});
