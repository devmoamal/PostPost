import { useNavigate } from '@tanstack/react-router';
import { QueueView, type QueueSearchParams } from '@/features/queue';

export interface QueueRouteViewProps {
  search: QueueSearchParams;
}

export function QueueRouteView({ search }: QueueRouteViewProps) {
  const navigate = useNavigate();

  return (
    <QueueView
      search={search}
      onUpdateSearch={(next) =>
        void navigate({
          to: '/queue',
          search: {
            status: next.status ?? search.status,
            accountId:
              'accountId' in next ? next.accountId : search.accountId,
            page: next.page ?? search.page,
          },
        })
      }
      onEditPost={(postId) =>
        void navigate({
          to: '/',
          search: { edit: postId },
        })
      }
      onScheduleForDay={(dayKey) =>
        void navigate({
          to: '/',
          search: { schedule: `${dayKey}T09:00` },
        })
      }
    />
  );
}
