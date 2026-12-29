'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  computeEventHorizonRg,
  RG_TO_SCENE,
  traceNullGeodesic,
} from '@/physics/kerrPhysics';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';

interface GeodesicCurveEntry {
  curve: THREE.CatmullRomCurve3;
  line: THREE.Line;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  color: THREE.Color;
  speed: number;
  phase: number;
  captured: boolean;
}

const GEODESIC_LINE_VERTEX = /* glsl */ `
attribute float aProgress;

varying float vProgress;
varying vec2 vNdc;

void main() {
  vProgress = aProgress;
  vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vNdc = clipPos.xy / max(abs(clipPos.w), 0.001);
  gl_Position = clipPos;
}
`;

const GEODESIC_LINE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform float uSpeed;
uniform float uPhase;
uniform float uCaptured;

varying float vProgress;
varying vec2 vNdc;

void main() {
  float entryFade = smoothstep(0.04, 0.34, vProgress) * smoothstep(-0.97, -0.72, vNdc.x);
  float exitFade = uCaptured > 0.5
    ? (1.0 - smoothstep(0.64, 0.98, vProgress))
    : (1.0 - smoothstep(0.72, 0.98, vProgress));
  float edgeFade = (1.0 - smoothstep(0.76, 0.98, abs(vNdc.y))) * (1.0 - smoothstep(0.84, 0.99, vNdc.x));
  float endEnvelope = entryFade * exitFade * edgeFade;

  // Feathered lower-left editorial safe-zone so geodesics never cross ACTO 01 copy or CTA
  float clearX = 1.0 - smoothstep(-0.24, 0.04, vNdc.x);
  float clearY = 1.0 - smoothstep(0.08, 0.36, vNdc.y);
  float editorialClear = 1.0 - 0.97 * (clearX * clearY);

  // Subtle luminous wake trailing the live photon packet along each geodesic
  float headU = fract(uTime * uSpeed + uPhase);
  float behind = mod(headU - vProgress + 1.0, 1.0);
  float wake = exp(-behind * 9.0) * 0.62;

  float alpha = uOpacity * endEnvelope * editorialClear * (0.68 + wake);
  vec3 col = uColor * (1.0 + wake * 0.52);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

const AXIS_LINE_VERTEX = /* glsl */ `
attribute float aAlpha;

varying float vAlpha;

void main() {
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const AXIS_LINE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;

varying float vAlpha;

void main() {
  gl_FragColor = vec4(uColor, clamp(vAlpha * uOpacity, 0.0, 1.0));
}
`;

const PHOTON_PACKET_VERTEX = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aProgress;
attribute float aCaptured;

uniform float uPixelRatio;

varying vec3 vColor;
varying float vVisibility;

void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec4 clipPos = projectionMatrix * mv;
  vec2 ndc = clipPos.xy / max(abs(clipPos.w), 0.001);

  float entryFade = smoothstep(0.06, 0.34, aProgress) * smoothstep(-0.97, -0.72, ndc.x);
  float exitFade = aCaptured > 0.5
    ? (1.0 - smoothstep(0.64, 0.98, aProgress))
    : (1.0 - smoothstep(0.72, 0.98, aProgress));
  float edgeFade = (1.0 - smoothstep(0.76, 0.98, abs(ndc.y))) * (1.0 - smoothstep(0.84, 0.99, ndc.x));
  float clearX = 1.0 - smoothstep(-0.24, 0.04, ndc.x);
  float clearY = 1.0 - smoothstep(0.08, 0.36, ndc.y);
  float editorialClear = 1.0 - 0.97 * (clearX * clearY);

  vVisibility = entryFade * exitFade * edgeFade * editorialClear;

  float dist = max(-mv.z, 1.0);
  gl_PointSize = clamp((aSize * uPixelRatio * 74.0) / dist, 4.0, 18.0);
  gl_Position = clipPos;
}
`;

const PHOTON_PACKET_FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vVisibility;

void main() {
  if (vVisibility < 0.01) discard;
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d2 = dot(uv, uv);
  if (d2 > 0.25) discard;
  float glow = exp(-d2 * 22.0) * vVisibility;
  gl_FragColor = vec4(vColor * (1.2 + glow * 1.45), glow);
}
`;

export function BlackHoleDiagnostics3D() {
  const spin = useBlackHoleStore((s) => s.spin);
  const lensingStrength = useBlackHoleStore((s) => s.lensingStrength);
  const showGeodesics = useBlackHoleStore((s) => s.showGeodesics);
  const showErgosphere = useBlackHoleStore((s) => s.showErgosphere);
  const activeChapter = useBlackHoleStore((s) => s.activeChapter);
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);

  const spinAxisRef = useRef<THREE.Group>(null);
  const photonPointsRef = useRef<THREE.Points>(null);
  const timeRef = useRef(0);

  const geodesicsActive = hasEntered && (showGeodesics || activeChapter === 1);
  const ergosphereActive = hasEntered && (showErgosphere || activeChapter === 3);
  const geoOpacity = showGeodesics ? 0.88 : activeChapter === 1 ? 0.56 : 0;
  const axisOpacity = showErgosphere ? 0.44 : activeChapter === 3 ? 0.34 : 0;

  // Coherent lateral wavefront from left sky (-X -> +X) so rays curve cleanly in front/around BH
  // without shooting off viewport borders or slicing through lower-left editorial copy.
  const geodesicEntries = useMemo<GeodesicCurveEntry[]>(() => {
    if (!geodesicsActive) return [];

    const raySpecs: Array<{
      origin: [number, number, number];
      dir: [number, number, number];
      phase: number;
    }> = [
      { origin: [-5.8, 3.2, -0.32], dir: [0.985, 0, 0.17], phase: 0.08 },
      { origin: [-5.8, 2.48, -0.16], dir: [0.985, 0, 0.17], phase: 0.24 },
      { origin: [-5.8, 1.82, 0.0], dir: [0.985, 0, 0.17], phase: 0.42 },
      { origin: [-5.8, 1.24, 0.12], dir: [0.985, 0, 0.17], phase: 0.61 },
      { origin: [-5.8, 0.72, 0.2], dir: [0.985, 0, 0.17], phase: 0.77 },
      { origin: [-5.8, 0.16, 0.24], dir: [0.985, 0, 0.17], phase: 0.16 },
      { origin: [-5.8, -0.42, 0.22], dir: [0.985, 0, 0.17], phase: 0.35 },
      { origin: [-5.8, -1.08, 0.14], dir: [0.985, 0, 0.17], phase: 0.54 },
      { origin: [-5.8, -1.78, 0.04], dir: [0.985, 0, 0.17], phase: 0.72 },
      { origin: [-5.8, -2.44, -0.14], dir: [0.985, 0, 0.17], phase: 0.89 },
      { origin: [-5.8, -3.15, -0.3], dir: [0.985, 0, 0.17], phase: 0.11 },
      // Equatorial prograde & retrograde side-grazing rays
      { origin: [-5.8, 0.15, -2.85], dir: [1, 0, 0], phase: 0.48 },
      { origin: [-5.8, 0.15, 2.58], dir: [1, 0, 0], phase: 0.83 },
    ];

    const entries: GeodesicCurveEntry[] = [];

    for (const spec of raySpecs) {
      const trace = traceNullGeodesic(spec.origin, spec.dir, {
        spin,
        lensingStrength,
        maxSteps: 190,
        escapeRadiusScene: 12.2,
        stepScale: 0.13,
      });

      if (trace.points.length < 4) continue;

      const rCut = computeEventHorizonRg(spin) * RG_TO_SCENE * 1.12;
      const trimmed = trace.captured
        ? trace.points.filter((p, idx) => idx === 0 || Math.hypot(p[0], p[1], p[2]) >= rCut)
        : trace.points;
      if (trimmed.length < 4) continue;

      const vecs = trimmed.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      // Centripetal Catmull-Rom prevents high-curvature overshoot loops near r_+
      const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal');
      const sampleCount = Math.min(130, Math.max(40, vecs.length));
      const sampled = curve.getSpacedPoints(sampleCount);
      const geometry = new THREE.BufferGeometry().setFromPoints(sampled);

      const progressArr = new Float32Array(sampled.length);
      const denom = Math.max(1, sampled.length - 1);
      for (let i = 0; i < sampled.length; i += 1) {
        progressArr[i] = i / denom;
      }
      geometry.setAttribute('aProgress', new THREE.BufferAttribute(progressArr, 1));

      const isPhotonRing = !trace.captured && trace.deflectionDeg > 110;
      const colorHex = trace.captured
        ? '#fb7185' // Captured geodesics plunging into r_+
        : isPhotonRing
          ? '#fde047' // Critical photon-sphere grazing orbits
          : '#7dd3fc'; // Deflected starlight geodesics

      const color = new THREE.Color(colorHex);
      const speed = isPhotonRing ? 0.23 : 0.31;
      const baseOpacity = geoOpacity * (isPhotonRing ? 1.0 : trace.captured ? 0.78 : 0.68);
      const material = new THREE.ShaderMaterial({
        vertexShader: GEODESIC_LINE_VERTEX,
        fragmentShader: GEODESIC_LINE_FRAGMENT,
        uniforms: {
          uColor: { value: color },
          uOpacity: { value: baseOpacity },
          uTime: { value: timeRef.current },
          uSpeed: { value: speed },
          uPhase: { value: spec.phase },
          uCaptured: { value: trace.captured ? 1.0 : 0.0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const line = new THREE.Line(geometry, material);
      line.renderOrder = 5;

      entries.push({
        curve,
        line,
        geometry,
        material,
        color,
        speed,
        phase: spec.phase,
        captured: trace.captured,
      });
    }

    return entries;
  }, [geodesicsActive, spin, lensingStrength, geoOpacity]);

  useEffect(() => {
    return () => {
      for (const entry of geodesicEntries) {
        entry.geometry.dispose();
        entry.material.dispose();
      }
    };
  }, [geodesicEntries]);

  // Photon packet particles riding along the RK4 geodesic splines
  const photonGeometry = useMemo(() => {
    const count = Math.max(1, geodesicEntries.length);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const progresses = new Float32Array(count);
    const capturedFlags = new Float32Array(count);

    for (let i = 0; i < geodesicEntries.length; i += 1) {
      const c = geodesicEntries[i].color;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = 1.15;
      progresses[i] = 0.5;
      capturedFlags[i] = geodesicEntries[i].captured ? 1.0 : 0.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aProgress', new THREE.BufferAttribute(progresses, 1));
    geo.setAttribute('aCaptured', new THREE.BufferAttribute(capturedFlags, 1));
    return geo;
  }, [geodesicEntries]);

  const photonMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PHOTON_PACKET_VERTEX,
        fragmentShader: PHOTON_PACKET_FRAGMENT,
        uniforms: {
          uPixelRatio: {
            value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1,
          },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    return () => {
      photonGeometry.dispose();
      photonMaterial.dispose();
    };
  }, [photonGeometry, photonMaterial]);

  // Delicate Kerr polar spin-axis emanations strictly outside the shadow & well inside viewport
  const spinAxisObjects = useMemo(() => {
    if (!ergosphereActive || spin < 0.06) return null;

    const rPole = computeEventHorizonRg(spin) * RG_TO_SCENE;
    const axisStart = Math.max(rPole * 2.8, 1.92);
    const axisEnd = 2.66;
    const segments = 24;

    const buildTaperedAxis = (sign: 1 | -1) => {
      const pts: THREE.Vector3[] = [];
      const alphas = new Float32Array(segments + 1);
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const y = sign * THREE.MathUtils.lerp(axisStart, axisEnd, t);
        pts.push(new THREE.Vector3(0, y, 0));
        const inFade = Math.min(1, t / 0.36);
        const outFade = Math.pow(Math.max(0, 1 - Math.max(0, (t - 0.25) / 0.75)), 1.8);
        alphas[i] = inFade * outFade * 0.62;
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
      return geo;
    };

    const lineMat = new THREE.ShaderMaterial({
      vertexShader: AXIS_LINE_VERTEX,
      fragmentShader: AXIS_LINE_FRAGMENT,
      uniforms: {
        uColor: { value: new THREE.Color('#c4b5fd') },
        uOpacity: { value: axisOpacity },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const northGeo = buildTaperedAxis(1);
    const southGeo = buildTaperedAxis(-1);

    return {
      lineMat,
      geometries: [northGeo, southGeo],
      lines: [
        new THREE.Line(northGeo, lineMat),
        new THREE.Line(southGeo, lineMat),
      ],
    };
  }, [ergosphereActive, spin, axisOpacity]);

  useEffect(() => {
    return () => {
      if (spinAxisObjects) {
        spinAxisObjects.geometries.forEach((g) => g.dispose());
        spinAxisObjects.lineMat.dispose();
      }
    };
  }, [spinAxisObjects]);

  const tmpVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDelta) => {
    const st = useBlackHoleStore.getState();
    const dt = st.motionPaused ? 0 : Math.min(rawDelta, 0.05) * (st.reducedMotion ? 0.2 : 1.0);
    timeRef.current += dt;

    if (spinAxisRef.current && ergosphereActive) {
      spinAxisRef.current.rotation.y += dt * (0.35 + st.spin * 1.1);
    }

    if (geodesicsActive && geodesicEntries.length > 0 && photonPointsRef.current) {
      const posAttr = photonGeometry.getAttribute('position') as THREE.BufferAttribute;
      const progAttr = photonGeometry.getAttribute('aProgress') as THREE.BufferAttribute;
      for (let i = 0; i < geodesicEntries.length; i += 1) {
        const entry = geodesicEntries[i];
        entry.material.uniforms.uTime.value = timeRef.current;
        const u = (timeRef.current * entry.speed + entry.phase) % 1;
        entry.curve.getPointAt(u, tmpVec);
        posAttr.setXYZ(i, tmpVec.x, tmpVec.y, tmpVec.z);
        progAttr.setX(i, u);
      }
      posAttr.needsUpdate = true;
      progAttr.needsUpdate = true;
    }
  });

  return (
    <group renderOrder={5}>
      {geodesicsActive && geodesicEntries.length > 0 && (
        <group>
          {geodesicEntries.map((entry, idx) => (
            <primitive key={idx} object={entry.line} />
          ))}
          <points
            ref={photonPointsRef}
            geometry={photonGeometry}
            material={photonMaterial}
            renderOrder={6}
            frustumCulled={false}
          />
        </group>
      )}

      {ergosphereActive && spinAxisObjects && (
        <group ref={spinAxisRef}>
          {spinAxisObjects.lines.map((line, idx) => (
            <primitive key={`axis-${idx}`} object={line} />
          ))}
        </group>
      )}
    </group>
  );
}
