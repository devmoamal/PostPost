import { Link, Navigate } from '@tanstack/react-router';
import { Button, Input, Skeleton } from '@/components/ui';
import { useRegisterForm } from '../hooks';

export interface RegisterFormProps {
  onSuccess: () => void;
}

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  const {
    configQuery,
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    setupToken,
    setSetupToken,
    errors,
    isSubmitting,
    submit,
  } = useRegisterForm(onSuccess);

  const config = configQuery.data;
  const isInitialOwnerSetup =
    config?.appMode === 'self-hosted' && config.hasOwner === false;
  const registrationClosed =
    config !== undefined && !config.registrationOpen && !isInitialOwnerSetup;

  if (registrationClosed) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="w-full max-w-[380px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
      <div className="mb-6 flex flex-col gap-1">
        <span className="text-[13px] font-medium text-[var(--text-muted)]">
          PostPost
        </span>
        <h1 className="text-[20px] font-semibold leading-[28px] tracking-[-0.02em] text-[var(--text-primary)]">
          {isInitialOwnerSetup ? 'Create Owner Account' : 'Create account'}
        </h1>
        <p className="text-[13px] leading-[18px] text-[var(--text-secondary)]">
          {isInitialOwnerSetup
            ? 'Set up the administrator account for this self-hosted instance.'
            : 'Create an account to start composing and scheduling.'}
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
            label="Name"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors['name']}
            required
          />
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
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors['password']}
            required
          />
          {config?.setupTokenRequired ? (
            <Input
              label="Setup Token"
              type="password"
              autoComplete="off"
              placeholder="Enter INITIAL_SETUP_TOKEN"
              value={setupToken}
              onChange={(e) => setSetupToken(e.target.value)}
              error={errors['setupToken']}
              required
            />
          ) : null}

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
            {isSubmitting
              ? 'Creating account...'
              : isInitialOwnerSetup
                ? 'Create Owner Account'
                : 'Create account'}
          </Button>
        </form>
      )}

      <div className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-center text-[13px] text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-[var(--text-primary)] underline underline-offset-4 hover:text-[var(--accent-signal)]"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
