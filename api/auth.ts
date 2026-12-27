import {
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from '../server/schemas.ts';
import {
  createResetCodeAsync,
  getPersistenceStatus,
  loginUserAsync,
  registerUserAsync,
  resetPasswordWithCodeAsync,
  revokeSessionTokenAsync,
  updateUserProfileAsync,
} from '../server/repository.ts';
import { checkRateLimit } from '../server/rateLimit.ts';
import {
  clearSessionCookie,
  getClientIp,
  getOptionalAuthUser,
  getQueryParam,
  getSessionTokenFromRequest,
  readJsonBody,
  requireAuthUser,
  sendJson,
  setSessionCookie,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';

function resolveAction(req: ApiRequest): string {
  const qp = getQueryParam(req, 'action');
  if (qp) return qp.toLowerCase();
  const rawPath = (req.url || '').split('?')[0];
  const match = rawPath.match(/\/api\/auth\/([a-z-]+)/i);
  return match ? match[1].toLowerCase() : '';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const method = (req.method || 'GET').toUpperCase();
  const action = resolveAction(req);
  const persistence = getPersistenceStatus();
  const demoMode = !persistence.isPersistent;
  const ip = getClientIp(req);

  try {
    if (action === 'register') {
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const rl = checkRateLimit(`auth:register:${ip}`, 10, 10 * 60 * 1000);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { error: 'Too many registration attempts. Please try again later.' });
        return;
      }
      const body = await readJsonBody(req);
      const parsed = registerSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, {
          error: parsed.error.issues[0]?.message || 'Invalid registration details.',
        });
        return;
      }
      const result = await registerUserAsync(parsed.data);
      if ('error' in result) {
        sendJson(res, 409, { error: result.error });
        return;
      }
      setSessionCookie(req, res, result.token);
      sendJson(res, 201, {
        user: result.user,
        token: result.token,
        demoMode,
        persistenceMode: persistence.mode,
      });
      return;
    }

    if (action === 'login') {
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const rl = checkRateLimit(`auth:login:${ip}`, 15, 10 * 60 * 1000);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { error: 'Too many login attempts. Please wait before retrying.' });
        return;
      }
      const body = await readJsonBody(req);
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, {
          error: parsed.error.issues[0]?.message || 'Invalid login credentials.',
        });
        return;
      }
      const result = await loginUserAsync(parsed.data.email, parsed.data.password);
      if ('error' in result) {
        sendJson(res, 401, { error: result.error });
        return;
      }
      setSessionCookie(req, res, result.token);
      sendJson(res, 200, {
        user: result.user,
        token: result.token,
        demoMode,
        persistenceMode: persistence.mode,
      });
      return;
    }

    if (action === 'logout') {
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const { token } = getSessionTokenFromRequest(req);
      await revokeSessionTokenAsync(token);
      clearSessionCookie(req, res);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (action === 'me') {
      if (method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const { user } = await getOptionalAuthUser(req);
      sendJson(res, 200, {
        user: user ?? null,
        demoMode,
        persistenceMode: persistence.mode,
        persistenceLabel: persistence.label,
      });
      return;
    }

    if (action === 'profile') {
      if (method !== 'PATCH') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const auth = await requireAuthUser(req, res);
      if (!auth) return;
      const body = await readJsonBody(req);
      const parsed = profileUpdateSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, {
          error: parsed.error.issues[0]?.message || 'Invalid profile update.',
        });
        return;
      }
      const updated = await updateUserProfileAsync(auth.user.id, parsed.data);
      if (!updated) {
        sendJson(res, 404, { error: 'Account not found.' });
        return;
      }
      sendJson(res, 200, { user: updated });
      return;
    }

    if (action === 'forgot-password') {
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const rl = checkRateLimit(`auth:forgot:${ip}`, 5, 15 * 60 * 1000);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { error: 'Too many reset requests. Please try again later.' });
        return;
      }
      const body = await readJsonBody(req);
      const parsed = forgotPasswordSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid email.' });
        return;
      }
      const created = await createResetCodeAsync(parsed.data.email);
      if (!demoMode) {
        // In persistent production mode, never return reset codes in the HTTP response body.
        sendJson(res, 200, {
          message:
            'If an account exists for that email, a reset request was recorded. Outbound email delivery requires configuring an email provider (e.g., Resend/SMTP).',
          demoMode: false,
        });
        return;
      }
      if (!created) {
        sendJson(res, 200, {
          message: 'If an account exists for that email in Demo Mode, a reset code was issued.',
          demoMode: true,
        });
        return;
      }
      sendJson(res, 200, {
        message:
          'Demo Mode: No email server is configured. Use the temporary verification code shown below within 15 minutes.',
        demoVerificationCode: created.code,
        demoMode: true,
      });
      return;
    }

    if (action === 'reset-password') {
      if (method !== 'POST') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const rl = checkRateLimit(`auth:reset:${ip}`, 10, 15 * 60 * 1000);
      if (!rl.allowed) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        sendJson(res, 429, { error: 'Too many reset attempts. Please try again later.' });
        return;
      }
      const body = await readJsonBody(req);
      const parsed = resetPasswordSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, {
          error: parsed.error.issues[0]?.message || 'Invalid reset request.',
        });
        return;
      }
      const result = await resetPasswordWithCodeAsync(
        parsed.data.email,
        parsed.data.code,
        parsed.data.newPassword
      );
      if ('error' in result) {
        sendJson(res, 400, { error: result.error });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        message: 'Password updated. You can now sign in with your new password.',
      });
      return;
    }

    sendJson(res, 404, { error: 'Unknown auth endpoint.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Authentication service error.';
    sendJson(res, 500, { error: msg });
  }
}
