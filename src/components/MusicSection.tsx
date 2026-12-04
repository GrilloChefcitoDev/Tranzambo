import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { MusicGenre } from '../types';
import { MUSIC_GENRES } from '../utils/ambientMusic';

interface MusicSectionProps {
  isPlaying: boolean;
  genre: MusicGenre;
  volume: number;
  onTogglePlay: () => void;
  onSelectGenre: (genre: MusicGenre) => void;
  onChangeVolume: (vol: number) => void;
}

export function MusicSection({
  isPlaying,
  genre,
  volume,
  onTogglePlay,
  onSelectGenre,
  onChangeVolume,
}: MusicSectionProps) {
  const activeMeta = MUSIC_GENRES.find((g) => g.id === genre) ?? MUSIC_GENRES[0];

  return (
    <section id="musica" className="py-12 sm:py-16 bg-[#F6F7FB] dark:bg-[#0B0F1A] border-b border-[#E2E6F0] dark:border-[#242E4A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-sm font-semibold text-[#E84E3C] dark:text-[#FF7868] mb-2">
              Estudio sonoro ambiental integrado
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance]">
              Música de Ambiente por Género
            </h2>
            <p className="text-base text-[#475069] dark:text-[#A8B3CF] mt-2 max-w-2xl">
              Elige el ritmo con el que mejor conectes mientras diseñas o juegas: salsa con clave latina, pop, rock indie, piano minimalista, lo-fi o ambiente.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] rounded-xl px-4 py-3 self-start md:self-auto">
            <button
              type="button"
              onClick={onTogglePlay}
              className="px-4 py-2 bg-[#E84E3C] hover:bg-[#D13B29] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? 'Pausar música' : 'Reproducir'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeVolume(volume === 0 ? 0.28 : 0)}
                className="p-1.5 text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white cursor-pointer"
                aria-label={volume === 0 ? 'Activar sonido' : 'Silenciar'}
              >
                {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                aria-label="Volumen de música ambiental"
                min={0}
                max={0.7}
                step={0.02}
                value={volume}
                onChange={(e) => onChangeVolume(Number(e.target.value))}
                className="w-24 accent-[#E84E3C] cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MUSIC_GENRES.map((g) => {
            const active = g.id === genre;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGenre(g.id)}
                className={`text-left p-5 rounded-2xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#121629] dark:bg-[#2541B2] border-[#121629] dark:border-[#4D6BFF] text-white shadow-sm'
                    : 'bg-white dark:bg-[#13192B] border-[#E2E6F0] dark:border-[#252F4B] text-[#121629] dark:text-[#EFF3FB] hover:bg-[#EEF1F8] dark:hover:bg-[#1B233A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-display text-lg font-bold">{g.name}</span>
                  <span
                    className={`font-mono-tabular text-xs ${
                      active ? 'text-[#E89B26]' : 'text-[#475069] dark:text-[#A8B3CF]'
                    }`}
                  >
                    {g.tempoBpm} BPM
                  </span>
                </div>
                <p className={`text-sm ${active ? 'text-slate-200' : 'text-[#475069] dark:text-[#A8B3CF]'}`}>
                  {g.description}
                </p>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-4">
          Género seleccionado: {activeMeta.name} · Audio sintetizado localmente compatible con GitHub Pages y Vercel.
        </p>
      </div>
    </section>
  );
}
