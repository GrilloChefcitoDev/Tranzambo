import { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import type { Publication, RatedIdeaRecord, UserProfile, WallComment } from '../types';

export interface SearchJumpTarget {
  kind: 'theme' | 'idea' | 'publication' | 'wall';
  id: string;
  label: string;
  theme?: string;
}

interface HeaderProps {
  user: UserProfile | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  publications: Publication[];
  ratedIdeas: RatedIdeaRecord[];
  wallComments: WallComment[];
  onSelectSearchTarget: (target: SearchJumpTarget) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

const ZARAVIA_LOGO_SRC = `${import.meta.env.BASE_URL}src/assets/images/zaravia_logo_mark_1796236367841.jpg`;

const PLATFORM_THEMES = [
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

export function Header({
  user,
  theme,
  onToggleTheme,
  publications,
  ratedIdeas,
  wallComments,
  onSelectSearchTarget,
  onOpenAuth,
  onLogout,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);

  const navItems = [
    { href: '#ruleta', label: 'Ruleta' },
    { href: '#explorar', label: 'Explorar' },
    { href: '#mejorar', label: 'Mejorar' },
    { href: '#comunidad', label: 'Comunidad' },
    { href: '#juegos', label: 'Juegos' },
  ];

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        desktopInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const matches: Array<{
      key: string;
      kindLabel: string;
      title: string;
      subtitle: string;
      target: SearchJumpTarget;
    }> = [];

    for (const theme of PLATFORM_THEMES) {
      if (theme.toLowerCase().includes(q)) {
        matches.push({
          key: `theme-${theme}`,
          kindLabel: 'Tema',
          title: theme,
          subtitle: 'Explorar ideas y obras con este tema',
          target: { kind: 'theme', id: theme, label: theme, theme },
        });
      }
    }

    for (const idea of ratedIdeas) {
      const hay = `${idea.ideaName} ${idea.situation} ${idea.mechanic} ${idea.elements.join(' ')} ${idea.themes.join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          key: `idea-${idea.id}`,
          kindLabel: 'Idea',
          title: idea.ideaName,
          subtitle: `${idea.themes.join(', ')} · ${idea.situation.slice(0, 56)}...`,
          target: {
            kind: 'idea',
            id: idea.id,
            label: idea.ideaName,
            theme: idea.themes[0],
          },
        });
      }
    }

    for (const pub of publications) {
      const hay = `${pub.title} ${pub.description} ${pub.ideaSummary} ${pub.category} ${pub.authorName} ${(pub.relatedThemes || []).join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          key: `pub-${pub.id}`,
          kindLabel: 'Publicación',
          title: pub.title,
          subtitle: `${pub.authorName} · ${pub.category}`,
          target: {
            kind: 'publication',
            id: pub.id,
            label: pub.title,
          },
        });
      }
    }

    for (const wc of wallComments) {
      const hay = `${wc.authorName} ${wc.topicTag} ${wc.text}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          key: `wall-${wc.id}`,
          kindLabel: 'Comentario',
          title: `${wc.authorName} en ${wc.topicTag}`,
          subtitle: wc.text.slice(0, 64),
          target: {
            kind: 'wall',
            id: wc.id,
            label: wc.topicTag,
          },
        });
      }
    }

    return matches.slice(0, 8);
  }, [searchQuery, ratedIdeas, publications, wallComments]);

  function handleChooseResult(target: SearchJumpTarget) {
    onSelectSearchTarget(target);
    setSearchFocused(false);
    setMobileOpen(false);
  }

  const showDropdown = searchFocused && searchQuery.trim().length > 0;
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0F1526]/95 backdrop-blur-md border-b border-[#E2E6F0] dark:border-[#242E4A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 lg:gap-5">
        {/* Zone 1: Zaravia's own emblem + wordmark */}
        <a
          href="#inicio"
          className="flex items-center gap-2.5 text-[#121629] dark:text-[#EFF3FB] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84E3C] rounded-lg"
        >
          <img
            src={ZARAVIA_LOGO_SRC}
            alt="Logotipo oficial de Zaravia"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-xl object-cover border border-[#E2E6F0] dark:border-[#2E3A5C] shadow-2xs"
          />
          <div className="leading-none">
            <span className="font-display text-xl font-extrabold tracking-tight block">Zaravia</span>
            <span className="hidden xl:block text-[10px] font-semibold text-[#475069] dark:text-[#98A4C4] tracking-wide">
              Grillo × Clarity
            </span>
          </div>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#475069] dark:text-[#A8B3CF]" aria-label="Navegación principal">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hover:text-[#121629] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Global Search + Theme Toggle + Primary Auth Action + Mobile Trigger */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 flex-1 lg:flex-initial justify-end">
          {/* Global Platform Search */}
          <div ref={searchContainerRef} className="relative hidden sm:block w-48 md:w-60">
            <Search
              className="w-4 h-4 text-[#475069] dark:text-[#98A4C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={desktopInputRef}
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Buscar ideas, obras o temas..."
              aria-label="Buscar ideas, publicaciones o temas en toda la plataforma"
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl bg-[#F6F7FB] dark:bg-[#171F35] border border-[#E2E6F0] dark:border-[#2A3554] text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/80 dark:placeholder:text-[#8E9AB9] focus:outline-none focus:ring-2 focus:ring-[#2541B2] dark:focus:ring-[#6E8BFF] focus:bg-white dark:focus:bg-[#1D2742] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {showDropdown && (
              <div
                role="listbox"
                aria-label="Resultados de búsqueda global"
                className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#151C30] border border-[#E2E6F0] dark:border-[#2A3554] shadow-xl overflow-hidden z-50"
              >
                {searchResults.length === 0 ? (
                  <div className="p-4 text-xs text-[#475069] dark:text-[#A8B3CF]">
                    No encontramos ideas, obras ni temas para "{searchQuery}".
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEF1F8] dark:divide-[#242E4A] max-h-80 overflow-y-auto">
                    {searchResults.map((res) => (
                      <button
                        key={res.key}
                        type="button"
                        onClick={() => handleChooseResult(res.target)}
                        className="w-full text-left px-4 py-3 hover:bg-[#F6F7FB] dark:hover:bg-[#1D2640] transition-colors cursor-pointer block"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#2541B2] dark:text-[#849DFF] mb-0.5">
                          <span>{res.kindLabel}</span>
                        </div>
                        <p className="text-sm font-bold text-[#121629] dark:text-[#EFF3FB] truncate">{res.title}</p>
                        <p className="text-xs text-[#475069] dark:text-[#A8B3CF] truncate">{res.subtitle}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Theme Toggle (Claro / Oscuro) */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-[#F1F3F9] dark:bg-[#1B233A] border border-[#E2E6F0] dark:border-[#2C3757] text-[#121629] dark:text-[#EFF3FB] hover:bg-[#E5E9F4] dark:hover:bg-[#242F4D] transition-colors inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2541B2] dark:focus-visible:ring-[#6E8BFF]"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-[#E89B26] shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[#2541B2] shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Oscuro</span>
              </>
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-10 px-3.5 text-xs sm:text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] bg-[#F1F3F9] dark:bg-[#1B233A] border border-[#E2E6F0] dark:border-[#2C3757] rounded-xl hover:bg-[#E5E9F4] dark:hover:bg-[#242F4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2"
              title="Ver o editar tu perfil"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#121629]/20 dark:border-white/30"
                style={{
                  backgroundColor: user.frameColorPrimary || '#E84E3C',
                }}
                aria-hidden="true"
              />
              {user.username}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-10 px-3.5 sm:px-4 text-xs sm:text-sm font-semibold text-white bg-[#E84E3C] rounded-xl hover:bg-[#D13B29] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs inline-flex items-center"
            >
              Entrar o registrarse
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#121629] dark:text-[#EFF3FB] hover:bg-[#F1F3F9] dark:hover:bg-[#1B233A] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer + Mobile Global Search */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E2E6F0] dark:border-[#242E4A] bg-white dark:bg-[#0F1526] px-4 py-4 space-y-3">
          <div className="relative sm:hidden">
            <Search
              className="w-4 h-4 text-[#475069] dark:text-[#98A4C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar ideas, obras o temas..."
              aria-label="Buscar en Zaravia"
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-[#F6F7FB] dark:bg-[#171F35] border border-[#E2E6F0] dark:border-[#2A3554] text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/80 dark:placeholder:text-[#8E9AB9]"
            />
            {searchQuery.trim().length > 0 && (
              <div className="mt-2 rounded-xl border border-[#E2E6F0] dark:border-[#2A3554] bg-white dark:bg-[#151C30] divide-y divide-[#EEF1F8] dark:divide-[#242E4A] max-h-56 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <p className="p-3 text-xs text-[#475069] dark:text-[#A8B3CF]">Sin coincidencias.</p>
                ) : (
                  searchResults.map((res) => (
                    <button
                      key={res.key}
                      type="button"
                      onClick={() => handleChooseResult(res.target)}
                      className="w-full text-left px-3 py-2.5 hover:bg-[#F6F7FB] dark:hover:bg-[#1D2640] block"
                    >
                      <span className="text-[11px] font-semibold text-[#2541B2] dark:text-[#849DFF]">{res.kindLabel}</span>
                      <p className="text-sm font-bold text-[#121629] dark:text-[#EFF3FB] truncate">{res.title}</p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="space-y-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-3 rounded-xl text-sm font-medium text-[#121629] dark:text-[#EFF3FB] hover:bg-[#F1F3F9] dark:hover:bg-[#1B233A]"
              >
                {item.label}
              </a>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                className="w-full text-left py-2.5 px-3 rounded-xl text-sm font-medium text-[#E84E3C] dark:text-[#FF7868] hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
