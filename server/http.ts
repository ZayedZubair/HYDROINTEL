import type { IncomingMessage, ServerResponse } from 'http';
import type { UserProfile } from '../src/types.ts';
import { getUserBySessionTokenAsync } from './repository.ts';

export const SESSION_COOKIE_NAME = 'fw_session';

export interface ApiRequest extends IncomingMessage {
  query?: Record<string, unknown>;
  body?: unknown;
  url?: string;
  method?: string;
  headers: IncomingMessage['headers'];
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => ApiResponse;
  send?: (data: unknown) => ApiResponse;
}

export function applySecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
}

export function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  applySecurityHeaders(res);
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json?.(payload);
    return;
  }
  if (!res.headersSent) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
  }
  res.end(JSON.stringify(payload));
}

export function getHeaderString(
  headers: IncomingMessage['headers'],
  name: string
): string | undefined {
  const val = headers[name.toLowerCase()];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return undefined;
}

export function getClientIp(req: ApiRequest): string {
  const forwarded = getHeaderString(req.headers, 'x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = getHeaderString(req.headers, 'x-real-ip');
  if (realIp) return realIp.trim();
  return req.socket?.remoteAddress || 'unknown';
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function getSessionTokenFromRequest(req: ApiRequest): {
  token: string | null;
  viaCookie: boolean;
} {
  const authHeader = getHeaderString(req.headers, 'authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(getHeaderString(req.headers, 'cookie'));
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function isHttpsRequest(req: ApiRequest): boolean {
  const proto = getHeaderString(req.headers, 'x-forwarded-proto');
  if (proto && proto.split(',')[0].trim() === 'https') return true;
  if (process.env.VERCEL === '1') return true;
  const host = getHeaderString(req.headers, 'host') || '';
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) return true;
  return false;
}

export function setSessionCookie(req: ApiRequest, res: ServerResponse, token: string): void {
  const maxAge = 7 * 24 * 60 * 60;
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
    );
  }
}

export function clearSessionCookie(req: ApiRequest, res: ServerResponse): void {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    );
  }
}

export function verifyCsrfForCookieMutation(req: ApiRequest, res: ApiResponse): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const { viaCookie } = getSessionTokenFromRequest(req);
  if (!viaCookie) return true;
  if (getHeaderString(req.headers, 'x-requested-with') === 'HYDROINTEL') return true;

  const origin = getHeaderString(req.headers, 'origin');
  const host =
    getHeaderString(req.headers, 'x-forwarded-host') || getHeaderString(req.headers, 'host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) return true;
    } catch {
      // reject below
    }
  }
  sendJson(res, 403, { error: 'Invalid request origin.' });
  return false;
}

export function getQueryParam(req: ApiRequest, key: string): string | undefined {
  if (req.query && req.query[key] !== undefined) {
    const val = req.query[key];
    if (typeof val === 'string') return val;
    if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
    return undefined;
  }
  if (!req.url) return undefined;
  try {
    const u = new URL(req.url, 'http://localhost');
    return u.searchParams.get(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function readJsonBody(req: ApiRequest, maxBytes = 2 * 1024 * 1024): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return null;
      }
    }
    return req.body;
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf-8');
      total += buf.length;
      if (total > maxBytes) {
        req.destroy();
        resolve(null);
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf-8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

export async function getOptionalAuthUser(req: ApiRequest): Promise<{
  user: UserProfile | null;
  token: string | null;
}> {
  const { token } = getSessionTokenFromRequest(req);
  if (!token) return { user: null, token: null };
  const user = await getUserBySessionTokenAsync(token);
  return { user, token };
}

export async function requireAuthUser(
  req: ApiRequest,
  res: ApiResponse
): Promise<{ user: UserProfile; token: string } | null> {
  if (!verifyCsrfForCookieMutation(req, res)) return null;
  const { token } = getSessionTokenFromRequest(req);
  if (!token) {
    sendJson(res, 401, { error: 'Please sign in to access saved account data.' });
    return null;
  }
  const user = await getUserBySessionTokenAsync(token);
  if (!user) {
    sendJson(res, 401, { error: 'Session expired. Please sign in again.' });
    return null;
  }
  return { user, token };
}
