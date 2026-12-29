'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BLACK_HOLE_FULLSCREEN_FRAGMENT,
  BLACK_HOLE_FULLSCREEN_VERTEX,
} from '@/shaders/blackHoleFullscreenShader';
import {
  computeDiskInnerScene,
  computeEventHorizonRg,
  RG_TO_SCENE,
} from '@/physics/kerrPhysics';
import { bhMotionRef, useBlackHoleStore } from '@/store/useBlackHoleStore';

export function BlackHoleFullscreen() {
  const { camera } = useThree();
  const occluderRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  // Rolling FPS estimator for adaptive geodesic step scaling (with hysteresis)
  const frameAccumRef = useRef({ sum: 0, count: 0, quality: 1.0 });

  const camForward = useMemo(() => new THREE.Vector3(), []);
  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTimePaused: { value: 0 },
      uCamPos: { value: new THREE.Vector3(0.85, 2.05, 11.6) },
      uCamForward: { value: new THREE.Vector3(0, -0.18, -0.98) },
      uCamRight: { value: new THREE.Vector3(1, 0, 0) },
      uCamUp: { value: new THREE.Vector3(0, 0.98, -0.18) },
      uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(40 * 0.5)) },
      uAspect: { value: 16 / 9 },

      uSpin: { value: 0.998 },
      uAccretion: { value: 1.05 },
      uLensing: { value: 1.12 },
      uDiskTempScale: { value: 0.92 },
      uJetIntensity: { value: 0.0 },
      uDiskInnerScene: { value: computeDiskInnerScene(0.998) },
      uShowErgosphere: { value: 0 },
      uChirpPulse: { value: 0 },
      uQuality: { value: 1.0 },
    }),
    []
  );

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: BLACK_HOLE_FULLSCREEN_VERTEX,
        fragmentShader: BLACK_HOLE_FULLSCREEN_FRAGMENT,
        uniforms,
        depthTest: false,
        depthWrite: false,
      }),
    [uniforms]
  );

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_, rawDelta) => {
    const dtClamped = Math.min(rawDelta, 0.05);
    const st = useBlackHoleStore.getState();

    // Update motion time (paused or 0.22x speed under reduced motion)
    if (!st.motionPaused) {
      const rate = st.reducedMotion ? 0.22 : 1.0;
      timeRef.current += dtClamped * rate;
    }

    // Decay LIGO gravitational-wave quadrupole chirp pulse
    if (bhMotionRef.chirpPulse > 0.0005) {
      bhMotionRef.chirpPulse = Math.max(0, bhMotionRef.chirpPulse - dtClamped * 0.42);
    } else {
      bhMotionRef.chirpPulse = 0;
    }

    // Adaptive FPS step scaling with fast downscale on slow devices and smooth hysteresis
    const stats = frameAccumRef.current;
    stats.sum += Math.min(rawDelta, 0.25);
    stats.count += 1;
    const sampleWindow = rawDelta > 0.06 ? 4 : 20;
    if (stats.count >= sampleWindow) {
      const avgDt = stats.sum / stats.count;
      const fps = 1 / Math.max(0.001, avgDt);
      bhMotionRef.currentFps = Math.round(fps);

      if (st.qualityMode === 'auto') {
        if (avgDt > 0.05) {
          stats.quality = 0.56;
        } else if (avgDt > 0.024 && stats.quality > 0.65) {
          stats.quality = Math.max(0.65, stats.quality - 0.14);
        } else if (avgDt < 0.0175 && stats.quality < 1.0) {
          stats.quality = Math.min(1.0, stats.quality + 0.08);
        }
      } else if (st.qualityMode === 'ultra') {
        stats.quality = 1.0;
      } else {
        stats.quality = 0.7;
      }

      bhMotionRef.adaptiveQuality = stats.quality;
      stats.sum = 0;
      stats.count = 0;
    } else if (st.qualityMode !== 'auto') {
      stats.quality = st.qualityMode === 'ultra' ? 1.0 : 0.7;
      bhMotionRef.adaptiveQuality = stats.quality;
    }

    // Extract exact Three.js camera basis (guaranteed synchronized with BlackHoleSceneDirector)
    camera.updateMatrixWorld();
    camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    camForward.setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(-1).normalize();

    const persp = camera as THREE.PerspectiveCamera;
    const fov = persp.fov ?? 40;
    const aspect = persp.aspect ?? 16 / 9;

    uniforms.uTime.value = timeRef.current;
    uniforms.uTimePaused.value = st.motionPaused ? 1.0 : 0.0;
    uniforms.uCamPos.value.copy(camera.position);
    uniforms.uCamForward.value.copy(camForward);
    uniforms.uCamRight.value.copy(camRight);
    uniforms.uCamUp.value.copy(camUp);
    uniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    uniforms.uAspect.value = aspect;

    uniforms.uSpin.value = st.spin;
    uniforms.uAccretion.value = st.accretionRate;
    uniforms.uLensing.value = st.lensingStrength;
    uniforms.uDiskTempScale.value = st.diskTempScale;
    uniforms.uJetIntensity.value = st.jetIntensity;
    uniforms.uDiskInnerScene.value = computeDiskInnerScene(st.spin);

    const actErgoBoost = st.hasEntered && st.activeChapter === 3 ? 1.0 : 0.0;
    uniforms.uShowErgosphere.value = st.showErgosphere || actErgoBoost > 0.5 ? 1.0 : 0.0;
    uniforms.uChirpPulse.value = st.reducedMotion ? bhMotionRef.chirpPulse * 0.25 : bhMotionRef.chirpPulse;
    uniforms.uQuality.value = stats.quality;

    // Scale depth-occluder sphere to match current Kerr outer horizon r_+
    if (occluderRef.current) {
      const rPlusScene = computeEventHorizonRg(st.spin) * RG_TO_SCENE;
      occluderRef.current.scale.setScalar(rPlusScene * 0.96);
    }
  });

  return (
    <>
      {/* Fullscreen relativistic geodesic raymarcher */}
      <mesh
        material={material}
        frustumCulled={false}
        renderOrder={-10}
        raycast={() => null}
      >
        <planeGeometry args={[2, 2]} />
      </mesh>

      {/* Invisible horizon depth occluder so 3D geodesic & ergosphere lines hide behind r_+ */}
      <mesh ref={occluderRef} renderOrder={-5} raycast={() => null}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshBasicMaterial colorWrite={false} depthWrite />
      </mesh>
    </>
  );
}
