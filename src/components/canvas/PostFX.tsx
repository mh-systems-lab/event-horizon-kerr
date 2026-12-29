'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import {
  BlendFunction,
  ToneMappingMode,
  type ChromaticAberrationEffect,
} from 'postprocessing';
import { bhMotionRef, useBlackHoleStore } from '@/store/useBlackHoleStore';

/**
 * Cinema-grade 16-bit HalfFloat HDR post-processing pipeline:
 * Mipmap bloom above 1.06 HDR threshold, radial lens chromatic dispersion,
 * fine soft-light film grain, vignette, and AgX filmic tone mapping.
 */
export function PostFX() {
  const chromaticRef = useRef<ChromaticAberrationEffect>(null);
  const smoothedOffsetRef = useRef(0.00038);

  const initialOffset = useMemo(() => new THREE.Vector2(0.00038, 0.00028), []);

  useFrame((_, rawDelta) => {
    const effect = chromaticRef.current;
    if (!effect) return;

    const st = useBlackHoleStore.getState();
    const allowMotion = !st.motionPaused && !st.reducedMotion;

    let targetMag = st.activeChapter === 4 ? 0.00062 : 0.00038;
    if (allowMotion && bhMotionRef.chirpPulse > 0.001) {
      targetMag += bhMotionRef.chirpPulse * 0.0018;
    }
    if (st.reducedMotion) {
      targetMag = 0.0002;
    }

    const dt = Math.min(rawDelta, 0.05);
    smoothedOffsetRef.current = THREE.MathUtils.damp(
      smoothedOffsetRef.current,
      targetMag,
      6.0,
      dt
    );

    effect.offset.set(smoothedOffsetRef.current, smoothedOffsetRef.current * 0.72);
  });

  return (
    <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.06}
        luminanceSmoothing={0.28}
        intensity={0.62}
        radius={0.76}
      />
      <ChromaticAberration
        ref={chromaticRef}
        offset={initialOffset}
        radialModulation
        modulationOffset={0.32}
      />
      <Noise opacity={0.028} blendFunction={BlendFunction.SOFT_LIGHT} />
      <Vignette darkness={0.44} offset={0.24} />
      <ToneMapping mode={ToneMappingMode.AGX} />
    </EffectComposer>
  );
}
