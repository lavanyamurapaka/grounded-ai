import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import type { AuthUser } from '../src/types/compliance.ts';

export const SESSION_COOKIE_NAME = 'vt_session';
const BCRYPT_COST = 12;
const SHORT_SESSION_MS = 24 * 60 * 60 * 1000; // 24 hours
const REMEMBER_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_TOKEN_MS = 30 * 60 * 1000; // 30 minutes

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionId?: string;
}

// ---------- Validation ----------

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character.';
  return null;
}

// ---------- Hashing & Tokens ----------

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

// ---------- Cookies ----------

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function setSessionCookie(res: Response, rawToken: string, rememberMe: boolean): void {
  const maxAgeSec = Math.floor((rememberMe ? REMEMBER_SESSION_MS : SHORT_SESSION_MS) / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Secure',
    'Partitioned',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${maxAgeSec}`);
  } else {
    parts.push(`Max-Age=${maxAgeSec}`);
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
  );
}

// ---------- Sessions ----------

export function createSession(userId: string, rememberMe: boolean): {
  rawToken: string;
  sessionId: string;
  expiresAt: string;
} {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const expiresAt = new Date(now + (rememberMe ? REMEMBER_SESSION_MS : SHORT_SESSION_MS)).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, remember_me, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(sessionId, userId, tokenHash, rememberMe ? 1 : 0, expiresAt, new Date(now).toISOString());

  return { rawToken, sessionId, expiresAt };
}

export function revokeSessionById(sessionId: string): void {
  db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);
}

export function revokeSessionsForRequest(req: Request): void {
  const tokenHashes = new Set<string>();
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) tokenHashes.add(hashToken(bearer));
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    tokenHashes.add(hashToken(cookies[SESSION_COOKIE_NAME]));
  }
  for (const hash of tokenHashes) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hash);
  }
}

export function revokeOtherUserSessions(userId: string, keepSessionId?: string): void {
  if (keepSessionId) {
    db.prepare(`DELETE FROM sessions WHERE user_id = ? AND id != ?`).run(userId, keepSessionId);
  } else {
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
  }
}

export function purgeExpiredSessions(): void {
  db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).run(new Date().toISOString());
}

function getTokenFromRequest(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function passesCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function resolveSession(req: Request): { user: AuthUser; sessionId: string } | null {
  const { token, viaCookie } = getTokenFromRequest(req);
  if (!token) return null;

  if (viaCookie && !passesCsrfCheck(req)) {
    return null;
  }

  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT s.id as session_id, s.expires_at, u.id, u.full_name, u.email, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as
    | {
        session_id: string;
        expires_at: string;
        id: string;
        full_name: string;
        email: string;
        created_at: string;
      }
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    revokeSessionById(row.session_id);
    return null;
  }

  return {
    sessionId: row.session_id,
    user: {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      createdAt: row.created_at,
    },
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = getTokenFromRequest(req);
  if (token && viaCookie && !passesCsrfCheck(req)) {
    res.status(403).json({ error: 'Cross-origin request blocked.' });
    return;
  }

  const resolved = resolveSession(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please log in to continue.' });
    return;
  }
  req.user = resolved.user;
  req.sessionId = resolved.sessionId;
  next();
}

// ---------- Rate Limiting (Brute-force protection) ----------

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

export function checkRateLimit(key: string, maxAttempts: number, windowMs: number): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  // Periodic pruning
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function isRateLimited(key: string, maxAttempts: number): {
  limited: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    return { limited: false, retryAfterSec: 0 };
  }
  if (existing.count >= maxAttempts) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

export function recordRateLimitFailure(key: string, windowMs: number): void {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  existing.count += 1;
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

// ---------- Password Reset & Email Delivery ----------

export function isEmailServiceConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export function createPasswordResetToken(userId: string): string {
  // Invalidate prior unused tokens for this user
  db.prepare(`DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL`).run(userId);
  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_MS).toISOString();

  db.prepare(`
    INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `).run(crypto.randomUUID(), userId, tokenHash, expiresAt, new Date().toISOString());

  return rawToken;
}

export async function sendPasswordResetEmail(toEmail: string, fullName: string, resetUrl: string): Promise<void> {
  if (!isEmailServiceConfigured()) {
    throw new Error('EMAIL_NOT_CONFIGURED');
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASS!.trim(),
    },
  });

  const from = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER!.trim();
  await transporter.sendMail({
    from,
    to: toEmail,
    subject: 'Reset your VeriTrace AI password',
    text: `Hello ${fullName},\n\nWe received a request to reset your VeriTrace AI password.\nUse the single-use link below (expires in 30 minutes):\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6;">
        <h2 style="margin-bottom: 8px;">Reset your VeriTrace AI password</h2>
        <p>Hello ${fullName.replace(/[<>]/g, '')},</p>
        <p>We received a request to reset your password. This link is single-use and expires in 30 minutes.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background:#2563eb;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
            Reset Password
          </a>
        </p>
        <p style="font-size:12px;color:#64748b;">If you did not request this change, you can safely ignore this email.</p>
      </div>
    `,
  });
}

export function consumePasswordResetToken(rawToken: string): { userId: string } | null {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT id, user_id, expires_at, used_at
       FROM password_reset_tokens
       WHERE token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: string; used_at: string | null }
    | undefined;

  if (!row || row.used_at) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;

  db.prepare(`UPDATE password_reset_tokens SET used_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    row.id
  );
  return { userId: row.user_id };
}
