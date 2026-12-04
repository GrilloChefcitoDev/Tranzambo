import type {
  AuthorIdentity,
  AvatarFrameId,
  BannerKind,
  CustomFrameRecipe,
  MediaAdjust,
} from '../types';

export const ZARAVIA_DEFAULT_AVATAR = '/src/assets/images/zaravia_studio_avatar_1796354241600.jpg';
export const ZARAVIA_DEFAULT_BANNER = '/src/assets/images/zaravia_studio_banner_1796354242554.jpg';
export const ZARAVIA_ALT_AVATAR_1 = '/src/assets/images/zaravia_seed_solvanya_1796236368136.jpg';
export const ZARAVIA_ALT_AVATAR_2 = '/src/assets/images/zaravia_seed_kirella_1796236369721.jpg';

export const DEFAULT_MEDIA_ADJUST: MediaAdjust = {
  scale: 1,
  posX: 50,
  posY: 50,
};

export function clampMediaAdjust(adj?: Partial<MediaAdjust> | null): MediaAdjust {
  const scale = typeof adj?.scale === 'number' && Number.isFinite(adj.scale)
    ? Math.min(2.2, Math.max(1, Number(adj.scale.toFixed(2))))
    : 1;
  const posX = typeof adj?.posX === 'number' && Number.isFinite(adj.posX)
    ? Math.min(100, Math.max(0, Math.round(adj.posX)))
    : 50;
  const posY = typeof adj?.posY === 'number' && Number.isFinite(adj.posY)
    ? Math.min(100, Math.max(0, Math.round(adj.posY)))
    : 50;
  return { scale, posX, posY };
}

export function normalizeUsernameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export const ZARAVIA_RESIDENT_STUDIO: AuthorIdentity = {
  id: 'zaravia-atelier',
  username: 'Solvanya Atelier',
  occupation: 'Estudio residente · Diseño de mundos, Cómic',
  occupations: ['Estudio residente', 'Diseño de mundos', 'Cómic'],
  bio: 'Colección oficial de Grillo Studios × Clarity Studios: cruzamos deportes, narrativa gráfica, música e ingeniería para encender ideas únicas.',
  avatarUrl: ZARAVIA_DEFAULT_AVATAR,
  avatarAdjust: { scale: 1, posX: 50, posY: 50 },
  avatarFrame: 'mariposa_prisma',
  frameColorPrimary: '#E84E3C',
  frameColorSecondary: '#2541B2',
  bannerUrl: ZARAVIA_DEFAULT_BANNER,
  bannerKind: 'image',
  bannerColor: '#2541B2',
  bannerAdjust: { scale: 1, posX: 50, posY: 50 },
  customStatus: 'Mezclando universos en Zaravia',
  createdAt: '2026-11-20T10:00:00.000Z',
};

export interface FrameDefinition {
  id: AvatarFrameId;
  label: string;
  tagline: string;
  dualColorLabelPrimary: string;
  dualColorLabelSecondary: string;
  defaultPrimary: string;
  defaultSecondary: string;
  supportsDualColor: boolean;
}

export const AVATAR_FRAMES: FrameDefinition[] = [
  {
    id: 'none',
    label: 'Sin marco',
    tagline: 'Bisel minimalista limpio',
    dualColorLabelPrimary: 'Color del borde',
    dualColorLabelSecondary: 'Brillo interior',
    defaultPrimary: '#CBD2E6',
    defaultSecondary: '#E2E6F0',
    supportsDualColor: false,
  },
  {
    id: 'doble_corona',
    label: 'Doble Marco Real',
    tagline: 'Dos anillos esculpidos con giro opuesto y muescas de astrolabio',
    dualColorLabelPrimary: 'Color del marco exterior',
    dualColorLabelSecondary: 'Color del marco interior',
    defaultPrimary: '#E84E3C',
    defaultSecondary: '#E89B26',
    supportsDualColor: true,
  },
  {
    id: 'mariposa_prisma',
    label: 'Alas Prisma Zaravia',
    tagline: 'Alas geométricas facetadas y polvo prismático en movimiento',
    dualColorLabelPrimary: 'Color principal de las alas',
    dualColorLabelSecondary: 'Color del núcleo prismático',
    defaultPrimary: '#2541B2',
    defaultSecondary: '#E84E3C',
    supportsDualColor: true,
  },
  {
    id: 'eclipse_orbital',
    label: 'Eclipse Orbital 3D',
    tagline: 'Órbitas elípticas inclinadas con satélites en órbita continua',
    dualColorLabelPrimary: 'Color de la órbita mayor',
    dualColorLabelSecondary: 'Color de satélites y halo',
    defaultPrimary: '#121629',
    defaultSecondary: '#E89B26',
    supportsDualColor: true,
  },
  {
    id: 'llama_forja',
    label: 'Llama de Estudio',
    tagline: 'Crestas cinéticas cel-shaded y chispas ascendentes',
    dualColorLabelPrimary: 'Color de la flama exterior',
    dualColorLabelSecondary: 'Color de chispas internas',
    defaultPrimary: '#E84E3C',
    defaultSecondary: '#F5B041',
    supportsDualColor: true,
  },
  {
    id: 'cristal_cyber',
    label: 'Hexágono Cristalino',
    tagline: 'Armadura poligonal con destello especular y pines de circuito',
    dualColorLabelPrimary: 'Color del cristal exterior',
    dualColorLabelSecondary: 'Color de circuitos y reflejo',
    defaultPrimary: '#0F8B7D',
    defaultSecondary: '#38BDF8',
    supportsDualColor: true,
  },
  {
    id: 'corona_laurel',
    label: 'Corona de Laurel',
    tagline: 'Hojas botánicas doradas con gema superior engarzada',
    dualColorLabelPrimary: 'Color del follaje',
    dualColorLabelSecondary: 'Color de la gema y aro',
    defaultPrimary: '#0F8B7D',
    defaultSecondary: '#E89B26',
    supportsDualColor: true,
  },
  {
    id: 'onda_sonora',
    label: 'Espectro Sonoro',
    tagline: 'Barras armónicas radiales sincronizadas alrededor del avatar',
    dualColorLabelPrimary: 'Color de barras externas',
    dualColorLabelSecondary: 'Color de onda interior',
    defaultPrimary: '#2541B2',
    defaultSecondary: '#0F8B7D',
    supportsDualColor: true,
  },
];

export const FRAME_COLOR_SWATCHES = [
  { label: 'Coral', hex: '#E84E3C' },
  { label: 'Cobalto', hex: '#2541B2' },
  { label: 'Oro', hex: '#E89B26' },
  { label: 'Esmeralda', hex: '#0F8B7D' },
  { label: 'Cian', hex: '#0EA5E9' },
  { label: 'Carmesí', hex: '#BE123C' },
  { label: 'Obsidiana', hex: '#121629' },
  { label: 'Marfil', hex: '#F8FAFC' },
  { label: 'Amatista', hex: '#6D28D9' },
  { label: 'Mandarina', hex: '#EA580C' },
];

export const BANNER_COLOR_PRESETS = [
  { id: 'cobalt', label: 'Azul Cobalto', value: '#2541B2' },
  { id: 'coral', label: 'Coral Zaravia', value: '#E84E3C' },
  { id: 'midnight', label: 'Noche Estudio', value: '#121629' },
  { id: 'emerald', label: 'Verde Bosque', value: '#0F8B7D' },
  { id: 'amber', label: 'Ámbar Dorado', value: '#C87619' },
  { id: 'plum', label: 'Ciruela Gráfica', value: '#5B4B8A' },
];

export const LEGACY_FRAME_MAP: Record<string, { frame: AvatarFrameId; primary: string; secondary: string }> = {
  coral: { frame: 'llama_forja', primary: '#E84E3C', secondary: '#E89B26' },
  gold: { frame: 'corona_laurel', primary: '#D98A1A', secondary: '#2541B2' },
  cobalt: { frame: 'eclipse_orbital', primary: '#2541B2', secondary: '#E89B26' },
  emerald: { frame: 'cristal_cyber', primary: '#0F8B7D', secondary: '#38BDF8' },
  prism: { frame: 'doble_corona', primary: '#121629', secondary: '#E89B26' },
};

export function normalizeFrameId(frameId: AvatarFrameId | undefined): AvatarFrameId {
  if (!frameId) return 'doble_corona';
  if (frameId in LEGACY_FRAME_MAP) {
    return LEGACY_FRAME_MAP[frameId].frame;
  }
  if (AVATAR_FRAMES.some((f) => f.id === frameId)) {
    return frameId;
  }
  return 'doble_corona';
}

export function getFrameDefinition(frameId: AvatarFrameId | undefined): FrameDefinition {
  const normalized = normalizeFrameId(frameId);
  return AVATAR_FRAMES.find((f) => f.id === normalized) ?? AVATAR_FRAMES[1];
}

export function resolveFrameColors(
  frameId: AvatarFrameId | undefined,
  primary?: string,
  secondary?: string
): { primary: string; secondary: string } {
  if (frameId && frameId in LEGACY_FRAME_MAP && (!primary || !secondary)) {
    const legacy = LEGACY_FRAME_MAP[frameId];
    return {
      primary: isValidHexColor(primary) ? primary! : legacy.primary,
      secondary: isValidHexColor(secondary) ? secondary! : legacy.secondary,
    };
  }
  const def = getFrameDefinition(frameId);
  return {
    primary: isValidHexColor(primary) ? primary! : def.defaultPrimary,
    secondary: isValidHexColor(secondary) ? secondary! : def.defaultSecondary,
  };
}

export function isValidHexColor(val: string | undefined): boolean {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

export function parseMultiOccupations(input: string): string[] {
  if (!input) return [];
  // Support quoted items ("Ilustrador", "Músico") and comma/semicolon separators
  const parts: string[] = [];
  const regex = /"([^"]+)"|'([^']+)'|([^,;]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    const candidate = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (candidate) {
      parts.push(candidate.slice(0, 40));
    }
  }
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const lower = p.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      unique.push(p);
    }
  }
  return unique.slice(0, 6);
}

export function resolveAssetUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.startsWith('/src/assets/')) {
    return `${import.meta.env.BASE_URL}${url.slice(1)}`;
  }
  return url;
}

export function isValidSafeMediaUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/api/uploads/') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://')
  );
}

export function sanitizeCustomFrameRecipe(raw: unknown): CustomFrameRecipe | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const validOuter = new Set([
    'astrolabe',
    'prism_wings',
    'orbital_rings',
    'forge_crest',
    'crystal_hex',
    'laurel_crown',
    'harmonic_bars',
  ]);
  const validInner = new Set([
    'gradient_seal',
    'faceted_bevel',
    'dashed_telemetry',
    'double_trim',
  ]);
  const validMotif = new Set([
    'prisma_star',
    'gem_facets',
    'orbital_moons',
    'spark_nodes',
    'corner_blades',
  ]);
  const validMotion = new Set(['orbit', 'prism_breathe', 'pulse', 'radiant_shimmer']);

  if (!validOuter.has(String(obj.outerStyle))) return undefined;

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id.slice(0, 60) : 'custom-frame',
    name: typeof obj.name === 'string' && obj.name ? obj.name.slice(0, 60) : 'Marco Zaravia Pro',
    tagline: typeof obj.tagline === 'string' ? obj.tagline.slice(0, 140) : 'Diseño bicolor verificado',
    rationale: typeof obj.rationale === 'string' ? obj.rationale.slice(0, 320) : '',
    discordComparison: typeof obj.discordComparison === 'string' ? obj.discordComparison.slice(0, 320) : '',
    qualityScore:
      typeof obj.qualityScore === 'number' && Number.isFinite(obj.qualityScore)
        ? Math.min(10, Math.max(7, Number(obj.qualityScore.toFixed(1))))
        : 9.4,
    outerStyle: obj.outerStyle as CustomFrameRecipe['outerStyle'],
    innerStyle: (validInner.has(String(obj.innerStyle))
      ? obj.innerStyle
      : 'gradient_seal') as CustomFrameRecipe['innerStyle'],
    accentMotif: (validMotif.has(String(obj.accentMotif))
      ? obj.accentMotif
      : 'prisma_star') as CustomFrameRecipe['accentMotif'],
    motionMode: (validMotion.has(String(obj.motionMode))
      ? obj.motionMode
      : 'orbit') as CustomFrameRecipe['motionMode'],
    cornerCount:
      typeof obj.cornerCount === 'number'
        ? Math.min(12, Math.max(4, Math.round(obj.cornerCount)))
        : 6,
    orbitCount:
      typeof obj.orbitCount === 'number'
        ? Math.min(8, Math.max(2, Math.round(obj.orbitCount)))
        : 4,
    ringThickness:
      typeof obj.ringThickness === 'number'
        ? Math.min(6, Math.max(2.2, Number(obj.ringThickness.toFixed(1))))
        : 3.8,
    glowIntensity:
      typeof obj.glowIntensity === 'number'
        ? Math.min(1, Math.max(0.2, Number(obj.glowIntensity.toFixed(2))))
        : 0.75,
    defaultPrimary: isValidHexColor(String(obj.defaultPrimary)) ? String(obj.defaultPrimary) : '#E84E3C',
    defaultSecondary: isValidHexColor(String(obj.defaultSecondary)) ? String(obj.defaultSecondary) : '#2541B2',
  };
}

export function normalizeAuthorFromPub(pub: {
  authorId: string;
  authorName: string;
  authorOccupation: string;
  authorOccupations?: string[];
  authorAvatar?: string;
  authorAvatarAdjust?: MediaAdjust;
  authorFrame?: AvatarFrameId;
  authorFramePrimary?: string;
  authorFrameSecondary?: string;
  authorCustomFrameRecipe?: CustomFrameRecipe;
  authorBannerUrl?: string;
  authorBannerKind?: BannerKind;
  authorBannerColor?: string;
  authorBannerAdjust?: MediaAdjust;
  authorBio?: string;
  authorStatus?: string;
  createdAt?: string;
}): AuthorIdentity {
  const occupations =
    Array.isArray(pub.authorOccupations) && pub.authorOccupations.length > 0
      ? pub.authorOccupations
      : parseMultiOccupations(pub.authorOccupation || ZARAVIA_RESIDENT_STUDIO.occupation);

  return {
    id: pub.authorId,
    username: pub.authorName || ZARAVIA_RESIDENT_STUDIO.username,
    occupation: pub.authorOccupation || occupations.join(', ') || ZARAVIA_RESIDENT_STUDIO.occupation,
    occupations,
    bio: pub.authorBio || ZARAVIA_RESIDENT_STUDIO.bio,
    avatarUrl: pub.authorAvatar || ZARAVIA_RESIDENT_STUDIO.avatarUrl,
    avatarAdjust: clampMediaAdjust(pub.authorAvatarAdjust),
    avatarFrame: normalizeFrameId(pub.authorFrame || ZARAVIA_RESIDENT_STUDIO.avatarFrame),
    frameColorPrimary: pub.authorFramePrimary || ZARAVIA_RESIDENT_STUDIO.frameColorPrimary,
    frameColorSecondary: pub.authorFrameSecondary || ZARAVIA_RESIDENT_STUDIO.frameColorSecondary,
    customFrameRecipe: sanitizeCustomFrameRecipe(pub.authorCustomFrameRecipe),
    bannerUrl: pub.authorBannerUrl || ZARAVIA_RESIDENT_STUDIO.bannerUrl,
    bannerKind: pub.authorBannerKind || ZARAVIA_RESIDENT_STUDIO.bannerKind,
    bannerColor: pub.authorBannerColor || ZARAVIA_RESIDENT_STUDIO.bannerColor,
    bannerAdjust: clampMediaAdjust(pub.authorBannerAdjust),
    customStatus: pub.authorStatus || ZARAVIA_RESIDENT_STUDIO.customStatus,
    createdAt: pub.createdAt,
  };
}
