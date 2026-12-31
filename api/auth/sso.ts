import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJsonBody, safeEqual, sendJson, SESSION_COOKIE, signToken } from '../_auth.js';

const SSO_SECRET = process.env.SSO_SECRET || 'remax-ecosystem-sso-secret-2026';

function verifySsoToken(token: string | undefined): { u: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SSO_SECRET)
    .update(payload)
    .digest('base64url');
  try {
    if (!safeEqual(sig, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded?.u || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return { u: String(decoded.u).trim().toLowerCase() };
  } catch {
    return null;
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, error: 'Method not allowed' });
  }
  try {
    const body = await readJsonBody(req);
    const token = typeof body?.token === 'string' ? body.token : '';
    const verified = verifySsoToken(token);
    if (!verified) {
      return sendJson(res, 401, { success: false, error: 'Token SSO inválido o expirado.' });
    }

    const sessionToken = signToken(verified.u, true);
    const maxAgeSec = 7 * 24 * 60 * 60;
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    const cookieParts = [
      `${SESSION_COOKIE}=${encodeURIComponent(sessionToken)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSec}`,
    ];
    if (isProd) cookieParts.push('Secure');

    res.setHeader('Set-Cookie', cookieParts.join('; '));
    return sendJson(res, 200, { success: true, user: { username: verified.u } });
  } catch {
    return sendJson(res, 400, { success: false, error: 'Solicitud inválida.' });
  }
}
