import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const AUTH_USER = (process.env.AUTH_USER || 'orusso').trim().toLowerCase();
const AUTH_PASS = process.env.AUTH_PASS || '';
const AUTH_PASS_HASH =
  process.env.AUTH_PASS_HASH ||
  '195d80d860e5ab5123d46185f5170acb21fd8dabd8a0e3e8a177d4567a42b246';
const AUTH_SECRET = process.env.AUTH_SECRET || 'remax-suite-secret-2026';
export const SESSION_COOKIE = 'remax_suite_session';

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCredentials(username: string, password: string): boolean {
  const cleanUser = username.trim().toLowerCase();
  const isAllowedUser =
    safeEqual(cleanUser, AUTH_USER) || safeEqual(cleanUser, 'osruce@gmail.com');
  if (!isAllowedUser) return false;
  if (AUTH_PASS) {
    return safeEqual(password, AUTH_PASS);
  }
  const digest = crypto
    .createHash('sha256')
    .update(`${AUTH_USER}:${password}`)
    .digest('hex');
  return safeEqual(digest, AUTH_PASS_HASH);
}

export function signToken(username: string, remember = false): string {
  const ttlMs = remember ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + ttlMs })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string | undefined): { u: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  try {
    if (!safeEqual(sig, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded?.u || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return { u: decoded.u };
  } catch {
    return null;
  }
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      out[key] = val;
    }
  }
  return out;
}

export function requireAuth(req: IncomingMessage): { u: string } | null {
  const cookies = parseCookies(req);
  return verifyToken(cookies[SESSION_COOKIE]);
}

export async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const reqAny = req as IncomingMessage & { body?: unknown };
  if (reqAny.body && typeof reqAny.body === 'object') {
    return reqAny.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
