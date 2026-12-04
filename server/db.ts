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
import { MAYPOP_AVATAR_PATH, MAYPOP_BANNER_PATH } from '../src/utils/profileFrames.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface StoredImprovementAudit extends ImprovementAudit {
  sourceDiskName?: string;
  correctedZipDiskName?: string;
  correctedRawDiskName?: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  publications: Publication[];
  ratedIdeas: RatedIdeaRecord[];
  comments: PublicationComment[];
  wallComments: WallComment[];
  improvementAudits: StoredImprovementAudit[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function createSeedData(): DatabaseSchema {
  return {
    users: [],
    publications: [
      {
        id: 'pub-seed-1',
        authorId: 'maypop-resident',
        authorName: 'Maypop',
        authorOccupation: 'Creadora residente en Zaravia',
        authorAgeGroup: 'adult',
        authorAvatar: MAYPOP_AVATAR_PATH,
        authorFrame: 'coral',
        authorBannerUrl: MAYPOP_BANNER_PATH,
        authorBannerKind: 'image',
        authorBannerColor: '#2541B2',
        authorBio:
          'Exploro cruces imposibles entre deportes, cómic, música y diseño de mecánicas para que cada idea tenga alma propia.',
        authorStatus: 'Mezclando mundos en el taller',
        title: 'Solvanya — Cómic de esgrima orbital y parlamento costero',
        category: 'Historieta / Cómic',
        relatedThemes: ['Deportes', 'Ficción', 'Política'],
        description:
          'Guion ilustrado nacido en la ruleta de Zaravia donde una final olímpica de esgrima decide qué ciudad flotante conserva su derecho al voto.',
        ideaSummary:
          'Nombre: Solvanya · Elementos: Florete eléctrico, satélite de cristal, boleta electoral, acordeón de viaje · Mecánica: Cada asalto cambia las leyes gravitatorias del escenario.',
        mediaUrl: '/src/assets/images/zaravia_seed_solvanya_1796236368136.jpg',
        mediaKind: 'image',
        mediaName: 'zaravia_seed_solvanya.jpg',
        mediaSize: 420000,
        likes: ['seed-creator-2'],
        ratings: { 'seed-creator-2': 9, 'seed-creator-3': 8 },
        createdAt: '2026-11-28T16:20:00.000Z',
      },
      {
        id: 'pub-seed-2',
        authorId: 'maypop-resident',
        authorName: 'Maypop',
        authorOccupation: 'Creadora residente en Zaravia',
        authorAgeGroup: 'adult',
        authorAvatar: MAYPOP_AVATAR_PATH,
        authorFrame: 'gold',
        authorBannerUrl: MAYPOP_BANNER_PATH,
        authorBannerKind: 'image',
        authorBannerColor: '#2541B2',
        authorBio:
          'Exploro cruces imposibles entre deportes, cómic, música y diseño de mecánicas para que cada idea tenga alma propia.',
        authorStatus: 'Diseñando niveles musicales',
        title: 'Kirella — Prototipo táctico de fútbol, ópera y botánica',
        category: 'Videojuego',
        relatedThemes: ['Deportes', 'Música', 'Cultura'],
        description:
          'Concepto jugable donde los pases de un partido callejero activan compases musicales que hacen florecer obstáculos en el campo.',
        ideaSummary:
          'Nombre: Kirella · Elementos: Balón cosido a mano, partitura de soprano, helecho luminoso, cronómetro roto · Mecánica: El ritmo del público acelera o frena el tiempo del rival.',
        mediaUrl: '/src/assets/images/zaravia_seed_kirella_1796236369721.jpg',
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
        authorId: 'maypop-resident',
        authorName: 'Maypop',
        authorOccupation: 'Creadora residente en Zaravia',
        authorAvatar: MAYPOP_AVATAR_PATH,
        authorFrame: 'coral',
        text: 'Publico aquí la primera lámina de Solvanya. ¡Díganme qué puntaje del 1 al 10 le dan al cruce entre esgrima y parlamento!',
        createdAt: '2026-11-29T09:15:00.000Z',
      },
    ],
    wallComments: [
      {
        id: 'wall-seed-1',
        authorId: 'maypop-resident',
        authorName: 'Maypop',
        authorOccupation: 'Creadora residente en Zaravia',
        authorAvatar: MAYPOP_AVATAR_PATH,
        authorFrame: 'coral',
        topicTag: 'Mezclas Locas',
        text: 'Ayer la ruleta me mezcló natación sincronizada, mitología nórdica, inflación bancaria y una licuadora. Salió mi mejor diseño de personajes del mes.',
        createdAt: '2026-12-01T14:30:00.000Z',
      },
      {
        id: 'wall-seed-2',
        authorId: 'seed-creator-2',
        authorName: 'Mateo Salcedo',
        authorOccupation: 'Diseñador de juegos',
        authorAvatar: MAYPOP_AVATAR_PATH,
        authorFrame: 'cobalt',
        topicTag: 'Grillo × Clarity',
        text: 'El laboratorio de mejora multiagente me ayudó a detectar tres huecos en mi bucle de juego y me dio un prompt listo para continuar sin perder mi estilo.',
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
        ? parsed.users.map((u) => ({
            ...u,
            avatarUrl: u.avatarUrl || MAYPOP_AVATAR_PATH,
            avatarFrame: (u.avatarFrame as AvatarFrameId) || 'coral',
            bannerUrl: u.bannerUrl || MAYPOP_BANNER_PATH,
            bannerKind: (u.bannerKind as BannerKind) || 'image',
            bannerColor: u.bannerColor || '#2541B2',
            customStatus: u.customStatus || '',
          }))
        : [],
      publications: Array.isArray(parsed.publications)
        ? parsed.publications.map((p) => ({
            ...p,
            authorAvatar: p.authorAvatar || MAYPOP_AVATAR_PATH,
            authorFrame: p.authorFrame || 'coral',
            authorBannerUrl: p.authorBannerUrl || MAYPOP_BANNER_PATH,
            authorBannerKind: p.authorBannerKind || 'image',
            authorBannerColor: p.authorBannerColor || '#2541B2',
            relatedThemes: Array.isArray(p.relatedThemes) ? p.relatedThemes : ['Cultura'],
            ratings: p.ratings && typeof p.ratings === 'object' ? p.ratings : {},
          }))
        : seed.publications,
      ratedIdeas: Array.isArray(parsed.ratedIdeas) ? parsed.ratedIdeas : seed.ratedIdeas,
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      wallComments: Array.isArray(parsed.wallComments) ? parsed.wallComments : [],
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
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    ageGroup: user.ageGroup as AgeGroup,
    occupation: user.occupation,
    bio: user.bio,
    avatarUrl: user.avatarUrl || MAYPOP_AVATAR_PATH,
    avatarFrame: (user.avatarFrame as AvatarFrameId) || 'coral',
    bannerUrl: user.bannerUrl || MAYPOP_BANNER_PATH,
    bannerKind: (user.bannerKind as BannerKind) || 'image',
    bannerColor: user.bannerColor || '#2541B2',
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

