import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJsonBody, sendJson, SESSION_COOKIE, signToken, verifyCredentials } from '../_auth.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, error: 'Method not allowed' });
  }
  try {
    const body = await readJsonBody(req);
    const username = typeof body?.username === 'string' ? body.username : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const remember = Boolean(body?.remember);

    if (!verifyCredentials(username, password)) {
      return sendJson(res, 401, { success: false, error: 'Usuario o contraseña incorrectos.' });
    }

    const cleanUser = username.trim().toLowerCase();
    const token = signToken(cleanUser, remember);
    const maxAgeSec = remember ? 7 * 24 * 60 * 60 : 12 * 60 * 60;
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    const cookieParts = [
      `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSec}`,
    ];
    if (isProd) cookieParts.push('Secure');

    res.setHeader('Set-Cookie', cookieParts.join('; '));
    return sendJson(res, 200, { success: true, user: { username: cleanUser } });
  } catch {
    return sendJson(res, 400, { success: false, error: 'Solicitud inválida.' });
  }
}
