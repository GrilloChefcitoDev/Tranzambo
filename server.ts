import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  clearSessionCookie,
  createPersistentSession,
  hashPassword,
  hasSafeOriginOrCustomHeader,
  optionalAuth,
  requireAuth,
  revokeSessionFromRequest,
  setSessionCookie,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { readDb, toPublicAudit, toPublicUser, writeDb, type StoredImprovementAudit } from './server/db.ts';
import { generateMultiAgentRoulette, QuotaOrAuthError } from './server/agents.ts';
import { designVerifiedFrameWithSubagents } from './server/frameAgents.ts';
import {
  analyzeWithSubagents,
  applyCorrectionsToUploadedFile,
  generateFindingDeepDive,
  refineMasterPromptWithComment,
  reformulateImprovementVersion,
  synthesizeCustomVersion,
} from './server/improver.ts';
import {
  clampMediaAdjust,
  isValidHexColor,
  isValidSafeMediaUrl,
  normalizeFrameId,
  normalizeUsernameKey,
  parseMultiOccupations,
  resolveFrameColors,
  sanitizeCustomFrameRecipe,
  ZARAVIA_DEFAULT_AVATAR,
  ZARAVIA_DEFAULT_BANNER,
  ZARAVIA_RESIDENT_STUDIO,
} from './src/utils/profileFrames.ts';
import type {
  AgeGroup,
  AvatarFrameId,
  BannerKind,
  FindingStatus,
  MediaKind,
  ReformulatePreset,
} from './src/types.ts';

const PORT = 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const IMPROVER_FILES_DIR = path.resolve(UPLOADS_DIR, 'improver');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(IMPROVER_FILES_DIR)) {
  fs.mkdirSync(IMPROVER_FILES_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif',
  '.mp4', '.webm', '.mov', '.m4v',
  '.wav', '.mp3', '.ogg', '.m4a',
  '.zip', '.rar', '.7z',
]);

const PROFILE_MEDIA_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4', '.webm', '.mov',
]);

const IMPROVER_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.cs', '.gd', '.lua',
  '.html', '.htm', '.css', '.scss', '.json', '.md', '.txt', '.yaml', '.yml',
  '.xml', '.sql', '.java', '.cpp', '.c', '.h', '.go', '.rs', '.php', '.rb', '.sh',
  '.png', '.jpg', '.jpeg', '.webp', '.gif',
  '.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm', '.zip',
]);

const VALID_FRAMES = new Set<AvatarFrameId>([
  'none',
  'doble_corona',
  'mariposa_prisma',
  'eclipse_orbital',
  'llama_forja',
  'cristal_cyber',
  'corona_laurel',
  'onda_sonora',
  'coral',
  'gold',
  'cobalt',
  'emerald',
  'prism',
]);
const VALID_BANNER_KINDS = new Set<BannerKind>(['color', 'image', 'gif', 'video']);
const VALID_FINDING_STATUS = new Set<FindingStatus>(['pendiente', 'en_curso', 'resuelto']);
const VALID_PRESETS = new Set<ReformulatePreset>([
  'equilibrada',
  'sorprendente',
  'practica',
  'breve',
  'divertida',
  'tecnica',
]);

function detectMediaKind(ext: string): MediaKind {
  const lower = ext.toLowerCase();
  if (lower === '.gif') return 'gif';
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(lower)) return 'image';
  if (['.mp4', '.webm', '.mov', '.m4v'].includes(lower)) return 'video';
  if (['.wav', '.mp3', '.ogg', '.m4a'].includes(lower)) return 'audio';
  if (['.zip', '.rar', '.7z'].includes(lower)) return 'archive';
  return 'none';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          'Formato no compatible. Sube imágenes, GIF, videos (.mp4/.webm/.mov), audio (.wav/.mp3) o archivos (.zip/.rar).'
        )
      );
      return;
    }
    cb(null, true);
  },
});

const profileUpload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!PROFILE_MEDIA_EXTENSIONS.has(ext)) {
      cb(new Error('Para avatar o banner usa PNG, JPG, WEBP, GIF, MP4 o WEBM.'));
      return;
    }
    cb(null, true);
  },
});

const improverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!IMPROVER_EXTENSIONS.has(ext)) {
      cb(new Error('Formato no compatible para análisis (usa código, texto, imagen, audio, video o .zip).'));
      return;
    }
    cb(null, true);
  },
});

const VALID_AGE_GROUPS = new Set<AgeGroup>(['child', 'teen', 'adult', 'senior']);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Auth: Live username availability check (for registration & profile rename)
  app.get('/api/auth/check-username', (req, res) => {
    const rawUsername = typeof req.query.username === 'string' ? req.query.username : '';
    const excludeUserId = typeof req.query.excludeUserId === 'string' ? req.query.excludeUserId : '';
    const clean = rawUsername.trim().replace(/\s+/g, ' ');
    if (clean.length < 2 || clean.length > 40) {
      res.json({
        available: false,
        reason: 'El nombre debe tener entre 2 y 40 caracteres.',
      });
      return;
    }
    const key = normalizeUsernameKey(clean);
    const db = readDb();
    const isReserved = key === normalizeUsernameKey(ZARAVIA_RESIDENT_STUDIO.username);
    const takenByOther = db.users.some(
      (u) => u.id !== excludeUserId && normalizeUsernameKey(u.username) === key
    );
    if (isReserved || takenByOther) {
      res.json({
        available: false,
        reason: 'Ese nombre de usuario ya está ocupado. Elige uno distinto.',
      });
      return;
    }
    res.json({ available: true });
  });

  // Auth: Register (unique username + max 3 accounts per email + persistent session cookie)
  app.post('/api/auth/register', (req, res) => {
    const {
      username,
      email,
      password,
      ageGroup,
      occupation,
      occupations: bodyOccupations,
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
    } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanUsername = typeof username === 'string' ? username.trim().replace(/\s+/g, ' ') : '';
    const parsedOccupations = Array.isArray(bodyOccupations)
      ? bodyOccupations.map((o) => String(o).trim()).filter(Boolean).slice(0, 6)
      : parseMultiOccupations(typeof occupation === 'string' ? occupation : '');
    const cleanOccupation = parsedOccupations.join(', ') || (typeof occupation === 'string' ? occupation.trim() : '');
    const cleanBio = typeof bio === 'string' ? bio.trim().slice(0, 240) : '';
    const cleanStatus = typeof customStatus === 'string' ? customStatus.trim().slice(0, 80) : '';
    const validAge: AgeGroup = VALID_AGE_GROUPS.has(ageGroup) ? ageGroup : 'teen';
    const validFrame = normalizeFrameId(VALID_FRAMES.has(avatarFrame) ? avatarFrame : 'doble_corona');
    const colors = resolveFrameColors(validFrame, frameColorPrimary, frameColorSecondary);
    const validBannerColor = isValidHexColor(bannerColor) ? bannerColor : '#2541B2';

    if (!cleanUsername || cleanUsername.length < 2 || cleanUsername.length > 40) {
      res.status(400).json({ error: 'El nombre de usuario debe tener entre 2 y 40 caracteres.' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (!cleanOccupation) {
      res.status(400).json({ error: 'Indica al menos una labor, oficio o estudio principal.' });
      return;
    }

    const db = readDb();
    const usernameKey = normalizeUsernameKey(cleanUsername);
    if (
      usernameKey === normalizeUsernameKey(ZARAVIA_RESIDENT_STUDIO.username) ||
      db.users.some((u) => normalizeUsernameKey(u.username) === usernameKey)
    ) {
      res.status(409).json({
        error: 'Ya existe una cuenta con ese nombre de usuario. Elige un nombre único.',
      });
      return;
    }

    const accountsForEmail = db.users.filter((u) => u.email === cleanEmail);
    if (accountsForEmail.length >= 3) {
      res.status(409).json({
        error: 'Este correo ya alcanzó el máximo permitido de 3 cuentas registradas.',
      });
      return;
    }

    const newUser = {
      id: `usr-${crypto.randomUUID()}`,
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      ageGroup: validAge,
      occupation: cleanOccupation.slice(0, 140),
      occupations: parsedOccupations,
      bio: cleanBio,
      avatarUrl:
        typeof avatarUrl === 'string' && isValidSafeMediaUrl(avatarUrl)
          ? avatarUrl.trim()
          : ZARAVIA_DEFAULT_AVATAR,
      avatarAdjust: clampMediaAdjust(avatarAdjust),
      avatarFrame: validFrame,
      frameColorPrimary: colors.primary,
      frameColorSecondary: colors.secondary,
      customFrameRecipe: sanitizeCustomFrameRecipe(customFrameRecipe),
      bannerUrl:
        typeof bannerUrl === 'string' && (bannerUrl === '' || isValidSafeMediaUrl(bannerUrl))
          ? bannerUrl.trim()
          : ZARAVIA_DEFAULT_BANNER,
      bannerKind: VALID_BANNER_KINDS.has(bannerKind) ? bannerKind : ('image' as BannerKind),
      bannerColor: validBannerColor,
      bannerAdjust: clampMediaAdjust(bannerAdjust),
      customStatus: cleanStatus,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    writeDb(db);

    const persistent = rememberSession !== false;
    const session = createPersistentSession(newUser.id, persistent);
    setSessionCookie(res, session.rawToken, session.maxAgeSeconds, session.rememberMe);
    const token = signToken(newUser.id, newUser.email);

    res.status(201).json({
      token,
      user: toPublicUser(newUser),
    });
  });

  // Auth: Login (supports unique username OR email, with multi-account disambiguation up to 3/email)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, email, username, accountId, password, rememberSession } = req.body ?? {};
    const rawIdentifier =
      typeof identifier === 'string' && identifier.trim()
        ? identifier.trim()
        : typeof email === 'string' && email.trim()
          ? email.trim()
          : typeof username === 'string'
            ? username.trim()
            : '';

    if (!rawIdentifier || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Ingresa tu usuario o correo y tu contraseña.' });
      return;
    }

    const db = readDb();
    const isEmailInput = rawIdentifier.includes('@');
    const candidates = isEmailInput
      ? db.users.filter((u) => u.email === rawIdentifier.toLowerCase())
      : db.users.filter(
          (u) => normalizeUsernameKey(u.username) === normalizeUsernameKey(rawIdentifier)
        );

    const verifiedMatches = candidates.filter((u) => verifyPassword(password, u.passwordHash));
    if (verifiedMatches.length === 0) {
      res.status(401).json({ error: 'Usuario, correo o contraseña incorrectos.' });
      return;
    }

    let chosenUser = verifiedMatches[0];
    if (verifiedMatches.length > 1) {
      if (typeof accountId === 'string' && accountId.trim()) {
        const specific = verifiedMatches.find((u) => u.id === accountId.trim());
        if (!specific) {
          res.status(401).json({ error: 'La cuenta seleccionada no coincide con las credenciales.' });
          return;
        }
        chosenUser = specific;
      } else {
        res.json({
          requiresAccountSelection: true,
          accounts: verifiedMatches.map((u) => ({
            id: u.id,
            username: u.username,
            occupation: u.occupation,
            avatarUrl: u.avatarUrl,
          })),
        });
        return;
      }
    }

    const persistent = rememberSession !== false;
    const session = createPersistentSession(chosenUser.id, persistent);
    setSessionCookie(res, session.rawToken, session.maxAgeSeconds, session.rememberMe);
    const token = signToken(chosenUser.id, chosenUser.email);

    res.json({
      token,
      user: toPublicUser(chosenUser),
    });
  });

  // Auth: Silent SPA session check via HttpOnly cookie or Bearer
  app.get('/api/auth/session', optionalAuth, (req: AuthenticatedRequest, res) => {
    if (!req.auth?.userId) {
      res.json({ authenticated: false, user: null, token: null });
      return;
    }
    const db = readDb();
    const user = db.users.find((u) => u.id === req.auth?.userId);
    if (!user) {
      clearSessionCookie(res);
      res.json({ authenticated: false, user: null, token: null });
      return;
    }
    res.json({
      authenticated: true,
      user: toPublicUser(user),
      token: signToken(user.id, user.email),
    });
  });

  // Auth: Logout (revokes server session + clears HttpOnly cookie)
  app.post('/api/auth/logout', (req, res) => {
    if (req.headers.cookie && !hasSafeOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Solicitud bloqueada por verificación de origen.' });
      return;
    }
    revokeSessionFromRequest(req);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Auth: Current session (strictly protected)
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const user = db.users.find((u) => u.id === req.auth?.userId);
    if (!user) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // Auth: Upload Avatar and/or Banner
  app.post('/api/auth/profile-media', requireAuth, (req: AuthenticatedRequest, res) => {
    profileUpload.fields([
      { name: 'avatar', maxCount: 1 },
      { name: 'banner', maxCount: 1 },
    ])(req, res, (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || 'No se pudo subir el archivo de perfil.' });
        return;
      }
      const db = readDb();
      const userIndex = db.users.findIndex((u) => u.id === req.auth?.userId);
      if (userIndex === -1) {
        res.status(404).json({ error: 'Usuario no encontrado.' });
        return;
      }

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const current = db.users[userIndex];

      const avatarFile = files?.avatar?.[0];
      if (avatarFile) {
        const ext = path.extname(avatarFile.filename).toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
          current.avatarUrl = `/api/uploads/${encodeURIComponent(avatarFile.filename)}`;
        }
      }

      const bannerFile = files?.banner?.[0];
      if (bannerFile) {
        const ext = path.extname(bannerFile.filename).toLowerCase();
        current.bannerUrl = `/api/uploads/${encodeURIComponent(bannerFile.filename)}`;
        if (['.mp4', '.webm', '.mov'].includes(ext)) {
          current.bannerKind = 'video';
        } else if (ext === '.gif') {
          current.bannerKind = 'gif';
        } else {
          current.bannerKind = 'image';
        }
      }

      db.users[userIndex] = current;
      writeDb(db);
      res.json({ user: toPublicUser(current) });
    });
  });

  // Auth: Update profile
  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const {
      ageGroup,
      occupation,
      occupations: bodyOccupations,
      bio,
      username,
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
    } = req.body ?? {};
    const db = readDb();
    const userIndex = db.users.findIndex((u) => u.id === req.auth?.userId);
    if (userIndex === -1) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }

    const current = db.users[userIndex];
    if (typeof username === 'string') {
      const nextName = username.trim().replace(/\s+/g, ' ');
      if (nextName.length < 2 || nextName.length > 40) {
        res.status(400).json({ error: 'El nombre de usuario debe tener entre 2 y 40 caracteres.' });
        return;
      }
      const nextKey = normalizeUsernameKey(nextName);
      if (
        nextKey === normalizeUsernameKey(ZARAVIA_RESIDENT_STUDIO.username) ||
        db.users.some((u) => u.id !== current.id && normalizeUsernameKey(u.username) === nextKey)
      ) {
        res.status(409).json({
          error: 'Ese nombre de usuario ya pertenece a otra cuenta. Elige otro nombre único.',
        });
        return;
      }
      current.username = nextName;
    }
    if (VALID_AGE_GROUPS.has(ageGroup)) {
      current.ageGroup = ageGroup;
    }
    const parsedOccupations = Array.isArray(bodyOccupations)
      ? bodyOccupations.map((o) => String(o).trim()).filter(Boolean).slice(0, 6)
      : typeof occupation === 'string'
        ? parseMultiOccupations(occupation)
        : null;
    if (parsedOccupations && parsedOccupations.length > 0) {
      current.occupations = parsedOccupations;
      current.occupation = parsedOccupations.join(', ').slice(0, 140);
    } else if (typeof occupation === 'string' && occupation.trim().length > 0) {
      current.occupation = occupation.trim().slice(0, 140);
      current.occupations = parseMultiOccupations(current.occupation);
    }
    if (typeof bio === 'string') {
      current.bio = bio.trim().slice(0, 240);
    }
    if (typeof customStatus === 'string') {
      current.customStatus = customStatus.trim().slice(0, 80);
    }
    if (VALID_FRAMES.has(avatarFrame)) {
      current.avatarFrame = normalizeFrameId(avatarFrame);
    }
    if (isValidHexColor(frameColorPrimary)) {
      current.frameColorPrimary = frameColorPrimary.trim();
    }
    if (isValidHexColor(frameColorSecondary)) {
      current.frameColorSecondary = frameColorSecondary.trim();
    }
    if (customFrameRecipe === null) {
      current.customFrameRecipe = undefined;
    } else if (customFrameRecipe && typeof customFrameRecipe === 'object') {
      const sanitizedRecipe = sanitizeCustomFrameRecipe(customFrameRecipe);
      if (sanitizedRecipe) {
        current.customFrameRecipe = sanitizedRecipe;
      }
    }
    if (VALID_BANNER_KINDS.has(bannerKind)) {
      current.bannerKind = bannerKind;
    }
    if (isValidHexColor(bannerColor)) {
      current.bannerColor = bannerColor.trim();
    }
    if (typeof avatarUrl === 'string' && isValidSafeMediaUrl(avatarUrl)) {
      current.avatarUrl = avatarUrl.trim();
    }
    if (avatarAdjust && typeof avatarAdjust === 'object') {
      current.avatarAdjust = clampMediaAdjust(avatarAdjust);
    }
    if (typeof bannerUrl === 'string' && (bannerUrl === '' || isValidSafeMediaUrl(bannerUrl))) {
      current.bannerUrl = bannerUrl.trim();
    }
    if (bannerAdjust && typeof bannerAdjust === 'object') {
      current.bannerAdjust = clampMediaAdjust(bannerAdjust);
    }

    db.users[userIndex] = current;

    // Keep authored publications and comments synchronized with the unique updated profile
    db.publications = db.publications.map((p) =>
      p.authorId === current.id
        ? {
            ...p,
            authorName: current.username,
            authorOccupation: current.occupation,
            authorOccupations: current.occupations,
            authorAvatar: current.avatarUrl,
            authorAvatarAdjust: current.avatarAdjust,
            authorFrame: current.avatarFrame,
            authorFramePrimary: current.frameColorPrimary,
            authorFrameSecondary: current.frameColorSecondary,
            authorCustomFrameRecipe: current.customFrameRecipe,
            authorBannerUrl: current.bannerUrl,
            authorBannerKind: current.bannerKind,
            authorBannerColor: current.bannerColor,
            authorBannerAdjust: current.bannerAdjust,
            authorBio: current.bio,
            authorStatus: current.customStatus,
          }
        : p
    );
    db.comments = db.comments.map((c) =>
      c.authorId === current.id
        ? {
            ...c,
            authorName: current.username,
            authorOccupation: current.occupation,
            authorAvatar: current.avatarUrl,
            authorAvatarAdjust: current.avatarAdjust,
            authorFrame: current.avatarFrame,
            authorFramePrimary: current.frameColorPrimary,
            authorFrameSecondary: current.frameColorSecondary,
          }
        : c
    );
    db.wallComments = db.wallComments.map((w) =>
      w.authorId === current.id
        ? {
            ...w,
            authorName: current.username,
            authorOccupation: current.occupation,
            authorAvatar: current.avatarUrl,
            authorAvatarAdjust: current.avatarAdjust,
            authorFrame: current.avatarFrame,
            authorFramePrimary: current.frameColorPrimary,
            authorFrameSecondary: current.frameColorSecondary,
          }
        : w
    );

    writeDb(db);
    res.json({ user: toPublicUser(current) });
  });

  // Multi-Agent Roulette Generation
  app.post('/api/roulette/generate', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const db = readDb();
      const authedUser = req.auth ? db.users.find((u) => u.id === req.auth?.userId) : undefined;

      const requestedAge = req.body?.ageGroup;
      const requestedOccupation =
        typeof req.body?.occupation === 'string' ? req.body.occupation.trim().slice(0, 120) : '';

      const effectiveAge: AgeGroup = authedUser
        ? authedUser.ageGroup
        : VALID_AGE_GROUPS.has(requestedAge)
          ? requestedAge
          : 'teen';

      const effectiveOccupation = authedUser
        ? authedUser.occupation
        : requestedOccupation || 'Creador explorador';

      const result = await generateMultiAgentRoulette(effectiveAge, effectiveOccupation);
      res.json(result);
    } catch (err) {
      if (err instanceof QuotaOrAuthError) {
        console.warn(`Roulette generation notice (${err.statusCode}): ${err.message}`);
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Error al consultar los sub-agentes.';
      console.error('Roulette generation error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Multi-Subagent Idea & Project Improver
  app.get('/api/improve', (_req, res) => {
    const db = readDb();
    const audits = [...db.improvementAudits]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicAudit);
    res.json({ audits });
  });

  app.post('/api/improve/analyze', (req, res) => {
    improverUpload.single('projectFile')(req, res, async (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || 'No se pudo procesar el archivo.' });
        return;
      }

      try {
        const ideaText = typeof req.body?.ideaText === 'string' ? req.body.ideaText : '';
        const projectTitle = typeof req.body?.projectTitle === 'string' ? req.body.projectTitle : '';
        const promptComment =
          typeof req.body?.promptComment === 'string' ? req.body.promptComment : '';
        const filePayload = req.file
          ? {
              buffer: req.file.buffer,
              originalname: req.file.originalname,
              mimetype: req.file.mimetype,
              size: req.file.size,
            }
          : undefined;

        const audit = await analyzeWithSubagents({
          projectTitle,
          ideaText,
          promptComment,
          file: filePayload,
        });

        let sourceDiskName: string | undefined;
        if (req.file) {
          const ext = path.extname(req.file.originalname || '').toLowerCase();
          const safeExt = IMPROVER_EXTENSIONS.has(ext) ? ext : '';
          const candidateName = `src-${audit.id}-${crypto.randomUUID()}${safeExt}`;
          const targetPath = path.resolve(IMPROVER_FILES_DIR, candidateName);
          if (targetPath.startsWith(IMPROVER_FILES_DIR + path.sep)) {
            fs.writeFileSync(targetPath, req.file.buffer);
            sourceDiskName = candidateName;
          }
        }

        const storedAudit: StoredImprovementAudit = {
          ...audit,
          sourceDiskName,
          hasUploadedFile: Boolean(sourceDiskName),
        };

        const db = readDb();
        db.improvementAudits.unshift(storedAudit);
        if (db.improvementAudits.length > 30) {
          db.improvementAudits = db.improvementAudits.slice(0, 30);
        }
        writeDb(db);

        res.status(201).json({ audit: toPublicAudit(storedAudit) });
      } catch (err) {
        if (err instanceof QuotaOrAuthError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        const message = err instanceof Error ? err.message : 'Error durante el escaneo multiagente.';
        console.error('Improver analyze error:', message);
        res.status(500).json({ error: message });
      }
    });
  });

  // Reformulate / Re-run Improvement with Quick Direction Presets
  app.post('/api/improve/:auditId/reformulate', async (req, res) => {
    try {
      const { auditId } = req.params;
      const rawPreset = req.body?.preset as ReformulatePreset;
      const preset: ReformulatePreset = VALID_PRESETS.has(rawPreset) ? rawPreset : 'sorprendente';
      const customNote =
        typeof req.body?.customNote === 'string' ? req.body.customNote.trim().slice(0, 500) : '';

      const db = readDb();
      const audit = db.improvementAudits.find((a) => a.id === auditId);
      if (!audit) {
        res.status(404).json({ error: 'Análisis no encontrado.' });
        return;
      }

      const nextSnapshot = await reformulateImprovementVersion({
        audit: toPublicAudit(audit),
        preset,
        customNote,
      });

      audit.versions = [...(audit.versions ?? []), nextSnapshot];
      writeDb(db);
      res.json({ audit: toPublicAudit(audit), version: nextSnapshot });
    } catch (err) {
      if (err instanceof QuotaOrAuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'No se pudo reformular la propuesta.';
      console.error('Improver reformulate error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Sub-analyze User Comment / Vague Demand + Live Web Search + Rebuild Single-Block Verified Prompt
  app.post('/api/improve/:auditId/refine-prompt', async (req, res) => {
    try {
      const { auditId } = req.params;
      const userComment =
        typeof req.body?.userComment === 'string' ? req.body.userComment.trim().slice(0, 1200) : '';
      if (!userComment || userComment.length < 3) {
        res.status(400).json({
          error: 'Escribe un comentario o exigencia (aunque sea breve o vaga) para subanalizarla.',
        });
        return;
      }

      const db = readDb();
      const audit = db.improvementAudits.find((a) => a.id === auditId);
      if (!audit) {
        res.status(404).json({ error: 'Análisis no encontrado.' });
        return;
      }

      const refined = await refineMasterPromptWithComment({
        audit: toPublicAudit(audit),
        userComment,
      });

      audit.verifiedMasterPrompt = refined.verifiedMasterPrompt;
      audit.promptVerificationNotes = refined.promptVerificationNotes;
      audit.promptSubAnalysis = refined.promptSubAnalysis;
      writeDb(db);

      res.json({ audit: toPublicAudit(audit) });
    } catch (err) {
      if (err instanceof QuotaOrAuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'No se pudo profundizar el prompt maestro.';
      console.error('Refine prompt error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Iterative Discord-Surpassing Avatar Frame Subagent Designer
  app.post('/api/frames/design', async (req, res) => {
    try {
      const stylePrompt =
        typeof req.body?.stylePrompt === 'string' ? req.body.stylePrompt.trim().slice(0, 260) : '';
      const occupations = Array.isArray(req.body?.occupations)
        ? req.body.occupations.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 6)
        : [];
      const username =
        typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 40) : '';
      const preferredPrimary =
        typeof req.body?.preferredPrimary === 'string' ? req.body.preferredPrimary.trim() : undefined;
      const preferredSecondary =
        typeof req.body?.preferredSecondary === 'string' ? req.body.preferredSecondary.trim() : undefined;

      const design = await designVerifiedFrameWithSubagents({
        stylePrompt: stylePrompt || 'Marco dual moderno superior a Discord',
        occupations,
        username,
        preferredPrimary,
        preferredSecondary,
      });

      res.json(design);
    } catch (err) {
      if (err instanceof QuotaOrAuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'No se pudo diseñar el marco con los subagentes.';
      console.error('Frame subagent design error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Create Custom Non-Destructive Version from Selected Changes
  app.post('/api/improve/:auditId/custom-version', async (req, res) => {
    try {
      const { auditId } = req.params;
      const versionNumber = Number(req.body?.versionNumber);
      const selectedChangeIds = Array.isArray(req.body?.selectedChangeIds)
        ? req.body.selectedChangeIds.map((id: unknown) => String(id))
        : [];
      const customName =
        typeof req.body?.customName === 'string' ? req.body.customName.trim().slice(0, 80) : '';
      const customNote =
        typeof req.body?.customNote === 'string' ? req.body.customNote.trim().slice(0, 500) : '';

      const db = readDb();
      const audit = db.improvementAudits.find((a) => a.id === auditId);
      if (!audit) {
        res.status(404).json({ error: 'Análisis no encontrado.' });
        return;
      }

      const sourceVersion =
        audit.versions?.find((v) => v.versionNumber === versionNumber) ??
        audit.versions?.[audit.versions.length - 1];
      if (!sourceVersion) {
        res.status(400).json({ error: 'No hay una versión mejorada disponible para combinar.' });
        return;
      }

      const customVersion = await synthesizeCustomVersion({
        audit: toPublicAudit(audit),
        sourceVersion,
        selectedChangeIds,
        customName,
        customNote,
      });

      audit.customVersions = [customVersion, ...(audit.customVersions ?? [])].slice(0, 15);
      writeDb(db);
      res.json({ audit: toPublicAudit(audit), customVersion });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo crear la versión personalizada.';
      console.error('Custom version error:', message);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/improve/:auditId/apply-fixes', async (req, res) => {
    try {
      const { auditId } = req.params;
      const db = readDb();
      const audit = db.improvementAudits.find((a) => a.id === auditId);
      if (!audit) {
        res.status(404).json({ error: 'Análisis no encontrado.' });
        return;
      }

      if (!audit.sourceDiskName) {
        res.status(400).json({
          error: 'Esta auditoría no tiene un archivo subido para parchear. Sube un archivo o paquete .zip primero.',
        });
        return;
      }

      const safeSourceName = path.basename(audit.sourceDiskName);
      const resolvedSource = path.resolve(IMPROVER_FILES_DIR, safeSourceName);
      if (!resolvedSource.startsWith(IMPROVER_FILES_DIR + path.sep) || !fs.existsSync(resolvedSource)) {
        res.status(404).json({ error: 'El archivo original ya no está disponible en el servidor.' });
        return;
      }

      const sourceBuffer = fs.readFileSync(resolvedSource);
      const result = await applyCorrectionsToUploadedFile({
        audit: toPublicAudit(audit),
        sourceBuffer,
        originalFileName: audit.fileName || safeSourceName,
        improverFilesDir: IMPROVER_FILES_DIR,
      });

      audit.remediation = result.remediation;
      audit.correctedZipDiskName = result.correctedZipDiskName;
      audit.correctedRawDiskName = result.correctedRawDiskName;
      if (result.fixedFindingIds.length > 0) {
        const fixedSet = new Set(result.fixedFindingIds);
        audit.findings = audit.findings.map((f) =>
          fixedSet.has(f.id) ? { ...f, status: 'resuelto' } : f
        );
      }

      writeDb(db);
      res.json({ audit: toPublicAudit(audit) });
    } catch (err) {
      if (err instanceof QuotaOrAuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'No se pudieron aplicar las correcciones.';
      console.error('Improver apply-fixes error:', message);
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/improve/:auditId/download', (req, res) => {
    const { auditId } = req.params;
    const mode = req.query.mode === 'raw' ? 'raw' : 'zip';
    const db = readDb();
    const audit = db.improvementAudits.find((a) => a.id === auditId);
    if (!audit || !audit.remediation) {
      res.status(404).json({ error: 'Archivo corregido no encontrado.' });
      return;
    }

    const diskFile = mode === 'raw' ? audit.correctedRawDiskName : audit.correctedZipDiskName;
    if (!diskFile) {
      res.status(404).json({ error: 'Formato de descarga no disponible.' });
      return;
    }

    const safeDisk = path.basename(diskFile);
    const resolved = path.resolve(IMPROVER_FILES_DIR, safeDisk);
    if (!resolved.startsWith(IMPROVER_FILES_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'El archivo corregido no existe en disco.' });
      return;
    }

    const downloadName = path
      .basename(
        mode === 'raw'
          ? audit.remediation.rawDownloadFileName || 'corregido.txt'
          : audit.remediation.downloadFileName || 'zaravia-corregido.zip'
      )
      .replace(/["\r\n]/g, '');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    res.sendFile(resolved);
  });

  app.post('/api/improve/:auditId/findings/:findingId/detail', async (req, res) => {
    try {
      const { auditId, findingId } = req.params;
      const db = readDb();
      const audit = db.improvementAudits.find((a) => a.id === auditId);
      if (!audit) {
        res.status(404).json({ error: 'Análisis no encontrado.' });
        return;
      }
      const finding = audit.findings.find((f) => f.id === findingId);
      if (!finding) {
        res.status(404).json({ error: 'Hallazgo no encontrado.' });
        return;
      }

      if (finding.deepDive) {
        res.json({ finding });
        return;
      }

      const deepDive = await generateFindingDeepDive(audit, finding);
      finding.deepDive = deepDive;
      writeDb(db);
      res.json({ finding });
    } catch (err) {
      if (err instanceof QuotaOrAuthError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'No se pudo obtener la explicación detallada del hallazgo.' });
    }
  });

  app.patch('/api/improve/:auditId/findings/:findingId', (req, res) => {
    const { auditId, findingId } = req.params;
    const status = req.body?.status as FindingStatus;
    if (!VALID_FINDING_STATUS.has(status)) {
      res.status(400).json({ error: 'Estado no válido. Usa pendiente, en_curso o resuelto.' });
      return;
    }

    const db = readDb();
    const audit = db.improvementAudits.find((a) => a.id === auditId);
    if (!audit) {
      res.status(404).json({ error: 'Análisis no encontrado.' });
      return;
    }
    const finding = audit.findings.find((f) => f.id === findingId);
    if (!finding) {
      res.status(404).json({ error: 'Hallazgo no encontrado.' });
      return;
    }

    finding.status = status;
    writeDb(db);
    res.json({ finding });
  });

  // Safe Uploaded File Serving
  app.get('/api/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Archivo no encontrado.' });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (['.zip', '.rar', '.7z'].includes(ext)) {
      res.setHeader('Content-Disposition', `attachment; filename="${rawName}"`);
    } else {
      res.setHeader('Content-Disposition', `inline; filename="${rawName}"`);
    }
    res.sendFile(resolved);
  });

  // Publications: List
  app.get('/api/publications', (_req, res) => {
    const db = readDb();
    const commentCounts = new Map<string, number>();
    for (const c of db.comments) {
      commentCounts.set(c.publicationId, (commentCounts.get(c.publicationId) ?? 0) + 1);
    }
    const items = [...db.publications]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => ({
        ...p,
        commentCount: commentCounts.get(p.id) ?? 0,
      }));
    res.json({ publications: items });
  });

  // Publications: Create (always uses the user's authentic Zaravia profile)
  app.post('/api/publications', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('media')(req, res, (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || 'Error al subir el archivo.' });
        return;
      }

      const db = readDb();
      const user = db.users.find((u) => u.id === req.auth?.userId);
      if (!user) {
        res.status(401).json({ error: 'Usuario no válido.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
      const category =
        typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 50) : 'Otro';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1200) : '';
      const ideaSummary =
        typeof req.body?.ideaSummary === 'string' ? req.body.ideaSummary.trim().slice(0, 400) : '';

      let relatedThemes: string[] = ['Cultura'];
      if (typeof req.body?.relatedThemes === 'string' && req.body.relatedThemes.trim()) {
        try {
          const parsedThemes = JSON.parse(req.body.relatedThemes);
          if (Array.isArray(parsedThemes)) {
            relatedThemes = parsedThemes.map((t) => String(t).trim()).filter(Boolean).slice(0, 5);
          }
        } catch {
          relatedThemes = req.body.relatedThemes
            .split(',')
            .map((t: string) => t.trim())
            .filter(Boolean)
            .slice(0, 5);
        }
      }

      if (!title || title.length < 3) {
        res.status(400).json({ error: 'Agrega un título de al menos 3 caracteres.' });
        return;
      }
      if (!description || description.length < 8) {
        res.status(400).json({ error: 'Describe brevemente tu obra o proyecto (mínimo 8 caracteres).' });
        return;
      }

      let mediaUrl = '';
      let mediaKind: MediaKind = 'none';
      let mediaName = '';
      let mediaSize = 0;

      if (req.file) {
        const ext = path.extname(req.file.filename).toLowerCase();
        mediaKind = detectMediaKind(ext);
        mediaUrl = `/api/uploads/${encodeURIComponent(req.file.filename)}`;
        mediaName = path.basename(req.file.originalname || req.file.filename).slice(0, 120);
        mediaSize = req.file.size;
      }

      const publicU = toPublicUser(user);
      const newPub = {
        id: `pub-${crypto.randomUUID()}`,
        authorId: publicU.id,
        authorName: publicU.username,
        authorOccupation: publicU.occupation,
        authorOccupations: publicU.occupations,
        authorAgeGroup: publicU.ageGroup,
        authorAvatar: publicU.avatarUrl,
        authorAvatarAdjust: publicU.avatarAdjust,
        authorFrame: publicU.avatarFrame,
        authorFramePrimary: publicU.frameColorPrimary,
        authorFrameSecondary: publicU.frameColorSecondary,
        authorCustomFrameRecipe: publicU.customFrameRecipe,
        authorBannerUrl: publicU.bannerUrl,
        authorBannerKind: publicU.bannerKind,
        authorBannerColor: publicU.bannerColor,
        authorBannerAdjust: publicU.bannerAdjust,
        authorBio: publicU.bio,
        authorStatus: publicU.customStatus,
        title,
        category,
        relatedThemes: relatedThemes.length > 0 ? relatedThemes : ['Cultura'],
        description,
        ideaSummary,
        mediaUrl,
        mediaKind,
        mediaName,
        mediaSize,
        likes: [],
        ratings: {},
        createdAt: new Date().toISOString(),
      };

      db.publications.unshift(newPub);
      writeDb(db);
      res.status(201).json({ publication: { ...newPub, commentCount: 0 } });
    });
  });

  // Publications: Like toggle
  app.post('/api/publications/:id/like', requireAuth, (req: AuthenticatedRequest, res) => {
    const pubId = req.params.id;
    const userId = req.auth?.userId;
    if (!userId) {
      res.status(401).json({ error: 'No autorizado.' });
      return;
    }
    const db = readDb();
    const pub = db.publications.find((p) => p.id === pubId);
    if (!pub) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }
    const idx = pub.likes.indexOf(userId);
    if (idx >= 0) {
      pub.likes.splice(idx, 1);
    } else {
      pub.likes.push(userId);
    }
    writeDb(db);
    res.json({ likes: pub.likes });
  });

  // Publications: Rate 1 to 10
  app.post('/api/publications/:id/rate', optionalAuth, (req: AuthenticatedRequest, res) => {
    const pubId = req.params.id;
    const score = Number(req.body?.score);
    if (!Number.isInteger(score) || score < 1 || score > 10) {
      res.status(400).json({ error: 'El voto debe ser un número entero del 1 al 10.' });
      return;
    }

    const voterKey = req.auth?.userId || `guest-${String(req.body?.guestId || 'anon').slice(0, 32)}`;
    const db = readDb();
    const pub = db.publications.find((p) => p.id === pubId);
    if (!pub) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }

    pub.ratings = pub.ratings || {};
    pub.ratings[voterKey] = score;
    writeDb(db);
    res.json({ ratings: pub.ratings });
  });

  // Ideas Rating Board (1-10 voting for roulette ideas)
  app.get('/api/ideas/ratings', (_req, res) => {
    const db = readDb();
    const items = [...db.ratedIdeas].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ ideas: items });
  });

  app.post('/api/ideas/rate', optionalAuth, (req: AuthenticatedRequest, res) => {
    const { ideaId, ideaName, situation, elements, mechanic, themes, score, guestId } = req.body ?? {};
    const numScore = Number(score);
    if (!Number.isInteger(numScore) || numScore < 1 || numScore > 10) {
      res.status(400).json({ error: 'La votación debe estar entre 1 y 10.' });
      return;
    }
    if (typeof ideaName !== 'string' || !ideaName.trim()) {
      res.status(400).json({ error: 'Falta el nombre de la idea.' });
      return;
    }

    const voterKey = req.auth?.userId || `guest-${String(guestId || 'anon').slice(0, 32)}`;
    const db = readDb();
    let existing = db.ratedIdeas.find(
      (i) => i.id === ideaId || i.ideaName.toLowerCase() === ideaName.trim().toLowerCase()
    );

    if (!existing) {
      existing = {
        id: typeof ideaId === 'string' && ideaId ? ideaId : `idea-${crypto.randomUUID()}`,
        ideaName: ideaName.trim().slice(0, 80),
        situation: typeof situation === 'string' ? situation.trim().slice(0, 400) : '',
        elements: Array.isArray(elements) ? elements.map((e) => String(e)).slice(0, 4) : [],
        mechanic: typeof mechanic === 'string' ? mechanic.trim().slice(0, 300) : '',
        themes: Array.isArray(themes) ? themes.map((t) => String(t)).slice(0, 4) : ['Cultura'],
        ratings: {},
        createdAt: new Date().toISOString(),
      };
      db.ratedIdeas.unshift(existing);
    }

    existing.ratings[voterKey] = numScore;
    writeDb(db);
    res.json({ idea: existing });
  });

  // Publications: Comments
  app.get('/api/publications/:id/comments', (req, res) => {
    const pubId = req.params.id;
    const db = readDb();
    const items = db.comments
      .filter((c) => c.publicationId === pubId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    res.json({ comments: items });
  });

  app.post('/api/publications/:id/comments', requireAuth, (req: AuthenticatedRequest, res) => {
    const pubId = req.params.id;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 600) : '';
    if (!text || text.length < 2) {
      res.status(400).json({ error: 'Escribe un comentario válido.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.id === req.auth?.userId);
    if (!user) {
      res.status(401).json({ error: 'Usuario no encontrado.' });
      return;
    }
    const pubExists = db.publications.some((p) => p.id === pubId);
    if (!pubExists) {
      res.status(404).json({ error: 'La publicación no existe.' });
      return;
    }

    const publicU = toPublicUser(user);
    const newComment = {
      id: `cmt-${crypto.randomUUID()}`,
      publicationId: pubId,
      authorId: publicU.id,
      authorName: publicU.username,
      authorOccupation: publicU.occupation,
      authorAvatar: publicU.avatarUrl,
      authorAvatarAdjust: publicU.avatarAdjust,
      authorFrame: publicU.avatarFrame,
      authorFramePrimary: publicU.frameColorPrimary,
      authorFrameSecondary: publicU.frameColorSecondary,
      text,
      createdAt: new Date().toISOString(),
    };

    db.comments.push(newComment);
    writeDb(db);
    res.status(201).json({ comment: newComment });
  });

  // General Community Wall Comments
  app.get('/api/wall-comments', (_req, res) => {
    const db = readDb();
    const items = [...db.wallComments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ comments: items });
  });

  app.post('/api/wall-comments', requireAuth, (req: AuthenticatedRequest, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 600) : '';
    const topicTag =
      typeof req.body?.topicTag === 'string' && req.body.topicTag.trim()
        ? req.body.topicTag.trim().slice(0, 40)
        : 'Debate General';

    if (!text || text.length < 2) {
      res.status(400).json({ error: 'Escribe tu comentario antes de enviar.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.id === req.auth?.userId);
    if (!user) {
      res.status(401).json({ error: 'Usuario no encontrado.' });
      return;
    }

    const publicU = toPublicUser(user);
    const item = {
      id: `wall-${crypto.randomUUID()}`,
      authorId: publicU.id,
      authorName: publicU.username,
      authorOccupation: publicU.occupation,
      authorAvatar: publicU.avatarUrl,
      authorAvatarAdjust: publicU.avatarAdjust,
      authorFrame: publicU.avatarFrame,
      authorFramePrimary: publicU.frameColorPrimary,
      authorFrameSecondary: publicU.frameColorSecondary,
      topicTag,
      text,
      createdAt: new Date().toISOString(),
    };

    db.wallComments.unshift(item);
    writeDb(db);
    res.status(201).json({ comment: item });
  });

  // Vite Dev Middleware or Static Production Serve
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zaravia server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
