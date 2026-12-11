import { Link } from '@tanstack/react-router';
import { Button, Input, Skeleton } from '@/components/ui';
import { useLoginForm } from '../hooks';

export interface LoginFormProps {
  onSuccess: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const {
    configQuery,
    email,
    setEmail,
    password,
    setPassword,
    errors,
    isSubmitting,
    submit,
  } = useLoginForm(onSuccess);

  const config = configQuery.data;
  const isInitialOwnerSetup =
    config?.appMode === 'self-hosted' && config.hasOwner === false;
  const showRegisterLink = Boolean(config?.registrationOpen || isInitialOwnerSetup);

  return (
    <div className="w-full max-w-[380px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
      <div className="mb-6 flex flex-col gap-1">
        <span className="text-[13px] font-medium text-[var(--text-muted)]">
          PostPost
        </span>
        <h1 className="text-[20px] font-semibold leading-[28px] tracking-[-0.02em] text-[var(--text-primary)]">
          Sign in
        </h1>
        <p className="text-[13px] leading-[18px] text-[var(--text-secondary)]">
          Sign in to compose, schedule, and manage your posts.
        </p>
      </div>

      {configQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors['email']}
            required
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors['password']}
            required
          />

          {errors['form'] ? (
            <p className="rounded-[8px] bg-[var(--status-failed-soft)] px-3 py-2 text-[13px] text-[var(--status-failed)]">
              {errors['form']}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
      )}

      {showRegisterLink ? (
        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-center text-[13px] text-[var(--text-secondary)]">
          {isInitialOwnerSetup ? (
            <>
              First time here?{' '}
              <Link
                to="/register"
                className="font-medium text-[var(--text-primary)] underline underline-offset-4 hover:text-[var(--accent-signal)]"
              >
                Create owner account
              </Link>
            </>
          ) : (
            <>
              New to PostPost?{' '}
              <Link
                to="/register"
                className="font-medium text-[var(--text-primary)] underline underline-offset-4 hover:text-[var(--accent-signal)]"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
