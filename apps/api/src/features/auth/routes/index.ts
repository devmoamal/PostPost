import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { getEnv } from '@/config/env.config';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from '@/features/auth/schemas/index';
import { authService } from '@/features/auth/services/index';
import { sendSuccess } from '@/lib/response';
import {
  getAuthUser,
  requireAuth,
  requireSessionOnly,
  SESSION_COOKIE_NAME,
} from '@/middlewares/auth.middleware';
import { assertCsrfForSession } from '@/middlewares/csrf.middleware';
import { authRateLimit, userMutateRateLimit } from '@/middlewares/rateLimit.middleware';
import { validateBody } from '@/middlewares/validate.middleware';
import type { AppEnv } from '@/types/context';

function setSessionCookie(
  c: Parameters<typeof setCookie>[0],
  token: string,
  expiresAt: Date,
): void {
  const isSecure = getEnv().WEB_ORIGIN.startsWith('https://');
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: isSecure,
    expires: expiresAt,
  });
}

export const authRoutes = new Hono<AppEnv>();

authRoutes.get('/config', async (c) => {
  const config = await authService.getConfig();
  return sendSuccess(c, config);
});

authRoutes.post('/register', authRateLimit, validateBody(registerSchema), async (c) => {
  const body = c.req.valid('json');
  const result = await authService.register(body);
  setSessionCookie(c, result.sessionToken, result.expiresAt);
  return sendSuccess(c, { user: result.user }, 201);
});

authRoutes.post('/login', authRateLimit, validateBody(loginSchema), async (c) => {
  const body = c.req.valid('json');
  const result = await authService.login(body);
  setSessionCookie(c, result.sessionToken, result.expiresAt);
  return sendSuccess(c, { user: result.user });
});

authRoutes.post('/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (token) {
    assertCsrfForSession(c);
    await authService.logout(token);
  }
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
  return sendSuccess(c, { loggedOut: true });
});

authRoutes.post(
  '/change-password',
  requireSessionOnly,
  userMutateRateLimit,
  validateBody(changePasswordSchema),
  async (c) => {
    const user = getAuthUser(c);
    const body = c.req.valid('json');
    const currentSessionToken = getCookie(c, SESSION_COOKIE_NAME);
    await authService.changePassword(user.id, currentSessionToken, body);
    return sendSuccess(c, { changed: true });
  },
);

authRoutes.get('/me', requireAuth, async (c) => {
  const authUser = getAuthUser(c);
  const user = await authService.getMe(authUser.id);
  return sendSuccess(c, { user });
});
