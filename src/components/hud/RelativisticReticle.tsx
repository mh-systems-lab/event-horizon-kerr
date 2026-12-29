'use client';

import { useEffect, useRef } from 'react';
import { computeCursorPhysics } from '@/physics/kerrPhysics';
import { bhMotionRef, useBlackHoleStore } from '@/store/useBlackHoleStore';

/**
 * High-precision cursor physics reticle sampling exact RK4 null geodesics
 * under the pointer without triggering React state re-renders.
 */
export function RelativisticReticle() {
  const hasEntered = useBlackHoleStore((s) => s.hasEntered);
  const showReticle = useBlackHoleStore((s) => s.showReticle);
  const deepDiveOpen = useBlackHoleStore((s) => s.deepDiveChapterIndex !== null);

  const containerRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const impactRef = useRef<HTMLSpanElement>(null);
  const fateRef = useRef<HTMLSpanElement>(null);
  const lapseRef = useRef<HTMLSpanElement>(null);
  const dopplerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasEntered || !showReticle || deepDiveOpen) return;

    let rafId = 0;
    let lastSampleTime = 0;
    let smoothX = -9999;
    let smoothY = -9999;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const container = containerRef.current;
      if (!container) return;

      if (!bhMotionRef.isPointerOverCanvas) {
        container.style.opacity = '0';
        return;
      }

      const targetX = bhMotionRef.pointerClient.x;
      const targetY = bhMotionRef.pointerClient.y;

      // Also hide immediately if scroll brought an interactive UI card underneath a stationary pointer
      const underPointer = document.elementFromPoint(targetX, targetY) as HTMLElement | null;
      if (
        underPointer?.closest(
          'button, a, input, select, textarea, dialog, [data-ui-interactive="true"], [role="button"]'
        )
      ) {
        bhMotionRef.isPointerOverCanvas = false;
        container.style.opacity = '0';
        return;
      }
      if (smoothX < -1000) {
        smoothX = targetX;
        smoothY = targetY;
      } else {
        smoothX += (targetX - smoothX) * 0.42;
        smoothY += (targetY - smoothY) * 0.42;
      }

      container.style.opacity = '1';
      container.style.transform = `translate3d(${smoothX}px, ${smoothY}px, 0)`;

      // Recompute RK4 geodesic under pointer every ~45ms for low CPU overhead
      if (now - lastSampleTime < 45) return;
      lastSampleTime = now;

      const st = useBlackHoleStore.getState();
      const fovRad = (bhMotionRef.cameraFovDeg * Math.PI) / 180;
      const tanHalf = Math.tan(fovRad * 0.5);
      const nx = bhMotionRef.pointerNDC.x * bhMotionRef.cameraAspect * tanHalf;
      const ny = bhMotionRef.pointerNDC.y * tanHalf;

      const fwd = bhMotionRef.cameraForward;
      const right = bhMotionRef.cameraRight;
      const up = bhMotionRef.cameraUp;

      const rx = fwd[0] + right[0] * nx + up[0] * ny;
      const ry = fwd[1] + right[1] * nx + up[1] * ny;
      const rz = fwd[2] + right[2] * nx + up[2] * ny;

      const readout = computeCursorPhysics(
        bhMotionRef.cameraPosition,
        [rx, ry, rz],
        st.spin,
        st.accretionRate,
        st.lensingStrength,
        st.diskTempScale
      );

      if (impactRef.current) {
        impactRef.current.textContent = `b ${readout.impactParamRg.toFixed(2)} r_g`;
      }

      if (fateRef.current && ringRef.current) {
        if (readout.fate === 'captured') {
          fateRef.current.textContent = 'CAPTURA r₊';
          fateRef.current.style.color = '#fb7185';
          ringRef.current.setAttribute('stroke', '#fb7185');
        } else if (readout.fate === 'photon-ring') {
          fateRef.current.textContent = `FOTÓN Δθ ${readout.deflectionDeg.toFixed(0)}°`;
          fateRef.current.style.color = '#fde047';
          ringRef.current.setAttribute('stroke', '#fde047');
        } else {
          fateRef.current.textContent = `Δθ ${readout.deflectionDeg.toFixed(1)}°`;
          fateRef.current.style.color = '#7dd3fc';
          ringRef.current.setAttribute('stroke', '#7dd3fc');
        }
      }

      if (lapseRef.current) {
        lapseRef.current.textContent = `dτ/dt ${readout.timeDilation.toFixed(2)}×`;
      }

      if (dopplerRef.current) {
        if (readout.dopplerG !== null && readout.diskTempK !== null) {
          dopplerRef.current.style.display = 'block';
          dopplerRef.current.textContent = `g ${readout.dopplerG.toFixed(2)} · ${Math.round(readout.diskTempK).toLocaleString('es-ES')} K`;
        } else {
          dopplerRef.current.style.display = 'none';
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasEntered, showReticle, deepDiveOpen]);

  if (!hasEntered || !showReticle || deepDiveOpen) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-20 hidden md:block opacity-0 transition-opacity duration-200 will-change-transform"
    >
      {/* Centered optical crosshair */}
      <svg
        width="26"
        height="26"
        viewBox="0 0 26 26"
        className="-translate-x-1/2 -translate-y-1/2 overflow-visible"
      >
        <circle
          ref={ringRef}
          cx="13"
          cy="13"
          r="9"
          fill="none"
          stroke="#7dd3fc"
          strokeOpacity="0.65"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line x1="13" y1="0" x2="13" y2="5" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <line x1="13" y1="21" x2="13" y2="26" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <line x1="0" y1="13" x2="5" y2="13" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <line x1="21" y1="13" x2="26" y2="13" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      </svg>

      {/* Micro physics telemetry next to reticle */}
      <div className="ml-4 -mt-3 rounded-lg border border-white/10 bg-[#05070F]/72 px-2.5 py-1.5 backdrop-blur-md font-telemetry text-[9.5px] leading-snug text-slate-200 shadow-[0_6px_24px_rgba(0,0,0,0.7)] whitespace-nowrap">
        <div className="flex items-center gap-2">
          <span ref={impactRef} className="text-slate-300">
            b 5.20 r_g
          </span>
          <span className="text-white/25">·</span>
          <span ref={fateRef} className="font-semibold text-sky-300">
            Δθ 0.0°
          </span>
        </div>
        <div className="text-slate-400">
          <span ref={lapseRef}>dτ/dt 0.92×</span>
        </div>
        <div ref={dopplerRef} className="text-amber-200 hidden" />
      </div>
    </div>
  );
}
