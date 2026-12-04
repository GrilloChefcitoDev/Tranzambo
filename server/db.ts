import fs from 'node:fs';
import path from 'node:path';
import type {
  AgeGroup,
  AvatarFrameId,
  BannerKind,
  ImprovementAudit,
  Publication,
  PublicationComment,
  RatedIdeaRecord,
  UserProfile,
  WallComment,
} from '../src/types.ts';
import {
  clampMediaAdjust,
  DEFAULT_MEDIA_ADJUST,
  normalizeFrameId,
  parseMultiOccupations,
  resolveFrameColors,
  sanitizeCustomFrameRecipe,
  ZARAVIA_ALT_AVATAR_1,
  ZARAVIA_ALT_AVATAR_2,
  ZARAVIA_DEFAULT_AVATAR,
  ZARAVIA_DEFAULT_BANNER,
  ZARAVIA_RESIDENT_STUDIO,
} from '../src/utils/profileFrames.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface StoredImprovementAudit extends ImprovementAudit {
  sourceDiskName?: string;
  correctedZipDiskName?: string;
  correctedRawDiskName?: string;
}

export interface StoredSession {
  id: string;
  tokenHash: string;
  userId: string;
  rememberMe: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  publications: Publication[];
  ratedIdeas: RatedIdeaRecord[];
  comments: PublicationComment[];
  wallComments: WallComment[];
  improvementAudits: StoredImprovementAudit[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function sanitizeLegacyUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  if (url.toLowerCase().includes('maypop')) return fallback;
  return url;
}

function createSeedData(): DatabaseSchema {
  return {
    users: [],
    sessions: [],
    publications: [
      {
        id: 'pub-seed-1',
        authorId: ZARAVIA_RESIDENT_STUDIO.id,
        authorName: ZARAVIA_RESIDENT_STUDIO.username,
        authorOccupation: ZARAVIA_RESIDENT_STUDIO.occupation,
        authorOccupations: ZARAVIA_RESIDENT_STUDIO.occupations,
        authorAgeGroup: 'adult',
        authorAvatar: ZARAVIA_DEFAULT_AVATAR,
        authorAvatarAdjust: DEFAULT_MEDIA_ADJUST,
        authorFrame: 'mariposa_prisma',
        authorFramePrimary: '#E84E3C',
        authorFrameSecondary: '#2541B2',
        authorBannerUrl: ZARAVIA_DEFAULT_BANNER,
        authorBannerKind: 'image',
        authorBannerColor: '#2541B2',
        authorBannerAdjust: DEFAULT_MEDIA_ADJUST,
        authorBio: ZARAVIA_RESIDENT_STUDIO.bio,
        authorStatus: ZARAVIA_RESIDENT_STUDIO.customStatus,
        title: 'Solvanya — Cómic de esgrima orbital y parlamento costero',
        category: 'Historieta / Cómic',
        relatedThemes: ['Deportes', 'Ficción', 'Política'],
        description:
          'Guion ilustrado nacido en la ruleta de Zaravia donde una final olímpica de esgrima decide qué ciudad flotante conserva su derecho al voto.',
        ideaSummary:
          'Nombre: Solvanya · Elementos: Florete eléctrico, satélite de cristal, boleta electoral, acordeón de viaje · Mecánica: Cada asalto cambia las leyes gravitatorias del escenario.',
        mediaUrl: ZARAVIA_ALT_AVATAR_1,
        mediaKind: 'image',
        mediaName: 'zaravia_seed_solvanya.jpg',
        mediaSize: 420000,
        likes: ['seed-creator-2'],
        ratings: { 'seed-creator-2': 9, 'seed-creator-3': 8 },
        createdAt: '2026-11-28T16:20:00.000Z',
      },
      {
        id: 'pub-seed-2',
        authorId: 'seed-creator-2',
        authorName: 'Mateo Salcedo',
        authorOccupation: 'Desarrollador de videojuegos, Músico',
        authorOccupations: ['Desarrollador de videojuegos', 'Músico'],
        authorAgeGroup: 'adult',
        authorAvatar: ZARAVIA_ALT_AVATAR_2,
        authorAvatarAdjust: DEFAULT_MEDIA_ADJUST,
        authorFrame: 'doble_corona',
        authorFramePrimary: '#2541B2',
        authorFrameSecondary: '#E89B26',
        authorBannerUrl: ZARAVIA_DEFAULT_BANNER,
        authorBannerKind: 'image',
        authorBannerColor: '#121629',
        authorBannerAdjust: DEFAULT_MEDIA_ADJUST,
        authorBio:
          'Combino mecánicas rítmicas con tácticas de fútbol y narrativa gráfica en prototipos independientes.',
        authorStatus: 'Diseñando niveles musicales',
        title: 'Kirella — Prototipo táctico de fútbol, ópera y botánica',
        category: 'Videojuego',
        relatedThemes: ['Deportes', 'Música', 'Cultura'],
        description:
          'Concepto jugable donde los pases de un partido callejero activan compases musicales que hacen florecer obstáculos en el campo.',
        ideaSummary:
          'Nombre: Kirella · Elementos: Balón cosido a mano, partitura de soprano, helecho luminoso, cronómetro roto · Mecánica: El ritmo del público acelera o frena el tiempo del rival.',
        mediaUrl: ZARAVIA_ALT_AVATAR_2,
        mediaKind: 'image',
        mediaName: 'zaravia_seed_kirella.jpg',
        mediaSize: 440000,
        likes: ['seed-creator-1'],
        ratings: { 'seed-creator-1': 9 },
        createdAt: '2026-11-30T11:05:00.000Z',
      },
    ],
    ratedIdeas: [
      {
        id: 'idea-seed-1',
        ideaName: 'Vaelor',
        situation:
          'Un campeonato mundial de ciclismo atraviesa un archipiélago ficticio durante una cumbre diplomática donde las bicicletas generan la energía de los micrófonos.',
        elements: [
          'Maillot amarillo (Deportes)',
          'Dragón mecánico dormido (Ficción)',
          'Tratado de fronteras (Política)',
          'Vinilo de salsa brava (Música)',
        ],
        mechanic: 'Pedalear en sincronía mantiene encendida la traducción simultánea de la historia.',
        themes: ['Deportes', 'Ficción', 'Política', 'Música'],
        ratings: { 'seed-creator-1': 9, 'seed-creator-2': 10 },
        createdAt: '2026-12-01T12:00:00.000Z',
      },
      {
        id: 'idea-seed-2',
        ideaName: 'Nimbora',
        situation:
          'Una liga secreta de ajedrez rápido compite dentro de un invernadero orbital mientras negocian el precio del agua en una ciudad costera.',
        elements: [
          'Reloj de torneo (Deportes)',
          'Nave de carga oxidada (Ficción)',
          'Impuesto municipal (Sociedad)',
          'Café espresso doble (Cotidiano)',
        ],
        mechanic: 'Cada pieza capturada elimina un recurso real del presupuesto del jugador.',
        themes: ['Deportes', 'Ficción', 'Sociedad', 'Objetos'],
        ratings: { 'seed-creator-1': 8 },
        createdAt: '2026-12-01T15:30:00.000Z',
      },
    ],
    comments: [
      {
        id: 'cmt-seed-1',
        publicationId: 'pub-seed-1',
        authorId: ZARAVIA_RESIDENT_STUDIO.id,
        authorName: ZARAVIA_RESIDENT_STUDIO.username,
        authorOccupation: ZARAVIA_RESIDENT_STUDIO.occupation,
        authorAvatar: ZARAVIA_DEFAULT_AVATAR,
        authorFrame: 'mariposa_prisma',
        authorFramePrimary: '#E84E3C',
        authorFrameSecondary: '#2541B2',
        text: 'Publicamos aquí la primera lámina de Solvanya. ¡Cuéntanos qué puntaje del 1 al 10 le das al cruce entre esgrima y parlamento!',
        createdAt: '2026-11-29T09:15:00.000Z',
      },
    ],
    wallComments: [
      {
        id: 'wall-seed-1',
        authorId: ZARAVIA_RESIDENT_STUDIO.id,
        authorName: ZARAVIA_RESIDENT_STUDIO.username,
        authorOccupation: ZARAVIA_RESIDENT_STUDIO.occupation,
        authorAvatar: ZARAVIA_DEFAULT_AVATAR,
        authorFrame: 'mariposa_prisma',
        authorFramePrimary: '#E84E3C',
        authorFrameSecondary: '#2541B2',
        topicTag: 'Mezclas Locas',
        text: 'Ayer la ruleta nos mezcló natación sincronizada, mitología nórdica, inflación bancaria y una licuadora. Salió nuestro mejor diseño de personajes del mes.',
        createdAt: '2026-12-01T14:30:00.000Z',
      },
      {
        id: 'wall-seed-2',
        authorId: 'seed-creator-2',
        authorName: 'Mateo Salcedo',
        authorOccupation: 'Desarrollador de videojuegos, Músico',
        authorAvatar: ZARAVIA_ALT_AVATAR_2,
        authorFrame: 'doble_corona',
        authorFramePrimary: '#2541B2',
        authorFrameSecondary: '#E89B26',
        topicTag: 'Grillo × Clarity',
        text: 'El laboratorio de mejora multiagente nos ayudó a comparar la idea original con la versión mejorada y elegir justo qué cambios conservar sin perder identidad.',
        createdAt: '2026-12-01T19:45:00.000Z',
      },
    ],
    improvementAudits: [],
  };
}

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const seed = createSeedData();
    return {
      users: Array.isArray(parsed.users)
        ? parsed.users.map((u) => {
            const normFrame = normalizeFrameId(u.avatarFrame);
            const colors = resolveFrameColors(normFrame, u.frameColorPrimary, u.frameColorSecondary);
            const occupations =
              Array.isArray(u.occupations) && u.occupations.length > 0
                ? u.occupations
                : parseMultiOccupations(u.occupation);
            return {
              ...u,
              occupations,
              occupation: u.occupation || occupations.join(', '),
              avatarUrl: sanitizeLegacyUrl(u.avatarUrl, ZARAVIA_DEFAULT_AVATAR),
              avatarAdjust: clampMediaAdjust(u.avatarAdjust),
              avatarFrame: normFrame,
              frameColorPrimary: colors.primary,
              frameColorSecondary: colors.secondary,
              customFrameRecipe: sanitizeCustomFrameRecipe(u.customFrameRecipe),
              bannerUrl: sanitizeLegacyUrl(u.bannerUrl, ZARAVIA_DEFAULT_BANNER),
              bannerKind: (u.bannerKind as BannerKind) || 'image',
              bannerColor: u.bannerColor || '#2541B2',
              bannerAdjust: clampMediaAdjust(u.bannerAdjust),
              customStatus: u.customStatus || '',
            };
          })
        : [],
      sessions: Array.isArray(parsed.sessions)
        ? parsed.sessions.filter(
            (s) =>
              s &&
              typeof s.tokenHash === 'string' &&
              typeof s.userId === 'string' &&
              typeof s.expiresAt === 'string' &&
              Date.parse(s.expiresAt) > Date.now()
          )
        : [],
      publications: Array.isArray(parsed.publications)
        ? parsed.publications.map((p) => ({
            ...p,
            authorName: p.authorName === 'Maypop' ? ZARAVIA_RESIDENT_STUDIO.username : p.authorName,
            authorAvatar: sanitizeLegacyUrl(p.authorAvatar, ZARAVIA_DEFAULT_AVATAR),
            authorAvatarAdjust: clampMediaAdjust(p.authorAvatarAdjust),
            authorFrame: normalizeFrameId(p.authorFrame),
            authorCustomFrameRecipe: sanitizeCustomFrameRecipe(p.authorCustomFrameRecipe),
            authorBannerUrl: sanitizeLegacyUrl(p.authorBannerUrl, ZARAVIA_DEFAULT_BANNER),
            authorBannerKind: p.authorBannerKind || 'image',
            authorBannerColor: p.authorBannerColor || '#2541B2',
            authorBannerAdjust: clampMediaAdjust(p.authorBannerAdjust),
            relatedThemes: Array.isArray(p.relatedThemes) ? p.relatedThemes : ['Cultura'],
            ratings: p.ratings && typeof p.ratings === 'object' ? p.ratings : {},
          }))
        : seed.publications,
      ratedIdeas: Array.isArray(parsed.ratedIdeas) ? parsed.ratedIdeas : seed.ratedIdeas,
      comments: Array.isArray(parsed.comments)
        ? parsed.comments.map((c) => ({
            ...c,
            authorName: c.authorName === 'Maypop' ? ZARAVIA_RESIDENT_STUDIO.username : c.authorName,
            authorAvatar: sanitizeLegacyUrl(c.authorAvatar, ZARAVIA_DEFAULT_AVATAR),
            authorFrame: normalizeFrameId(c.authorFrame),
          }))
        : [],
      wallComments: Array.isArray(parsed.wallComments)
        ? parsed.wallComments.map((w) => ({
            ...w,
            authorName: w.authorName === 'Maypop' ? ZARAVIA_RESIDENT_STUDIO.username : w.authorName,
            authorAvatar: sanitizeLegacyUrl(w.authorAvatar, ZARAVIA_DEFAULT_AVATAR),
            authorFrame: normalizeFrameId(w.authorFrame),
          }))
        : seed.wallComments,
      improvementAudits: Array.isArray(parsed.improvementAudits) ? parsed.improvementAudits : [],
    };
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

export function readDb(): DatabaseSchema {
  return ensureDb();
}

export function writeDb(data: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

export function toPublicUser(user: StoredUser): UserProfile {
  const normFrame = normalizeFrameId(user.avatarFrame);
  const colors = resolveFrameColors(normFrame, user.frameColorPrimary, user.frameColorSecondary);
  const occupations =
    Array.isArray(user.occupations) && user.occupations.length > 0
      ? user.occupations
      : parseMultiOccupations(user.occupation);
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    ageGroup: user.ageGroup as AgeGroup,
    occupation: user.occupation || occupations.join(', '),
    occupations,
    bio: user.bio,
    avatarUrl: sanitizeLegacyUrl(user.avatarUrl, ZARAVIA_DEFAULT_AVATAR),
    avatarAdjust: clampMediaAdjust(user.avatarAdjust),
    avatarFrame: normFrame,
    frameColorPrimary: colors.primary,
    frameColorSecondary: colors.secondary,
    customFrameRecipe: sanitizeCustomFrameRecipe(user.customFrameRecipe),
    bannerUrl: sanitizeLegacyUrl(user.bannerUrl, ZARAVIA_DEFAULT_BANNER),
    bannerKind: (user.bannerKind as BannerKind) || 'image',
    bannerColor: user.bannerColor || '#2541B2',
    bannerAdjust: clampMediaAdjust(user.bannerAdjust),
    customStatus: user.customStatus || '',
    createdAt: user.createdAt,
  };
}

export function toPublicAudit(audit: StoredImprovementAudit): ImprovementAudit {
  const {
    sourceDiskName,
    correctedZipDiskName: _zipDisk,
    correctedRawDiskName: _rawDisk,
    ...rest
  } = audit;
  return {
    ...rest,
    hasUploadedFile: Boolean(sourceDiskName),
  };
}
