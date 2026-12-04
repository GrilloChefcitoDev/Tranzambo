import { useEffect, useState, type FormEvent } from 'react';
import { Download, FileArchive, Heart, MessageSquare, Star, UploadCloud } from 'lucide-react';
import type {
  AuthorIdentity,
  IdeaPackage,
  Publication,
  PublicationComment,
  UserProfile,
  WallComment,
} from '../types';
import {
  normalizeAuthorFromPub,
  resolveAssetUrl,
  ZARAVIA_DEFAULT_AVATAR,
  ZARAVIA_DEFAULT_BANNER,
  ZARAVIA_RESIDENT_STUDIO,
} from '../utils/profileFrames';
import {
  addStaticPubComment,
  addStaticWallComment,
  createStaticPublication,
  isNonJsonApiResponse,
  isStaticPagesHost,
  loadStaticPubComments,
} from '../utils/staticFallback';
import { AvatarBadge } from './AvatarBadge';

interface CommunitySectionProps {
  user: UserProfile | null;
  token: string | null;
  voterKey: string;
  publications: Publication[];
  wallComments: WallComment[];
  loadingList: boolean;
  selectedThemeFilter: string;
  onSelectThemeFilter: (theme: string) => void;
  prefilledIdea: IdeaPackage | null;
  onClearPrefilledIdea: () => void;
  onPublicationCreated: (pub: Publication) => void;
  onToggleLike: (pubId: string) => Promise<void>;
  onRatePublication: (pubId: string, score: number) => Promise<void>;
  onWallCommentCreated: (comment: WallComment) => void;
  onSelectAuthor: (author: AuthorIdentity) => void;
  onOpenAuth: () => void;
  highlightedId?: string | null;
}

const CATEGORIES = [
  'Todas',
  'Dibujo / Ilustración',
  'Historieta / Cómic',
  'Videojuego',
  'Música / Audio',
  'Relato / Guion',
  'Prototipo / Archivo',
];

const THEME_OPTIONS = ['Deportes', 'Ficción', 'Política', 'Cultura', 'Música', 'Ciencia', 'Objetos', 'Videojuegos'];

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function averageScore(ratings: Record<string, number> | undefined): { avg: string; count: number } {
  const vals = Object.values(ratings || {});
  if (vals.length === 0) return { avg: '—', count: 0 };
  return {
    avg: (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1),
    count: vals.length,
  };
}

export function CommunitySection({
  user,
  token,
  voterKey,
  publications,
  wallComments,
  loadingList,
  selectedThemeFilter,
  onSelectThemeFilter,
  prefilledIdea,
  onClearPrefilledIdea,
  onPublicationCreated,
  onToggleLike,
  onRatePublication,
  onWallCommentCreated,
  onSelectAuthor,
  onOpenAuth,
  highlightedId,
}: CommunitySectionProps) {
  const [filterCat, setFilterCat] = useState('Todas');

  useEffect(() => {
    if (highlightedId && publications.some((p) => p.id === highlightedId)) {
      setFilterCat('Todas');
    }
  }, [highlightedId, publications]);

  // Publish form state
  const [title, setTitle] = useState(prefilledIdea ? `Obra inspirada en "${prefilledIdea.randomName}"` : '');
  const [category, setCategory] = useState('Dibujo / Ilustración');
  const [chosenThemes, setChosenThemes] = useState<string[]>(
    prefilledIdea?.relatedThemes ?? ['Cultura', 'Ficción']
  );
  const [description, setDescription] = useState('');
  const [ideaSummary, setIdeaSummary] = useState(
    prefilledIdea
      ? `Nombre: ${prefilledIdea.randomName} · Elementos: ${prefilledIdea.elements.join(', ')} · Mecánica: ${prefilledIdea.mechanic}`
      : ''
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submittingPub, setSubmittingPub] = useState(false);
  const [pubError, setPubError] = useState('');
  const [pubSuccess, setPubSuccess] = useState('');

  // Per-publication comment threads
  const [expandedPubId, setExpandedPubId] = useState<string | null>(null);
  const [pubCommentsMap, setPubCommentsMap] = useState<Record<string, PublicationComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // General Wall comment state
  const [wallTopic, setWallTopic] = useState('Mezclas Locas');
  const [wallText, setWallText] = useState('');
  const [wallSubmitting, setWallSubmitting] = useState(false);
  const [wallError, setWallError] = useState('');

  useEffect(() => {
    if (!prefilledIdea) return;
    setTitle(`Obra inspirada en "${prefilledIdea.randomName}"`);
    setChosenThemes(prefilledIdea.relatedThemes);
    setIdeaSummary(
      `Nombre: ${prefilledIdea.randomName} · Elementos: ${prefilledIdea.elements.join(', ')} · Mecánica: ${prefilledIdea.mechanic}`
    );
  }, [prefilledIdea]);

  function toggleThemeChip(t: string) {
    setChosenThemes((prev) =>
      prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t].slice(0, 4)
    );
  }

  async function handlePublishSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user || !token) {
      onOpenAuth();
      return;
    }

    setPubError('');
    setPubSuccess('');
    setSubmittingPub(true);

    try {
      if (isStaticPagesHost() || token.startsWith('static-token-')) {
        const created = await createStaticPublication({
          user,
          title,
          category,
          relatedThemes: chosenThemes,
          description,
          ideaSummary,
          file: selectedFile,
        });
        onPublicationCreated(created);
        setTitle('');
        setDescription('');
        setIdeaSummary('');
        setSelectedFile(null);
        onClearPrefilledIdea();
        setPubSuccess('Tu obra se publicó en la galería de Zaravia.');
        return;
      }

      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', category);
      formData.append('relatedThemes', JSON.stringify(chosenThemes));
      formData.append('description', description);
      formData.append('ideaSummary', ideaSummary);
      if (selectedFile) {
        formData.append('media', selectedFile);
      }

      const res = await fetch('/api/publications', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (isNonJsonApiResponse(res)) {
        const created = await createStaticPublication({
          user,
          title,
          category,
          relatedThemes: chosenThemes,
          description,
          ideaSummary,
          file: selectedFile,
        });
        onPublicationCreated(created);
        setTitle('');
        setDescription('');
        setIdeaSummary('');
        setSelectedFile(null);
        onClearPrefilledIdea();
        setPubSuccess('Tu obra se publicó en la galería de Zaravia.');
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo publicar tu creación.');

      onPublicationCreated(data.publication);
      setTitle('');
      setDescription('');
      setIdeaSummary('');
      setSelectedFile(null);
      onClearPrefilledIdea();
      setPubSuccess('Tu obra se publicó en la galería de Zaravia.');
    } catch (err) {
      setPubError(err instanceof Error ? err.message : 'Error al subir la publicación.');
    } finally {
      setSubmittingPub(false);
    }
  }

  async function handleToggleComments(pubId: string) {
    if (expandedPubId === pubId) {
      setExpandedPubId(null);
      return;
    }
    setExpandedPubId(pubId);
    if (!pubCommentsMap[pubId]) {
      if (isStaticPagesHost()) {
        setPubCommentsMap((prev) => ({ ...prev, [pubId]: loadStaticPubComments(pubId) }));
        return;
      }
      try {
        const res = await fetch(`/api/publications/${pubId}/comments`);
        if (isNonJsonApiResponse(res)) {
          setPubCommentsMap((prev) => ({ ...prev, [pubId]: loadStaticPubComments(pubId) }));
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setPubCommentsMap((prev) => ({ ...prev, [pubId]: data.comments ?? [] }));
        }
      } catch {
        setPubCommentsMap((prev) => ({ ...prev, [pubId]: loadStaticPubComments(pubId) }));
      }
    }
  }

  async function handleAddPubComment(pubId: string, e: FormEvent) {
    e.preventDefault();
    if (!user || !token) {
      onOpenAuth();
      return;
    }
    const text = (commentDrafts[pubId] ?? '').trim();
    if (!text) return;

    if (isStaticPagesHost() || token.startsWith('static-token-')) {
      const comment = addStaticPubComment(pubId, user, text);
      setPubCommentsMap((prev) => ({
        ...prev,
        [pubId]: [...(prev[pubId] ?? []), comment],
      }));
      setCommentDrafts((prev) => ({ ...prev, [pubId]: '' }));
      return;
    }

    try {
      const res = await fetch(`/api/publications/${pubId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text }),
      });

      if (isNonJsonApiResponse(res)) {
        const comment = addStaticPubComment(pubId, user, text);
        setPubCommentsMap((prev) => ({
          ...prev,
          [pubId]: [...(prev[pubId] ?? []), comment],
        }));
        setCommentDrafts((prev) => ({ ...prev, [pubId]: '' }));
        return;
      }

      const data = await res.json();
      if (!res.ok) return;

      setPubCommentsMap((prev) => ({
        ...prev,
        [pubId]: [...(prev[pubId] ?? []), data.comment],
      }));
      setCommentDrafts((prev) => ({ ...prev, [pubId]: '' }));
    } catch {
      const comment = addStaticPubComment(pubId, user, text);
      setPubCommentsMap((prev) => ({
        ...prev,
        [pubId]: [...(prev[pubId] ?? []), comment],
      }));
      setCommentDrafts((prev) => ({ ...prev, [pubId]: '' }));
    }
  }

  async function handleAddWallComment(e: FormEvent) {
    e.preventDefault();
    if (!user || !token) {
      onOpenAuth();
      return;
    }
    setWallError('');
    setWallSubmitting(true);
    try {
      if (isStaticPagesHost() || token.startsWith('static-token-')) {
        const comment = addStaticWallComment(user, wallTopic, wallText);
        onWallCommentCreated(comment);
        setWallText('');
        return;
      }

      const res = await fetch('/api/wall-comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ topicTag: wallTopic, text: wallText }),
      });

      if (isNonJsonApiResponse(res)) {
        const comment = addStaticWallComment(user, wallTopic, wallText);
        onWallCommentCreated(comment);
        setWallText('');
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar tu comentario.');
      onWallCommentCreated(data.comment);
      setWallText('');
    } catch (err) {
      setWallError(err instanceof Error ? err.message : 'Error al enviar comentario.');
    } finally {
      setWallSubmitting(false);
    }
  }

  const filteredPublications = publications.filter((p) => {
    const matchesCat = filterCat === 'Todas' || p.category === filterCat;
    const matchesTheme =
      selectedThemeFilter === 'Todos' ||
      (p.relatedThemes || []).some((t) => t.toLowerCase() === selectedThemeFilter.toLowerCase());
    return matchesCat && matchesTheme;
  });

  const previewName = user?.username || 'Tu perfil creativo';
  const previewAvatar = user?.avatarUrl || ZARAVIA_DEFAULT_AVATAR;
  const previewFrame = user?.avatarFrame || 'mariposa_prisma';
  const previewPrimary = user?.frameColorPrimary;
  const previewSecondary = user?.frameColorSecondary;
  const previewAdjust = user?.avatarAdjust;
  const previewRoles =
    user?.occupations && user.occupations.length > 0
      ? user.occupations.join(' · ')
      : user?.occupation || 'Inicia sesión para publicar con tus marcos y oficios';

  return (
    <section id="comunidad" className="py-14 sm:py-18 border-b border-[#E2E6F0] dark:border-[#242E4A] bg-[#F6F7FB] dark:bg-[#0B0F1A] transition-colors duration-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-12">
        <div>
          <p className="text-sm font-semibold text-[#0F8B7D] dark:text-[#3FD4C2] mb-2">
            Publicaciones con identidad propia, likes, votos 1-10 y marcos duales
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#121629] dark:text-[#EFF3FB] [text-wrap:balance]">
            Galería y Comunidad Creativa
          </h2>
          <p className="text-base text-[#475069] dark:text-[#A8B3CF] mt-2 max-w-2xl">
            Publica dibujos, historietas, juegos, videos en streaming protegido (sin descarga), audios o paquetes. Haz clic sobre cualquier creador para ver su tarjeta completa con su marco dual y banner animado.
          </p>
        </div>

        {/* Publish Form */}
        <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#121629] dark:text-[#EFF3FB]">
                Publicar tu creación
              </h3>
              <p className="text-sm text-[#475069] dark:text-[#A8B3CF]">
                Compatible con imágenes, GIF, videos protegidos (solo reproducción), audio (.wav/.mp3) y archivos (.zip/.rar).
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 bg-[#E84E3C] hover:bg-[#D13B29] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer self-start"
              >
                Iniciar sesión para publicar
              </button>
            )}
          </div>

          <form onSubmit={handlePublishSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-7 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="pub-title">
                  Título de tu obra
                </label>
                <input
                  id="pub-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Solvanya — Boceto de esgrima orbital"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/75 dark:placeholder:text-[#8E9AB9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="pub-cat">
                    Formato / Categoría
                  </label>
                  <select
                    id="pub-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                  >
                    {CATEGORIES.filter((c) => c !== 'Todas').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="pub-idea">
                    Paquete de ruleta usado (opcional)
                  </label>
                  <input
                    id="pub-idea"
                    type="text"
                    value={ideaSummary}
                    onChange={(e) => setIdeaSummary(e.target.value)}
                    placeholder="Nombre o elementos de la ruleta"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/75 dark:placeholder:text-[#8E9AB9]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5">
                  Temas relacionados (máximo 4)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {THEME_OPTIONS.map((t) => {
                    const active = chosenThemes.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleThemeChip(t)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                            : 'bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#475069] dark:text-[#A8B3CF]'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="pub-desc">
                  Historia o explicación del proyecto
                </label>
                <textarea
                  id="pub-desc"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Cuenta cómo mezclaste los elementos y la mecánica..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/75 dark:placeholder:text-[#8E9AB9]"
                />
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col justify-between gap-4">
              {/* Authenticated Author Identity Preview */}
              <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarBadge
                    src={previewAvatar}
                    name={previewName}
                    frame={previewFrame}
                    frameColorPrimary={previewPrimary}
                    frameColorSecondary={previewSecondary}
                    customFrameRecipe={user?.customFrameRecipe}
                    avatarAdjust={previewAdjust}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                      {user ? 'Publicando como:' : 'Vista previa de autor:'}
                    </p>
                    <p className="text-sm font-bold text-[#121629] dark:text-[#EFF3FB] truncate">{previewName}</p>
                    <p className="text-xs text-[#2541B2] dark:text-[#849DFF] truncate">{previewRoles}</p>
                  </div>
                </div>
                {user && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="text-xs font-semibold text-[#121629] dark:text-[#EFF3FB] hover:underline shrink-0 cursor-pointer"
                  >
                    Editar marco
                  </button>
                )}
              </div>

              <label
                htmlFor="pub-file"
                className="flex-1 flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed border-[#CBD2E6] dark:border-[#344166] bg-[#F6F7FB] dark:bg-[#0E1424] hover:bg-[#EEF1F8] dark:hover:bg-[#1A2238] transition-colors cursor-pointer text-center"
              >
                <UploadCloud className="w-8 h-8 text-[#2541B2] dark:text-[#849DFF] mb-2" />
                <span className="text-sm font-semibold text-[#121629] dark:text-[#EFF3FB]">
                  {selectedFile ? selectedFile.name : 'Adjuntar archivo multimedia o paquete'}
                </span>
                <span className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-1">
                  {selectedFile
                    ? formatBytes(selectedFile.size)
                    : 'PNG, JPG, GIF, MP4, WEBM, WAV, MP3, ZIP o RAR'}
                </span>
                <input
                  id="pub-file"
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov,.m4v,.wav,.mp3,.ogg,.m4a,.zip,.rar,.7z"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>

              {pubError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-transparent dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">{pubError}</div>
              )}
              {pubSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-transparent dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200">{pubSuccess}</div>
              )}

              <button
                type="submit"
                disabled={submittingPub}
                className="w-full py-3 px-5 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {submittingPub ? 'Subiendo obra...' : 'Publicar en galería'}
              </button>
            </div>
          </form>
        </div>

        {/* Category + Theme Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#E9EDF6] dark:bg-[#1B233A] rounded-xl w-fit max-w-full">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  filterCat === cat
                    ? 'bg-white dark:bg-[#2541B2] text-[#121629] dark:text-white shadow-2xs'
                    : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {selectedThemeFilter !== 'Todos' && (
            <button
              type="button"
              onClick={() => onSelectThemeFilter('Todos')}
              className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline cursor-pointer"
            >
              Tema activo: {selectedThemeFilter} (quitar filtro)
            </button>
          )}
        </div>

        {/* Publications Grid */}
        {loadingList ? (
          <p className="text-sm text-[#475069] dark:text-[#A8B3CF]">Cargando publicaciones de la comunidad...</p>
        ) : filteredPublications.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] text-center">
            <p className="text-base font-semibold text-[#121629] dark:text-[#EFF3FB]">
              No hay publicaciones que coincidan con este filtro.
            </p>
            <p className="text-sm text-[#475069] dark:text-[#A8B3CF] mt-1">
              Cambia el filtro o publica la primera creación con esta combinación.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredPublications.map((pub) => {
              const isLiked = user ? pub.likes.includes(user.id) : false;
              const isExpanded = expandedPubId === pub.id;
              const comments = pubCommentsMap[pub.id] ?? [];
              const { avg, count: voteCount } = averageScore(pub.ratings);
              const myScore = pub.ratings?.[voterKey] ?? null;
              const resolvedUrl = resolveAssetUrl(pub.mediaUrl);
              const authorProfile = normalizeAuthorFromPub(pub);

              return (
                <article
                  key={pub.id}
                  id={`pub-${pub.id}`}
                  className={`bg-white dark:bg-[#13192B] rounded-2xl overflow-hidden flex flex-col justify-between transition-all ${
                    highlightedId === pub.id
                      ? 'border-2 border-[#E84E3C] ring-4 ring-[#E84E3C]/15'
                      : 'border border-[#E2E6F0] dark:border-[#252F4B]'
                  }`}
                >
                  <div>
                    {/* Media Slot */}
                    {(pub.mediaKind === 'image' || pub.mediaKind === 'gif') && resolvedUrl ? (
                      <div className="aspect-4/3 bg-[#EEF1F8] dark:bg-[#0E1424] border-b border-[#E2E6F0] dark:border-[#252F4B] overflow-hidden">
                        <img
                          src={resolvedUrl}
                          alt={pub.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : pub.mediaKind === 'video' && resolvedUrl ? (
                      <div
                        className="aspect-video bg-[#121629] border-b border-[#E2E6F0] dark:border-[#252F4B] select-none"
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        <video
                          src={resolvedUrl}
                          controls
                          playsInline
                          controlsList="nodownload noplaybackrate"
                          disablePictureInPicture
                          onContextMenu={(e) => e.preventDefault()}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : pub.mediaKind === 'audio' && resolvedUrl ? (
                      <div className="p-6 bg-[#F6F7FB] dark:bg-[#1A2238] border-b border-[#E2E6F0] dark:border-[#252F4B]">
                        <p className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] mb-2">
                          Audio adjunto · {pub.mediaName}
                        </p>
                        <audio
                          src={resolvedUrl}
                          controls
                          controlsList="nodownload"
                          onContextMenu={(e) => e.preventDefault()}
                          className="w-full"
                        />
                      </div>
                    ) : pub.mediaKind === 'archive' && resolvedUrl ? (
                      <div className="p-6 bg-[#F6F7FB] dark:bg-[#1A2238] border-b border-[#E2E6F0] dark:border-[#252F4B] flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileArchive className="w-8 h-8 text-[#E84E3C] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] truncate">
                              {pub.mediaName}
                            </p>
                            <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                              Archivo comprimido · {formatBytes(pub.mediaSize)}
                            </p>
                          </div>
                        </div>
                        <a
                          href={resolvedUrl}
                          download={pub.mediaName}
                          className="px-3.5 py-2 bg-[#121629] dark:bg-[#2541B2] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 shrink-0 hover:bg-[#1E2440] dark:hover:bg-[#3150CC]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Descargar
                        </a>
                      </div>
                    ) : null}

                    {/* Body */}
                    <div className="p-6">
                      {/* Creator Avatar + Clickable Profile Header */}
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <button
                          type="button"
                          onClick={() => onSelectAuthor(authorProfile)}
                          className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
                          title={`Ver tarjeta de perfil de ${authorProfile.username}`}
                        >
                          <AvatarBadge
                            src={authorProfile.avatarUrl}
                            name={authorProfile.username}
                            frame={authorProfile.avatarFrame}
                            frameColorPrimary={authorProfile.frameColorPrimary}
                            frameColorSecondary={authorProfile.frameColorSecondary}
                            customFrameRecipe={authorProfile.customFrameRecipe}
                            avatarAdjust={authorProfile.avatarAdjust}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#121629] dark:text-[#EFF3FB] group-hover:text-[#E84E3C] dark:group-hover:text-[#FF7868] transition-colors truncate">
                              {authorProfile.username}
                            </p>
                            <p className="text-xs text-[#475069] dark:text-[#A8B3CF] truncate">
                              {authorProfile.occupation} · {pub.category}
                            </p>
                          </div>
                        </button>
                        <span className="text-xs text-[#475069] dark:text-[#A8B3CF] shrink-0">
                          {formatDate(pub.createdAt)}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-bold text-[#121629] dark:text-[#EFF3FB] mb-2">
                        {pub.title}
                      </h3>

                      <p className="text-sm text-[#475069] dark:text-[#CBD4EA] leading-relaxed mb-3">
                        {pub.description}
                      </p>

                      {pub.relatedThemes && pub.relatedThemes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475069] dark:text-[#A8B3CF] mb-3">
                          <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">Temas:</span>
                          {pub.relatedThemes.map((t, i) => (
                            <span key={t} className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectThemeFilter(t)}
                                className="text-[#2541B2] dark:text-[#849DFF] hover:underline font-semibold cursor-pointer"
                              >
                                {t}
                              </button>
                              {i < pub.relatedThemes.length - 1 && <span aria-hidden="true">·</span>}
                            </span>
                          ))}
                        </div>
                      )}

                      {pub.ideaSummary && (
                        <p className="text-xs text-[#475069] dark:text-[#CBD4EA] bg-[#F6F7FB] dark:bg-[#1A2238] p-3 rounded-xl border border-[#E2E6F0] dark:border-[#283354]">
                          {pub.ideaSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Rating 1-10 + Like + Comments Footer */}
                  <div className="px-6 py-4 border-t border-[#E2E6F0] dark:border-[#252F4B] bg-[#F6F7FB]/80 dark:bg-[#101627] space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#475069] dark:text-[#A8B3CF] mb-1.5">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#121629] dark:text-[#EFF3FB]">
                          <Star className="w-3.5 h-3.5 text-[#E89B26] fill-[#E89B26]" />
                          Nota: {avg}/10 ({voteCount})
                        </span>
                        {myScore !== null && (
                          <span className="text-[#E84E3C] dark:text-[#FF7868] font-semibold">Tu voto: {myScore}</span>
                        )}
                      </div>
                      <div className="grid grid-cols-10 gap-1">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => onRatePublication(pub.id, num)}
                            className={`py-1 rounded font-mono-tabular text-[11px] font-bold transition-colors cursor-pointer ${
                              myScore === num
                                ? 'bg-[#E84E3C] text-white'
                                : 'bg-white dark:bg-[#1B233A] border border-[#E2E6F0] dark:border-[#2C3757] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB]'
                            }`}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleLike(pub.id)}
                        className={`inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer transition-colors ${
                          isLiked ? 'text-[#E84E3C] dark:text-[#FF7868]' : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#E84E3C] dark:fill-[#FF7868]' : ''}`} />
                        <span className="font-mono-tabular">{pub.likes.length}</span>
                        <span>Me gusta</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleComments(pub.id)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>
                          Comentarios ({pubCommentsMap[pub.id]?.length ?? pub.commentCount ?? 0})
                        </span>
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-[#E2E6F0] dark:border-[#252F4B] space-y-3">
                        {comments.length === 0 ? (
                          <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                            Sé la primera persona en comentar esta publicación.
                          </p>
                        ) : (
                          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                            {comments.map((c) => (
                              <div key={c.id} className="p-3 rounded-xl bg-white dark:bg-[#171F35] border border-[#E2E6F0] dark:border-[#2A3554]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectAuthor({
                                      id: c.authorId,
                                      username: c.authorName,
                                      occupation: c.authorOccupation,
                                      bio: ZARAVIA_RESIDENT_STUDIO.bio,
                                      avatarUrl: c.authorAvatar || ZARAVIA_DEFAULT_AVATAR,
                                      avatarAdjust: c.authorAvatarAdjust,
                                      avatarFrame: c.authorFrame || 'doble_corona',
                                      frameColorPrimary: c.authorFramePrimary,
                                      frameColorSecondary: c.authorFrameSecondary,
                                      bannerUrl: ZARAVIA_DEFAULT_BANNER,
                                      bannerKind: 'image',
                                      bannerColor: '#2541B2',
                                      customStatus: 'Participando en la comunidad de Zaravia',
                                      createdAt: c.createdAt,
                                    })
                                  }
                                  className="flex items-center gap-2 text-xs text-[#475069] dark:text-[#A8B3CF] mb-1.5 hover:text-[#121629] dark:hover:text-white cursor-pointer"
                                >
                                  <AvatarBadge
                                    src={c.authorAvatar}
                                    name={c.authorName}
                                    frame={c.authorFrame || 'doble_corona'}
                                    frameColorPrimary={c.authorFramePrimary}
                                    frameColorSecondary={c.authorFrameSecondary}
                                    avatarAdjust={c.authorAvatarAdjust}
                                    size="sm"
                                  />
                                  <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">{c.authorName}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{c.authorOccupation}</span>
                                </button>
                                <p className="text-sm text-[#121629] dark:text-[#EFF3FB]">{c.text}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <form onSubmit={(e) => handleAddPubComment(pub.id, e)} className="flex gap-2">
                          <input
                            type="text"
                            value={commentDrafts[pub.id] ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [pub.id]: e.target.value }))
                            }
                            placeholder={
                              user ? 'Escribe un comentario...' : 'Inicia sesión para comentar'
                            }
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/75 dark:placeholder:text-[#8E9AB9]"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] text-white text-xs font-semibold rounded-xl cursor-pointer shrink-0"
                          >
                            Enviar
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Dedicated General Comments & Debate Wall */}
        <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#252F4B] rounded-2xl p-6 sm:p-8">
          <div className="mb-6">
            <h3 className="font-display text-2xl font-bold text-[#121629] dark:text-[#EFF3FB]">
              Muro de Comentarios e Ideas
            </h3>
            <p className="text-sm text-[#475069] dark:text-[#A8B3CF] mt-1">
              Comparte opiniones sobre combinaciones de la ruleta o deja feedback para Grillo Studios y Clarity Studios.
            </p>
          </div>

          <form onSubmit={handleAddWallComment} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6">
            <select
              aria-label="Tema del comentario"
              value={wallTopic}
              onChange={(e) => setWallTopic(e.target.value)}
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
            >
              <option value="Mezclas Locas">Mezclas Locas</option>
              <option value="Grillo × Clarity">Grillo × Clarity</option>
              <option value="Juegos de Ingenio">Juegos de Ingenio</option>
              <option value="Debate General">Debate General</option>
            </select>
            <input
              type="text"
              value={wallText}
              onChange={(e) => setWallText(e.target.value)}
              placeholder={
                user
                  ? 'Escribe tu comentario para la comunidad...'
                  : 'Inicia sesión para dejar un comentario...'
              }
              className="sm:col-span-7 px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB] placeholder:text-[#475069]/75 dark:placeholder:text-[#8E9AB9]"
            />
            <button
              type="submit"
              disabled={wallSubmitting}
              className="sm:col-span-2 px-4 py-2.5 bg-[#E84E3C] hover:bg-[#D13B29] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {wallSubmitting ? 'Enviando...' : 'Comentar'}
            </button>
          </form>

          {wallError && <p className="text-xs text-rose-700 dark:text-rose-300 mb-4">{wallError}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {wallComments.map((wc) => (
              <div
                key={wc.id}
                id={`wall-${wc.id}`}
                className={`p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] transition-all ${
                  highlightedId === wc.id
                    ? 'border-2 border-[#E84E3C] ring-4 ring-[#E84E3C]/15'
                    : 'border border-[#E2E6F0] dark:border-[#283354]'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onSelectAuthor({
                      id: wc.authorId,
                      username: wc.authorName,
                      occupation: wc.authorOccupation,
                      bio: ZARAVIA_RESIDENT_STUDIO.bio,
                      avatarUrl: wc.authorAvatar || ZARAVIA_DEFAULT_AVATAR,
                      avatarAdjust: wc.authorAvatarAdjust,
                      avatarFrame: wc.authorFrame || 'doble_corona',
                      frameColorPrimary: wc.authorFramePrimary,
                      frameColorSecondary: wc.authorFrameSecondary,
                      bannerUrl: ZARAVIA_DEFAULT_BANNER,
                      bannerKind: 'image',
                      bannerColor: '#2541B2',
                      customStatus: 'Creando en Zaravia',
                      createdAt: wc.createdAt,
                    })
                  }
                  className="flex flex-wrap items-center gap-2 text-xs text-[#475069] dark:text-[#A8B3CF] mb-2 hover:text-[#121629] dark:hover:text-white cursor-pointer"
                >
                  <AvatarBadge
                    src={wc.authorAvatar}
                    name={wc.authorName}
                    frame={wc.authorFrame || 'doble_corona'}
                    frameColorPrimary={wc.authorFramePrimary}
                    frameColorSecondary={wc.authorFrameSecondary}
                    avatarAdjust={wc.authorAvatarAdjust}
                    size="sm"
                  />
                  <span className="font-semibold text-[#121629] dark:text-[#EFF3FB]">{wc.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{wc.authorOccupation}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#2541B2] dark:text-[#849DFF] font-semibold">{wc.topicTag}</span>
                </button>
                <p className="text-sm text-[#121629] dark:text-[#EFF3FB] leading-relaxed">{wc.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
