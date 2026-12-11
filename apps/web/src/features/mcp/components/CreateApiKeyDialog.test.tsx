import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { API_KEY_SCOPES, ApiKeyScope, type CreateApiKeyResponseDto } from '@postpost/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateApiKeyDialog } from './CreateApiKeyDialog';
import { McpKeysView } from './McpKeysView';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('CreateApiKeyDialog', () => {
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

  it('renders form state with scopes, validation error, and callbacks', () => {
    const onChangeName = vi.fn();
    const onToggleScope = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

    render(
      <CreateApiKeyDialog
        open
        name="Cursor"
        scopes={[ApiKeyScope.POSTS_READ]}
        revealedSecret={null}
        formError="Key name is required"
        isCreating={false}
        onChangeName={onChangeName}
        onToggleScope={onToggleScope}
        onCopySecret={vi.fn()}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Create API Key' })).toBeInTheDocument();
    expect(screen.getByText('Key name is required')).toBeInTheDocument();

    for (const scope of API_KEY_SCOPES) {
      const checkbox = screen.getByLabelText(scope) as HTMLInputElement;
      expect(checkbox.checked).toBe(scope === ApiKeyScope.POSTS_READ);
    }

    fireEvent.change(screen.getByLabelText('Key name'), { target: { value: 'Claude Desktop' } });
    expect(onChangeName).toHaveBeenCalledWith('Claude Desktop');

    fireEvent.click(screen.getByLabelText(ApiKeyScope.POSTS_WRITE));
    expect(onToggleScope).toHaveBeenCalledWith(ApiKeyScope.POSTS_WRITE);

    fireEvent.click(screen.getByRole('button', { name: 'Create Key' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('renders one-time secret reveal view and disables backdrop dismissal', () => {
    const onCopySecret = vi.fn();
    const onClose = vi.fn();
    const secret = 'pp_live_abcdef0123456789abcdef0123456789';

    render(
      <CreateApiKeyDialog
        open
        name="Cursor"
        scopes={[...API_KEY_SCOPES]}
        revealedSecret={secret}
        isCreating={false}
        onChangeName={vi.fn()}
        onToggleScope={vi.fn()}
        onCopySecret={onCopySecret}
        onClose={onClose}
        onSubmit={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('closedby', 'closerequest');
    expect(screen.getByRole('heading', { name: 'Copy your API key' })).toBeInTheDocument();
    expect(
      screen.getByText('This secret is shown once and cannot be retrieved again.'),
    ).toBeInTheDocument();
    expect(screen.getByText(secret)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Copy Key' }));
    expect(onCopySecret).toHaveBeenCalledWith(secret);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('validates name/scopes and reveals one-time secret after creation in McpKeysView', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    let postCount = 0;
    const createdSecret = 'pp_live_99998888777766665555444433332222';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (url === '/api/v1/auth/config') {
        return new Response(
          JSON.stringify({
            ok: true,
            data: {
              appMode: 'self-hosted',
              registrationOpen: false,
              hasOwner: true,
              setupTokenRequired: false,
              mcpPublicUrl: 'https://mcp.example.com/mcp',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url === '/api/v1/api-keys' && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ ok: true, data: { items: [] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url === '/api/v1/api-keys' && init?.method === 'POST') {
        postCount += 1;
        const body = JSON.parse(String(init.body)) as { name: string; scopes: ApiKeyScope[] };
        const payload: CreateApiKeyResponseDto = {
          apiKey: {
            id: '01900000-0000-7000-8000-000000000999',
            userId: '01900000-0000-7000-8000-000000000001',
            name: body.name,
            keyPrefix: createdSecret.slice(0, 12),
            scopes: body.scopes,
            lastUsedAt: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          secret: createdSecret,
        };
        return new Response(JSON.stringify({ ok: true, data: payload }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('Not Found', { status: 404 });
    });

    const queryClient = makeQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <McpKeysView />
      </QueryClientProvider>,
    );

    // Open Create API Key modal
    const openButtons = screen.getAllByRole('button', { name: 'Create API Key' });
    fireEvent.click(openButtons[0]!);

    // 1. Submit empty name -> blocked by Zod validation before API call
    fireEvent.click(screen.getByRole('button', { name: 'Create Key' }));
    await waitFor(() => {
      expect(screen.getByText(/at least 1 character|too_small|String must contain/i)).toBeInTheDocument();
    });
    expect(postCount).toBe(0);

    // 2. Fill name but uncheck all scopes -> blocked by Zod validation (min 1 scope)
    fireEvent.change(screen.getByLabelText('Key name'), { target: { value: 'Cursor Agent' } });
    for (const scope of API_KEY_SCOPES) {
      fireEvent.click(screen.getByLabelText(scope));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Create Key' }));
    await waitFor(() => {
      expect(screen.getByText(/at least 1|too_small|Array must contain/i)).toBeInTheDocument();
    });
    expect(postCount).toBe(0);

    // 3. Re-check posts:read and posts:write, submit -> creates key and reveals one-time secret
    fireEvent.click(screen.getByLabelText(ApiKeyScope.POSTS_READ));
    fireEvent.click(screen.getByLabelText(ApiKeyScope.POSTS_WRITE));
    fireEvent.click(screen.getByRole('button', { name: 'Create Key' }));

    await waitFor(() => {
      expect(screen.getByText(createdSecret)).toBeInTheDocument();
    });
    expect(postCount).toBe(1);
    expect(
      screen.getByText('This secret is shown once and cannot be retrieved again.'),
    ).toBeInTheDocument();

    // Copy secret
    fireEvent.click(screen.getByRole('button', { name: 'Copy Key' }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(createdSecret);
    });

    // Close dialog via Done -> secret is cleared from DOM
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => {
      expect(screen.queryByText(createdSecret)).not.toBeInTheDocument();
    });
  });
});
