import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import type { SimulationType } from '../types';

export function QuadraticSimulation() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(-4);
  const [c, setC] = useState(3);

  const safeA = Math.abs(a) < 0.1 ? 0.1 * (a < 0 ? -1 : 1) : a;
  const delta = b * b - 4 * safeA * c;
  const alpha = -b / (2 * safeA);
  const beta = safeA * alpha * alpha + b * alpha + c;

  const roots: number[] = [];
  if (delta > 0.001) {
    roots.push((-b - Math.sqrt(delta)) / (2 * safeA));
    roots.push((-b + Math.sqrt(delta)) / (2 * safeA));
  } else if (Math.abs(delta) <= 0.001) {
    roots.push(alpha);
  }

  // Coordinate frame: x in [-6, 8], y in [-8, 12]
  const width = 560;
  const height = 320;
  const xMin = -6;
  const xMax = 8;
  const yMin = -8;
  const yMax = 12;

  const toSvgX = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
  const toSvgY = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;

  const points: string[] = [];
  for (let i = 0; i <= 140; i++) {
    const x = xMin + (i / 140) * (xMax - xMin);
    const y = safeA * x * x + b * x + c;
    const clampedY = Math.max(yMin - 4, Math.min(yMax + 4, y));
    points.push(`${toSvgX(x).toFixed(1)},${toSvgY(clampedY).toFixed(1)}`);
  }

  const originX = toSvgX(0);
  const originY = toSvgY(0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h4 className="text-sm font-semibold font-display text-slate-900">
              Courbe représentative de f(x)
            </h4>
            <p className="text-xs font-mono text-slate-600 tabular-nums mt-0.5">
              f(x) = {safeA.toFixed(1)}x² {b >= 0 ? '+' : '-'} {Math.abs(b).toFixed(1)}x {c >= 0 ? '+' : '-'} {Math.abs(c).toFixed(1)}
            </p>
          </div>
          <div className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
            {delta > 0.001 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Δ &gt; 0 · Deux racines réelles</span>
              </>
            ) : Math.abs(delta) <= 0.001 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-blue-700" />
                <span>Δ = 0 · Une racine double</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-amber-700" />
                <span>Δ &lt; 0 · Aucune racine réelle</span>
              </>
            )}
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg bg-[#F7F8FA] border border-slate-200">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block"
            aria-label="Graphique interactif d'une parabole"
          >
            {/* Grid lines */}
            {Array.from({ length: xMax - xMin + 1 }, (_, i) => xMin + i).map((x) => (
              <line
                key={`gx-${x}`}
                x1={toSvgX(x)}
                y1={0}
                x2={toSvgX(x)}
                y2={height}
                stroke={x === 0 ? '#334155' : '#E2E8F0'}
                strokeWidth={x === 0 ? 1.5 : 1}
              />
            ))}
            {Array.from({ length: 11 }, (_, i) => yMin + i * 2).map((y) => (
              <line
                key={`gy-${y}`}
                x1={0}
                y1={toSvgY(y)}
                x2={width}
                y2={toSvgY(y)}
                stroke={y === 0 ? '#334155' : '#E2E8F0'}
                strokeWidth={y === 0 ? 1.5 : 1}
              />
            ))}

            {/* Axis labels */}
            <text x={width - 14} y={originY - 6} fontSize="11" fill="#475569" fontFamily="IBM Plex Mono">x</text>
            <text x={originX + 6} y={14} fontSize="11" fill="#475569" fontFamily="IBM Plex Mono">y</text>

            {/* Symmetry axis */}
            <line
              x1={toSvgX(alpha)}
              y1={0}
              x2={toSvgX(alpha)}
              y2={height}
              stroke="#94A3B8"
              strokeDasharray="4 4"
              strokeWidth="1"
            />

            {/* Parabola path */}
            <polyline
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.5"
              strokeLinejoin="round"
              points={points.join(' ')}
            />

            {/* Roots */}
            {roots.map((r, idx) => (
              <g key={`root-${idx}`}>
                <circle
                  cx={toSvgX(r)}
                  cy={originY}
                  r="5.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={toSvgX(r)}
                  y={originY + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#065F46"
                  fontFamily="IBM Plex Mono"
                >
                  {r.toFixed(1)}
                </text>
              </g>
            ))}

            {/* Vertex */}
            {beta >= yMin && beta <= yMax && alpha >= xMin && alpha <= xMax && (
              <g>
                <circle
                  cx={toSvgX(alpha)}
                  cy={toSvgY(beta)}
                  r="5.5"
                  fill="#1D4ED8"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={toSvgX(alpha)}
                  y={toSvgY(beta) + (safeA > 0 ? 18 : -10)}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#1E3A8A"
                  fontFamily="IBM Plex Mono"
                >
                  S({alpha.toFixed(1)} ; {beta.toFixed(1)})
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold font-display text-slate-900">Paramètres</h4>
            <button
              type="button"
              onClick={() => {
                setA(1);
                setB(-4);
                setC(3);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser
            </button>
          </div>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Coefficient a</span>
              <span className="font-mono tabular-nums text-slate-900">{safeA.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="-3"
              max="3"
              step="0.5"
              value={a}
              onChange={(e) => setA(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Coefficient b</span>
              <span className="font-mono tabular-nums text-slate-900">{b.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="-8"
              max="8"
              step="1"
              value={b}
              onChange={(e) => setB(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Constante c</span>
              <span className="font-mono tabular-nums text-slate-900">{c.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="-6"
              max="8"
              step="1"
              value={c}
              onChange={(e) => setC(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </label>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-600">Discriminant (Δ)</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">{delta.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Sommet S(α ; β)</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              ({alpha.toFixed(2)} ; {beta.toFixed(2)})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Racines réelles</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {roots.length === 0 ? 'Aucune' : roots.map((r) => r.toFixed(2)).join(' ; ')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CircuitSimulation() {
  const [voltage, setVoltage] = useState(12);
  const [resistance, setResistance] = useState(24);

  const current = voltage / resistance; // Amperes
  const power = voltage * current; // Watts
  const highLoad = current > 1.0 || power > 15;
  const animDuration = Math.max(0.45, Math.min(4.5, 1.4 / Math.max(0.15, current)));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h4 className="text-sm font-semibold font-display text-slate-900">
              Schéma électrique interactif (Loi d’Ohm)
            </h4>
            <p className="text-xs font-mono text-slate-600 mt-0.5">U = R × I · P = U × I</p>
          </div>
          <div className="text-xs font-medium flex items-center gap-1.5 text-slate-700">
            {highLoad ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-700" />
                <span>Charge élevée · Vérifier le calibre</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Régime nominal</span>
              </>
            )}
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-lg bg-[#F7F8FA] border border-slate-200">
          <svg viewBox="0 0 560 280" className="w-full h-auto block" aria-label="Schéma de circuit électrique">
            {/* Wire loop */}
            <rect
              x="90"
              y="55"
              width="380"
              height="170"
              rx="14"
              fill="none"
              stroke="#334155"
              strokeWidth="3"
            />

            {/* Animated current dots */}
            {[0, 0.25, 0.5, 0.75].map((offset) => (
              <circle key={offset} r="5" fill={highLoad ? '#B45309' : '#1D4ED8'}>
                <animateMotion
                  dur={`${animDuration}s`}
                  repeatCount="indefinite"
                  begin={`${-offset * animDuration}s`}
                  path="M 90 69 L 470 69 L 470 211 L 90 211 Z"
                />
              </circle>
            ))}

            {/* Voltage Source on left */}
            <rect x="64" y="106" width="52" height="68" rx="8" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2" />
            <text x="90" y="135" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1E3A8A" fontFamily="IBM Plex Mono">
              U
            </text>
            <text x="90" y="155" textAnchor="middle" fontSize="11" fill="#334155" fontFamily="IBM Plex Mono">
              {voltage} V
            </text>

            {/* Resistor on top */}
            <rect x="215" y="34" width="130" height="42" rx="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
            <text x="280" y="54" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0F172A" fontFamily="IBM Plex Mono">
              R = {resistance} Ω
            </text>
            <text x="280" y="69" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="DM Sans">
              Conducteur ohmique
            </text>

            {/* Ammeter on right */}
            <circle cx="470" cy="140" r="32" fill="#FFFFFF" stroke={highLoad ? '#B45309' : '#047857'} strokeWidth="2" />
            <text x="470" y="138" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0F172A" fontFamily="IBM Plex Mono">
              A
            </text>
            <text x="470" y="154" textAnchor="middle" fontSize="10" fill="#334155" fontFamily="IBM Plex Mono">
              {current.toFixed(2)}A
            </text>

            {/* Bottom info */}
            <rect x="200" y="205" width="160" height="40" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <text x="280" y="229" textAnchor="middle" fontSize="12" fill="#1E293B" fontFamily="IBM Plex Mono">
              P = {power.toFixed(2)} W
            </text>
          </svg>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold font-display text-slate-900">Contrôles</h4>
            <button
              type="button"
              onClick={() => {
                setVoltage(12);
                setResistance(24);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser
            </button>
          </div>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Tension U (Volts)</span>
              <span className="font-mono tabular-nums text-slate-900">{voltage} V</span>
            </div>
            <input
              type="range"
              min="3"
              max="24"
              step="1"
              value={voltage}
              onChange={(e) => setVoltage(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Résistance R (Ohms)</span>
              <span className="font-mono tabular-nums text-slate-900">{resistance} Ω</span>
            </div>
            <input
              type="range"
              min="6"
              max="100"
              step="2"
              value={resistance}
              onChange={(e) => setResistance(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </label>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-600">Intensité (I = U / R)</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">{current.toFixed(2)} A</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Puissance (P = U × I)</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">{power.toFixed(2)} W</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Résistance équivalente</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">{resistance} Ω</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const SYNTHESIS_STEPS = [
  {
    id: 'corpus',
    title: '01. Analyse du corpus',
    prompt: 'Relevez la thèse centrale de chaque document et identifiez deux points de tension ou de convergence.',
    tip: 'Notez toujours le nom de l’auteur, la date et le genre du document dans vos notes préparatoires.',
  },
  {
    id: 'prob',
    title: '02. Formulation de la problématique',
    prompt: 'Transformez votre constat en une question ouverte qui ne se répond ni par oui ni par non.',
    tip: 'Privilégiez des formulations comme « Dans quelle mesure… » ou « Comment expliquer que… ».',
  },
  {
    id: 'plan',
    title: '03. Construction du plan',
    prompt: 'Organisez 2 ou 3 axes thématiques où chaque paragraphe confronte au moins deux documents.',
    tip: 'Évitez de consacrer une partie entière à un seul texte.',
  },
  {
    id: 'trans',
    title: '04. Transitions et bilan',
    prompt: 'Rédigez une phrase de bilan à la fin de chaque partie avant d’annoncer la suivante.',
    tip: 'La conclusion répond directement à la problématique sans ajouter de nouvel argument.',
  },
];

export function StepsSimulation() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const current = SYNTHESIS_STEPS[activeIndex];
  const completedCount = SYNTHESIS_STEPS.filter((s) => (notes[s.id] || '').trim().length > 10).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-2">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold font-display text-slate-900">Atelier de plan</h4>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {completedCount}/{SYNTHESIS_STEPS.length} étapes
          </span>
        </div>
        {SYNTHESIS_STEPS.map((step, idx) => {
          const isDone = (notes[step.id] || '').trim().length > 10;
          const active = idx === activeIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`w-full text-left px-3.5 py-3 rounded-lg border transition-colors ${
                active
                  ? 'border-blue-700 bg-blue-50/60 text-slate-900'
                  : 'border-transparent hover:bg-slate-50 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{step.title}</span>
                {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
        <div>
          <h4 className="text-base font-semibold font-display text-slate-900">{current.title}</h4>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">{current.prompt}</p>
          <p className="text-xs text-slate-500 mt-2">Conseil méthodologique : {current.tip}</p>

          <textarea
            value={notes[current.id] || ''}
            onChange={(e) => setNotes((prev) => ({ ...prev, [current.id]: e.target.value }))}
            placeholder="Rédigez votre brouillon pour cette étape…"
            rows={5}
            className="w-full mt-4 rounded-lg border border-slate-200 bg-[#F7F8FA] p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Étape précédente
          </button>
          <button
            type="button"
            disabled={activeIndex === SYNTHESIS_STEPS.length - 1}
            onClick={() => setActiveIndex((i) => Math.min(SYNTHESIS_STEPS.length - 1, i + 1))}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Étape suivante
          </button>
        </div>
      </div>
    </div>
  );
}

export function CourseSimulation({ type }: { type: SimulationType }) {
  if (type === 'quadratic') return <QuadraticSimulation />;
  if (type === 'circuit') return <CircuitSimulation />;
  return <StepsSimulation />;
}
