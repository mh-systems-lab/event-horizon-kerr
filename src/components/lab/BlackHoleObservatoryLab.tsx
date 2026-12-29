'use client';

import { Activity, Compass, Orbit, RotateCcw, Sparkles } from 'lucide-react';
import { BLACK_HOLE_PRESETS } from '@/data/blackHoleData';
import { computeKerrMetrics } from '@/physics/kerrPhysics';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';
import type { QualityMode } from '@/types/blackHole';

/**
 * Compact Act 05 Observatory Laboratory Console:
 * Real astrophysical Black Hole presets (Gargantua, Sgr A*, M87*, Schwarzschild, Cygnus X-1),
 * precision cross-browser Kerr sliders, relativistic diagnostic overlays, and LIGO chirp trigger.
 */
export function BlackHoleObservatoryLab() {
  const activePresetId = useBlackHoleStore((s) => s.activePresetId);
  const massSolar = useBlackHoleStore((s) => s.massSolar);
  const spin = useBlackHoleStore((s) => s.spin);
  const accretionRate = useBlackHoleStore((s) => s.accretionRate);
  const lensingStrength = useBlackHoleStore((s) => s.lensingStrength);
  const jetIntensity = useBlackHoleStore((s) => s.jetIntensity);
  const showGeodesics = useBlackHoleStore((s) => s.showGeodesics);
  const showErgosphere = useBlackHoleStore((s) => s.showErgosphere);
  const qualityMode = useBlackHoleStore((s) => s.qualityMode);

  const applyPreset = useBlackHoleStore((s) => s.applyPreset);
  const setSpin = useBlackHoleStore((s) => s.setSpin);
  const setAccretionRate = useBlackHoleStore((s) => s.setAccretionRate);
  const setLensingStrength = useBlackHoleStore((s) => s.setLensingStrength);
  const setJetIntensity = useBlackHoleStore((s) => s.setJetIntensity);
  const toggleGeodesics = useBlackHoleStore((s) => s.toggleGeodesics);
  const toggleErgosphere = useBlackHoleStore((s) => s.toggleErgosphere);
  const setQualityMode = useBlackHoleStore((s) => s.setQualityMode);
  const requestCameraReset = useBlackHoleStore((s) => s.requestCameraReset);
  const triggerChirp = useBlackHoleStore((s) => s.triggerChirp);

  const metrics = computeKerrMetrics(spin, massSolar);
  const activePreset =
    BLACK_HOLE_PRESETS.find((p) => p.id === activePresetId) ?? BLACK_HOLE_PRESETS[0];

  const cycleQuality = () => {
    const order: QualityMode[] = ['auto', 'ultra', 'balanced'];
    const next = order[(order.indexOf(qualityMode) + 1) % order.length];
    setQualityMode(next);
  };

  return (
    <div
      data-ui-interactive="true"
      className="bh-surface w-full max-w-[436px] rounded-2xl border border-white/15 bg-[#05070F]/84 px-3.5 py-2.5 sm:py-3 backdrop-blur-xl shadow-[0_18px_55px_rgba(0,0,0,0.75)] space-y-2"
    >
      {/* Header + Live Horizon & ISCO readout */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-cyan-200">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
          <span>Laboratorio Relativista</span>
        </div>
        <div className="flex items-center gap-1.5 font-telemetry text-[10px]">
          <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 text-slate-200">
            r₊ {metrics.rPlusRg.toFixed(2)} r_g
          </span>
          <span className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-amber-200">
            ISCO {metrics.rIscoProRg.toFixed(2)} r_g
          </span>
        </div>
      </div>

      {/* Real Astrophysical Presets */}
      <div
        role="group"
        aria-label="Preajustes astrofísicos de agujeros negros"
        className="flex flex-wrap gap-1.5"
      >
        {BLACK_HOLE_PRESETS.map((preset) => {
          const isSelected = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => applyPreset(preset.id)}
              className={`min-h-6 rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.07em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                isSelected
                  ? 'border-cyan-300 bg-cyan-400/20 text-white'
                  : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-white/35 hover:text-white'
              }`}
            >
              {preset.name.replace(' (Extremal)', '')}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] leading-snug text-slate-300 line-clamp-2">
        <span className="font-mono text-[9.5px] tracking-[0.06em] text-cyan-200 mr-1.5">
          {activePreset.catalogTag} · {activePreset.massLabel}:
        </span>
        {activePreset.summary}
      </p>

      {/* 4 Precision Relativistic Sliders (compact 2x2 across desktop & mobile) */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        <div>
          <div className="flex items-center justify-between font-mono text-[9.5px] sm:text-[10px]">
            <label htmlFor="lab-spin-slider" className="tracking-[0.06em] text-slate-300">
              <span className="uppercase">Espín</span> a*
            </label>
            <span className="font-telemetry text-cyan-200">{spin.toFixed(3)}</span>
          </div>
          <input
            id="lab-spin-slider"
            type="range"
            min={0}
            max={0.998}
            step={0.002}
            value={spin}
            aria-valuetext={`Espín adimensional a estrella igual a ${spin.toFixed(3)}`}
            onChange={(e) => setSpin(parseFloat(e.target.value))}
            style={
              {
                '--attr-min': 0,
                '--attr-max': 0.998,
                '--control-value': spin,
                '--slider-fill-color': '#67e8f9',
              } as React.CSSProperties
            }
            className="bh-slider mt-0.5"
          />
        </div>

        <div>
          <div className="flex items-center justify-between font-mono text-[9.5px] sm:text-[10px]">
            <label htmlFor="lab-accretion-slider" className="uppercase tracking-[0.08em] text-slate-300">
              Acreción
            </label>
            <span className="font-telemetry text-amber-200">{Math.round(accretionRate * 100)}%</span>
          </div>
          <input
            id="lab-accretion-slider"
            type="range"
            min={0.05}
            max={1.5}
            step={0.01}
            value={accretionRate}
            aria-valuetext={`Tasa de acreción al ${Math.round(accretionRate * 100)} por ciento`}
            onChange={(e) => setAccretionRate(parseFloat(e.target.value))}
            style={
              {
                '--attr-min': 0.05,
                '--attr-max': 1.5,
                '--control-value': accretionRate,
                '--slider-fill-color': '#fbbf24',
              } as React.CSSProperties
            }
            className="bh-slider mt-0.5"
          />
        </div>

        <div>
          <div className="flex items-center justify-between font-mono text-[9.5px] sm:text-[10px]">
            <label htmlFor="lab-lensing-slider" className="uppercase tracking-[0.06em] text-slate-300">
              Lente Grav.
            </label>
            <span className="font-telemetry text-sky-200">{lensingStrength.toFixed(2)}×</span>
          </div>
          <input
            id="lab-lensing-slider"
            type="range"
            min={0.25}
            max={2.2}
            step={0.02}
            value={lensingStrength}
            aria-valuetext={`Intensidad de lente gravitacional ${lensingStrength.toFixed(2)} por`}
            onChange={(e) => setLensingStrength(parseFloat(e.target.value))}
            style={
              {
                '--attr-min': 0.25,
                '--attr-max': 2.2,
                '--control-value': lensingStrength,
                '--slider-fill-color': '#38bdf8',
              } as React.CSSProperties
            }
            className="bh-slider mt-0.5"
          />
        </div>

        <div>
          <div className="flex items-center justify-between font-mono text-[9.5px] sm:text-[10px]">
            <label htmlFor="lab-jet-slider" className="uppercase tracking-[0.06em] text-slate-300">
              Jets B-Z
            </label>
            <span className="font-telemetry text-purple-200">{Math.round(jetIntensity * 100)}%</span>
          </div>
          <input
            id="lab-jet-slider"
            type="range"
            min={0}
            max={1.2}
            step={0.02}
            value={jetIntensity}
            aria-valuetext={`Intensidad de jets Blandford-Znajek al ${Math.round(jetIntensity * 100)} por ciento`}
            onChange={(e) => setJetIntensity(parseFloat(e.target.value))}
            style={
              {
                '--attr-min': 0,
                '--attr-max': 1.2,
                '--control-value': jetIntensity,
                '--slider-fill-color': '#c084fc',
              } as React.CSSProperties
            }
            className="bh-slider mt-0.5"
          />
        </div>
      </div>

      {/* Diagnostic overlays & LIGO chirp */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={showGeodesics}
            onClick={toggleGeodesics}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300 ${
              showGeodesics
                ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-white/35'
            }`}
          >
            <Compass className="h-3 w-3" aria-hidden="true" />
            <span>Geodésicas</span>
          </button>

          <button
            type="button"
            aria-pressed={showErgosphere}
            onClick={toggleErgosphere}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300 ${
              showErgosphere
                ? 'border-purple-300 bg-purple-400/25 text-purple-100'
                : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-white/35'
            }`}
          >
            <Orbit className="h-3 w-3" aria-hidden="true" />
            <span>Ergosfera</span>
          </button>

          <button
            type="button"
            onClick={triggerChirp}
            className="inline-flex items-center gap-1 rounded-full border border-sky-300/45 bg-sky-400/15 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-sky-100 transition-colors hover:bg-sky-400/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300"
          >
            <Activity className="h-3 w-3" aria-hidden="true" />
            <span>Chirp LIGO</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleQuality}
            aria-label={`Modo de calidad gráfica: ${qualityMode}`}
            className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-slate-300 hover:border-white/35 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300"
          >
            GPU: {qualityMode}
          </button>

          <button
            type="button"
            onClick={requestCameraReset}
            aria-label="Restablecer órbita de cámara"
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-slate-300 hover:border-white/35 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Centrar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
