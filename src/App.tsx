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
import { MAYPOP_IDENTITY } from './utils/profileFrames';
import { isStaticPagesHost, STATIC_SEED_IDEAS } from './utils/staticFallback';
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

  const voterKey = user?.id ?? guestVoterId;

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      if (isStaticPagesHost()) {
        setRatedIdeas(STATIC_SEED_IDEAS);
        setPublications([
          {
            id: 'static-pub-1',
            authorId: MAYPOP_IDENTITY.id,
            authorName: 'Maypop',
            authorOccupation: MAYPOP_IDENTITY.occupation,
            authorAgeGroup: 'adult',
            authorAvatar: MAYPOP_IDENTITY.avatarUrl,
            authorFrame: 'coral',
            authorBannerUrl: MAYPOP_IDENTITY.bannerUrl,
            authorBannerKind: 'image',
            authorBannerColor: MAYPOP_IDENTITY.bannerColor,
            authorBio: MAYPOP_IDENTITY.bio,
            authorStatus: MAYPOP_IDENTITY.customStatus,
            title: 'Solvanya — Cómic de esgrima orbital y parlamento costero',
            category: 'Historieta / Cómic',
            relatedThemes: ['Deportes', 'Ficción', 'Política'],
            description:
              'Guion ilustrado nacido en la ruleta de Zaravia donde una final olímpica de esgrima decide qué ciudad flotante conserva su derecho al voto.',
            ideaSummary:
              'Nombre: Solvanya · Elementos: Florete eléctrico, satélite de cristal, boleta electoral, acordeón de viaje',
            mediaUrl: '/src/assets/images/zaravia_seed_solvanya_1796236368136.jpg',
            mediaKind: 'image',
            mediaName: 'zaravia_seed_solvanya.jpg',
            mediaSize: 420000,
            likes: ['seed-2'],
            ratings: { 'seed-2': 9 },
            commentCount: 1,
            createdAt: '2026-11-28T16:20:00.000Z',
          },
          {
            id: 'static-pub-2',
            authorId: MAYPOP_IDENTITY.id,
            authorName: 'Maypop',
            authorOccupation: MAYPOP_IDENTITY.occupation,
            authorAgeGroup: 'adult',
            authorAvatar: MAYPOP_IDENTITY.avatarUrl,
            authorFrame: 'gold',
            authorBannerUrl: MAYPOP_IDENTITY.bannerUrl,
            authorBannerKind: 'image',
            authorBannerColor: MAYPOP_IDENTITY.bannerColor,
            authorBio: MAYPOP_IDENTITY.bio,
            authorStatus: 'Diseñando niveles musicales',
            title: 'Kirella — Prototipo táctico de fútbol callejero y ópera',
            category: 'Videojuego',
            relatedThemes: ['Deportes', 'Música', 'Cultura'],
            description:
              'Concepto jugable donde los pases de un partido callejero activan compases musicales que hacen florecer obstáculos en el escenario.',
            ideaSummary:
              'Nombre: Kirella · Elementos: Balón cosido a mano, partitura de soprano, helecho luminoso, cronómetro roto',
            mediaUrl: '/src/assets/images/zaravia_seed_kirella_1796236369721.jpg',
            mediaKind: 'image',
            mediaName: 'zaravia_seed_kirella.jpg',
            mediaSize: 440000,
            likes: ['seed-1'],
            ratings: { 'seed-1': 9 },
            commentCount: 0,
            createdAt: '2026-11-30T11:05:00.000Z',
          },
        ]);
        setWallComments([
          {
            id: 'static-wall-1',
            authorId: MAYPOP_IDENTITY.id,
            authorName: 'Maypop',
            authorOccupation: MAYPOP_IDENTITY.occupation,
            authorAvatar: MAYPOP_IDENTITY.avatarUrl,
            authorFrame: 'coral',
            topicTag: 'Mezclas Locas',
            text: 'Ayer la ruleta me mezcló natación sincronizada, mitología nórdica, inflación bancaria y una licuadora. Salió mi mejor diseño de personajes del mes.',
            createdAt: '2026-12-01T14:30:00.000Z',
          },
        ]);
        return;
      }

      const [pubRes, ideasRes, wallRes] = await Promise.all([
        fetch('/api/publications'),
        fetch('/api/ideas/ratings'),
        fetch('/api/wall-comments'),
      ]);

      if (pubRes.ok && (pubRes.headers.get('content-type') || '').includes('application/json')) {
        const pubData = await pubRes.json();
        setPublications(pubData.publications ?? []);
      }
      if (ideasRes.ok && (ideasRes.headers.get('content-type') || '').includes('application/json')) {
        const ideasData = await ideasRes.json();
        setRatedIdeas(ideasData.ideas ?? []);
      } else {
        setRatedIdeas(STATIC_SEED_IDEAS);
      }
      if (wallRes.ok && (wallRes.headers.get('content-type') || '').includes('application/json')) {
        const wallData = await wallRes.json();
        setWallComments(wallData.comments ?? []);
      }
    } catch {
      setRatedIdeas(STATIC_SEED_IDEAS);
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

  function handleLogout() {
    setUser(null);
    setToken(null);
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

  async function handleRateRouletteIdea(idea: IdeaPackage, score: number) {
    if (isStaticPagesHost()) {
      setRatedIdeas((prev) => {
        const idx = prev.findIndex((i) => i.id === idea.id || i.ideaName === idea.randomName);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], ratings: { ...copy[idx].ratings, [voterKey]: score } };
          return copy;
        }
        return [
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
          ideaName: idea.randomName,
          situation: idea.situation,
          elements: idea.elements,
          mechanic: idea.mechanic,
          themes: idea.relatedThemes,
          score,
          guestId: guestVoterId,
        }),
      });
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
      // ignore
    }
  }

  async function handleRateIdeaRecord(idea: RatedIdeaRecord, score: number) {
    if (isStaticPagesHost()) {
      setRatedIdeas((prev) =>
        prev.map((i) =>
          i.id === idea.id ? { ...i, ratings: { ...i.ratings, [voterKey]: score } } : i
        )
      );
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
      if (res.ok) {
        const data = await res.json();
        setRatedIdeas((prev) => prev.map((i) => (i.id === data.idea.id ? data.idea : i)));
      }
    } catch {
      // ignore
    }
  }

  async function handleToggleLike(pubId: string) {
    if (!user || !token) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`/api/publications/${pubId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPublications((prev) =>
        prev.map((p) => (p.id === pubId ? { ...p, likes: data.likes } : p))
      );
    } catch {
      // ignore
    }
  }

  async function handleRatePublication(pubId: string, score: number) {
    if (isStaticPagesHost()) {
      setPublications((prev) =>
        prev.map((p) =>
          p.id === pubId ? { ...p, ratings: { ...p.ratings, [voterKey]: score } } : p
        )
      );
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
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#121629]">
      <IntroSplash isOpen={introOpen} onFinish={finishIntro} />

      <Header
        user={user}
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

      <footer className="bg-[#121629] text-slate-300 py-10">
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
        onProfileUpdated={(updated) => setUser(updated)}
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
