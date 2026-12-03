import type { AuthorIdentity, AvatarFrameId, BannerKind } from '../types';

export const MAYPOP_AVATAR_PATH = '/src/assets/images/maypop_avatar_1796271606311.jpg';
export const MAYPOP_BANNER_PATH = '/src/assets/images/maypop_banner_1796271608673.jpg';

export const MAYPOP_IDENTITY: AuthorIdentity = {
  id: 'maypop-resident',
  username: 'Maypop',
  occupation: 'Creadora residente en Zaravia',
  bio: 'Exploro cruces imposibles entre deportes, cómic, música y diseño de mecánicas para que cada idea tenga alma propia.',
  avatarUrl: MAYPOP_AVATAR_PATH,
  avatarFrame: 'coral',
  bannerUrl: MAYPOP_BANNER_PATH,
  bannerKind: 'image',
  bannerColor: '#2541B2',
  customStatus: 'Mezclando mundos en el taller',
  createdAt: '2026-11-20T10:00:00.000Z',
};

export const AVATAR_FRAMES: Array<{
  id: AvatarFrameId;
  label: string;
  ringClass: string;
  accentHex: string;
}> = [
  {
    id: 'none',
    label: 'Sin marco',
    ringClass: 'ring-2 ring-[#E2E6F0]',
    accentHex: '#CBD2E6',
  },
  {
    id: 'coral',
    label: 'Aro Coral',
    ringClass: 'ring-[3px] ring-[#E84E3C] ring-offset-2 ring-offset-white',
    accentHex: '#E84E3C',
  },
  {
    id: 'gold',
    label: 'Corona Dorada',
    ringClass: 'ring-[3px] ring-[#E89B26] ring-offset-2 ring-offset-white',
    accentHex: '#E89B26',
  },
  {
    id: 'cobalt',
    label: 'Cobalto Estudio',
    ringClass: 'ring-[3px] ring-[#2541B2] ring-offset-2 ring-offset-white',
    accentHex: '#2541B2',
  },
  {
    id: 'emerald',
    label: 'Trazo Botánico',
    ringClass: 'ring-[3px] ring-[#0F8B7D] ring-offset-2 ring-offset-white',
    accentHex: '#0F8B7D',
  },
  {
    id: 'prism',
    label: 'Doble Marco',
    ringClass: 'ring-[3px] ring-[#121629] ring-offset-2 ring-offset-[#E89B26]',
    accentHex: '#121629',
  },
];

export const BANNER_COLOR_PRESETS = [
  { id: 'cobalt', label: 'Azul Cobalto', value: '#2541B2' },
  { id: 'coral', label: 'Coral Zaravia', value: '#E84E3C' },
  { id: 'midnight', label: 'Noche Estudio', value: '#121629' },
  { id: 'emerald', label: 'Verde Bosque', value: '#0F8B7D' },
  { id: 'amber', label: 'Ámbar Dorado', value: '#C87619' },
  { id: 'plum', label: 'Ciruela Gráfica', value: '#5B4B8A' },
];

export function resolveAssetUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.startsWith('/src/assets/')) {
    return `${import.meta.env.BASE_URL}${url.slice(1)}`;
  }
  return url;
}

export function getFrameStyle(frameId: AvatarFrameId | undefined): string {
  return AVATAR_FRAMES.find((f) => f.id === frameId)?.ringClass ?? AVATAR_FRAMES[0].ringClass;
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

export function normalizeAuthorFromPub(pub: {
  authorId: string;
  authorName: string;
  authorOccupation: string;
  authorAvatar?: string;
  authorFrame?: AvatarFrameId;
  authorBannerUrl?: string;
  authorBannerKind?: BannerKind;
  authorBannerColor?: string;
  authorBio?: string;
  authorStatus?: string;
  createdAt?: string;
}): AuthorIdentity {
  return {
    id: pub.authorId,
    username: pub.authorName || MAYPOP_IDENTITY.username,
    occupation: pub.authorOccupation || MAYPOP_IDENTITY.occupation,
    bio: pub.authorBio || MAYPOP_IDENTITY.bio,
    avatarUrl: pub.authorAvatar || MAYPOP_IDENTITY.avatarUrl,
    avatarFrame: pub.authorFrame || MAYPOP_IDENTITY.avatarFrame,
    bannerUrl: pub.authorBannerUrl || MAYPOP_IDENTITY.bannerUrl,
    bannerKind: pub.authorBannerKind || MAYPOP_IDENTITY.bannerKind,
    bannerColor: pub.authorBannerColor || MAYPOP_IDENTITY.bannerColor,
    customStatus: pub.authorStatus || MAYPOP_IDENTITY.customStatus,
    createdAt: pub.createdAt,
  };
}
