import { Link } from '@tanstack/react-router';

export function NotFoundRouteView() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] px-4 text-center">
      <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
        Page not found
      </h1>
      <p className="text-[14px] text-[var(--text-secondary)]">
        The page you are looking for does not exist.
      </p>
      <Link
        to="/"
        className="text-[14px] font-medium text-[var(--text-primary)] underline underline-offset-4"
      >
        Back to Compose
      </Link>
    </div>
  );
}
