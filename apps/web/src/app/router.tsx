import type { QueryClient } from '@tanstack/react-query';
import {
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  useNavigate,
} from '@tanstack/react-router';
import { AppShell } from '@/components/layout';
import { accountsSearchSchema } from '@/features/accounts';
import { authMeQueryOptions, authSearchSchema } from '@/features/auth';
import { composerSearchSchema } from '@/features/composer';
import { queueSearchSchema } from '@/features/queue';
import { queryClient } from '@/lib/queryClient';
import { AccountsRouteView } from './routes/accounts';
import { IndexRouteView } from './routes/index';
import { LoginRouteView } from './routes/login';
import { McpRouteView } from './routes/mcp';
import { NotFoundRouteView } from './routes/notFound';
import { QueueRouteView } from './routes/queue';
import { RegisterRouteView } from './routes/register';

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: () => <Outlet />,
  notFoundComponent: NotFoundRouteView,
});

const authenticatedLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authenticated',
  beforeLoad: async ({ context, location }) => {
    const user = await context.queryClient.ensureQueryData(authMeQueryOptions());
    if (!user) {
      throw redirect({
        to: '/login',
        search: { redirect: location.href },
      });
    }
    return { user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  return (
    <AppShell onLoggedOut={() => void navigate({ to: '/login', replace: true })}>
      <Outlet />
    </AppShell>
  );
}

const indexRoute = createRoute({
  getParentRoute: () => authenticatedLayoutRoute,
  path: '/',
  validateSearch: composerSearchSchema,
  component: function IndexPage() {
    const search = indexRoute.useSearch();
    return <IndexRouteView search={search} />;
  },
});

const queueRoute = createRoute({
  getParentRoute: () => authenticatedLayoutRoute,
  path: '/queue',
  validateSearch: queueSearchSchema,
  component: function QueuePage() {
    const search = queueRoute.useSearch();
    return <QueueRouteView search={search} />;
  },
});

const accountsRoute = createRoute({
  getParentRoute: () => authenticatedLayoutRoute,
  path: '/accounts',
  validateSearch: accountsSearchSchema,
  component: function AccountsPage() {
    const search = accountsRoute.useSearch();
    return <AccountsRouteView search={search} />;
  },
});

const mcpRoute = createRoute({
  getParentRoute: () => authenticatedLayoutRoute,
  path: '/mcp',
  component: McpRouteView,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: authSearchSchema,
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(authMeQueryOptions());
    if (user) {
      throw redirect({ to: '/' });
    }
  },
  component: function LoginPage() {
    const search = loginRoute.useSearch();
    return <LoginRouteView search={search} />;
  },
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(authMeQueryOptions());
    if (user) {
      throw redirect({ to: '/' });
    }
  },
  component: RegisterRouteView,
});

const routeTree = rootRoute.addChildren([
  authenticatedLayoutRoute.addChildren([
    indexRoute,
    queueRoute,
    accountsRoute,
    mcpRoute,
  ]),
  loginRoute,
  registerRoute,
]);

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
