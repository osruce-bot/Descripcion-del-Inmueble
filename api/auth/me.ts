import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseCookies, sendJson, SESSION_COOKIE, verifyToken } from '../_auth.js';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { authenticated: false });
  }
  const cookies = parseCookies(req);
  const user = verifyToken(cookies[SESSION_COOKIE]);
  if (!user) {
    return sendJson(res, 401, { authenticated: false });
  }
  return sendJson(res, 200, { authenticated: true, user: { username: user.u } });
}
