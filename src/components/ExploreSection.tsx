import { Star, Compass } from 'lucide-react';
import type { Publication, RatedIdeaRecord } from '../types';

interface ExploreSectionProps {
  selectedTheme: string;
  onSelectTheme: (theme: string) => void;
  ratedIdeas: RatedIdeaRecord[];
  publications: Publication[];
  voterKey: string;
  highlightedId?: string | null;
  onRateIdeaRecord: (idea: RatedIdeaRecord, score: number) => Promise<void>;
  onJumpToCommunity: () => void;
}

const EXPLORE_THEMES = [
  'Todos',
  'Deportes',
  'Ficción',
  'Política',
  'Cultura',
  'Música',
  'Ciencia',
  'Objetos',
  'Sociedad',
  'Videojuegos',
];

function computeAverage(ratings: Record<string, number>): { avg: string; count: number } {
  const vals = Object.values(ratings || {});
  if (vals.length === 0) return { avg: '—', count: 0 };
  const sum = vals.reduce((acc, n) => acc + n, 0);
  return { avg: (sum / vals.length).toFixed(1), count: vals.length };
}

export function ExploreSection({
  selectedTheme,
  onSelectTheme,
  ratedIdeas,
  publications,
  voterKey,
  highlightedId,
  onRateIdeaRecord,
  onJumpToCommunity,
}: ExploreSectionProps) {
  const filteredIdeas =
    selectedTheme === 'Todos'
      ? ratedIdeas
      : ratedIdeas.filter((idea) =>
          idea.themes.some((t) => t.toLowerCase() === selectedTheme.toLowerCase())
        );

  const matchingPubs =
    selectedTheme === 'Todos'
      ? publications
      : publications.filter((p) =>
          (p.relatedThemes || []).some((t) => t.toLowerCase() === selectedTheme.toLowerCase())
        );

  return (
    <section id="explorar" className="py-12 sm:py-16 bg-white dark:bg-[#13192B] border-b border-[#E2E6F0] dark:border-[#242E4A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold text-[#E84E3C] dark:text-[#FF7868] mb-2">
              Descubrimiento cruzado y votación comunitaria
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance]">
              Explorar por Temas Relacionados
            </h2>
            <p className="text-base text-[#475069] dark:text-[#A8B3CF] mt-2 max-w-2xl">
              Filtra combinaciones híbridas y obras por los mundos que contienen, y vota del 1 al 10 qué tan buena o sorprendente te pareció cada idea.
            </p>
          </div>

          <button
            type="button"
            onClick={onJumpToCommunity}
            className="px-4 py-2.5 bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB] border border-transparent dark:border-[#2C3757] text-sm font-semibold rounded-xl transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
          >
            Ver {matchingPubs.length} obras relacionadas
          </button>
        </div>

        {/* Interactive Theme Selector */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F1F3F9] dark:bg-[#1B233A] rounded-xl w-fit max-w-full">
          {EXPLORE_THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => onSelectTheme(theme)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                selectedTheme === theme
                  ? 'bg-[#121629] dark:bg-[#2541B2] text-white shadow-2xs'
                  : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
              }`}
            >
              {theme}
            </button>
          ))}
        </div>

        {/* Rated Ideas Grid */}
        {filteredIdeas.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] text-center">
            <Compass className="w-8 h-8 text-[#2541B2] dark:text-[#849DFF] mx-auto mb-2" />
            <p className="text-base font-semibold text-[#121629] dark:text-[#EFF3FB]">
              Aún no hay ideas votadas con el tema "{selectedTheme}".
            </p>
            <p className="text-sm text-[#475069] dark:text-[#A8B3CF] mt-1">
              Gira la ruleta y califica una idea del 1 al 10 para sumarla a esta sección.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredIdeas.map((idea) => {
              const { avg, count } = computeAverage(idea.ratings);
              const myVote = idea.ratings[voterKey] ?? null;

              return (
                <article
                  key={idea.id}
                  id={`idea-${idea.id}`}
                  className={`bg-[#F6F7FB] dark:bg-[#1A2238] hover:bg-white dark:hover:bg-[#1F2944] rounded-2xl p-6 flex flex-col justify-between gap-5 transition-all ${
                    highlightedId === idea.id
                      ? 'border-2 border-[#E84E3C] ring-4 ring-[#E84E3C]/15 bg-white dark:bg-[#1F2944]'
                      : 'border border-[#E2E6F0] dark:border-[#283354] hover:border-[#CBD2E6] dark:hover:border-[#3A4A78] hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475069] dark:text-[#A8B3CF] mb-1">
                          {idea.themes.map((t, i) => (
                            <span key={t} className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectTheme(t)}
                                className="font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline cursor-pointer"
                              >
                                {t}
                              </button>
                              {i < idea.themes.length - 1 && <span aria-hidden="true">·</span>}
                            </span>
                          ))}
                        </div>
                        <h3 className="font-display text-2xl font-extrabold text-[#121629] dark:text-[#EFF3FB]">
                          {idea.ideaName}
                        </h3>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="inline-flex items-center gap-1 font-mono-tabular text-lg font-bold text-[#121629] dark:text-[#EFF3FB]">
                          <Star className="w-4 h-4 text-[#E89B26] fill-[#E89B26]" />
                          <span>{avg}</span>
                          <span className="text-xs font-normal text-[#475069] dark:text-[#A8B3CF]">/10</span>
                        </div>
                        <p className="text-xs text-[#475069] dark:text-[#A8B3CF] font-mono-tabular">
                          {count} {count === 1 ? 'voto' : 'votos'}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-[#323A52] dark:text-[#CBD4EA] leading-relaxed mb-4">
                      {idea.situation}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                      {idea.elements.map((el, idx) => (
                        <div
                          key={`${el}-${idx}`}
                          className="px-3 py-2 rounded-lg bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-xs font-medium text-[#121629] dark:text-[#EFF3FB]"
                        >
                          {el}
                        </div>
                      ))}
                    </div>

                    <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                      <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">Mecánica:</span> {idea.mechanic}
                    </p>
                  </div>

                  {/* 1-10 Vote Strip */}
                  <div className="pt-4 border-t border-[#E2E6F0] dark:border-[#283354]">
                    <div className="flex items-center justify-between text-xs text-[#475069] dark:text-[#A8B3CF] mb-2">
                      <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">Calificar idea (1 a 10)</span>
                      {myVote !== null && (
                        <span className="font-semibold text-[#E84E3C] dark:text-[#FF7868]">Tu voto: {myVote}/10</span>
                      )}
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => onRateIdeaRecord(idea, num)}
                          className={`py-1.5 rounded-md font-mono-tabular text-xs font-bold transition-colors cursor-pointer ${
                            myVote === num
                              ? 'bg-[#E84E3C] text-white'
                              : 'bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB]'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
