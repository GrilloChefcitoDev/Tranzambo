import { useCallback, useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type {
  AuthorIdentity,
  IdeaPackage,
  MusicGenre,
  Publication,
  RatedIdeaRecord,
  UserProfile,
  WallComment,
} from './types';
import { ambientAudio, MUSIC_GENRES } from './utils/ambientMusic';
import {
  isAccountRemembered,
  isNonJsonApiResponse,
  isStaticPagesHost,
  loadStaticPublications,
  loadStaticRatedIdeas,
  loadStaticWallComments,
  saveRememberedAccount,
  saveStaticPublications,
  saveStaticRatedIdeas,
  STATIC_SEED_IDEAS,
  STATIC_SEED_PUBLICATIONS,
  STATIC_SEED_WALL_COMMENTS,
  staticClearSession,
  staticRestoreSession,
} from './utils/staticFallback';
import { IntroSplash } from './components/IntroSplash';
import { Header, type SearchJumpTarget } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { RouletteSection } from './components/RouletteSection';
import { ExploreSection } from './components/ExploreSection';
import { ImproveSection } from './components/ImproveSection';
import { CommunitySection } from './components/CommunitySection';
import { GamesSection } from './components/GamesSection';
import { MusicSection } from './components/MusicSection';
import { AuthModal } from './components/AuthModal';
import { ProfileCardModal } from './components/ProfileCardModal';
import { OnboardingTour } from './components/OnboardingTour';

export default function App() {
  const [introOpen, setIntroOpen] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [guestVoterId] = useState(() => `guest-${Math.random().toString(36).slice(2, 10)}`);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [publications, setPublications] = useState<Publication[]>([]);
  const [ratedIdeas, setRatedIdeas] = useState<RatedIdeaRecord[]>([]);
  const [wallComments, setWallComments] = useState<WallComment[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [selectedThemeFilter, setSelectedThemeFilter] = useState('Todos');
  const [prefilledIdeaForPub, setPrefilledIdeaForPub] = useState<IdeaPackage | null>(null);
  const [prefilledIdeaForImprove, setPrefilledIdeaForImprove] = useState<IdeaPackage | null>(null);
  const [ideaForWordSearch, setIdeaForWordSearch] = useState<IdeaPackage | null>(null);
  const [selectedAuthorProfile, setSelectedAuthorProfile] = useState<AuthorIdentity | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [highlightedSearchId, setHighlightedSearchId] = useState<string | null>(null);

  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicGenre, setMusicGenre] = useState<MusicGenre>('lofi');
  const [musicVolume, setMusicVolume] = useState(0.28);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('zaravia_theme_v1');
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem('zaravia_theme_v1', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const voterKey = user?.id ?? guestVoterId;

  // Restore session across reloads (HttpOnly persisted session on Express, local demo session on static hosts)
  useEffect(() => {
    if (isStaticPagesHost()) {
      const localSession = staticRestoreSession();
      if (localSession) {
        setUser(localSession.user);
        setToken(localSession.token);
      }
      return;
    }

    let active = true;
    fetch('/api/auth/session', {
      credentials: 'include',
    })
      .then(async (res) => {
        if (!active) return;
        if (isNonJsonApiResponse(res)) {
          const localSession = staticRestoreSession();
          if (localSession) {
            setUser(localSession.user);
            setToken(localSession.token);
          }
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (data.authenticated && data.user && data.token) {
          setUser(data.user);
          setToken(data.token);
        }
      })
      .catch(() => {
        if (!active) return;
        const localSession = staticRestoreSession();
        if (localSession) {
          setUser(localSession.user);
          setToken(localSession.token);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      if (isStaticPagesHost()) {
        setRatedIdeas(loadStaticRatedIdeas());
        setPublications(loadStaticPublications());
        setWallComments(loadStaticWallComments());
        return;
      }

      const [pubRes, ideasRes, wallRes] = await Promise.all([
        fetch('/api/publications'),
        fetch('/api/ideas/ratings'),
        fetch('/api/wall-comments'),
      ]);

      if (!isNonJsonApiResponse(pubRes) && pubRes.ok) {
        const pubData = await pubRes.json();
        setPublications(pubData.publications ?? STATIC_SEED_PUBLICATIONS);
      } else {
        setPublications(loadStaticPublications());
      }

      if (!isNonJsonApiResponse(ideasRes) && ideasRes.ok) {
        const ideasData = await ideasRes.json();
        setRatedIdeas(ideasData.ideas ?? STATIC_SEED_IDEAS);
      } else {
        setRatedIdeas(loadStaticRatedIdeas());
      }

      if (!isNonJsonApiResponse(wallRes) && wallRes.ok) {
        const wallData = await wallRes.json();
        setWallComments(wallData.comments ?? STATIC_SEED_WALL_COMMENTS);
      } else {
        setWallComments(loadStaticWallComments());
      }
    } catch {
      setPublications(loadStaticPublications());
      setRatedIdeas(loadStaticRatedIdeas());
      setWallComments(loadStaticWallComments());
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  function handleAuthenticated(loggedUser: UserProfile, sessionToken: string) {
    setUser(loggedUser);
    setToken(sessionToken);
  }

  function handleProfileUpdated(updated: UserProfile) {
    setUser(updated);
    if (isAccountRemembered(updated.id)) {
      saveRememberedAccount(updated);
    }
    // Reflect edited frame, colors, crop and roles on user's publications & wall comments immediately
    setPublications((prev) => {
      const next = prev.map((p) =>
        p.authorId === updated.id
          ? {
              ...p,
              authorName: updated.username,
              authorOccupation: updated.occupation,
              authorOccupations: updated.occupations,
              authorAvatar: updated.avatarUrl,
              authorAvatarAdjust: updated.avatarAdjust,
              authorFrame: updated.avatarFrame,
              authorFramePrimary: updated.frameColorPrimary,
              authorFrameSecondary: updated.frameColorSecondary,
              authorCustomFrameRecipe: updated.customFrameRecipe,
              authorBannerUrl: updated.bannerUrl,
              authorBannerKind: updated.bannerKind,
              authorBannerColor: updated.bannerColor,
              authorBannerAdjust: updated.bannerAdjust,
              authorBio: updated.bio,
              authorStatus: updated.customStatus,
            }
          : p
      );
      if (isStaticPagesHost() || token?.startsWith('static-token-')) {
        saveStaticPublications(next);
      }
      return next;
    });

    setWallComments((prev) =>
      prev.map((wc) =>
        wc.authorId === updated.id
          ? {
              ...wc,
              authorName: updated.username,
              authorOccupation: updated.occupation,
              authorAvatar: updated.avatarUrl,
              authorAvatarAdjust: updated.avatarAdjust,
              authorFrame: updated.avatarFrame,
              authorFramePrimary: updated.frameColorPrimary,
              authorFrameSecondary: updated.frameColorSecondary,
            }
          : wc
      )
    );
  }

  function handleLogout() {
    setUser(null);
    setToken(null);
    staticClearSession();
    if (!isStaticPagesHost()) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'ZaraviaApp' },
      }).catch(() => {});
    }
  }

  function handleToggleMusic() {
    if (musicPlaying) {
      ambientAudio.stop();
      setMusicPlaying(false);
    } else {
      ambientAudio.setGenre(musicGenre);
      ambientAudio.setVolume(musicVolume);
      ambientAudio.start();
      setMusicPlaying(true);
    }
  }

  function handleSelectGenre(nextGenre: MusicGenre) {
    setMusicGenre(nextGenre);
    ambientAudio.setGenre(nextGenre);
    if (!musicPlaying) {
      ambientAudio.setVolume(musicVolume);
      ambientAudio.start();
      setMusicPlaying(true);
    }
  }

  function handleChangeVolume(vol: number) {
    setMusicVolume(vol);
    ambientAudio.setVolume(vol);
  }

  function handleUseIdeaForPublication(idea: IdeaPackage) {
    setPrefilledIdeaForPub(idea);
    document.getElementById('comunidad')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleUseIdeaForImprove(idea: IdeaPackage) {
    setPrefilledIdeaForImprove(idea);
    document.getElementById('mejorar')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleUseIdeaForWordSearch(idea: IdeaPackage) {
    setIdeaForWordSearch(idea);
    document.getElementById('juegos')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleExploreTheme(theme: string) {
    setSelectedThemeFilter(theme);
    document.getElementById('explorar')?.scrollIntoView({ behavior: 'smooth' });
  }

  function applyLocalIdeaRating(idea: IdeaPackage, score: number) {
    setRatedIdeas((prev) => {
      const idx = prev.findIndex((i) => i.id === idea.id || i.ideaName === idea.randomName);
      let next: RatedIdeaRecord[];
      if (idx >= 0) {
        next = [...prev];
        next[idx] = { ...next[idx], ratings: { ...next[idx].ratings, [voterKey]: score } };
      } else {
        next = [
          {
            id: idea.id,
            ideaName: idea.randomName,
            situation: idea.situation,
            elements: [...idea.elements],
            mechanic: idea.mechanic,
            themes: idea.relatedThemes,
            ratings: { [voterKey]: score },
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ];
      }
      saveStaticRatedIdeas(next);
      return next;
    });
  }

  async function handleRateRouletteIdea(idea: IdeaPackage, score: number) {
    if (isStaticPagesHost() || token?.startsWith('static-token-')) {
      applyLocalIdeaRating(idea, score);
      return;
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/ideas/rate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ideaId: idea.id,
          ideaName: idea.randomName,
          situation: idea.situation,
          elements: idea.elements,
          mechanic: idea.mechanic,
          themes: idea.relatedThemes,
          score,
          guestId: guestVoterId,
        }),
      });
      if (isNonJsonApiResponse(res)) {
        applyLocalIdeaRating(idea, score);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setRatedIdeas((prev) => {
          const idx = prev.findIndex((i) => i.id === data.idea.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = data.idea;
            return copy;
          }
          return [data.idea, ...prev];
        });
      }
    } catch {
      applyLocalIdeaRating(idea, score);
    }
  }

  async function handleRateIdeaRecord(idea: RatedIdeaRecord, score: number) {
    if (isStaticPagesHost() || token?.startsWith('static-token-')) {
      setRatedIdeas((prev) => {
        const next = prev.map((i) =>
          i.id === idea.id ? { ...i, ratings: { ...i.ratings, [voterKey]: score } } : i
        );
        saveStaticRatedIdeas(next);
        return next;
      });
      return;
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/ideas/rate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ideaId: idea.id,
          ideaName: idea.ideaName,
          situation: idea.situation,
          elements: idea.elements,
          mechanic: idea.mechanic,
          themes: idea.themes,
          score,
          guestId: guestVoterId,
        }),
      });
      if (isNonJsonApiResponse(res)) {
        setRatedIdeas((prev) => {
          const next = prev.map((i) =>
            i.id === idea.id ? { ...i, ratings: { ...i.ratings, [voterKey]: score } } : i
          );
          saveStaticRatedIdeas(next);
          return next;
        });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setRatedIdeas((prev) => prev.map((i) => (i.id === data.idea.id ? data.idea : i)));
      }
    } catch {
      // ignore
    }
  }

  function toggleLocalLike(pubId: string, userId: string) {
    setPublications((prev) => {
      const next = prev.map((p) => {
        if (p.id !== pubId) return p;
        const exists = p.likes.includes(userId);
        return {
          ...p,
          likes: exists ? p.likes.filter((id) => id !== userId) : [...p.likes, userId],
        };
      });
      saveStaticPublications(next);
      return next;
    });
  }

  async function handleToggleLike(pubId: string) {
    if (!user || !token) {
      setAuthModalOpen(true);
      return;
    }
    if (isStaticPagesHost() || token.startsWith('static-token-')) {
      toggleLocalLike(pubId, user.id);
      return;
    }
    try {
      const res = await fetch(`/api/publications/${pubId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (isNonJsonApiResponse(res)) {
        toggleLocalLike(pubId, user.id);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setPublications((prev) =>
        prev.map((p) => (p.id === pubId ? { ...p, likes: data.likes } : p))
      );
    } catch {
      toggleLocalLike(pubId, user.id);
    }
  }

  async function handleRatePublication(pubId: string, score: number) {
    if (isStaticPagesHost() || token?.startsWith('static-token-')) {
      setPublications((prev) => {
        const next = prev.map((p) =>
          p.id === pubId ? { ...p, ratings: { ...p.ratings, [voterKey]: score } } : p
        );
        saveStaticPublications(next);
        return next;
      });
      return;
    }
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`/api/publications/${pubId}/rate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ score, guestId: guestVoterId }),
      });
      if (isNonJsonApiResponse(res)) {
        setPublications((prev) => {
          const next = prev.map((p) =>
            p.id === pubId ? { ...p, ratings: { ...p.ratings, [voterKey]: score } } : p
          );
          saveStaticPublications(next);
          return next;
        });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setPublications((prev) =>
          prev.map((p) => (p.id === pubId ? { ...p, ratings: data.ratings } : p))
        );
      }
    } catch {
      // ignore
    }
  }

  const currentGenreLabel = MUSIC_GENRES.find((g) => g.id === musicGenre)?.name ?? 'Lo-Fi';

  const finishIntro = useCallback(() => {
    setIntroOpen(false);
    try {
      if (!localStorage.getItem('zaravia_tour_seen_v1')) {
        setTourOpen(true);
      }
    } catch {
      setTourOpen(true);
    }
  }, []);

  const handleCloseTour = useCallback(() => {
    setTourOpen(false);
    try {
      localStorage.setItem('zaravia_tour_seen_v1', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  function handleSelectSearchTarget(target: SearchJumpTarget) {
    if (target.kind === 'theme') {
      setSelectedThemeFilter(target.theme || 'Todos');
      setHighlightedSearchId(null);
      document.getElementById('explorar')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (target.kind === 'idea') {
      setSelectedThemeFilter('Todos');
      setHighlightedSearchId(target.id);
      window.setTimeout(() => {
        document.getElementById(`idea-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      window.setTimeout(() => setHighlightedSearchId((cur) => (cur === target.id ? null : cur)), 4000);
      return;
    }

    if (target.kind === 'publication') {
      setSelectedThemeFilter('Todos');
      setHighlightedSearchId(target.id);
      window.setTimeout(() => {
        document.getElementById(`pub-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      window.setTimeout(() => setHighlightedSearchId((cur) => (cur === target.id ? null : cur)), 4000);
      return;
    }

    if (target.kind === 'wall') {
      setHighlightedSearchId(target.id);
      window.setTimeout(() => {
        document.getElementById(`wall-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      window.setTimeout(() => setHighlightedSearchId((cur) => (cur === target.id ? null : cur)), 4000);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#121629] dark:bg-[#0B0F1A] dark:text-[#EFF3FB] transition-colors duration-200">
      <IntroSplash isOpen={introOpen} onFinish={finishIntro} />

      <Header
        user={user}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        publications={publications}
        ratedIdeas={ratedIdeas}
        wallComments={wallComments}
        onSelectSearchTarget={handleSelectSearchTarget}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        <HeroBanner
          onJumpToRoulette={() =>
            document.getElementById('ruleta')?.scrollIntoView({ behavior: 'smooth' })
          }
          onOpenAuth={() => setAuthModalOpen(true)}
          onReplayIntro={() => setIntroOpen(true)}
          onStartTour={() => setTourOpen(true)}
          isLoggedIn={Boolean(user)}
        />

        <RouletteSection
          user={user}
          token={token}
          onUseIdeaForPublication={handleUseIdeaForPublication}
          onUseIdeaForImprove={handleUseIdeaForImprove}
          onUseIdeaForWordSearch={handleUseIdeaForWordSearch}
          onExploreTheme={handleExploreTheme}
          onRateIdea={handleRateRouletteIdea}
          onOpenAuth={() => setAuthModalOpen(true)}
        />

        <ExploreSection
          selectedTheme={selectedThemeFilter}
          onSelectTheme={setSelectedThemeFilter}
          ratedIdeas={ratedIdeas}
          publications={publications}
          voterKey={voterKey}
          highlightedId={highlightedSearchId}
          onRateIdeaRecord={handleRateIdeaRecord}
          onJumpToCommunity={() =>
            document.getElementById('comunidad')?.scrollIntoView({ behavior: 'smooth' })
          }
        />

        <ImproveSection
          prefilledIdea={prefilledIdeaForImprove}
          onClearPrefilledIdea={() => setPrefilledIdeaForImprove(null)}
        />

        <CommunitySection
          user={user}
          token={token}
          voterKey={voterKey}
          publications={publications}
          wallComments={wallComments}
          loadingList={loadingFeed}
          selectedThemeFilter={selectedThemeFilter}
          onSelectThemeFilter={setSelectedThemeFilter}
          prefilledIdea={prefilledIdeaForPub}
          onClearPrefilledIdea={() => setPrefilledIdeaForPub(null)}
          onPublicationCreated={(pub) => setPublications((prev) => [pub, ...prev])}
          onToggleLike={handleToggleLike}
          onRatePublication={handleRatePublication}
          onWallCommentCreated={(c) => setWallComments((prev) => [c, ...prev])}
          onSelectAuthor={setSelectedAuthorProfile}
          onOpenAuth={() => setAuthModalOpen(true)}
          highlightedId={highlightedSearchId}
        />

        <GamesSection rouletteIdeaForWordSearch={ideaForWordSearch} />

        <MusicSection
          isPlaying={musicPlaying}
          genre={musicGenre}
          volume={musicVolume}
          onTogglePlay={handleToggleMusic}
          onSelectGenre={handleSelectGenre}
          onChangeVolume={handleChangeVolume}
        />
      </main>

      <footer className="bg-[#121629] dark:bg-[#070A12] border-t border-transparent dark:border-[#222B45] text-slate-300 py-10">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-display font-bold text-white text-base">Zaravia</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Creado por Grillo Studios junto con Clarity Studios.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <a href="#ruleta" className="hover:text-white">Ruleta</a>
            <a href="#explorar" className="hover:text-white">Explorar temas</a>
            <a href="#mejorar" className="hover:text-white">Mejorar proyecto</a>
            <a href="#comunidad" className="hover:text-white">Comunidad</a>
            <a href="#juegos" className="hover:text-white">Juegos</a>
            <a href="#musica" className="hover:text-white">Música</a>
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="text-white hover:underline cursor-pointer"
            >
              Ver tutorial
            </button>
            <button
              type="button"
              onClick={() => setIntroOpen(true)}
              className="text-[#E89B26] hover:underline cursor-pointer"
            >
              Repetir intro
            </button>
          </div>
        </div>
      </footer>

      {musicPlaying && (
        <div className="fixed bottom-4 right-4 z-30 bg-[#121629] text-white rounded-xl shadow-lg px-3.5 py-2 flex items-center gap-3 border border-white/10">
          <span className="text-xs font-medium max-w-[130px] truncate">{currentGenreLabel}</span>
          <button
            type="button"
            onClick={handleToggleMusic}
            className="p-1.5 rounded-lg bg-[#E84E3C] hover:bg-[#D13B29] text-white cursor-pointer"
            aria-label={musicPlaying ? 'Pausar música ambiental' : 'Reanudar música ambiental'}
          >
            {musicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        token={token}
        onAuthenticated={handleAuthenticated}
        onProfileUpdated={handleProfileUpdated}
        onLogout={handleLogout}
      />

      <ProfileCardModal
        profile={selectedAuthorProfile}
        onClose={() => setSelectedAuthorProfile(null)}
      />

      <OnboardingTour isOpen={tourOpen} onClose={handleCloseTour} />
    </div>
  );
}
