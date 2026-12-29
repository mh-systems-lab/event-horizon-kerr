'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Flame, Layers, Orbit, X } from 'lucide-react';
import { BLACK_HOLE_CHAPTERS } from '@/data/blackHoleData';
import { computeKerrMetrics } from '@/physics/kerrPhysics';
import { useBlackHoleStore } from '@/store/useBlackHoleStore';
import type { AnatomicalLayer, DepthLevel } from '@/types/blackHole';

/**
 * Native HTML <dialog> Astrophysics & General Relativity Dossier:
 * - Native top-layer showModal(), Esc dismissal, closedby="any" + pointer fallback
 * - Essential vs Astrophysics technical depth toggle
 * - Interactive concentric radial anatomy SVG & live Kerr telemetry
 */
export function BlackHoleDeepDiveDialog() {
  const deepDiveChapterIndex = useBlackHoleStore((s) => s.deepDiveChapterIndex);
  const depthLevel = useBlackHoleStore((s) => s.depthLevel);
  const spin = useBlackHoleStore((s) => s.spin);
  const massSolar = useBlackHoleStore((s) => s.massSolar);
  const setDepthLevel = useBlackHoleStore((s) => s.setDepthLevel);
  const closeDeepDive = useBlackHoleStore((s) => s.closeDeepDive);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);

  const chapter =
    deepDiveChapterIndex !== null
      ? BLACK_HOLE_CHAPTERS[deepDiveChapterIndex] ?? null
      : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (chapter) {
      setSelectedLayerId(chapter.anatomicalLayers[0]?.id ?? null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [chapter]);

  // Light-dismiss fallback when HTMLDialogElement.closedBy is unsupported (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleNativeClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    if (useBlackHoleStore.getState().deepDiveChapterIndex !== null) {
      closeDeepDive();
    }
  };

  const orderedLayers: AnatomicalLayer[] = chapter
    ? [...chapter.anatomicalLayers].sort((a, b) => b.radiusFraction - a.radiusFraction)
    : [];

  const activeLayer =
    chapter?.anatomicalLayers.find((layer) => layer.id === selectedLayerId) ??
    chapter?.anatomicalLayers[0] ??
    null;

  const metrics = computeKerrMetrics(spin, massSolar);

  const depthOptions: ReadonlyArray<{ id: DepthLevel; label: string }> = [
    { id: 'essential', label: 'ESENCIAL · DIVULGACIÓN' },
    { id: 'astrophysics', label: 'ASTROFÍSICO · RELATIVIDAD' },
  ];

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as React.HTMLAttributes<HTMLDialogElement>)}
      aria-labelledby={titleId}
      onClose={handleNativeClose}
      className="bh-dialog m-auto w-[min(94vw,980px)] max-h-[88dvh] rounded-3xl border border-white/15 bg-[#060913]/96 p-0 text-slate-100 shadow-[0_32px_120px_rgba(0,0,0,0.9)] backdrop:bg-black/78 backdrop:backdrop-blur-md overflow-hidden"
    >
      {chapter && (
        <div className="flex max-h-[88dvh] flex-col">
          <header className="flex flex-col gap-4 border-b border-white/10 bg-[#080C18]/95 px-6 py-5 sm:px-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300">
                  <span>Expediente Relativista</span>
                  <span className="text-white/25" aria-hidden="true">
                    |
                  </span>
                  <span className="text-slate-300">{chapter.actLabel}</span>
                </div>
                <h1
                  id={titleId}
                  className="mt-1.5 editorial-heading text-2xl sm:text-3xl text-white font-normal"
                >
                  {chapter.deepDiveTitle}
                </h1>
              </div>

              <button
                type="button"
                autoFocus
                aria-label="Cerrar expediente"
                onClick={() => dialogRef.current?.close()}
                className="shrink-0 inline-flex items-center justify-center rounded-full border border-white/15 bg-white/[0.06] p-2.5 text-slate-200 transition-colors hover:border-cyan-300/50 hover:bg-white/[0.12] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Nivel de profundidad científica"
                className="inline-flex flex-wrap items-center rounded-full border border-white/12 bg-[#04060E] p-1"
              >
                {depthOptions.map((option) => {
                  const active = depthLevel === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDepthLevel(option.id)}
                      className={`rounded-full px-3.5 py-1.5 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                        active
                          ? 'bg-cyan-400/20 text-cyan-100 border border-cyan-300/45'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <span className="font-mono text-[11px] text-slate-400">
                {chapter.telemetryTag}
              </span>
            </div>
          </header>

          <div className="overflow-y-auto overscroll-contain px-6 py-6 sm:px-8 sm:py-7 space-y-7">
            {/* Mode-specific synthesis + live Kerr metrics */}
            <section className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 space-y-4">
              {depthLevel === 'essential' ? (
                <>
                  <p className="editorial-body text-sm sm:text-base leading-relaxed text-slate-100">
                    {chapter.essentialSummary}
                  </p>
                  <ul className="space-y-2 border-t border-white/10 pt-3.5">
                    {chapter.essentialBullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-300"
                      >
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: chapter.accentColor }}
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="editorial-body text-sm sm:text-base leading-relaxed text-slate-100">
                    {chapter.astrophysicsSummary}
                  </p>
                  <div className="rounded-xl border border-cyan-300/25 bg-[#03050B] p-4">
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300/85">
                      Formulación relativista
                    </div>
                    <div className="mt-2 overflow-x-auto font-mono text-sm sm:text-base text-white">
                      {chapter.astrophysicsEquation}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {chapter.astrophysicsEquationNote}
                    </p>
                  </div>
                </>
              )}

              {/* Live Kerr state metrics strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-white/10 pt-4">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.1em] text-slate-400">
                    <span className="uppercase">Espín Kerr</span> a*
                  </div>
                  <div className="mt-0.5 font-telemetry text-xs sm:text-sm text-cyan-200">
                    {spin.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] tracking-[0.1em] text-slate-400">
                    <span className="uppercase">Horizonte</span> r₊
                  </div>
                  <div className="mt-0.5 font-telemetry text-xs sm:text-sm text-white">
                    {metrics.rPlusRg.toFixed(3)} r_g
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                    ISCO Prógrada
                  </div>
                  <div className="mt-0.5 font-telemetry text-xs sm:text-sm text-amber-200">
                    {metrics.rIscoProRg.toFixed(3)} r_g
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] tracking-[0.1em] text-slate-400">
                    <span className="uppercase">Sombra Crítica</span> b_c
                  </div>
                  <div className="mt-0.5 font-telemetry text-xs sm:text-sm text-purple-200">
                    {metrics.bCritProRg.toFixed(2)}–{metrics.bCritRetroRg.toFixed(2)} r_g
                  </div>
                </div>
              </div>
            </section>

            <p className="editorial-body text-sm sm:text-base leading-relaxed text-slate-300">
              {chapter.deepDiveIntro}
            </p>

            {/* Interactive SVG Spacetime Anatomy */}
            {orderedLayers.length > 0 && (
              <section
                aria-label="Sección transversal relativista interactiva"
                className="rounded-2xl border border-white/12 bg-[#03050B]/90 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-cyan-300">
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    <span>Geometría Radial de Kerr</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    Selecciona cada superficie crítica
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-center">
                  <div className="flex justify-center">
                    <svg
                      viewBox="0 0 260 260"
                      role="img"
                      aria-label={`Anatomía radial de ${chapter.title}`}
                      className="w-56 h-56 sm:w-64 sm:h-64 select-none"
                    >
                      {orderedLayers.map((layer) => {
                        const r = Math.max(16, Math.min(114, layer.radiusFraction * 114));
                        const isSelected = activeLayer?.id === layer.id;
                        return (
                          <g
                            key={layer.id}
                            onMouseEnter={() => setSelectedLayerId(layer.id)}
                            onClick={() => setSelectedLayerId(layer.id)}
                            className="cursor-pointer"
                          >
                            <circle
                              cx={130}
                              cy={130}
                              r={r}
                              fill={layer.color}
                              fillOpacity={isSelected ? 0.52 : 0.22}
                              stroke={isSelected ? '#ffffff' : layer.color}
                              strokeWidth={isSelected ? 2.5 : 1.2}
                            />
                          </g>
                        );
                      })}
                      <line
                        x1={130}
                        y1={130}
                        x2={246}
                        y2={130}
                        stroke="rgba(255,255,255,0.25)"
                        strokeDasharray="3 3"
                        className="pointer-events-none"
                      />
                    </svg>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-1.5">
                      {chapter.anatomicalLayers.map((layer) => {
                        const isSelected = activeLayer?.id === layer.id;
                        return (
                          <button
                            key={layer.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedLayerId(layer.id)}
                            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                              isSelected
                                ? 'border-white bg-white/12 text-white'
                                : 'border-white/12 bg-white/[0.03] text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: layer.color }}
                              aria-hidden="true"
                            />
                            <span>{layer.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    {activeLayer && (
                      <div className="rounded-xl border border-white/12 bg-white/[0.04] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="font-serif text-xl text-white">
                            {activeLayer.name}
                          </h2>
                          <span className="font-mono text-[11px] text-cyan-200">
                            {activeLayer.formula}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                          <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                            <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                              Régimen
                            </div>
                            <div className="mt-0.5 text-slate-100">{activeLayer.temperature}</div>
                          </div>
                          <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                            <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                              Mecanismo
                            </div>
                            <div className="mt-0.5 text-amber-200 inline-flex items-center gap-1">
                              <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{activeLayer.process}</span>
                            </div>
                          </div>
                        </div>

                        <p className="text-sm leading-relaxed text-slate-300">
                          {activeLayer.description}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Deep-dive scientific sections */}
            <div className="space-y-4">
              {chapter.deepDiveSections.map((section, idx) => (
                <section
                  key={idx}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3"
                >
                  <h2 className="font-serif text-xl text-white">{section.subtitle}</h2>
                  <p className="editorial-body text-sm leading-relaxed text-slate-300">
                    {section.content}
                  </p>
                  {section.equation && (
                    <div className="rounded-xl border border-cyan-300/20 bg-[#03050B] px-4 py-3 font-mono text-xs sm:text-sm text-cyan-100 overflow-x-auto">
                      {section.equationLabel && (
                        <div className="text-[10px] uppercase tracking-[0.16em] text-cyan-400/80 mb-1">
                          {section.equationLabel}
                        </div>
                      )}
                      <div>{section.equation}</div>
                    </div>
                  )}
                </section>
              ))}
            </div>

            <aside className="rounded-2xl border border-amber-300/25 bg-amber-400/[0.06] p-5 flex items-start gap-3.5">
              <Orbit className="h-5 w-5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-200">
                  Escala Comparativa & Contexto Observacional
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                  {chapter.comparisonNote}
                </p>
              </div>
            </aside>
          </div>
        </div>
      )}
    </dialog>
  );
}
