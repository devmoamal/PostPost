import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AccountStatus,
  type PaginatedPostsDto,
  type PostDto,
  PostStatus,
  type SocialAccountDto,
  SocialPlatform,
} from '@postpost/shared';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueueView } from './QueueView';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

const USER_ID = '01900000-0000-7000-8000-000000000001';

const ACCOUNT_1: SocialAccountDto = {
  id: '01900000-0000-7000-8000-000000000101',
  userId: USER_ID,
  provider: SocialPlatform.X,
  providerAccountId: 'x-1',
  username: 'alice',
  displayName: 'Alice',
  avatarUrl: null,
  scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
  status: AccountStatus.ACTIVE,
  tokenExpiresAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const ACCOUNT_2: SocialAccountDto = {
  id: '01900000-0000-7000-8000-000000000102',
  userId: USER_ID,
  provider: SocialPlatform.X,
  providerAccountId: 'x-2',
  username: 'bob',
  displayName: 'Bob',
  avatarUrl: null,
  scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
  status: AccountStatus.ACTIVE,
  tokenExpiresAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const SCHEDULED_POST: PostDto = {
  id: '01900000-0000-7000-8000-000000000201',
  userId: USER_ID,
  socialAccountId: ACCOUNT_1.id,
  socialAccount: {
    id: ACCOUNT_1.id,
    provider: SocialPlatform.X,
    username: 'alice',
    displayName: 'Alice',
    avatarUrl: null,
    status: AccountStatus.ACTIVE,
    isDisconnected: false,
  },
  status: PostStatus.SCHEDULED,
  scheduledAt: '2027-01-15T14:30:00.000Z',
  publishedAt: null,
  retryCount: 0,
  nextAttemptAt: null,
  lastError: null,
  items: [
    {
      id: '01900000-0000-7000-8000-000000000301',
      postId: '01900000-0000-7000-8000-000000000201',
      position: 0,
      content: 'Scheduled launch tweet',
      externalPostId: null,
      publishedAt: null,
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-01T10:00:00.000Z',
    },
  ],
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
};

const FAILED_POST: PostDto = {
  id: '01900000-0000-7000-8000-000000000202',
  userId: USER_ID,
  socialAccountId: ACCOUNT_2.id,
  socialAccount: {
    id: ACCOUNT_2.id,
    provider: SocialPlatform.X,
    username: 'bob',
    displayName: 'Bob',
    avatarUrl: null,
    status: AccountStatus.ACTIVE,
    isDisconnected: false,
  },
  status: PostStatus.FAILED,
  scheduledAt: null,
  publishedAt: null,
  retryCount: 3,
  nextAttemptAt: null,
  lastError: 'RATE_LIMIT_EXHAUSTED: 24h cap reached',
  items: [
    {
      id: '01900000-0000-7000-8000-000000000302',
      postId: '01900000-0000-7000-8000-000000000202',
      position: 0,
      content: 'Failed thread starter',
      externalPostId: null,
      publishedAt: null,
      createdAt: '2026-01-02T10:00:00.000Z',
      updatedAt: '2026-01-02T10:00:00.000Z',
    },
    {
      id: '01900000-0000-7000-8000-000000000303',
      postId: '01900000-0000-7000-8000-000000000202',
      position: 1,
      content: 'Follow-up item',
      externalPostId: null,
      publishedAt: null,
      createdAt: '2026-01-02T10:00:00.000Z',
      updatedAt: '2026-01-02T10:00:00.000Z',
    },
  ],
  createdAt: '2026-01-02T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
};

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('QueueView', () => {
  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
        this.removeAttribute('open');
        this.dispatchEvent(new Event('close'));
      };
    }
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders status tabs with counts, toggles calendar mode, and opens slide-over X inspector', async () => {
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      requestedUrls.push(url);

      if (url === '/api/v1/social-accounts') {
        return new Response(
          JSON.stringify({ ok: true, data: { items: [ACCOUNT_1, ACCOUNT_2] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.startsWith('/api/v1/posts')) {
        const payload: PaginatedPostsDto = {
          items: [SCHEDULED_POST],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
          counts: { scheduled: 3, draft: 1, published: 5, failed: 2 },
        };
        return new Response(JSON.stringify({ ok: true, data: payload }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('Not Found', { status: 404 });
    });

    const onUpdateSearch = vi.fn();
    const onEditPost = vi.fn();
    const queryClient = makeQueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <QueueView
          search={{ status: 'scheduled', page: 1 }}
          onUpdateSearch={onUpdateSearch}
          onEditPost={onEditPost}
        />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Scheduled launch tweet')).toBeInTheDocument();
    });

    const allTab = screen.getByRole('tab', { name: /All/i });
    const scheduledTab = screen.getByRole('tab', { name: /Scheduled/i });
    const draftsTab = screen.getByRole('tab', { name: /Drafts/i });
    const publishedTab = screen.getByRole('tab', { name: /Published/i });
    const failedTab = screen.getByRole('tab', { name: /Failed/i });

    expect(scheduledTab).toHaveAttribute('aria-selected', 'true');
    expect(draftsTab).toHaveAttribute('aria-selected', 'false');
    expect(allTab).toHaveTextContent('11');
    expect(scheduledTab).toHaveTextContent('3');
    expect(draftsTab).toHaveTextContent('1');
    expect(publishedTab).toHaveTextContent('5');
    expect(failedTab).toHaveTextContent('2');

    // Click row -> opens slide-over Native X inspector drawer
    fireEvent.click(screen.getByText('Scheduled launch tweet'));
    expect(screen.getByLabelText('Post preview inspector')).toHaveClass('open');
    expect(screen.getByText('X (Twitter)')).toBeInTheDocument();

    // Switch to Calendar mode
    fireEvent.click(screen.getByLabelText('Calendar view'));
    expect(screen.getByText(/Click any post to preview in native X/i)).toBeInTheDocument();

    // Click Drafts tab -> resets page to 1 and sets status='draft'
    fireEvent.click(draftsTab);
    expect(onUpdateSearch).toHaveBeenCalledWith({ status: 'draft', page: 1 });

    // Select @alice account filter -> resets page to 1 and sets accountId
    const accountSelect = screen.getByLabelText('Filter by account') as HTMLSelectElement;
    await waitFor(() => {
      expect(screen.getByRole('option', { name: '@alice' })).toBeInTheDocument();
    });
    fireEvent.change(accountSelect, { target: { value: ACCOUNT_1.id } });
    expect(onUpdateSearch).toHaveBeenCalledWith({ accountId: ACCOUNT_1.id, page: 1 });

    // Clear filter back to All accounts -> accountId: undefined
    fireEvent.change(accountSelect, { target: { value: '' } });
    expect(onUpdateSearch).toHaveBeenCalledWith({ accountId: undefined, page: 1 });

    expect(requestedUrls).toContain('/api/v1/posts?status=scheduled&page=1&limit=50');
  });

  it('passes active status and socialAccountId filter to API and renders failed error details and empty state', async () => {
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      requestedUrls.push(url);

      if (url === '/api/v1/social-accounts') {
        return new Response(
          JSON.stringify({ ok: true, data: { items: [ACCOUNT_1, ACCOUNT_2] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.includes('status=failed') && url.includes(`socialAccountId=${ACCOUNT_2.id}`)) {
        const payload: PaginatedPostsDto = {
          items: [FAILED_POST],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
          counts: { scheduled: 0, draft: 0, published: 0, failed: 1 },
        };
        return new Response(JSON.stringify({ ok: true, data: payload }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const emptyPayload: PaginatedPostsDto = {
        items: [],
        meta: { page: 1, limit: 50, total: 0, totalPages: 1 },
        counts: { scheduled: 0, draft: 0, published: 0, failed: 0 },
      };
      return new Response(JSON.stringify({ ok: true, data: emptyPayload }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const queryClient = makeQueryClient();
    const onUpdateSearch = vi.fn();

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <QueueView
          search={{ status: 'failed', accountId: ACCOUNT_2.id, page: 1 }}
          onUpdateSearch={onUpdateSearch}
          onEditPost={vi.fn()}
        />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Failed thread starter')).toBeInTheDocument();
    });
    expect(screen.getByText('RATE_LIMIT_EXHAUSTED: 24h cap reached')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Failed/i })).toHaveAttribute('aria-selected', 'true');
    expect(requestedUrls).toContain(
      `/api/v1/posts?status=failed&socialAccountId=${ACCOUNT_2.id}&page=1&limit=50`,
    );

    rerender(
      <QueryClientProvider client={queryClient}>
        <QueueView
          search={{ status: 'draft', page: 1 }}
          onUpdateSearch={onUpdateSearch}
          onEditPost={vi.fn()}
        />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('No draft posts found.')).toBeInTheDocument();
    });
  });
});
