import { useNavigate } from '@tanstack/react-router';
import { RegisterForm } from '@/features/auth';

export function RegisterRouteView() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <RegisterForm
        onSuccess={() => {
          void navigate({ to: '/', replace: true });
        }}
      />
    </div>
  );
}
