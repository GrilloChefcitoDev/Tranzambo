import { useEffect, useState } from 'react';
import type { IdeaPackage } from '../types';
import { ChessGame } from './games/ChessGame';
import { WordlessGame } from './games/WordlessGame';
import { WordSearchGame } from './games/WordSearchGame';

interface GamesSectionProps {
  rouletteIdeaForWordSearch: IdeaPackage | null;
}

export function GamesSection({ rouletteIdeaForWordSearch }: GamesSectionProps) {
  const [activeGame, setActiveGame] = useState<'chess' | 'wordless' | 'wordsearch'>('chess');

  useEffect(() => {
    if (rouletteIdeaForWordSearch) {
      setActiveGame('wordsearch');
    }
  }, [rouletteIdeaForWordSearch]);

  return (
    <section id="juegos" className="py-12 sm:py-16 bg-white dark:bg-[#13192B] border-b border-[#E2E6F0] dark:border-[#242E4A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-sm font-semibold text-[#2541B2] dark:text-[#849DFF] mb-2">
              Arcade de Zaravia · Grillo Studios × Clarity Studios
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance]">
              Sala de Juegos de Ingenio
            </h2>
            <p className="text-base text-[#475069] dark:text-[#A8B3CF] mt-2 max-w-2xl">
              Reta al bot de ajedrez, descifra palabras de cinco letras en Wordless o arma una sopa de letras temática con las palabras clave de tu ruleta.
            </p>
          </div>
        </div>

        {/* Game Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F1F3F9] dark:bg-[#1B233A] rounded-xl w-fit mb-8">
          <button
            type="button"
            onClick={() => setActiveGame('chess')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeGame === 'chess' ? 'bg-[#121629] dark:bg-[#2541B2] text-white shadow-2xs' : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
            }`}
          >
            Ajedrez vs IA
          </button>
          <button
            type="button"
            onClick={() => setActiveGame('wordless')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeGame === 'wordless' ? 'bg-[#121629] dark:bg-[#2541B2] text-white shadow-2xs' : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
            }`}
          >
            Wordless (5 letras)
          </button>
          <button
            type="button"
            onClick={() => setActiveGame('wordsearch')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeGame === 'wordsearch' ? 'bg-[#121629] dark:bg-[#2541B2] text-white shadow-2xs' : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
            }`}
          >
            Sopa de Letras
          </button>
        </div>

        {/* Game Canvas */}
        <div className="bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] rounded-2xl p-5 sm:p-8">
          {activeGame === 'chess' && <ChessGame />}
          {activeGame === 'wordless' && <WordlessGame />}
          {activeGame === 'wordsearch' && (
            <WordSearchGame rouletteIdea={rouletteIdeaForWordSearch} />
          )}
        </div>
      </div>
    </section>
  );
}
