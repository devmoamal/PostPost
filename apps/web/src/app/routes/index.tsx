import { useNavigate } from '@tanstack/react-router';
import { ComposerWorkspace, type ComposerSearchParams } from '@/features/composer';

export interface IndexRouteProps {
  search: ComposerSearchParams;
}

export function IndexRouteView({ search }: IndexRouteProps) {
  const navigate = useNavigate();

  return (
    <ComposerWorkspace
      editPostId={search.edit}
      initialSchedule={search.schedule}
      onClearEdit={() =>
        void navigate({ to: '/', search: {}, replace: true })
      }
      onNavigateToQueue={(status) =>
        void navigate({
          to: '/queue',
          search: { status, page: 1 },
        })
      }
    />
  );
}
