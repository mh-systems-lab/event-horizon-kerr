'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { blackHoleAudio } from '@/audio/blackHoleAudio';
import { COVER_CAMERA_POSE, sampleCameraSpline } from '@/physics/cameraSpline';
import { computeTimeDilation, SCENE_TO_RG } from '@/physics/kerrPhysics';
import { bhMotionRef, useBlackHoleStore } from '@/store/useBlackHoleStore';

const INTERACTIVE_UI_SELECTOR =
  'button, a, input, select, textarea, dialog, [role="button"], [role="switch"], [role="slider"]';

export function BlackHoleSceneDirector() {
  const { camera, gl } = useThree();

  const cameraResetCount = useBlackHoleStore((s) => s.cameraResetCount);

  const currentLookAtRef = useRef(new THREE.Vector3(0, -0.34, 0));
  const basePosVec = useMemo(() => new THREE.Vector3(), []);
  const targetLookVec = useMemo(() => new THREE.Vector3(), []);
  const offsetVec = useMemo(() => new THREE.Vector3(), []);
  const finalCamPos = useMemo(() => new THREE.Vector3(), []);
  const spherical = useMemo(() => new THREE.Spherical(), []);

  const camRight = useMemo(() => new THREE.Vector3(), []);
  const camUp = useMemo(() => new THREE.Vector3(), []);
  const camForward = useMemo(() => new THREE.Vector3(), []);

  // Drag orbit state (360-degree yaw & clamped pitch without blocking vertical Lenis scroll)
  const isDraggingRef = useRef(false);
  const dragStartedRef = useRef(false);
  const downPointerRef = useRef({ x: 0, y: 0 });
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const targetYawRef = useRef(0);
  const targetPitchRef = useRef(0);
  const smoothYawRef = useRef(0);
  const smoothPitchRef = useRef(0);
  const smoothedFovRef = useRef(40);
  const smoothedVelRef = useRef(0);

  // Reset orbital offset when user activates reset control
  useEffect(() => {
    if (cameraResetCount === 0) return;
    targetYawRef.current = 0;
    targetPitchRef.current = 0;
    bhMotionRef.hasUserOrbited = false;
  }, [cameraResetCount]);

  useEffect(() => {
    const domEl = gl.domElement;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_UI_SELECTOR)) return;

      isDraggingRef.current = true;
      dragStartedRef.current = false;
      downPointerRef.current.x = event.clientX;
      downPointerRef.current.y = event.clientY;
      lastPointerRef.current.x = event.clientX;
      lastPointerRef.current.y = event.clientY;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!isDraggingRef.current) return;
      if (!dragStartedRef.current) {
        const dist = Math.hypot(
          event.clientX - downPointerRef.current.x,
          event.clientY - downPointerRef.current.y
        );
        if (dist < 4) return;
        dragStartedRef.current = true;
        document.body.classList.add('select-none');
        lastPointerRef.current.x = event.clientX;
        lastPointerRef.current.y = event.clientY;
        return;
      }

      const dx = event.clientX - lastPointerRef.current.x;
      const dy = event.clientY - lastPointerRef.current.y;
      lastPointerRef.current.x = event.clientX;
      lastPointerRef.current.y = event.clientY;

      targetYawRef.current -= dx * 0.0052;
      targetPitchRef.current = THREE.MathUtils.clamp(
        targetPitchRef.current + dy * 0.0044,
        -1.15,
        1.15
      );
      bhMotionRef.hasUserOrbited = true;
      if (useBlackHoleStore.getState().targetInclinationDeg !== null) {
        useBlackHoleStore.getState().setTargetInclinationDeg(null);
      }
    };

    const stopDragging = () => {
      isDraggingRef.current = false;
      dragStartedRef.current = false;
      document.body.classList.remove('select-none');
    };

    const handleDoubleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_UI_SELECTOR)) return;
      useBlackHoleStore.getState().requestCameraReset();
    };

    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('dblclick', handleDoubleClick);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', stopDragging, { passive: true });
    window.addEventListener('pointercancel', stopDragging, { passive: true });

    return () => {
      document.body.classList.remove('select-none');
      domEl.removeEventListener('pointerdown', handlePointerDown);
      domEl.removeEventListener('dblclick', handleDoubleClick);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
    };
  }, [gl]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const st = useBlackHoleStore.getState();
    const allowMotion = !st.motionPaused && !st.reducedMotion;

    const sample = st.hasEntered
      ? sampleCameraSpline(bhMotionRef.globalProgress)
      : COVER_CAMERA_POSE;

    const persp = camera as THREE.PerspectiveCamera;
    const aspectScale = THREE.MathUtils.clamp(((persp.aspect ?? 1.77) - 0.85) / 0.55, 0, 1);

    basePosVec.set(sample.position[0], sample.position[1], sample.position[2]);
    targetLookVec.set(sample.lookAt[0] * aspectScale, sample.lookAt[1], sample.lookAt[2]);

    // Subtle slow drift on cover before entering
    if (!st.hasEntered && allowMotion) {
      const drift = state.clock.elapsedTime * 0.08;
      basePosVec.x += Math.sin(drift) * 0.45;
      basePosVec.y += Math.cos(drift * 0.7) * 0.22;
    }

    // Smooth pointer drag & optional inclination override (only inside Free Observatory Act 05)
    smoothYawRef.current = THREE.MathUtils.damp(
      smoothYawRef.current,
      targetYawRef.current,
      7.2,
      dt
    );
    smoothPitchRef.current = THREE.MathUtils.damp(
      smoothPitchRef.current,
      targetPitchRef.current,
      7.2,
      dt
    );

    offsetVec.copy(basePosVec).sub(targetLookVec);
    spherical.setFromVector3(offsetVec);

    if (st.targetInclinationDeg !== null && st.hasEntered) {
      if (st.activeChapter === 5) {
        const targetPhi = THREE.MathUtils.degToRad(90 - st.targetInclinationDeg);
        spherical.phi = THREE.MathUtils.clamp(targetPhi, 0.22, Math.PI - 0.22);
        targetPitchRef.current = THREE.MathUtils.damp(targetPitchRef.current, 0, 7.2, dt);
      } else {
        st.setTargetInclinationDeg(null);
      }
    }

    spherical.theta += smoothYawRef.current;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi - smoothPitchRef.current,
      0.16,
      Math.PI - 0.16
    );
    spherical.makeSafe();
    offsetVec.setFromSpherical(spherical);

    finalCamPos.copy(targetLookVec).add(offsetVec);

    // Subtle pointer parallax & chirp micro-recoil
    if (allowMotion) {
      finalCamPos.x += bhMotionRef.pointerNDC.x * 0.18;
      finalCamPos.y += bhMotionRef.pointerNDC.y * 0.12;
      if (bhMotionRef.chirpPulse > 0.01) {
        const pulse = bhMotionRef.chirpPulse;
        const clk = state.clock.elapsedTime;
        finalCamPos.x += Math.sin(clk * 28) * pulse * 0.06;
        finalCamPos.y += Math.cos(clk * 23) * pulse * 0.045;
      }
    }

    const dampLambda = st.reducedMotion ? 9.5 : 5.4;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, finalCamPos.x, dampLambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, finalCamPos.y, dampLambda, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, finalCamPos.z, dampLambda, dt);

    currentLookAtRef.current.x = THREE.MathUtils.damp(
      currentLookAtRef.current.x,
      targetLookVec.x,
      dampLambda,
      dt
    );
    currentLookAtRef.current.y = THREE.MathUtils.damp(
      currentLookAtRef.current.y,
      targetLookVec.y,
      dampLambda,
      dt
    );
    currentLookAtRef.current.z = THREE.MathUtils.damp(
      currentLookAtRef.current.z,
      targetLookVec.z,
      dampLambda,
      dt
    );

    camera.lookAt(currentLookAtRef.current);

    // Dynamic FOV coupled gently to Catmull-Rom spline & Lenis scroll velocity
    const targetVel = allowMotion
      ? Math.min(4.2, Math.abs(bhMotionRef.scrollVelocity) * 0.08)
      : 0;
    smoothedVelRef.current = THREE.MathUtils.damp(smoothedVelRef.current, targetVel, 6.0, dt);

    const targetFov = sample.fov + smoothedVelRef.current;
    smoothedFovRef.current = THREE.MathUtils.damp(smoothedFovRef.current, targetFov, 6.5, dt);
    if (Math.abs((persp.fov ?? 40) - smoothedFovRef.current) > 0.01) {
      persp.fov = smoothedFovRef.current;
      persp.updateProjectionMatrix();
    }

    camera.updateMatrixWorld();

    // Update zero-allocation shared telemetry & reticle bridge
    camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    camForward.setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(-1).normalize();

    bhMotionRef.cameraPosition[0] = camera.position.x;
    bhMotionRef.cameraPosition[1] = camera.position.y;
    bhMotionRef.cameraPosition[2] = camera.position.z;

    bhMotionRef.cameraForward[0] = camForward.x;
    bhMotionRef.cameraForward[1] = camForward.y;
    bhMotionRef.cameraForward[2] = camForward.z;

    bhMotionRef.cameraRight[0] = camRight.x;
    bhMotionRef.cameraRight[1] = camRight.y;
    bhMotionRef.cameraRight[2] = camRight.z;

    bhMotionRef.cameraUp[0] = camUp.x;
    bhMotionRef.cameraUp[1] = camUp.y;
    bhMotionRef.cameraUp[2] = camUp.z;

    bhMotionRef.cameraFovDeg = persp.fov ?? 40;
    bhMotionRef.cameraAspect = persp.aspect ?? 16 / 9;

    const camRadiusRg = camera.position.length() * SCENE_TO_RG;
    bhMotionRef.cameraRadiusRg = camRadiusRg;
    bhMotionRef.cameraAzimuth = Math.atan2(camera.position.x, camera.position.z);

    // Effective gravitational time dilation drops smoothly with camera proximity or probe radius
    const lapseTarget =
      st.activeChapter === 4
        ? computeTimeDilation(st.probeRadiusRg, st.spin)
        : computeTimeDilation(Math.max(2.2, camRadiusRg * 0.42), st.spin);
    bhMotionRef.effectiveLapse = lapseTarget;

    blackHoleAudio.update({
      spin: st.spin,
      accretionRate: st.accretionRate,
      timeDilation: lapseTarget,
      cameraAzimuth: bhMotionRef.cameraAzimuth,
      jetIntensity: st.jetIntensity,
      activeChapter: st.activeChapter,
      paused: st.motionPaused,
    });
  });

  return null;
}
