import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { getEnv } from '@/config/env.config';
import {
  accountIdParamSchema,
  xCallbackQuerySchema,
} from '@/features/social-accounts/schemas/index';
import { socialAccountsService } from '@/features/social-accounts/services/index';
import { sendSuccess } from '@/lib/response';
import {
  getAuthUser,
  requireAuth,
  requireSessionOnly,
} from '@/middlewares/auth.middleware';
import { userMutateRateLimit } from '@/middlewares/rateLimit.middleware';
import { validateParams, validateQuery } from '@/middlewares/validate.middleware';
import type { AppEnv } from '@/types/context';

const OAUTH_COOKIE_NAME = 'pp_oauth';
const OAUTH_COOKIE_PATH = '/api/v1/social-accounts/x/callback';

export const socialAccountsRoutes = new Hono<AppEnv>();

socialAccountsRoutes.get('/', requireAuth, async (c) => {
  const user = getAuthUser(c);
  const items = await socialAccountsService.listAccounts(user.id);
  return sendSuccess(c, { items });
});

socialAccountsRoutes.post('/x/connect', requireSessionOnly, userMutateRateLimit, async (c) => {
  const user = getAuthUser(c);
  const { authorizeUrl, encryptedOauthCookie } = socialAccountsService.startXConnect(user.id);

  setCookie(c, OAUTH_COOKIE_NAME, encryptedOauthCookie, {
    httpOnly: true,
    sameSite: 'Lax',
    path: OAUTH_COOKIE_PATH,
    maxAge: 600,
    secure: getEnv().WEB_ORIGIN.startsWith('https://'),
  });

  return sendSuccess(c, { authorizeUrl });
});

socialAccountsRoutes.get(
  '/x/callback',
  async (c, next) => {
    deleteCookie(c, OAUTH_COOKIE_NAME, { path: OAUTH_COOKIE_PATH });
    c.header('Cache-Control', 'no-store');
    await next();
  },
  requireSessionOnly,
  validateQuery(xCallbackQuerySchema),
  async (c) => {
    const user = getAuthUser(c);
    const query = c.req.valid('query');
    const encryptedCookie = getCookie(c, OAUTH_COOKIE_NAME);
    const result = await socialAccountsService.handleXCallback(user.id, encryptedCookie, query);
    return c.redirect(result.redirectUrl);
  },
);

socialAccountsRoutes.delete(
  '/:id',
  requireSessionOnly,
  userMutateRateLimit,
  validateParams(accountIdParamSchema),
  async (c) => {
    const user = getAuthUser(c);
    const { id } = c.req.valid('param');
    await socialAccountsService.disconnectAccount(user.id, id);
    return sendSuccess(c, { disconnected: true });
  },
);
