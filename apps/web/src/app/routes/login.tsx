import { useNavigate } from '@tanstack/react-router';
import { LoginForm, type AuthSearchParams } from '@/features/auth';

export interface LoginRouteViewProps {
  search: AuthSearchParams;
}

function getSafeRedirect(target: string | undefined): string {
  if (!target || !target.startsWith('/') || target.startsWith('//')) {
    return '/';
  }
  return target;
}

export function LoginRouteView({ search }: LoginRouteViewProps) {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <LoginForm
        onSuccess={() => {
          const target = getSafeRedirect(search.redirect);
          void navigate({ to: target, replace: true });
        }}
      />
    </div>
  );
}
