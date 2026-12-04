import { useState } from 'react';
import { Compass, Play } from 'lucide-react';

interface HeroBannerProps {
  onJumpToRoulette: () => void;
  onOpenAuth: () => void;
  onReplayIntro: () => void;
  onStartTour: () => void;
  isLoggedIn: boolean;
}

const ZARAVIA_BANNER_SRC = `${import.meta.env.BASE_URL}src/assets/images/zaravia_hero_banner_1796236366331.jpg`;

export function HeroBanner({
  onJumpToRoulette,
  onOpenAuth,
  onReplayIntro,
  onStartTour,
  isLoggedIn,
}: HeroBannerProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section id="inicio" className="pt-10 pb-14 sm:pt-16 sm:pb-20 bg-gradient-to-b from-white via-white to-[#F6F7FB] dark:from-[#13192B] dark:via-[#111728] dark:to-[#0B0F1A] border-b border-[#E2E6F0] dark:border-[#242E4A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#2541B2] dark:text-[#849DFF] mb-3">
              Grillo Studios × Clarity Studios
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-extrabold leading-[1.06] tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance] mb-5">
              Donde mundos opuestos chocan en una sola idea.
            </h1>
            <p className="text-base sm:text-lg text-[#475069] dark:text-[#A8B3CF] leading-relaxed max-w-xl mb-7">
              Zaravia cruza deportes, ficción, política mundial, música y objetos cotidianos en una ruleta multiagente para que jamás obtengas fórmulas repetidas. Explora por temas, mejora proyectos con investigación web, vota del 1 al 10 y comparte tus obras.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onJumpToRoulette}
                className="px-6 py-3 bg-[#E84E3C] hover:bg-[#D13B29] text-white font-bold text-sm sm:text-base rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-sm hover:-translate-y-0.5"
              >
                Girar la ruleta
              </button>
              {!isLoggedIn && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-5 py-3 bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] border border-[#E2E6F0] dark:border-[#2E3A5C] text-[#121629] dark:text-[#EFF3FB] font-semibold text-sm sm:text-base rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  Crear perfil
                </button>
              )}
              <button
                type="button"
                onClick={onReplayIntro}
                className="px-4 py-3 text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white font-medium text-sm rounded-xl hover:bg-[#F1F3F9] dark:hover:bg-[#1B233A] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Ver intro
              </button>
              <button
                type="button"
                onClick={onStartTour}
                className="px-4 py-3 text-[#2541B2] dark:text-[#849DFF] hover:text-[#121629] dark:hover:text-white font-semibold text-sm rounded-xl hover:bg-[#F1F3F9] dark:hover:bg-[#1B233A] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                Ver tutorial
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E6F0] dark:border-[#242E4A] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#475069] dark:text-[#A8B3CF]">
              <span className="font-medium text-[#121629] dark:text-[#EFF3FB]">Nombres estilo Zaravia</span>
              <span aria-hidden="true">·</span>
              <span>Comparativa y mejora web</span>
              <span aria-hidden="true">·</span>
              <span>Marcos bicolor personalizados</span>
              <span aria-hidden="true">·</span>
              <span>Juegos y estudio sonoro</span>
            </div>
          </div>

          {/* Right Custom Stylized Graphic-Novel Hero Illustration */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full rounded-2xl overflow-hidden bg-[#121629] border border-[#121629]/15 dark:border-[#2E3A5C] shadow-lg min-h-[300px] lg:min-h-[410px] flex items-center justify-center">
              {!imgError ? (
                <img
                  src={ZARAVIA_BANNER_SRC}
                  alt="Ilustración artística original de Zaravia: rueda cinética rodeada de deportes, arquitectura, libros, música y teatro"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-8 text-center text-white flex flex-col items-center justify-center">
                  <Compass className="w-12 h-12 text-[#E89B26] mb-3" />
                  <p className="font-display text-2xl font-bold">Zaravia</p>
                  <p className="text-sm text-slate-300 mt-1">Grillo Studios × Clarity Studios</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#121629]/65 to-transparent pointer-events-none" />
              <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-semibold text-white/90 pointer-events-none">
                <span>Estudio creativo interactivo</span>
                <span className="text-[#E89B26]">Edición Zaravia</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
