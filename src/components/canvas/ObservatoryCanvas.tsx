'use client';

import React, { Component, Suspense, useEffect, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';
import { BlackHoleSceneDirector } from './BlackHoleSceneDirector';
import { BlackHoleFullscreen } from './BlackHoleFullscreen';
import { BlackHoleDiagnostics3D } from './BlackHoleDiagnostics3D';
import { PostFX } from './PostFX';

class PostFXErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully fall back if PostFX fails on constrained GPU context
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

/**
 * Full-viewport WebGL observatory canvas hosting the unified fullscreen geodesic
 * raytracer, 3D relativistic diagnostics, and linear HDR AgX post-processing.
 */
export function ObservatoryCanvas() {
  const qualityMode = useBlackHoleStore((s) => s.qualityMode);
  const [dprRange, setDprRange] = useState<[number, number]>([1, 1.75]);

  useEffect(() => {
    useBlackHoleStore.getState().setLoaded(true);
  }, []);

  useEffect(() => {
    if (qualityMode === 'ultra') {
      setDprRange([1, 2]);
    } else if (qualityMode === 'balanced') {
      setDprRange([0.8, 1.2]);
    } else {
      setDprRange([0.85, 1.65]);
    }
  }, [qualityMode]);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-0 h-full w-full bg-[#03040A]"
      style={{ touchAction: 'pan-y' }}
    >
      <Canvas
        dpr={dprRange}
        gl={{
          antialias: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.NoToneMapping,
        }}
        camera={{
          position: [0.75, 2.0, 12.2],
          fov: 40,
          near: 0.1,
          far: 120,
        }}
        onCreated={() => {
          useBlackHoleStore.getState().setLoaded(true);
        }}
      >
        <color attach="background" args={['#03040A']} />

        <Suspense fallback={null}>
          {/* Order matters: SceneDirector updates camera -> BlackHoleFullscreen reads exact basis */}
          <BlackHoleSceneDirector />
          <BlackHoleFullscreen />
          <BlackHoleDiagnostics3D />
        </Suspense>

        <PostFXErrorBoundary>
          <Suspense fallback={null}>
            <PostFX />
          </Suspense>
        </PostFXErrorBoundary>
      </Canvas>
    </div>
  );
}
