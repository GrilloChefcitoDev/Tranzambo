import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { readDb, writeDb } from './db.ts';

const SECRET_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days for in-memory Bearer token
const PERSISTENT_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const SHORT_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const SESSION_COOKIE_NAME = 'zaravia_session';

export interface AuthPayload {
  userId: string;
  email: string;
  exp: number;
  viaCookie?: boolean;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signToken(userId: string, email: string): string {
  const payload: AuthPayload = {
    userId,
    email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SECRET_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyHmacToken(token: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SECRET_KEY)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function verifyPersistedSessionToken(rawToken: string): AuthPayload | null {
  if (!rawToken || rawToken.length < 32) return null;
  const tokenHash = hashSessionToken(rawToken);
  const db = readDb();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  const expMs = Date.parse(session.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return {
    userId: user.id,
    email: user.email,
    exp: expMs,
  };
}

export function verifyToken(token: string): AuthPayload | null {
  return verifyHmacToken(token) ?? verifyPersistedSessionToken(token);
}

export function createPersistentSession(
  userId: string,
  rememberMe = true
): { rawToken: string; maxAgeSeconds: number; rememberMe: boolean } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const ttlMs = rememberMe ? PERSISTENT_SESSION_TTL_MS : SHORT_SESSION_TTL_MS;
  const now = Date.now();
  const expiresAt = new Date(now + ttlMs).toISOString();

  const db = readDb();
  const activeUserSessions = db.sessions
    .filter((s) => s.userId === userId && Date.parse(s.expiresAt) > now)
    .slice(-11);
  const otherSessions = db.sessions.filter(
    (s) => s.userId !== userId && Date.parse(s.expiresAt) > now
  );

  db.sessions = [
    ...otherSessions,
    ...activeUserSessions,
    {
      id: `ses-${crypto.randomUUID()}`,
      tokenHash,
      userId,
      rememberMe,
      createdAt: new Date(now).toISOString(),
      expiresAt,
    },
  ];
  writeDb(db);

  return {
    rawToken,
    maxAgeSeconds: Math.floor(ttlMs / 1000),
    rememberMe,
  };
}

export function setSessionCookie(
  res: Response,
  rawToken: string,
  maxAgeSeconds: number,
  rememberMe: boolean
): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

export function parseSessionCookie(req: Request): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  const pairs = header.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === SESSION_COOKIE_NAME) {
      try {
        return decodeURIComponent(pair.slice(eqIdx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function revokeSessionFromRequest(req: Request): void {
  const rawToken = parseSessionCookie(req) ?? extractBearerToken(req);
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  const db = readDb();
  const next = db.sessions.filter((s) => s.tokenHash !== tokenHash);
  if (next.length !== db.sessions.length) {
    db.sessions = next;
    writeDb(db);
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice('Bearer '.length).trim();
}

export function hasSafeOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with']) {
    return true;
  }
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!expectedHost) return false;

  const origin = req.headers.origin;
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  const referer = req.headers.referer;
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

function isMutationMethod(method: string): boolean {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
}

function resolveRequestAuth(req: Request): {
  payload: AuthPayload | null;
  csrfBlocked: boolean;
} {
  const bearer = extractBearerToken(req);
  if (bearer) {
    return { payload: verifyToken(bearer), csrfBlocked: false };
  }
  const cookieToken = parseSessionCookie(req);
  if (cookieToken) {
    const payload = verifyPersistedSessionToken(cookieToken);
    if (!payload) return { payload: null, csrfBlocked: false };
    if (isMutationMethod(req.method) && !hasSafeOriginOrCustomHeader(req)) {
      return { payload: null, csrfBlocked: true };
    }
    return { payload: { ...payload, viaCookie: true }, csrfBlocked: false };
  }
  return { payload: null, csrfBlocked: false };
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const { payload } = resolveRequestAuth(req);
  if (payload) {
    req.auth = payload;
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { payload, csrfBlocked } = resolveRequestAuth(req);
  if (csrfBlocked) {
    res.status(403).json({ error: 'Solicitud bloqueada por verificación de origen.' });
    return;
  }
  if (!payload) {
    res.status(401).json({ error: 'Se requiere iniciar sesión para continuar.' });
    return;
  }
  req.auth = payload;
  next();
}
