import { useEffect, useRef, useState } from 'react';
import { Compass, ExternalLink, RefreshCw, RotateCw, Send, Sparkles, Star } from 'lucide-react';
import type {
  AgeGroup,
  IdeaPackage,
  RouletteGenerationResult,
  RouletteSlice,
  UserProfile,
} from '../types';
import { ambientAudio } from '../utils/ambientMusic';
import { buildStaticPagesRoulette, isStaticPagesHost } from '../utils/staticFallback';

interface RouletteSectionProps {
  user: UserProfile | null;
  token: string | null;
  onUseIdeaForPublication: (idea: IdeaPackage) => void;
  onUseIdeaForImprove: (idea: IdeaPackage) => void;
  onUseIdeaForWordSearch: (idea: IdeaPackage) => void;
  onExploreTheme: (theme: string) => void;
  onRateIdea: (idea: IdeaPackage, score: number) => Promise<void>;
  onOpenAuth: () => void;
}

const CHANNEL_PREVIEW = [
  { name: 'Cultura Pop + Deportes', desc: 'Cruces entre torneos deportivos, cine y fenómenos actuales' },
  { name: 'Política Mundial + Ficción', desc: 'Dilemas internacionales mezclados con mundos especulativos' },
  { name: 'Ciencia + Objetos Cotidianos', desc: 'Inventos reales cruzados con artefactos de la vida diaria' },
  { name: 'Arte + Música + Folclore', desc: 'Ritmos, pintura, danza y tradiciones de distintas naciones' },
  { name: 'Mecánicas Híbridas', desc: 'Reglas interactivas y restricciones narrativas contrastadas' },
];

const AGE_LABELS: Record<AgeGroup, string> = {
  child: 'Infantil (<13 años)',
  teen: 'Adolescente (13–17 años)',
  adult: 'Adulto (18–35 años)',
  senior: 'Adulto Mayor (36+ años)',
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function RouletteSection({
  user,
  token,
  onUseIdeaForPublication,
  onUseIdeaForImprove,
  onUseIdeaForWordSearch,
  onExploreTheme,
  onRateIdea,
  onOpenAuth,
}: RouletteSectionProps) {
  const [guestAge, setGuestAge] = useState<AgeGroup>('teen');
  const [guestOccupation, setGuestOccupation] = useState('Creador explorador');
  const [rouletteData, setRouletteData] = useState<RouletteGenerationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedSlice, setSelectedSlice] = useState<RouletteSlice | null>(null);
  const [activeAgentIndex, setActiveAgentIndex] = useState(0);
  const [myIdeaVote, setMyIdeaVote] = useState<number | null>(null);
  const [voteSaved, setVoteSaved] = useState(false);

  const animRef = useRef<number | null>(null);
  const rotationRef = useRef(0);

  const effectiveAge = user ? user.ageGroup : guestAge;
  const effectiveOccupation = user ? user.occupation : guestOccupation;

  useEffect(() => {
    if (!loading) return;
    const interval = window.setInterval(() => {
      setActiveAgentIndex((prev) => (prev + 1) % CHANNEL_PREVIEW.length);
    }, 520);
    return () => window.clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    return () => {
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, []);

  async function handleGenerateWheel() {
    if (isSpinning) return;
    setLoading(true);
    setError('');
    setSelectedSlice(null);
    setMyIdeaVote(null);
    setVoteSaved(false);

    try {
      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 420));
        const result = buildStaticPagesRoulette(effectiveAge, effectiveOccupation);
        setRouletteData(result);
        return;
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch('/api/roulette/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ageGroup: effectiveAge,
          occupation: effectiveOccupation,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const result = buildStaticPagesRoulette(effectiveAge, effectiveOccupation);
        setRouletteData(result);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo generar la ruleta.');
      }
      setRouletteData(data as RouletteGenerationResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al conectar con los canales de búsqueda.');
    } finally {
      setLoading(false);
    }
  }

  function handleSpinWheel() {
    if (!rouletteData || rouletteData.slices.length === 0 || isSpinning || loading) return;

    const slices = rouletteData.slices;
    const count = slices.length;
    const sliceAngle = 360 / count;
    const winningIndex = Math.floor(Math.random() * count);

    const sliceCenter = winningIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.55);
    const targetMod = ((360 - (sliceCenter + jitter)) % 360 + 360) % 360;

    const currentRot = rotationRef.current;
    const currentMod = ((currentRot % 360) + 360) % 360;
    const deltaToTarget = ((targetMod - currentMod) + 360) % 360;
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 2));
    const finalRotation = currentRot + extraSpins + deltaToTarget;

    setIsSpinning(true);
    setSelectedSlice(null);
    setMyIdeaVote(null);
    setVoteSaved(false);

    const duration = 4200;
    const startTime = performance.now();
    const startRot = currentRot;
    let lastSliceTick = Math.floor(startRot / sliceAngle);

    function step(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4.2);
      const nextRot = startRot + (finalRotation - startRot) * eased;

      rotationRef.current = nextRot;
      setRotation(nextRot);

      const currentTickBucket = Math.floor(nextRot / sliceAngle);
      if (currentTickBucket !== lastSliceTick) {
        lastSliceTick = currentTickBucket;
        ambientAudio.playTick();
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        setIsSpinning(false);
        setSelectedSlice(slices[winningIndex]);
        ambientAudio.playVictoryChime();
      }
    }

    animRef.current = requestAnimationFrame(step);
  }

  async function handleVote(score: number) {
    if (!selectedSlice) return;
    setMyIdeaVote(score);
    await onRateIdea(selectedSlice.ideaPackage, score);
    setVoteSaved(true);
  }

  const slices = rouletteData?.slices ?? [];

  return (
    <section id="ruleta" className="py-12 sm:py-16 border-b border-[#E2E6F0] dark:border-[#242E4A] bg-[#F6F7FB] dark:bg-[#0B0F1A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-sm font-semibold text-[#2541B2] dark:text-[#849DFF] mb-2">
              Mezcla cruzada por subagentes
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance]">
              Ruleta de Combinaciones Únicas
            </h2>
            <p className="text-base text-[#475069] dark:text-[#A8B3CF] mt-2 max-w-2xl">
              Cada gajo choca disciplinas distintas entre sí —deportes con ficción, política mundial con música y objetos cotidianos— bajo nombres propios del estilo Zaravia.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateWheel}
            disabled={loading || isSpinning}
            className="px-5 py-3 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center gap-2 self-start md:self-auto cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading
              ? 'Mezclando canales...'
              : rouletteData
                ? 'Generar otra mezcla'
                : 'Cargar ruleta inteligente'}
          </button>
        </div>

        {/* Profile Calibration Bar */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                Calibración según tu perfil
              </h3>
              <p className="text-sm text-[#475069] dark:text-[#A8B3CF]">
                {user
                  ? `Cuenta activa: ${AGE_LABELS[user.ageGroup]} · Oficio: ${user.occupation}`
                  : 'Modo visitante: elige tu rango de edad y oficio temporal, o inicia sesión para guardarlo.'}
              </p>
            </div>

            {user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 text-sm font-semibold bg-[#F1F3F9] dark:bg-[#1B233A] border border-[#E2E6F0] dark:border-[#2C3757] rounded-xl hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB] transition-colors cursor-pointer self-start lg:self-auto whitespace-nowrap"
              >
                Ajustar perfil
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <select
                  aria-label="Rango de edad del visitante"
                  value={guestAge}
                  onChange={(e) => setGuestAge(e.target.value as AgeGroup)}
                  className="px-3 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                >
                  <option value="child">Infantil (&lt;13 años)</option>
                  <option value="teen">Adolescente (13–17 años)</option>
                  <option value="adult">Adulto (18–35 años)</option>
                  <option value="senior">Adulto Mayor (36+ años)</option>
                </select>
                <input
                  type="text"
                  aria-label="Tu labor u oficio"
                  value={guestOccupation}
                  onChange={(e) => setGuestOccupation(e.target.value)}
                  placeholder="Tu oficio o labor..."
                  className="px-3 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] min-w-[190px]"
                />
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-8 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-sm text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Main Roulette + Package Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Zaravia Compass Wheel Stage */}
          <div className="lg:col-span-6 flex flex-col items-center bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] rounded-2xl p-6 sm:p-8">
            <div className="relative w-full max-w-[400px] aspect-square flex items-center justify-center">
              <div
                className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 drop-shadow-sm"
                aria-hidden="true"
              >
                <svg width="32" height="36" viewBox="0 0 32 36">
                  <path
                    d="M16 35 L3 6 Q16 0 29 6 Z"
                    fill="#E84E3C"
                    stroke="#121629"
                    strokeWidth="2.5"
                  />
                  <circle cx="16" cy="11" r="3.5" fill="#FFFFFF" stroke="#121629" strokeWidth="1.5" />
                </svg>
              </div>

              {slices.length > 0 ? (
                <svg
                  viewBox="0 0 400 400"
                  className="w-full h-full select-none"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                  }}
                >
                  <circle cx="200" cy="200" r="196" fill="#121629" />
                  <circle cx="200" cy="200" r="186" fill="#F6F7FB" stroke="#E89B26" strokeWidth="2.5" />

                  {slices.map((slice, idx) => {
                    const angle = 360 / slices.length;
                    const startAngle = idx * angle;
                    const endAngle = startAngle + angle;
                    const midAngle = startAngle + angle / 2;
                    const path = describeSlice(200, 200, 178, startAngle, endAngle);

                    return (
                      <g key={slice.id}>
                        <path d={path} fill={slice.color} stroke="#FFFFFF" strokeWidth="2" />
                        <g transform={`rotate(${midAngle} 200 200)`}>
                          <text
                            x="200"
                            y="58"
                            fill={slice.textColor}
                            fontSize="11"
                            fontWeight="700"
                            textAnchor="middle"
                            transform="rotate(90 200 58)"
                            style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                          >
                            {slice.label.length > 17 ? `${slice.label.slice(0, 16)}…` : slice.label}
                          </text>
                        </g>
                      </g>
                    );
                  })}

                  <circle cx="200" cy="200" r="34" fill="#121629" stroke="#FFFFFF" strokeWidth="3" />
                  <circle cx="200" cy="200" r="18" fill="#E84E3C" />
                  <circle cx="200" cy="200" r="6" fill="#E89B26" />
                </svg>
              ) : (
                <div className="w-full h-full rounded-full border-2 border-dashed border-[#CBD2E6] dark:border-[#344166] bg-[#F6F7FB] dark:bg-[#0E1424] flex flex-col items-center justify-center p-8 text-center">
                  <Compass className="w-12 h-12 text-[#2541B2] dark:text-[#849DFF] mb-3" />
                  <p className="font-display text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                    {loading ? 'Cruzando mundos distintos...' : 'Ruleta lista para girar'}
                  </p>
                  <p className="text-sm text-[#475069] dark:text-[#A8B3CF] mt-1 max-w-xs">
                    {loading
                      ? `Procesando: ${CHANNEL_PREVIEW[activeAgentIndex]?.name}`
                      : 'Pulsa el botón para generar 12 gajos donde chocan deportes, ficción, política y arte.'}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 w-full max-w-[400px] flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={slices.length > 0 ? handleSpinWheel : handleGenerateWheel}
                disabled={loading || isSpinning}
                className="flex-1 py-3.5 px-6 bg-[#E84E3C] hover:bg-[#D13B29] disabled:opacity-60 text-white font-bold text-base rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCw className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`} />
                {loading
                  ? 'Preparando mezcla...'
                  : isSpinning
                    ? 'Girando...'
                    : slices.length > 0
                      ? 'Girar la ruleta'
                      : 'Activar ruleta híbrida'}
              </button>
            </div>
          </div>

          {/* Right: Winning Package + 1-10 Rating */}
          <div className="lg:col-span-6 space-y-6">
            {selectedSlice ? (
              <div className="bg-white dark:bg-[#13192B] border border-[#121629] dark:border-[#3A4A78] rounded-2xl p-6 sm:p-7 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475069] dark:text-[#A8B3CF] mb-2">
                  <span className="font-semibold text-[#E84E3C] dark:text-[#FF7868]">{selectedSlice.ideaPackage.channel}</span>
                  <span>{selectedSlice.ideaPackage.toneSummary}</span>
                </div>

                <h3 className="font-display text-3xl font-extrabold text-[#121629] dark:text-[#EFF3FB] mb-4">
                  {selectedSlice.ideaPackage.randomName}
                </h3>

                {/* Related Themes */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475069] dark:text-[#A8B3CF] mb-5">
                  <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">Temas mezclados:</span>
                  {selectedSlice.ideaPackage.relatedThemes.map((t, idx) => (
                    <span key={t} className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onExploreTheme(t)}
                        className="text-[#2541B2] dark:text-[#849DFF] hover:underline font-semibold cursor-pointer"
                      >
                        {t}
                      </button>
                      {idx < selectedSlice.ideaPackage.relatedThemes.length - 1 && (
                        <span aria-hidden="true">·</span>
                      )}
                    </span>
                  ))}
                </div>

                <div className="space-y-5">
                  <div>
                    <p className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] mb-1">
                      01. Situación o conflicto híbrido
                    </p>
                    <p className="text-sm sm:text-base text-[#121629] dark:text-[#EFF3FB] leading-relaxed">
                      {selectedSlice.ideaPackage.situation}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#252F4B]">
                    <p className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] mb-2.5">
                      02. Cuatro elementos distintos entre sí
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedSlice.ideaPackage.elements.map((el, i) => (
                        <div
                          key={`${el}-${i}`}
                          className="px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#192138] border border-[#E2E6F0] dark:border-[#283354] text-sm font-medium text-[#121629] dark:text-[#EFF3FB]"
                        >
                          <span className="font-mono-tabular text-xs text-[#E84E3C] dark:text-[#FF7868] mr-2">0{i + 1}</span>
                          {el}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#252F4B]">
                    <p className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] mb-1">
                      03. Mecánica obligatoria
                    </p>
                    <p className="text-sm sm:text-base font-medium text-[#121629] dark:text-[#EFF3FB] bg-[#EEF2FF] dark:bg-[#1B264B] p-3.5 rounded-xl border border-[#DCE3FA] dark:border-[#324584]">
                      {selectedSlice.ideaPackage.mechanic}
                    </p>
                  </div>

                  {/* Vote 1 to 10 for the Generated Idea */}
                  <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#252F4B]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-[#121629] dark:text-[#EFF3FB] inline-flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 text-[#E89B26] fill-[#E89B26]" />
                        Vota del 1 al 10 qué tan buena fue esta idea
                      </span>
                      {voteSaved && myIdeaVote && (
                        <span className="text-xs font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">
                          Voto guardado: {myIdeaVote}/10
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => handleVote(num)}
                          className={`py-2 rounded-lg font-mono-tabular text-xs font-bold transition-colors cursor-pointer ${
                            myIdeaVote === num
                              ? 'bg-[#E84E3C] text-white'
                              : 'bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB]'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  {selectedSlice.ideaPackage.sources.length > 0 && (
                    <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#252F4B]">
                      <p className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] mb-2">
                        Fuentes web consultadas
                      </p>
                      <ul className="space-y-1.5">
                        {selectedSlice.ideaPackage.sources.map((src) => (
                          <li key={src.uri}>
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-[#2541B2] dark:text-[#849DFF] hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate max-w-[420px]">{src.title}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#252F4B] flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onUseIdeaForPublication(selectedSlice.ideaPackage)}
                      className="px-4 py-2.5 bg-[#E84E3C] hover:bg-[#D13B29] text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Publicar obra con esta idea
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseIdeaForImprove(selectedSlice.ideaPackage)}
                      className="px-4 py-2.5 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] text-white text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      Mejorar con subagentes
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseIdeaForWordSearch(selectedSlice.ideaPackage)}
                      className="px-4 py-2.5 bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB] text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-[#2541B2] dark:text-[#849DFF]" />
                      Usar en Sopa de Letras
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] rounded-2xl p-6 sm:p-7">
                <h3 className="font-display text-xl font-bold text-[#121629] dark:text-[#EFF3FB] mb-2">
                  Por qué la mezcla hace la magia
                </h3>
                <p className="text-sm text-[#475069] dark:text-[#A8B3CF] mb-5">
                  En Zaravia ningún resultado encierra tus ideas en una sola categoría. Al caer la aguja recibirás:
                </p>
                <ol className="space-y-3 text-sm text-[#121629] dark:text-[#EFF3FB]">
                  <li className="flex gap-3">
                    <span className="font-mono-tabular font-bold text-[#E84E3C] dark:text-[#FF7868]">01.</span>
                    <span>Un nombre inventado y memorable estilo Zaravia para bautizar tu obra.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono-tabular font-bold text-[#E84E3C] dark:text-[#FF7868]">02.</span>
                    <span>Una situación donde chocan al menos dos disciplinas o épocas opuestas.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono-tabular font-bold text-[#E84E3C] dark:text-[#FF7868]">03.</span>
                    <span>Cuatro elementos dispares (deporte, ficción, política, música u objetos reales).</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono-tabular font-bold text-[#E84E3C] dark:text-[#FF7868]">04.</span>
                    <span>Una mecánica accionable y votación del 1 al 10 para medir la fuerza de la idea.</span>
                  </li>
                </ol>
              </div>
            )}

            {/* Sub-Agent Channel Pipeline Status */}
            <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] rounded-2xl p-5 sm:p-6">
              <h4 className="font-display text-base font-bold text-[#121629] dark:text-[#EFF3FB] mb-3">
                Canales híbridos conectados
              </h4>
              <div className="divide-y divide-[#EEF1F8] dark:divide-[#242E4A]">
                {(rouletteData?.agentReports ?? CHANNEL_PREVIEW.map((c, i) => ({
                  id: `preview-${i}`,
                  channelName: c.name,
                  focus: c.desc,
                  status: 'idle' as const,
                  itemsFound: 0,
                  sourcesCount: 0,
                  durationMs: 0,
                }))).map((agent, idx) => (
                  <div key={agent.id} className="py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#121629] dark:text-[#EFF3FB] truncate">{agent.channelName}</p>
                      <p className="text-xs text-[#475069] dark:text-[#A8B3CF] truncate">{agent.focus}</p>
                    </div>
                    <span className="font-mono-tabular text-xs text-[#475069] dark:text-[#A8B3CF] shrink-0">
                      {loading
                        ? idx === activeAgentIndex
                          ? 'Cruzando...'
                          : 'En cola'
                        : agent.itemsFound > 0
                          ? `${agent.itemsFound} gajos · ${agent.durationMs}ms`
                          : 'Listo'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
