import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface IntroSplashProps {
  isOpen: boolean;
  onFinish: () => void;
}

const CLARITY_EMBLEM_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Emblema_de_mariposa_geom_trica_2acbcc73.png`;
const CLARITY_LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Logotipo_mariposa_Clarity_Game_Studio_8d905922.png`;
const ZARAVIA_MARK_SRC = `${import.meta.env.BASE_URL}src/assets/images/zaravia_logo_mark_1796236367841.jpg`;

export function IntroSplash({ isOpen, onFinish }: IntroSplashProps) {
  const [phase, setPhase] = useState<'emblem' | 'studio' | 'zaravia'>('emblem');

  useEffect(() => {
    if (!isOpen) return;
    setPhase('emblem');

    const t1 = window.setTimeout(() => setPhase('studio'), 1350);
    const t2 = window.setTimeout(() => setPhase('zaravia'), 2650);
    const t3 = window.setTimeout(() => onFinish(), 4100);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isOpen, onFinish]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="studio-intro-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 bg-[#080B14] text-white flex flex-col items-center justify-center p-6 overflow-hidden select-none"
          role="dialog"
          aria-label="Intro de estudio Clarity Game Studio y Grillo Studios"
        >
          {/* Ambient halo behind intro stage */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{
              opacity: phase === 'zaravia' ? 0.32 : 0.42,
              scale: phase === 'zaravia' ? 1.2 : 1,
            }}
            transition={{ duration: 1.0, ease: 'easeOut' }}
            className="absolute w-[540px] h-[540px] rounded-full pointer-events-none"
            style={{
              background:
                phase === 'zaravia'
                  ? 'radial-gradient(circle, rgba(37,65,178,0.34) 0%, rgba(232,78,60,0.16) 45%, rgba(8,11,20,0) 72%)'
                  : 'radial-gradient(circle, rgba(255,107,26,0.26) 0%, rgba(245,158,11,0.10) 45%, rgba(8,11,20,0) 72%)',
            }}
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full">
            {phase === 'emblem' && (
              <motion.div
                key="phase-emblem"
                initial={{ opacity: 0, scale: 0.74, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <motion.img
                  src={CLARITY_EMBLEM_SRC}
                  alt="Emblema Clarity Game Studio"
                  animate={{ scale: [1, 1.045, 1] }}
                  transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-56 sm:w-72 h-auto object-contain rounded-2xl"
                />
                <motion.div
                  initial={{ scaleX: 0, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={{ delay: 0.35, duration: 0.6 }}
                  className="mt-5 h-0.5 w-36 bg-gradient-to-r from-transparent via-[#FF9914] to-transparent"
                />
              </motion.div>
            )}

            {phase === 'studio' && (
              <motion.div
                key="phase-studio"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <img
                  src={CLARITY_LOGO_SRC}
                  alt="Clarity Game Studio"
                  className="w-72 sm:w-96 h-auto object-contain rounded-2xl"
                />
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.45 }}
                  className="mt-4 text-xs sm:text-sm tracking-[0.22em] uppercase text-amber-300/90 font-semibold"
                >
                  Presentado junto a Grillo Studios
                </motion.p>
              </motion.div>
            )}

            {phase === 'zaravia' && (
              <motion.div
                key="phase-zaravia"
                initial={{ opacity: 0, y: 14, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center"
              >
                <motion.img
                  src={ZARAVIA_MARK_SRC}
                  alt="Emblema propio de Zaravia"
                  initial={{ rotate: -14, scale: 0.85 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-2xl border-2 border-white/20 shadow-xl mb-5"
                />
                <h2 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-white">
                  Zaravia
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-300">
                  Grillo Studios × Clarity Studios
                </p>
              </motion.div>
            )}
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="absolute bottom-6 right-6 z-20 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer"
          >
            Saltar intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
