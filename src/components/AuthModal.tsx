import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Camera,
  Check,
  Film,
  Move,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  AgeGroup,
  AvatarFrameId,
  BannerKind,
  CustomFrameRecipe,
  FrameDesignResult,
  FrameSubagentIteration,
  MediaAdjust,
  UserProfile,
} from '../types';
import {
  AVATAR_FRAMES,
  BANNER_COLOR_PRESETS,
  DEFAULT_MEDIA_ADJUST,
  FRAME_COLOR_SWATCHES,
  getFrameDefinition,
  normalizeFrameId,
  normalizeUsernameKey,
  parseMultiOccupations,
  resolveAssetUrl,
  resolveFrameColors,
  ZARAVIA_ALT_AVATAR_1,
  ZARAVIA_ALT_AVATAR_2,
  ZARAVIA_DEFAULT_AVATAR,
  ZARAVIA_DEFAULT_BANNER,
} from '../utils/profileFrames';
import {
  buildStaticCustomFrameDesign,
  fileToCompactDataUrl,
  isAccountRemembered,
  isNonJsonApiResponse,
  isStaticPagesHost,
  loadRememberedAccounts,
  removeRememberedAccount,
  saveRememberedAccount,
  staticCheckUsernameAvailability,
  staticLoginUser,
  staticRegisterUser,
  staticUpdateUserProfile,
  type RememberedAccountHint,
} from '../utils/staticFallback';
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
  'Diseñador gráfico',
  'Programador web',
  'Estudiante',
  'Docente',
  'Cineasta / Editor',
];

const AVATAR_PRESETS = [
  { label: 'Grulla Zaravia', url: ZARAVIA_DEFAULT_AVATAR },
  { label: 'Solvanya', url: ZARAVIA_ALT_AVATAR_1 },
  { label: 'Kirella', url: ZARAVIA_ALT_AVATAR_2 },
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
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberUser, setRememberUser] = useState(true);
  const [rememberSession, setRememberSession] = useState(true);
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedAccountHint[]>(() =>
    loadRememberedAccounts()
  );
  const [currentUserRemembered, setCurrentUserRemembered] = useState(false);
  const [pendingAccountChoices, setPendingAccountChoices] = useState<
    Array<{ id: string; username: string; occupation: string; avatarUrl: string }>
  >([]);
  const [usernameCheck, setUsernameCheck] = useState<{
    status: 'idle' | 'checking' | 'ok' | 'taken';
    message?: string;
  }>({ status: 'idle' });
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(user?.ageGroup ?? 'teen');

  // Multi-occupation support
  const [occupationInput, setOccupationInput] = useState(user?.occupation ?? '');
  const [selectedRoles, setSelectedRoles] = useState<string[]>(
    user?.occupations && user.occupations.length > 0
      ? user.occupations
      : parseMultiOccupations(user?.occupation ?? '')
  );

  const [bio, setBio] = useState(user?.bio ?? '');
  const [customStatus, setCustomStatus] = useState(user?.customStatus ?? '');

  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? ZARAVIA_DEFAULT_AVATAR);
  const [avatarAdjust, setAvatarAdjust] = useState<MediaAdjust>(
    user?.avatarAdjust ?? DEFAULT_MEDIA_ADJUST
  );
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameId>(
    normalizeFrameId(user?.avatarFrame ?? 'doble_corona')
  );
  const initialColors = resolveFrameColors(
    user?.avatarFrame ?? 'doble_corona',
    user?.frameColorPrimary,
    user?.frameColorSecondary
  );
  const [frameColorPrimary, setFrameColorPrimary] = useState(initialColors.primary);
  const [frameColorSecondary, setFrameColorSecondary] = useState(initialColors.secondary);
  const [customFrameRecipe, setCustomFrameRecipe] = useState<CustomFrameRecipe | undefined>(
    user?.customFrameRecipe
  );
  const [frameStylePrompt, setFrameStylePrompt] = useState('');
  const [designingFrame, setDesigningFrame] = useState(false);
  const [frameDesignError, setFrameDesignError] = useState('');
  const [frameIterations, setFrameIterations] = useState<FrameSubagentIteration[]>([]);

  const [bannerUrl, setBannerUrl] = useState(user?.bannerUrl ?? ZARAVIA_DEFAULT_BANNER);
  const [bannerKind, setBannerKind] = useState<BannerKind>(user?.bannerKind ?? 'image');
  const [bannerColor, setBannerColor] = useState(user?.bannerColor ?? '#2541B2');
  const [bannerAdjust, setBannerAdjust] = useState<MediaAdjust>(
    user?.bannerAdjust ?? DEFAULT_MEDIA_ADJUST
  );

  const [adjustTab, setAdjustTab] = useState<'frames' | 'avatar' | 'banner'>('frames');
  const [loading, setLoading] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccessMsg('');
      setPassword('');
      setFrameDesignError('');
      setPendingAccountChoices([]);
      setUsernameCheck({ status: 'idle' });
      const savedHints = loadRememberedAccounts();
      setRememberedAccounts(savedHints);

      if (user) {
        const parsedRoles =
          user.occupations && user.occupations.length > 0
            ? user.occupations
            : parseMultiOccupations(user.occupation);
        setSelectedRoles(parsedRoles);
        setOccupationInput(user.occupation || parsedRoles.join(', '));
        setUsername(user.username);
        setEmail(user.email);
        setAgeGroup(user.ageGroup);
        setBio(user.bio);
        setCustomStatus(user.customStatus ?? '');
        setAvatarUrl(user.avatarUrl || ZARAVIA_DEFAULT_AVATAR);
        setAvatarAdjust(user.avatarAdjust ?? DEFAULT_MEDIA_ADJUST);
        const normFrame = normalizeFrameId(user.avatarFrame);
        setAvatarFrame(normFrame);
        const c = resolveFrameColors(normFrame, user.frameColorPrimary, user.frameColorSecondary);
        setFrameColorPrimary(c.primary);
        setFrameColorSecondary(c.secondary);
        setCustomFrameRecipe(user.customFrameRecipe);
        setBannerUrl(user.bannerUrl ?? ZARAVIA_DEFAULT_BANNER);
        setBannerKind(user.bannerKind || 'image');
        setBannerColor(user.bannerColor || '#2541B2');
        setBannerAdjust(user.bannerAdjust ?? DEFAULT_MEDIA_ADJUST);
        setCurrentUserRemembered(isAccountRemembered(user.id, user.username));
      } else {
        setLoginIdentifier((prev) => prev || savedHints[0]?.username || '');
        setSelectedRoles([]);
        setOccupationInput('');
        setAvatarUrl(ZARAVIA_DEFAULT_AVATAR);
        setAvatarAdjust(DEFAULT_MEDIA_ADJUST);
        setAvatarFrame('doble_corona');
        const c = resolveFrameColors('doble_corona');
        setFrameColorPrimary(c.primary);
        setFrameColorSecondary(c.secondary);
        setCustomFrameRecipe(undefined);
        setFrameIterations([]);
        setBannerUrl(ZARAVIA_DEFAULT_BANNER);
        setBannerKind('image');
        setBannerColor('#2541B2');
        setBannerAdjust(DEFAULT_MEDIA_ADJUST);
        setCurrentUserRemembered(false);
      }
    }
  }, [isOpen, user]);

  // Live username uniqueness verification during registration and profile editing
  useEffect(() => {
    if (!isOpen || (!user && mode !== 'register')) {
      setUsernameCheck({ status: 'idle' });
      return;
    }
    const clean = username.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setUsernameCheck({ status: 'idle' });
      return;
    }
    if (user && normalizeUsernameKey(clean) === normalizeUsernameKey(user.username)) {
      setUsernameCheck({ status: 'idle' });
      return;
    }
    if (clean.length < 2) {
      setUsernameCheck({
        status: 'taken',
        message: 'Mínimo 2 caracteres.',
      });
      return;
    }

    let active = true;
    setUsernameCheck({ status: 'checking' });

    const timer = window.setTimeout(async () => {
      try {
        if (isStaticPagesHost()) {
          const check = staticCheckUsernameAvailability(clean, user?.id);
          if (!active) return;
          setUsernameCheck({
            status: check.available ? 'ok' : 'taken',
            message: check.available ? 'Nombre único disponible ✓' : check.reason,
          });
          return;
        }

        const qs = new URLSearchParams({ username: clean });
        if (user?.id) qs.set('excludeUserId', user.id);
        const res = await fetch(`/api/auth/check-username?${qs.toString()}`);
        if (!active) return;
        if (isNonJsonApiResponse(res) || !res.ok) {
          const check = staticCheckUsernameAvailability(clean, user?.id);
          setUsernameCheck({
            status: check.available ? 'ok' : 'taken',
            message: check.available ? 'Nombre único disponible ✓' : check.reason,
          });
          return;
        }
        const data = (await res.json()) as { available: boolean; reason?: string };
        setUsernameCheck({
          status: data.available ? 'ok' : 'taken',
          message: data.available ? 'Nombre único disponible ✓' : data.reason,
        });
      } catch {
        if (!active) return;
        setUsernameCheck({ status: 'idle' });
      }
    }, 260);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isOpen, mode, user, username]);

  if (!isOpen) return null;

  const activeFrameDef = getFrameDefinition(avatarFrame);

  // Sync typed input (comma / quotes) with structured multi-occupation chips
  function handleOccupationInputChange(raw: string) {
    setOccupationInput(raw);
    const parsed = parseMultiOccupations(raw);
    setSelectedRoles(parsed);
  }

  function handleToggleOccupationSuggestion(item: string) {
    const currentParsed = parseMultiOccupations(occupationInput);
    const exists = currentParsed.some((r) => r.toLowerCase() === item.toLowerCase());
    const nextList = exists
      ? currentParsed.filter((r) => r.toLowerCase() !== item.toLowerCase())
      : [...currentParsed, item].slice(0, 6);
    setSelectedRoles(nextList);
    setOccupationInput(nextList.join(', '));
  }

  function handleSelectFrame(nextId: AvatarFrameId) {
    setAvatarFrame(nextId);
    setCustomFrameRecipe(undefined);
    const def = getFrameDefinition(nextId);
    setFrameColorPrimary(def.defaultPrimary);
    setFrameColorSecondary(def.defaultSecondary);
  }

  async function handleDesignCustomFrameWithSubagents() {
    if (designingFrame) return;
    setFrameDesignError('');
    setDesigningFrame(true);
    const styleInput =
      frameStylePrompt.trim() ||
      (selectedRoles.length > 0
        ? `Marco dual futurista para ${selectedRoles.join(', ')}`
        : 'Marco bicolor luminoso de estudio creativo superior a Discord');

    try {
      if (isStaticPagesHost()) {
        await new Promise((r) => setTimeout(r, 420));
        const design = buildStaticCustomFrameDesign({
          stylePrompt: styleInput,
          occupations: selectedRoles,
          preferredPrimary: frameColorPrimary,
          preferredSecondary: frameColorSecondary,
        });
        setCustomFrameRecipe(design.recipe);
        setFrameIterations(design.iterations);
        setFrameColorPrimary(design.recipe.defaultPrimary);
        setFrameColorSecondary(design.recipe.defaultSecondary);
        return;
      }

      const res = await fetch('/api/frames/design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stylePrompt: styleInput,
          occupations: selectedRoles,
          username,
          preferredPrimary: frameColorPrimary,
          preferredSecondary: frameColorSecondary,
        }),
      });

      if (isNonJsonApiResponse(res)) {
        const design = buildStaticCustomFrameDesign({
          stylePrompt: styleInput,
          occupations: selectedRoles,
          preferredPrimary: frameColorPrimary,
          preferredSecondary: frameColorSecondary,
        });
        setCustomFrameRecipe(design.recipe);
        setFrameIterations(design.iterations);
        setFrameColorPrimary(design.recipe.defaultPrimary);
        setFrameColorSecondary(design.recipe.defaultSecondary);
        return;
      }

      const data = (await res.json()) as FrameDesignResult & { error?: string };
      if (!res.ok || !data.recipe) {
        throw new Error(data.error || 'No se pudo diseñar el marco con los subagentes.');
      }

      setCustomFrameRecipe(data.recipe);
      setFrameIterations(data.iterations ?? []);
      setFrameColorPrimary(data.recipe.defaultPrimary);
      setFrameColorSecondary(data.recipe.defaultSecondary);
    } catch (err) {
      setFrameDesignError(
        err instanceof Error ? err.message : 'Error al iterar el marco con subagentes.'
      );
    } finally {
      setDesigningFrame(false);
    }
  }

  async function handleMediaUpload(
    fieldName: 'avatar' | 'banner',
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSuccessMsg('');

    // Always support immediate client preview + compact DataURL persistence for registration / static hosts
    if (!user || !token || isStaticPagesHost()) {
      const compactUrl = await fileToCompactDataUrl(file, fieldName === 'avatar' ? 420 : 960);
      if (fieldName === 'avatar') {
        setAvatarUrl(compactUrl);
        setAvatarAdjust(DEFAULT_MEDIA_ADJUST);
      } else {
        const lower = file.name.toLowerCase();
        setBannerUrl(compactUrl);
        setBannerAdjust(DEFAULT_MEDIA_ADJUST);
        if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov')) {
          setBannerKind('video');
        } else if (lower.endsWith('.gif')) {
          setBannerKind('gif');
        } else {
          setBannerKind('image');
        }
      }
      setSuccessMsg(
        user
          ? 'Vista previa lista. Ajusta zoom/posición arriba y pulsa "Guardar perfil".'
          : 'Imagen cargada para tu perfil. Ahora ajusta su encuadre si lo deseas.'
      );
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

      if (isNonJsonApiResponse(res)) {
        const compactUrl = await fileToCompactDataUrl(file, fieldName === 'avatar' ? 420 : 960);
        if (fieldName === 'avatar') setAvatarUrl(compactUrl);
        else {
          setBannerUrl(compactUrl);
          setBannerKind(file.name.toLowerCase().endsWith('.gif') ? 'gif' : 'image');
        }
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo subir el archivo de perfil.');

      const updated = data.user as UserProfile;
      setAvatarUrl(updated.avatarUrl);
      setBannerUrl(updated.bannerUrl);
      setBannerKind(updated.bannerKind);
      onProfileUpdated(updated);
      setSuccessMsg(
        fieldName === 'avatar'
          ? 'Foto de perfil subida. Ahora puedes ajustar zoom y posición.'
          : 'Banner actualizado correctamente.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir archivo multimedia.');
    } finally {
      setUploadingMedia(false);
    }
  }

  async function performLogin(accountId?: string) {
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const cleanId = loginIdentifier.trim();
      if (!cleanId || !password) {
        throw new Error('Ingresa tu nombre de usuario o correo y tu contraseña.');
      }

      const finishLogin = (loggedUser: UserProfile, sessionToken: string) => {
        if (rememberUser) {
          setRememberedAccounts(saveRememberedAccount(loggedUser));
        }
        onAuthenticated(loggedUser, sessionToken);
        onClose();
      };

      if (isStaticPagesHost()) {
        const result = await staticLoginUser(cleanId, password, accountId);
        if ('requiresAccountSelection' in result) {
          setPendingAccountChoices(result.accounts);
          return;
        }
        finishLogin(result.user, result.token);
        return;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZaraviaApp',
        },
        body: JSON.stringify({
          identifier: cleanId,
          password,
          accountId,
          rememberSession,
        }),
      });

      if (isNonJsonApiResponse(res)) {
        const result = await staticLoginUser(cleanId, password, accountId);
        if ('requiresAccountSelection' in result) {
          setPendingAccountChoices(result.accounts);
          return;
        }
        finishLogin(result.user, result.token);
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo iniciar sesión.');
      if (data.requiresAccountSelection && Array.isArray(data.accounts)) {
        setPendingAccountChoices(data.accounts);
        return;
      }
      finishLogin(data.user, data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  function handleToggleRememberCurrentUser() {
    if (!user) return;
    if (currentUserRemembered) {
      setRememberedAccounts(removeRememberedAccount(user.id));
      setCurrentUserRemembered(false);
      setSuccessMsg('Usuario quitado de la lista de acceso rápido de este navegador.');
    } else {
      setRememberedAccounts(saveRememberedAccount(user));
      setCurrentUserRemembered(true);
      setSuccessMsg(`Usuario "${user.username}" recordado: la próxima vez no tendrás que escribirlo.`);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user && mode === 'login') {
      await performLogin();
      return;
    }

    setError('');
    setSuccessMsg('');
    if (usernameCheck.status === 'taken') {
      setError(usernameCheck.message || 'Ese nombre de usuario ya está en uso.');
      return;
    }

    setLoading(true);

    const parsedRoles = parseMultiOccupations(occupationInput);
    const finalOccupationStr = parsedRoles.join(', ') || occupationInput.trim();

    try {
      if (user && token) {
        if (isStaticPagesHost() || token.startsWith('static-token-')) {
          const updated = staticUpdateUserProfile(user.id, {
            username,
            ageGroup,
            occupation: finalOccupationStr,
            occupations: parsedRoles,
            bio,
            customStatus,
            avatarUrl,
            avatarAdjust,
            avatarFrame,
            frameColorPrimary,
            frameColorSecondary,
            customFrameRecipe,
            bannerUrl,
            bannerKind,
            bannerColor,
            bannerAdjust,
          });
          if (currentUserRemembered) {
            setRememberedAccounts(saveRememberedAccount(updated));
          }
          onProfileUpdated(updated);
          setSuccessMsg('Perfil actualizado. Tu nombre único, tarjeta y marco dual ya se reflejan en todo Zaravia.');
          return;
        }

        const res = await fetch('/api/auth/profile', {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'ZaraviaApp',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            username,
            ageGroup,
            occupation: finalOccupationStr,
            occupations: parsedRoles,
            bio,
            customStatus,
            avatarUrl,
            avatarAdjust,
            avatarFrame,
            frameColorPrimary,
            frameColorSecondary,
            customFrameRecipe: customFrameRecipe ?? null,
            bannerUrl,
            bannerKind,
            bannerColor,
            bannerAdjust,
          }),
        });
        if (isNonJsonApiResponse(res)) {
          const updated = staticUpdateUserProfile(user.id, {
            username,
            ageGroup,
            occupation: finalOccupationStr,
            occupations: parsedRoles,
            bio,
            customStatus,
            avatarUrl,
            avatarAdjust,
            avatarFrame,
            frameColorPrimary,
            frameColorSecondary,
            customFrameRecipe,
            bannerUrl,
            bannerKind,
            bannerColor,
            bannerAdjust,
          });
          if (currentUserRemembered) {
            setRememberedAccounts(saveRememberedAccount(updated));
          }
          onProfileUpdated(updated);
          setSuccessMsg('Perfil guardado localmente.');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo actualizar el perfil.');
        if (currentUserRemembered) {
          setRememberedAccounts(saveRememberedAccount(data.user));
        }
        onProfileUpdated(data.user);
        setSuccessMsg('Perfil actualizado. Tu nombre único, tarjeta social y la ruleta ya reflejan los cambios.');
      } else {
        if (!finalOccupationStr) {
          throw new Error('Selecciona o escribe al menos una labor, oficio o estudio.');
        }
        const finishRegister = (createdUser: UserProfile, sessionToken: string) => {
          if (rememberUser) {
            setRememberedAccounts(saveRememberedAccount(createdUser));
          }
          onAuthenticated(createdUser, sessionToken);
          onClose();
        };

        if (isStaticPagesHost()) {
          const result = await staticRegisterUser({
            username,
            email,
            password,
            ageGroup,
            occupation: finalOccupationStr,
            occupations: parsedRoles,
            bio,
            avatarUrl,
            avatarAdjust,
            avatarFrame,
            frameColorPrimary,
            frameColorSecondary,
            customFrameRecipe,
            bannerUrl,
            bannerKind,
            bannerColor,
            bannerAdjust,
            customStatus,
          });
          finishRegister(result.user, result.token);
          return;
        }
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'ZaraviaApp',
          },
          body: JSON.stringify({
            username,
            email,
            password,
            ageGroup,
            occupation: finalOccupationStr,
            occupations: parsedRoles,
            bio,
            avatarUrl,
            avatarAdjust,
            avatarFrame,
            frameColorPrimary,
            frameColorSecondary,
            customFrameRecipe,
            bannerUrl,
            bannerKind,
            bannerColor,
            bannerAdjust,
            customStatus,
            rememberSession,
          }),
        });
        if (isNonJsonApiResponse(res)) {
          const result = await staticRegisterUser({
            username,
            email,
            password,
            ageGroup,
            occupation: finalOccupationStr,
            occupations: parsedRoles,
            bio,
            avatarUrl,
            avatarAdjust,
            avatarFrame,
            frameColorPrimary,
            frameColorSecondary,
            customFrameRecipe,
            bannerUrl,
            bannerKind,
            bannerColor,
            bannerAdjust,
            customStatus,
          });
          finishRegister(result.user, result.token);
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo completar el registro.');
        finishRegister(data.user, data.token);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121629]/65 dark:bg-black/75 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] shadow-2xl p-6 sm:p-8 my-8 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-[#121629] dark:text-[#EFF3FB]">
              {user
                ? 'Estudio de Perfil, Encuadre y Marcos'
                : mode === 'login'
                  ? 'Iniciar sesión en Zaravia'
                  : 'Crear cuenta creativa en Zaravia'}
            </h2>
            <p className="text-sm text-[#475069] dark:text-[#A8B3CF] mt-1">
              {user
                ? 'Ajusta zoom y posición de tu foto y banner, combina múltiples oficios y personaliza los dos colores de tu marco.'
                : 'Regístrate eligiendo uno o varios oficios, diseña tu marco bicolor y ajusta tu avatar y banner en vivo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white hover:bg-[#F1F3F9] dark:hover:bg-[#1B233A] cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3F9] dark:bg-[#1B233A] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white dark:bg-[#2541B2] text-[#121629] dark:text-white shadow-2xs' : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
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
                mode === 'register' ? 'bg-white dark:bg-[#2541B2] text-[#121629] dark:text-white shadow-2xs' : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
              }`}
            >
              Registrarme
            </button>
          </div>
        )}

        {/* Live Interactive Profile Card Preview */}
        {(user || mode === 'register') && (
          <div className="mb-6 rounded-2xl overflow-hidden border border-[#E2E6F0] dark:border-[#283354] bg-[#F6F7FB] dark:bg-[#1A2238]">
            <div
              className="relative h-36 sm:h-40 w-full overflow-hidden"
              style={{
                backgroundColor: bannerColor || '#2541B2',
                backgroundImage:
                  bannerKind === 'color'
                    ? `radial-gradient(circle at 20% 20%, rgba(255,255,255,0.22), transparent 55%), linear-gradient(135deg, ${bannerColor || '#2541B2'} 0%, #121629 100%)`
                    : undefined,
              }}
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
                  style={{
                    objectPosition: `${bannerAdjust.posX}% ${bannerAdjust.posY}%`,
                    transform: `scale(${bannerAdjust.scale})`,
                    transformOrigin: `${bannerAdjust.posX}% ${bannerAdjust.posY}%`,
                  }}
                  className="w-full h-full object-cover pointer-events-none"
                />
              ) : (bannerKind === 'image' || bannerKind === 'gif') && resolvedBanner ? (
                <img
                  src={resolvedBanner}
                  alt="Vista previa del banner de perfil"
                  referrerPolicy="no-referrer"
                  style={{
                    objectPosition: `${bannerAdjust.posX}% ${bannerAdjust.posY}%`,
                    transform: `scale(${bannerAdjust.scale})`,
                    transformOrigin: `${bannerAdjust.posX}% ${bannerAdjust.posY}%`,
                  }}
                  className="w-full h-full object-cover"
                />
              ) : null}

              <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-[#121629]/85 hover:bg-[#121629] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm">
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
            </div>

            <div className="px-5 pb-4">
              <div className="-mt-11 mb-2.5 flex items-end justify-between gap-3">
                <div className="relative p-1.5 rounded-full bg-white dark:bg-[#1A2238] shadow-sm">
                  <AvatarBadge
                    src={avatarUrl}
                    name={username || 'Zaravia'}
                    frame={avatarFrame}
                    frameColorPrimary={frameColorPrimary}
                    frameColorSecondary={frameColorSecondary}
                    customFrameRecipe={customFrameRecipe}
                    avatarAdjust={avatarAdjust}
                    size="xl"
                  />
                  <label
                    title="Subir foto de avatar"
                    className="absolute bottom-0 right-0 p-1.5 rounded-full bg-[#121629] dark:bg-[#2541B2] text-white hover:bg-[#E84E3C] transition-colors cursor-pointer shadow-md"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif"
                      onChange={(e) => void handleMediaUpload('avatar', e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                {uploadingMedia && (
                  <span className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF]">Subiendo archivo...</span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <p className="font-display text-xl font-extrabold text-[#121629] dark:text-[#EFF3FB]">
                  {username || 'Tu nombre creativo'}
                </p>
                <span className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF]">
                  {selectedRoles.length > 0
                    ? selectedRoles.join(' · ')
                    : occupationInput || 'Tu labor u oficio'}
                </span>
              </div>

              {customStatus && (
                <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-1">Estado: {customStatus}</p>
              )}
              {bio && <p className="text-xs text-[#121629] dark:text-[#CBD4EA] mt-1.5 line-clamp-2">{bio}</p>}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {(user || mode === 'register') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-sm font-semibold text-[#121629] dark:text-[#EFF3FB]" htmlFor="auth-username">
                    Nombre artístico o de usuario (único)
                  </label>
                  {usernameCheck.status === 'checking' && (
                    <span className="text-[11px] text-[#475069] dark:text-[#A8B3CF]">Verificando...</span>
                  )}
                  {usernameCheck.status === 'ok' && (
                    <span className="text-[11px] font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">
                      {usernameCheck.message}
                    </span>
                  )}
                </div>
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ej. Solvanya, Mateo, Brisa..."
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border text-sm text-[#121629] dark:text-[#EFF3FB] ${
                    usernameCheck.status === 'taken'
                      ? 'border-rose-400 focus:ring-rose-400'
                      : 'border-[#E2E6F0] dark:border-[#2A3554]'
                  }`}
                />
                {usernameCheck.status === 'taken' && usernameCheck.message && (
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 font-medium">{usernameCheck.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-status">
                  Estado personalizado
                </label>
                <input
                  id="auth-status"
                  type="text"
                  maxLength={80}
                  value={customStatus}
                  onChange={(e) => setCustomStatus(e.target.value)}
                  placeholder="Ej. Bocetando cómics con café"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                />
              </div>
            </div>
          )}

          {!user && mode === 'login' && (
            <div className="space-y-4">
              {rememberedAccounts.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-2">
                  <p className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB] inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#0F8B7D] dark:text-[#3FD4C2]" />
                    Usuarios recordados (toca uno para no escribirlo)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {rememberedAccounts.map((acc) => {
                      const active =
                        normalizeUsernameKey(loginIdentifier) === normalizeUsernameKey(acc.username);
                      return (
                        <div
                          key={acc.id}
                          className={`inline-flex items-center rounded-xl border transition-colors ${
                            active
                              ? 'bg-[#121629] dark:bg-[#2541B2] text-white border-[#121629] dark:border-[#4D6BFF]'
                              : 'bg-white dark:bg-[#0E1424] text-[#121629] dark:text-[#EFF3FB] border-[#E2E6F0] dark:border-[#2A3554]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setLoginIdentifier(acc.username);
                              setPendingAccountChoices([]);
                              setError('');
                            }}
                            className="pl-2 pr-2.5 py-1.5 inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
                          >
                            <img
                              src={resolveAssetUrl(acc.avatarUrl) || ZARAVIA_DEFAULT_AVATAR}
                              alt=""
                              className="w-5 h-5 rounded-full object-cover"
                            />
                            <span>{acc.username}</span>
                          </button>
                          <button
                            type="button"
                            title={`Olvidar a ${acc.username}`}
                            onClick={() =>
                              setRememberedAccounts(removeRememberedAccount(acc.id))
                            }
                            className={`pr-2 py-1.5 text-xs opacity-70 hover:opacity-100 cursor-pointer ${
                              active ? 'text-slate-300' : 'text-[#475069] dark:text-[#A8B3CF]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-identifier">
                    Usuario o correo electrónico
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => {
                      setLoginIdentifier(e.target.value);
                      if (pendingAccountChoices.length > 0) setPendingAccountChoices([]);
                    }}
                    placeholder="Tu nombre único o tu@correo.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-password">
                    Contraseña
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                  />
                </div>
              </div>

              {pendingAccountChoices.length > 0 && (
                <div className="p-4 rounded-xl bg-[#EEF2FF] dark:bg-[#1B264B] border border-[#2541B2]/30 dark:border-[#4D6BFF]/40 space-y-2.5">
                  <p className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
                    Este correo tiene varias cuentas vinculadas. Elige con cuál quieres entrar:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {pendingAccountChoices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => void performLogin(choice.id)}
                        className="p-2.5 rounded-xl bg-white dark:bg-[#13192B] border border-[#E2E6F0] dark:border-[#2A3554] hover:border-[#2541B2] dark:hover:border-[#849DFF] text-left flex items-center gap-2.5 cursor-pointer"
                      >
                        <img
                          src={resolveAssetUrl(choice.avatarUrl) || ZARAVIA_DEFAULT_AVATAR}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB] truncate">{choice.username}</p>
                          <p className="text-[11px] text-[#475069] dark:text-[#A8B3CF] truncate">{choice.occupation}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354]">
                <button
                  type="button"
                  onClick={() => setRememberUser((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    rememberUser
                      ? 'bg-[#2541B2] text-white border-[#2541B2]'
                      : 'bg-white dark:bg-[#0E1424] text-[#121629] dark:text-[#EFF3FB] border-[#CBD2E6] dark:border-[#344166] hover:bg-[#EEF1F8] dark:hover:bg-[#1E2740]'
                  }`}
                >
                  {rememberUser ? (
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  {rememberUser ? 'Usuario recordado ✓' : 'Recordar usuario'}
                </button>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#121629] dark:text-[#EFF3FB] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="w-4 h-4 rounded border-[#CBD2E6] dark:border-[#344166] text-[#2541B2] focus:ring-[#2541B2]"
                  />
                  Mantener sesión iniciada al volver a entrar
                </label>
              </div>
            </div>
          )}

          {!user && mode === 'register' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-email">
                    Correo electrónico (máximo 3 cuentas por correo)
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                  />
                  <p className="text-[11px] text-[#475069] dark:text-[#A8B3CF] mt-1">
                    Puedes registrar hasta 3 cuentas distintas usando el mismo correo si cada una tiene un nombre único.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-password">
                    Contraseña (mínimo 6 caracteres)
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354]">
                <button
                  type="button"
                  onClick={() => setRememberUser((v) => !v)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    rememberUser
                      ? 'bg-[#2541B2] text-white border-[#2541B2]'
                      : 'bg-white dark:bg-[#0E1424] text-[#121629] dark:text-[#EFF3FB] border-[#CBD2E6] dark:border-[#344166] hover:bg-[#EEF1F8] dark:hover:bg-[#1E2740]'
                  }`}
                >
                  {rememberUser ? (
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  {rememberUser ? 'Recordar usuario ✓' : 'Recordar usuario'}
                </button>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#121629] dark:text-[#EFF3FB] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="w-4 h-4 rounded border-[#CBD2E6] dark:border-[#344166] text-[#2541B2] focus:ring-[#2541B2]"
                  />
                  Mantener sesión iniciada al volver a entrar
                </label>
              </div>
            </div>
          )}

          {(user || mode === 'register') && (
            <>
              {/* Customization Tabs: Marcos Bicolor | Ajustar Avatar | Ajustar Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setAdjustTab('frames')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        adjustTab === 'frames'
                          ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                          : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      Marcos y colores ({AVATAR_FRAMES.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustTab('avatar')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        adjustTab === 'avatar'
                          ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                          : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
                      }`}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      Ajustar foto de perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustTab('banner')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        adjustTab === 'banner'
                          ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                          : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
                      }`}
                    >
                      <Move className="w-3.5 h-3.5" />
                      Ajustar banner
                    </button>
                  </div>
                </div>

                {adjustTab === 'frames' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {AVATAR_FRAMES.map((fr) => {
                        const active = !customFrameRecipe && avatarFrame === fr.id;
                        return (
                          <button
                            key={fr.id}
                            type="button"
                            onClick={() => handleSelectFrame(fr.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col items-center gap-2 ${
                              active
                                ? 'bg-[#121629] dark:bg-[#2541B2] text-white border-[#121629] dark:border-[#4D6BFF] shadow-sm'
                                : 'bg-white dark:bg-[#13192B] text-[#121629] dark:text-[#EFF3FB] border-[#E2E6F0] dark:border-[#2A3554] hover:bg-[#EEF1F8] dark:hover:bg-[#1E2740]'
                            }`}
                          >
                            <AvatarBadge
                              src={avatarUrl}
                              name={username || 'Z'}
                              frame={fr.id}
                              frameColorPrimary={active ? frameColorPrimary : fr.defaultPrimary}
                              frameColorSecondary={active ? frameColorSecondary : fr.defaultSecondary}
                              avatarAdjust={avatarAdjust}
                              size="md"
                            />
                            <div className="text-center w-full">
                              <p className="text-xs font-bold truncate">{fr.label}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-xs text-[#475069] dark:text-[#A8B3CF]">
                      {customFrameRecipe
                        ? `${customFrameRecipe.name} (${customFrameRecipe.qualityScore}/10) — ${customFrameRecipe.discordComparison}`
                        : activeFrameDef.tagline}
                    </p>

                    {/* Iterative Discord-Surpassing Frame Subagent Studio */}
                    <div className="bg-white dark:bg-[#13192B] border border-[#2541B2]/35 dark:border-[#4D6BFF]/45 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#2541B2] dark:text-[#849DFF] inline-flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#E84E3C]" />
                            Subagentes de Diseño y Verificación de Marcos (Superiores a Discord)
                          </p>
                          <p className="text-[11px] text-[#475069] dark:text-[#A8B3CF] mt-0.5">
                            Analizan marcos estándar de Discord, diseñan una geometría dual única y la iteran hasta superar 9/10 en atractivo y contraste.
                          </p>
                        </div>
                        {customFrameRecipe && (
                          <button
                            type="button"
                            onClick={() => setCustomFrameRecipe(undefined)}
                            className="text-[11px] font-semibold text-[#E84E3C] dark:text-[#FF7868] hover:underline cursor-pointer"
                          >
                            Volver a marco base
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={frameStylePrompt}
                          onChange={(e) => setFrameStylePrompt(e.target.value)}
                          placeholder="Describe tu vibra ideal (ej. astrolabio solar, cristal cyber, alas de ópera)..."
                          className="flex-1 px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-xs text-[#121629] dark:text-[#EFF3FB]"
                        />
                        <button
                          type="button"
                          onClick={handleDesignCustomFrameWithSubagents}
                          disabled={designingFrame}
                          className="px-3.5 py-2 bg-[#121629] hover:bg-[#1E2440] dark:bg-[#2541B2] dark:hover:bg-[#3150CC] disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className={`w-3.5 h-3.5 text-[#E89B26] ${designingFrame ? 'animate-spin' : ''}`} />
                          {designingFrame ? 'Iterando con subagentes...' : 'Diseñar y verificar marco IA'}
                        </button>
                      </div>

                      {frameDesignError && (
                        <p className="text-xs text-rose-700 dark:text-rose-300">{frameDesignError}</p>
                      )}

                      {frameIterations.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                          {frameIterations.map((it) => (
                            <div
                              key={it.round}
                              className="p-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#1A2238] border border-[#E2E6F0] dark:border-[#283354] space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-[#121629] dark:text-[#EFF3FB] truncate">
                                  R{it.round} · {it.agentName}
                                </span>
                                <span className="font-mono-tabular text-[11px] font-bold text-[#0F8B7D] dark:text-[#3FD4C2]">
                                  {it.score.toFixed(1)}/10
                                </span>
                              </div>
                              <p className="text-[11px] text-[#475069] dark:text-[#A8B3CF] leading-snug">
                                {it.critiqueOrAction}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Dual Color Controls for Frame (e.g. outer ring + inner ring / wing + core) */}
                    {(customFrameRecipe || activeFrameDef.supportsDualColor) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E6F0] dark:border-[#283354]">
                        <div className="bg-white dark:bg-[#13192B] p-3.5 rounded-xl border border-[#E2E6F0] dark:border-[#2A3554] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
                              {customFrameRecipe ? 'Color primario del marco' : activeFrameDef.dualColorLabelPrimary}
                            </span>
                            <input
                              type="color"
                              aria-label={activeFrameDef.dualColorLabelPrimary}
                              value={frameColorPrimary}
                              onChange={(e) => setFrameColorPrimary(e.target.value)}
                              className="w-7 h-6 rounded border border-[#CBD2E6] dark:border-[#344166] cursor-pointer"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {FRAME_COLOR_SWATCHES.map((sw) => (
                              <button
                                key={`p-${sw.hex}`}
                                type="button"
                                title={sw.label}
                                onClick={() => setFrameColorPrimary(sw.hex)}
                                className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                                  frameColorPrimary.toLowerCase() === sw.hex.toLowerCase()
                                    ? 'border-[#121629] dark:border-white scale-110'
                                    : 'border-white dark:border-[#13192B]'
                                }`}
                                style={{ backgroundColor: sw.hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="bg-white dark:bg-[#13192B] p-3.5 rounded-xl border border-[#E2E6F0] dark:border-[#2A3554] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
                              {customFrameRecipe ? 'Color secundario del marco' : activeFrameDef.dualColorLabelSecondary}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                title="Intercambiar color primario y secundario"
                                onClick={() => {
                                  const tmp = frameColorPrimary;
                                  setFrameColorPrimary(frameColorSecondary);
                                  setFrameColorSecondary(tmp);
                                }}
                                className="p-1 rounded-md text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white hover:bg-[#F1F3F9] dark:hover:bg-[#1B233A] cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="color"
                                aria-label={activeFrameDef.dualColorLabelSecondary}
                                value={frameColorSecondary}
                                onChange={(e) => setFrameColorSecondary(e.target.value)}
                                className="w-7 h-6 rounded border border-[#CBD2E6] dark:border-[#344166] cursor-pointer"
                              />
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {FRAME_COLOR_SWATCHES.map((sw) => (
                              <button
                                key={`s-${sw.hex}`}
                                type="button"
                                title={sw.label}
                                onClick={() => setFrameColorSecondary(sw.hex)}
                                className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                                  frameColorSecondary.toLowerCase() === sw.hex.toLowerCase()
                                    ? 'border-[#121629] dark:border-white scale-110'
                                    : 'border-white dark:border-[#13192B]'
                                }`}
                                style={{ backgroundColor: sw.hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {adjustTab === 'avatar' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#121629] dark:text-[#EFF3FB]">
                        Avatares base de Zaravia o sube tu propia imagen arriba
                      </span>
                      <button
                        type="button"
                        onClick={() => setAvatarAdjust(DEFAULT_MEDIA_ADJUST)}
                        className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Centrar encuadre
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {AVATAR_PRESETS.map((av) => (
                        <button
                          key={av.url}
                          type="button"
                          onClick={() => {
                            setAvatarUrl(av.url);
                            setAvatarAdjust(DEFAULT_MEDIA_ADJUST);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                            avatarUrl === av.url
                              ? 'bg-[#121629] dark:bg-[#2541B2] text-white border-[#121629] dark:border-[#4D6BFF]'
                              : 'bg-white dark:bg-[#13192B] text-[#121629] dark:text-[#EFF3FB] border-[#E2E6F0] dark:border-[#2A3554]'
                          }`}
                        >
                          {av.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-[#13192B] p-3.5 rounded-xl border border-[#E2E6F0] dark:border-[#2A3554]">
                      <label className="block text-xs text-[#475069] dark:text-[#A8B3CF] space-y-1">
                        <span className="flex justify-between font-semibold text-[#121629] dark:text-[#EFF3FB]">
                          <span>Zoom</span>
                          <span className="font-mono-tabular">{avatarAdjust.scale.toFixed(2)}×</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={2.2}
                          step={0.05}
                          value={avatarAdjust.scale}
                          onChange={(e) =>
                            setAvatarAdjust((prev) => ({ ...prev, scale: Number(e.target.value) }))
                          }
                          className="w-full accent-[#E84E3C] cursor-pointer"
                        />
                      </label>

                      <label className="block text-xs text-[#475069] dark:text-[#A8B3CF] space-y-1">
                        <span className="flex justify-between font-semibold text-[#121629] dark:text-[#EFF3FB]">
                          <span>Eje horizontal</span>
                          <span className="font-mono-tabular">{avatarAdjust.posX}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={avatarAdjust.posX}
                          onChange={(e) =>
                            setAvatarAdjust((prev) => ({ ...prev, posX: Number(e.target.value) }))
                          }
                          className="w-full accent-[#2541B2] cursor-pointer"
                        />
                      </label>

                      <label className="block text-xs text-[#475069] dark:text-[#A8B3CF] space-y-1">
                        <span className="flex justify-between font-semibold text-[#121629] dark:text-[#EFF3FB]">
                          <span>Eje vertical</span>
                          <span className="font-mono-tabular">{avatarAdjust.posY}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={avatarAdjust.posY}
                          onChange={(e) =>
                            setAvatarAdjust((prev) => ({ ...prev, posY: Number(e.target.value) }))
                          }
                          className="w-full accent-[#2541B2] cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {adjustTab === 'banner' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#121629] dark:text-[#EFF3FB]">
                        Configuración de tipo, color y ajuste de banner
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setBannerUrl(ZARAVIA_DEFAULT_BANNER);
                            setBannerKind('image');
                            setBannerAdjust(DEFAULT_MEDIA_ADJUST);
                          }}
                          className="text-xs font-semibold text-[#2541B2] dark:text-[#849DFF] hover:underline cursor-pointer"
                        >
                          Usar horizonte estudio
                        </button>
                        <button
                          type="button"
                          onClick={() => setBannerAdjust(DEFAULT_MEDIA_ADJUST)}
                          className="text-xs font-semibold text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Centrar
                        </button>
                      </div>
                    </div>

                    {/* Explicit Banner Type Switcher */}
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-white dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] rounded-xl">
                      {(
                        [
                          { id: 'color', label: 'Color sólido' },
                          { id: 'image', label: 'Imagen / Ilustración' },
                          { id: 'gif', label: 'GIF / Video animado' },
                        ] as const
                      ).map((opt) => {
                        const isActive =
                          opt.id === 'gif'
                            ? bannerKind === 'gif' || bannerKind === 'video'
                            : bannerKind === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (opt.id === 'color') {
                                setBannerKind('color');
                              } else if (opt.id === 'image') {
                                setBannerKind('image');
                                if (!bannerUrl) setBannerUrl(ZARAVIA_DEFAULT_BANNER);
                              } else {
                                setBannerKind(bannerKind === 'video' ? 'video' : 'gif');
                                if (!bannerUrl) setBannerUrl(ZARAVIA_DEFAULT_BANNER);
                              }
                            }}
                            className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                                : 'text-[#475069] dark:text-[#A8B3CF] hover:text-[#121629] dark:hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Banner Color Picker + Presets */}
                    <div className="bg-white dark:bg-[#13192B] p-3.5 rounded-xl border border-[#E2E6F0] dark:border-[#2A3554] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#121629] dark:text-[#EFF3FB]">
                          Color del banner y fondo de encuadre
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-[11px] text-[#475069] dark:text-[#A8B3CF]">
                            {bannerColor.toUpperCase()}
                          </span>
                          <input
                            type="color"
                            aria-label="Color personalizado del banner"
                            value={bannerColor}
                            onChange={(e) => setBannerColor(e.target.value)}
                            className="w-7 h-6 rounded border border-[#CBD2E6] dark:border-[#344166] cursor-pointer"
                          />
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
                            }}
                            title={preset.label}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer inline-flex items-center gap-1.5 ${
                              bannerKind === 'color' && bannerColor.toLowerCase() === preset.value.toLowerCase()
                                ? 'bg-[#121629] dark:bg-[#2541B2] text-white border-[#121629] dark:border-[#4D6BFF]'
                                : 'bg-[#F6F7FB] dark:bg-[#0E1424] text-[#475069] dark:text-[#A8B3CF] border-[#E2E6F0] dark:border-[#2A3554]'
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

                    {bannerKind !== 'color' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-[#13192B] p-3.5 rounded-xl border border-[#E2E6F0] dark:border-[#2A3554]">
                        <label className="block text-xs text-[#475069] dark:text-[#A8B3CF] space-y-1">
                          <span className="flex justify-between font-semibold text-[#121629] dark:text-[#EFF3FB]">
                            <span>Zoom del banner</span>
                            <span className="font-mono-tabular">{bannerAdjust.scale.toFixed(2)}×</span>
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={2}
                            step={0.05}
                            value={bannerAdjust.scale}
                            onChange={(e) =>
                              setBannerAdjust((prev) => ({ ...prev, scale: Number(e.target.value) }))
                            }
                            className="w-full accent-[#E84E3C] cursor-pointer"
                          />
                        </label>

                        <label className="block text-xs text-[#475069] dark:text-[#A8B3CF] space-y-1">
                          <span className="flex justify-between font-semibold text-[#121629] dark:text-[#EFF3FB]">
                            <span>Desplazamiento X</span>
                            <span className="font-mono-tabular">{bannerAdjust.posX}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={bannerAdjust.posX}
                            onChange={(e) =>
                              setBannerAdjust((prev) => ({ ...prev, posX: Number(e.target.value) }))
                            }
                            className="w-full accent-[#2541B2] cursor-pointer"
                          />
                        </label>

                        <label className="block text-xs text-[#475069] dark:text-[#A8B3CF] space-y-1">
                          <span className="flex justify-between font-semibold text-[#121629] dark:text-[#EFF3FB]">
                            <span>Desplazamiento Y</span>
                            <span className="font-mono-tabular">{bannerAdjust.posY}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={bannerAdjust.posY}
                            onChange={(e) =>
                              setBannerAdjust((prev) => ({ ...prev, posY: Number(e.target.value) }))
                            }
                            className="w-full accent-[#2541B2] cursor-pointer"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-age">
                  Rango de edad (define la madurez de las combinaciones)
                </label>
                <select
                  id="auth-age"
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                >
                  {AGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-1.5">
                  {AGE_OPTIONS.find((o) => o.value === ageGroup)?.hint}
                </p>
              </div>

              {/* Multi-Occupation Registration / Editing */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-sm font-semibold text-[#121629] dark:text-[#EFF3FB]" htmlFor="auth-occupation">
                    Labores, oficios o estudios múltiples (separados por comas)
                  </label>
                  {selectedRoles.length > 0 && (
                    <span className="text-xs font-semibold text-[#0F8B7D] dark:text-[#3FD4C2]">
                      {selectedRoles.length} {selectedRoles.length === 1 ? 'oficio activo' : 'oficios combinados'}
                    </span>
                  )}
                </div>

                <input
                  id="auth-occupation"
                  type="text"
                  required
                  value={occupationInput}
                  onChange={(e) => handleOccupationInputChange(e.target.value)}
                  placeholder="Ej. Ilustrador, Programador web, Músico"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                />

                <p className="text-xs text-[#475069] dark:text-[#A8B3CF] mt-1.5 leading-relaxed">
                  <strong>Selección múltiple:</strong> puedes escribir tantas ocupaciones o áreas de estudio como tengas separadas por comas (ej. <em>Ilustrador, Programador web, Músico</em>) o hacer clic en varias sugerencias abajo para sumarlas automáticamente. Así Zaravia adapta la ruleta y muestra todos tus roles en tu tarjeta.
                </p>

                {selectedRoles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {selectedRoles.map((role) => (
                      <button
                        key={`sel-${role}`}
                        type="button"
                        onClick={() => handleToggleOccupationSuggestion(role)}
                        title={`Quitar "${role}"`}
                        className="text-xs px-2.5 py-1 rounded-lg font-semibold bg-[#EEF2FF] dark:bg-[#1B264B] text-[#2541B2] dark:text-[#849DFF] border border-[#2541B2]/25 dark:border-[#4D6BFF]/40 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-200 hover:border-rose-200 dark:hover:border-rose-800/60 transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>{role}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {OCCUPATION_SUGGESTIONS.map((item) => {
                    const isSelected = selectedRoles.some(
                      (r) => r.toLowerCase() === item.toLowerCase()
                    );
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleToggleOccupationSuggestion(item)}
                        className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          isSelected
                            ? 'bg-[#121629] dark:bg-[#2541B2] text-white'
                            : 'bg-[#F1F3F9] dark:bg-[#1B233A] hover:bg-[#E5E9F4] dark:hover:bg-[#25304F] text-[#121629] dark:text-[#EFF3FB]'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="w-3 h-3 text-[#E89B26]" />
                        ) : (
                          <Plus className="w-3 h-3 text-[#475069] dark:text-[#A8B3CF]" />
                        )}
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#121629] dark:text-[#EFF3FB] mb-1.5" htmlFor="auth-bio">
                  Descripción / Acerca de ti
                </label>
                <textarea
                  id="auth-bio"
                  rows={2}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Cuéntale a la comunidad qué te inspira crear..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F7FB] dark:bg-[#0E1424] border border-[#E2E6F0] dark:border-[#2A3554] text-sm text-[#121629] dark:text-[#EFF3FB]"
                />
              </div>
            </>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-sm text-rose-800 dark:text-rose-200">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-sm text-emerald-800 dark:text-emerald-200">
              {successMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {user ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleRememberCurrentUser}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    currentUserRemembered
                      ? 'bg-[#2541B2] text-white border-[#2541B2]'
                      : 'bg-[#F6F7FB] dark:bg-[#0E1424] text-[#121629] dark:text-[#EFF3FB] border-[#CBD2E6] dark:border-[#344166] hover:bg-[#EEF1F8] dark:hover:bg-[#1E2740]'
                  }`}
                >
                  {currentUserRemembered ? (
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  {currentUserRemembered ? 'Usuario recordado ✓' : 'Recordar usuario'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="px-4 py-2 text-sm font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition-colors cursor-pointer"
                >
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={loading || uploadingMedia || usernameCheck.status === 'taken'}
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
