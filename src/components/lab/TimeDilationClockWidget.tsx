'use client';

import { useEffect, useRef, useState } from 'react';
import { Activity, Clock } from 'lucide-react';
import { computeEventHorizonRg, computeTimeDilation } from '@/physics/kerrPhysics';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

/**
 * Live relativistic dual-clock comparing distant Earth coordinate time (t_inf)
 * against a probe hovering at adjustable radial coordinate r / r_g near the horizon.
 */
export function TimeDilationClockWidget() {
  const spin = useBlackHoleStore((s) => s.spin);
  const probeRadiusRg = useBlackHoleStore((s) => s.probeRadiusRg);
  const setProbeRadiusRg = useBlackHoleStore((s) => s.setProbeRadiusRg);
  const motionPaused = useBlackHoleStore((s) => s.motionPaused);
  const triggerChirp = useBlackHoleStore((s) => s.triggerChirp);

  const [earthSec, setEarthSec] = useState(0);
  const [probeSec, setProbeSec] = useState(0);
  const [chirpActive, setChirpActive] = useState(false);

  const rPlusRg = computeEventHorizonRg(spin);
  const minProbeRg = Number((rPlusRg + 0.06).toFixed(2));
  const clampedProbeRg = Math.max(minProbeRg, probeRadiusRg);
  const lapse = computeTimeDilation(clampedProbeRg, spin);

  const lapseRef = useRef(lapse);
  lapseRef.current = lapse;
  const pausedRef = useRef(motionPaused);
  pausedRef.current = motionPaused;

  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (pausedRef.current) return;
      setEarthSec((prev) => prev + dt);
      setProbeSec((prev) => prev + dt * lapseRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const handleChirp = () => {
    triggerChirp();
    setChirpActive(true);
    window.setTimeout(() => setChirpActive(false), 1200);
  };

  return (
    <div
      data-ui-interactive="true"
      className="bh-surface w-full max-w-[430px] rounded-2xl border border-white/15 bg-[#05070F]/80 p-3.5 sm:p-4 backdrop-blur-xl shadow-[0_16px_48px_rgba(0,0,0,0.7)] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
          <Clock className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
          <span>Dilatación Temporal en Vivo</span>
        </div>

        <span className="rounded-full border border-sky-300/35 bg-sky-400/12 px-2.5 py-0.5 font-telemetry text-[10px] text-sky-100">
          dτ / dt_∞ = {lapse.toFixed(3)}×
        </span>
      </div>

      {/* Synchronized Earth vs Horizon Probe clocks */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
          <div className="font-mono text-[9.5px] tracking-[0.08em] text-slate-400">
            <span className="uppercase">Tierra · Infinito</span>{' '}
            <span className="text-slate-300">(t_∞)</span>
          </div>
          <div className="mt-0.5 font-telemetry text-lg sm:text-xl text-white">
            {formatClock(earthSec)}
          </div>
        </div>

        <div className="rounded-xl border border-sky-300/25 bg-sky-400/[0.06] px-3 py-2">
          <div className="font-mono text-[9.5px] tracking-[0.06em] text-sky-200">
            <span className="uppercase">Sonda</span> · r = {clampedProbeRg.toFixed(2)} r_g (τ)
          </div>
          <div className="mt-0.5 font-telemetry text-lg sm:text-xl text-sky-100">
            {formatClock(probeSec)}
          </div>
        </div>
      </div>

      {/* Interactive Probe Altitude Slider */}
      <div>
        <div className="flex items-center justify-between font-mono text-[10px] gap-2">
          <label htmlFor="probe-radius-slider" className="tracking-[0.06em] text-slate-300">
            <span className="uppercase">Altitud de Sonda</span> (r₊ = {rPlusRg.toFixed(2)} r_g)
          </label>
          <span className="font-telemetry text-sky-200 shrink-0">
            1 h local = {(1 / Math.max(0.01, lapse)).toFixed(2)} h Tierra
          </span>
        </div>
        <input
          id="probe-radius-slider"
          type="range"
          min={minProbeRg}
          max={12.0}
          step={0.02}
          value={clampedProbeRg}
          aria-valuetext={`${clampedProbeRg.toFixed(2)} radios gravitacionales, lapso ${lapse.toFixed(3)}`}
          onChange={(e) => setProbeRadiusRg(parseFloat(e.target.value))}
          style={
            {
              '--attr-min': minProbeRg,
              '--attr-max': 12.0,
              '--control-value': clampedProbeRg,
              '--slider-fill-color': '#38bdf8',
            } as React.CSSProperties
          }
          className="bh-slider mt-1"
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="font-mono text-[9.5px] text-slate-400 whitespace-nowrap">
          Onda h₊ / h× en la métrica
        </span>
        <button
          type="button"
          onClick={handleChirp}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.13em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${
            chirpActive
              ? 'border-emerald-300 bg-emerald-400/25 text-white shadow-[0_0_16px_rgba(52,211,153,0.35)]'
              : 'border-sky-300/50 bg-sky-400/15 text-sky-100 hover:bg-sky-400/25'
          }`}
        >
          <Activity className="h-3.5 w-3.5 text-sky-300 shrink-0" aria-hidden="true" />
          <span>[ EMITIR CHIRP LIGO ]</span>
        </button>
      </div>
    </div>
  );
}
