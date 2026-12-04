import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Gamepad2, Users, Wrench, X } from 'lucide-react';

interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TourStep {
  id: string;
  sectionId: string;
  shortLabel: string;
  kicker: string;
  title: string;
  description: string;
  highlightTip: string;
  ctaLabel: string;
  icon: typeof Compass;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'ruleta',
    sectionId: 'ruleta',
    shortLabel: '01. Ruleta',
    kicker: 'Paso 1 de 4 · Ruleta Híbrida',
    title: 'Combina mundos opuestos en segundos',
    description:
      'Los subagentes mezclan deportes, ficción, política mundial, música y objetos cotidianos calibrados a tu edad y oficio. Gira la ruleta para obtener un nombre único, conflicto, 4 elementos y una mecánica.',
    highlightTip: 'Luego vota del 1 al 10 la fuerza de la idea o envíala directo a Mejora o Comunidad.',
    ctaLabel: 'Probar Ruleta',
    icon: Compass,
  },
  {
    id: 'mejorar',
    sectionId: 'mejorar',
    shortLabel: '02. Mejora',
    kicker: 'Paso 2 de 4 · Laboratorio de Mejora',
    title: 'Escanea, compara y reformula con investigación web',
    description:
      'Sube una idea, código o .zip. Seis subagentes investigan referentes web, detectan mejoras, muestran un comparativo Original vs. Mejorada para que elijas qué conservar sin alterar tu original, y devuelven tu .zip corregido.',
    highlightTip: 'Usa los botones de reformulación rápida o marca hallazgos como Pendiente, En curso o Resuelto.',
    ctaLabel: 'Ir al Laboratorio',
    icon: Wrench,
  },
  {
    id: 'comunidad',
    sectionId: 'comunidad',
    shortLabel: '03. Comunidad',
    kicker: 'Paso 3 de 4 · Comunidad Creativa',
    title: 'Publica tus obras con perfiles y marcos bicolor',
    description:
      'Comparte dibujos, cómics, prototipos, audio o videos (en streaming protegido sin descarga), da like, vota del 1 al 10, comenta y presume tarjetas de perfil con encuadre ajustable y marcos animados de dos colores.',
    highlightTip: 'Usa el buscador superior en cualquier momento para encontrar temas, ideas u obras.',
    ctaLabel: 'Explorar Comunidad',
    icon: Users,
  },
  {
    id: 'juegos',
    sectionId: 'juegos',
    shortLabel: '04. Juegos',
    kicker: 'Paso 4 de 4 · Juegos e Ingenio',
    title: 'Desbloquea creatividad jugando',
    description:
      'Desafía tu mente con la Sopa de Letras temática conectada a tus resultados de la ruleta, pon a prueba tu táctica en Ajedrez o juega Memoria de Mitos mientras escuchas música ambiental generativa.',
    highlightTip: 'Puedes repetir este tutorial cuando quieras desde la cabecera de inicio o el pie de página.',
    ctaLabel: 'Ver Juegos',
    icon: Gamepad2,
  },
];

export function OnboardingTour({ isOpen, onClose }: OnboardingTourProps) {
  const [stepIdx, setStepIdx] = useState(0);

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];
  const Icon = currentStep.icon;

  useEffect(() => {
    if (!isOpen) return;
    setStepIdx(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const el = document.getElementById(currentStep.sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [isOpen, currentStep.sectionId]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStepIdx((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((prev) => Math.max(0, prev - 1));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIdx + 1) / TOUR_STEPS.length) * 100);

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="Tutorial interactivo de bienvenida en Zaravia"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 sm:w-[440px] bg-[#121629] dark:bg-[#19223B] text-white rounded-2xl border border-white/15 dark:border-[#34436D] shadow-2xl overflow-hidden"
    >
      {/* Top Progress Bar */}
      <div className="h-1.5 w-full bg-white/10">
        <div
          className="h-full bg-[#E84E3C] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E84E3C]/20 border border-[#E84E3C]/40 flex items-center justify-center shrink-0 text-[#E89B26]">
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#E89B26] truncate">
                {currentStep.kicker}
              </p>
              <h3 className="font-display text-lg font-extrabold leading-snug">
                {currentStep.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Cerrar tutorial"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
          {TOUR_STEPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`py-1.5 px-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer truncate ${
                idx === stepIdx
                  ? 'bg-[#E84E3C] text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {st.shortLabel}
            </button>
          ))}
        </div>

        <p className="text-sm text-slate-200 leading-relaxed">
          {currentStep.description}
        </p>

        <p className="text-xs text-slate-300 bg-white/5 border border-white/10 rounded-xl p-3 leading-relaxed">
          {currentStep.highlightTip}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer px-2 py-1.5"
          >
            Saltar tutorial
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
                className="px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 rounded-xl inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Anterior
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0F8B7D] hover:bg-[#0D7569] rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Finalizar recorrido
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1))}
                className="px-4 py-2 text-xs font-bold text-white bg-[#E84E3C] hover:bg-[#D13B29] rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                Siguiente
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
