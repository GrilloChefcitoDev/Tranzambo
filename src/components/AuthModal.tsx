import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Film, X } from 'lucide-react';
import type { AgeGroup, AvatarFrameId, BannerKind, UserProfile } from '../types';
import {
  AVATAR_FRAMES,
  BANNER_COLOR_PRESETS,
  MAYPOP_AVATAR_PATH,
  MAYPOP_BANNER_PATH,
  resolveAssetUrl,
} from '../utils/profileFrames';
import { isStaticPagesHost } from '../utils/staticFallback';
import { AvatarBadge } from './AvatarBadge';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  token: string | null;
  onAuthenticated: (user: UserProfile, token: string) => void;
  onProfileUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

const AGE_OPTIONS: Array<{ value: AgeGroup; label: string; hint: string }> = [
  {
    value: 'child',
    label: 'Infantil / Pre-adolescente (menos de 13 años)',
    hint: 'Temas prácticos, ingeniosos y 100% aptos para menores.',
  },
  {
    value: 'teen',
    label: 'Adolescente (13 a 17 años)',
    hint: 'Retos expresivos, misterio, crítica social y cultura pop sin contenido explícito.',
  },
  {
    value: 'adult',
    label: 'Adulto (18 a 35 años)',
    hint: 'Espectro completo: geopolítica compleja, psicología profunda, sátira y temas adultos.',
  },
  {
    value: 'senior',
    label: 'Adulto Mayor / Experto (36+ años)',
    hint: 'Alta complejidad cultural, histórica, psicológica y adulta adaptada a tu oficio.',
  },
];

const OCCUPATION_SUGGESTIONS = [
  'Ilustrador / Dibujante',
  'Desarrollador de videojuegos',
  'Músico / Compositor',
  'Escritor / Guionista',
  'Estudiante',
  'Docente',
  'Diseñador gráfico',
  'Cineasta / Editor',
];

export function AuthModal({
  isOpen,
  onClose,
  user,
  token,
  onAuthenticated,
  onProfileUpdated,
  onLogout,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(user ? 'register' : 'login');
  const [username, setUsername] = useState(user?.username ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(user?.ageGroup ?? 'teen');
  const [occupation, setOccupation] = useState(user?.occupation ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [customStatus, setCustomStatus] = useState(user?.customStatus ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? MAYPOP_AVATAR_PATH);
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameId>(user?.avatarFrame ?? 'coral');
  const [bannerUrl, setBannerUrl] = useState(user?.bannerUrl ?? MAYPOP_BANNER_PATH);
  const [bannerKind, setBannerKind] = useState<BannerKind>(user?.bannerKind ?? 'image');
  const [bannerColor, setBannerColor] = useState(user?.bannerColor ?? '#2541B2');

  const [loading, setLoading] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccessMsg('');
      setPassword('');
      if (user) {
        setUsername(user.username);
        setEmail(user.email);
        setAgeGroup(user.ageGroup);
        setOccupation(user.occupation);
        setBio(user.bio);
        setCustomStatus(user.customStatus ?? '');
        setAvatarUrl(user.avatarUrl || MAYPOP_AVATAR_PATH);
        setAvatarFrame(user.avatarFrame || 'coral');
        setBannerUrl(user.bannerUrl ?? MAYPOP_BANNER_PATH);
        setBannerKind(user.bannerKind || 'image');
        setBannerColor(user.bannerColor || '#2541B2');
      } else {
        setAvatarUrl(MAYPOP_AVATAR_PATH);
        setAvatarFrame('coral');
        setBannerUrl(MAYPOP_BANNER_PATH);
        setBannerKind('image');
        setBannerColor('#2541B2');
      }
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  async function handleMediaUpload(
    fieldName: 'avatar' | 'banner',
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSuccessMsg('');

    if (!user || !token || isStaticPagesHost()) {
      const localUrl = URL.createObjectURL(file);
      if (fieldName === 'avatar') {
        setAvatarUrl(localUrl);
      } else {
        const lower = file.name.toLowerCase();
        setBannerUrl(localUrl);
        if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov')) {
          setBannerKind('video');
        } else if (lower.endsWith('.gif')) {
          setBannerKind('gif');
        } else {
          setBannerKind('image');
        }
      }
      if (user) {
        setSuccessMsg('Vista previa actualizada. Guarda cambios para conservar tu perfil.');
      }
      return;
    }

    setUploadingMedia(true);
    try {
      const formData = new FormData();
      formData.append(fieldName, file);
      const res = await fetch('/api/auth/profile-media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo subir el archivo de perfil.');

      const updated = data.user as UserProfile;
      setAvatarUrl(updated.avatarUrl);
      setBannerUrl(updated.bannerUrl);
      setBannerKind(updated.bannerKind);
      onProfileUpdated(updated);
      setSuccessMsg(
        fieldName === 'avatar'
          ? 'Foto de perfil actualizada.'
          : 'Banner de perfil actualizado correctamente.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir archivo multimedia.');
    } finally {
      setUploadingMedia(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (user && token) {
        const res = await fetch('/api/auth/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            username,
            ageGroup,
            occupation,
            bio,
            customStatus,
            avatarUrl,
            avatarFrame,
            bannerUrl,
            bannerKind,
            bannerColor,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo actualizar el perfil.');
        onProfileUpdated(data.user);
        setSuccessMsg('Perfil actualizado. Tu tarjeta social y la ruleta ya reflejan los cambios.');
      } else if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo iniciar sesión.');
        onAuthenticated(data.user, data.token);
        onClose();
      } else {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username,
            email,
            password,
            ageGroup,
            occupation,
            bio,
            avatarFrame,
            bannerColor,
            customStatus,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo completar el registro.');
        onAuthenticated(data.user, data.token);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  const resolvedBanner = resolveAssetUrl(bannerUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121629]/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E2E6F0] shadow-2xl p-6 sm:p-8 my-8 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-[#121629]">
              {user
                ? 'Personaliza tu perfil creativo'
                : mode === 'login'
                  ? 'Iniciar sesión en Zaravia'
                  : 'Crear cuenta en Zaravia'}
            </h2>
            <p className="text-sm text-[#475069] mt-1">
              {user
                ? 'Elige tu foto, banner animado o en video, marco decorativo, estado y descripción.'
                : 'Regístrate para personalizar tu tarjeta social, publicar obras, votar y comentar.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#475069] hover:text-[#121629] hover:bg-[#F1F3F9] cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3F9] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#121629] shadow-2xs' : 'text-[#475069] hover:text-[#121629]'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#121629] shadow-2xs' : 'text-[#475069] hover:text-[#121629]'
              }`}
            >
              Registrarme
            </button>
          </div>
        )}

        {/* Live Discord-style Profile Card Preview */}
        {(user || mode === 'register') && (
          <div className="mb-6 rounded-2xl overflow-hidden border border-[#E2E6F0] bg-[#F6F7FB]">
            <div
              className="relative h-28 sm:h-32 w-full overflow-hidden"
              style={{ backgroundColor: bannerColor || '#2541B2' }}
            >
              {bannerKind === 'video' && resolvedBanner ? (
                <video
                  src={resolvedBanner}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controlsList="nodownload"
                  disablePictureInPicture
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full h-full object-cover pointer-events-none"
                />
              ) : (bannerKind === 'image' || bannerKind === 'gif') && resolvedBanner ? (
                <img
                  src={resolvedBanner}
                  alt="Vista previa del banner de perfil"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : null}

              {user && (
                <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
                  <label className="px-2.5 py-1.5 rounded-lg bg-[#121629]/80 hover:bg-[#121629] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Film className="w-3.5 h-3.5" />
                    Subir banner (Foto/GIF/Video)
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov"
                      onChange={(e) => void handleMediaUpload('banner', e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="px-5 pb-4">
              <div className="-mt-9 mb-2 flex items-end justify-between gap-3">
                <div className="relative p-1 rounded-full bg-white">
                  <AvatarBadge
                    src={avatarUrl}
                    name={username || 'Maypop'}
                    frame={avatarFrame}
                    size="lg"
                  />
                  {user && (
                    <label
                      title="Cambiar foto de avatar"
                      className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-[#121629] text-white hover:bg-[#E84E3C] transition-colors cursor-pointer shadow"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.gif"
                        onChange={(e) => void handleMediaUpload('avatar', e)}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                {uploadingMedia && (
                  <span className="text-xs font-semibold text-[#2541B2]">Subiendo archivo...</span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <p className="font-display text-lg font-bold text-[#121629]">
                  {username || 'Tu nombre creativo'}
                </p>
                <span className="text-xs text-[#2541B2] font-medium">
                  {occupation || 'Tu oficio'}
                </span>
              </div>

              {customStatus && (
                <p className="text-xs text-[#475069] mt-1">Estado: {customStatus}</p>
              )}
              {bio && <p className="text-xs text-[#121629] mt-1.5 line-clamp-2">{bio}</p>}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {(user || mode === 'register') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-username">
                  Nombre artístico o de usuario
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ej. Maypop o tu apodo"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-status">
                  Estado personalizado (estilo Discord)
                </label>
                <input
                  id="auth-status"
                  type="text"
                  maxLength={80}
                  value={customStatus}
                  onChange={(e) => setCustomStatus(e.target.value)}
                  placeholder="Ej. Bocetando cómics con café"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                />
              </div>
            </div>
          )}

          {!user && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-email">
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-password">
                  Contraseña (mínimo 6 caracteres)
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                />
              </div>
            </div>
          )}

          {(user || mode === 'register') && (
            <>
              {/* Frame & Banner Appearance */}
              <div className="p-4 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] space-y-3">
                <div>
                  <span className="block text-xs font-semibold text-[#121629] mb-2">
                    Marco del avatar
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_FRAMES.map((fr) => (
                      <button
                        key={fr.id}
                        type="button"
                        onClick={() => setAvatarFrame(fr.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          avatarFrame === fr.id
                            ? 'bg-[#121629] text-white border-[#121629]'
                            : 'bg-white text-[#121629] border-[#E2E6F0] hover:bg-[#EEF1F8]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: fr.accentHex }}
                        />
                        {fr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-[#121629]">
                      Color o fondo del banner
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setAvatarUrl(MAYPOP_AVATAR_PATH)}
                        className="text-[#2541B2] hover:underline font-semibold cursor-pointer"
                      >
                        Usar avatar Maypop
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBannerUrl(MAYPOP_BANNER_PATH);
                          setBannerKind('image');
                        }}
                        className="text-[#2541B2] hover:underline font-semibold cursor-pointer"
                      >
                        Usar banner estudio
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {BANNER_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setBannerColor(preset.value);
                          setBannerKind('color');
                          setBannerUrl('');
                        }}
                        title={preset.label}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer inline-flex items-center gap-1.5 ${
                          bannerKind === 'color' && bannerColor === preset.value
                            ? 'bg-[#121629] text-white border-[#121629]'
                            : 'bg-white text-[#475069] border-[#E2E6F0]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: preset.value }}
                        />
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-age">
                  Rango de edad (define la madurez de las combinaciones)
                </label>
                <select
                  id="auth-age"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                >
                  {AGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#475069] mt-1.5">
                  {AGE_OPTIONS.find((o) => o.value === ageGroup)?.hint}
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-occupation">
                  Labor, oficio o estudio principal
                </label>
                <input
                  id="auth-occupation"
                  type="text"
                  required
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="Ej. Diseñador, Ilustradora, Estudiante..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {OCCUPATION_SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setOccupation(item)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-[#F1F3F9] hover:bg-[#E5E9F4] text-[#121629] transition-colors cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] mb-1.5" htmlFor="auth-bio">
                  Descripción / Acerca de ti
                </label>
                <textarea
                  id="auth-bio"
                  rows={2}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Cuéntale a la comunidad qué te inspira crear..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-sm text-[#121629]"
                />
              </div>
            </>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              {successMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
              >
                Cerrar sesión
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={loading || uploadingMedia}
              className="px-6 py-2.5 bg-[#E84E3C] hover:bg-[#D13B29] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {loading
                ? 'Procesando...'
                : user
                  ? 'Guardar perfil'
                  : mode === 'login'
                    ? 'Entrar'
                    : 'Crear cuenta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
