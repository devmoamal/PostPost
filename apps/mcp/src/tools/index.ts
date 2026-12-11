import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import {
  cancelScheduledPostToolSchema,
  deletePublishedPostToolSchema,
  ErrorCode,
  listPostsToolSchema,
  type PaginatedPostsDto,
  type PostDto,
  publishPostToolSchema,
  schedulePostToolSchema,
  type SocialAccountDto,
} from '@postpost/shared';
import { type ApiCallResult, apiRequest } from '@/lib/apiClient';
import { evictApiKeyCache } from '@/middlewares/apiKeyAuth.middleware';

function toToolResult<T>(apiKey: string, result: ApiCallResult<T>): CallToolResult {
  if (!result.payload.ok) {
    if (result.status === 401 || result.payload.error.code === ErrorCode.UNAUTHORIZED) {
      evictApiKeyCache(apiKey);
    }
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `${result.payload.error.code}: ${result.payload.error.message}`,
        },
      ],
    };
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(result.payload.data, null, 2),
      },
    ],
  };
}

export function createMcpServer(apiKey: string): McpServer {
  const server = new McpServer({
    name: 'postpostapp',
    version: '0.1.0',
  });

  server.registerTool(
    'list_connected_accounts',
    {
      description: 'List all connected social media accounts for the authenticated user.',
    },
    async () => {
      const result = await apiRequest<{ items: SocialAccountDto[] }>('/api/v1/social-accounts', {
        method: 'GET',
        apiKey,
      });
      return toToolResult(apiKey, result);
    },
  );

  server.registerTool(
    'publish_post',
    {
      description: 'Publish a single post or multi-item thread immediately to a connected social account.',
      inputSchema: publishPostToolSchema,
    },
    async (args) => {
      const result = await apiRequest<{ post: PostDto }>('/api/v1/posts', {
        method: 'POST',
        apiKey,
        body: {
          socialAccountId: args.socialAccountId,
          items: args.items,
          publishNow: true,
        },
      });
      return toToolResult(apiKey, result);
    },
  );

  server.registerTool(
    'schedule_post',
    {
      description: 'Schedule a single post or thread for future publishing at an ISO 8601 timestamp with offset.',
      inputSchema: schedulePostToolSchema,
    },
    async (args) => {
      const result = await apiRequest<{ post: PostDto }>('/api/v1/posts', {
        method: 'POST',
        apiKey,
        body: {
          socialAccountId: args.socialAccountId,
          items: args.items,
          scheduledAt: args.scheduledAt,
        },
      });
      return toToolResult(apiKey, result);
    },
  );

  server.registerTool(
    'list_posts',
    {
      description: 'List posts filtered by status (draft, scheduled, publishing, published, failed) or social account.',
      inputSchema: listPostsToolSchema,
    },
    async (args) => {
      const params = new URLSearchParams();
      if (args.status !== undefined) params.set('status', args.status);
      if (args.socialAccountId !== undefined) params.set('socialAccountId', args.socialAccountId);
      params.set('page', String(args.page));
      params.set('limit', String(args.limit));

      const result = await apiRequest<PaginatedPostsDto>(
        `/api/v1/posts?${params.toString()}`,
        {
          method: 'GET',
          apiKey,
        },
      );
      return toToolResult(apiKey, result);
    },
  );

  server.registerTool(
    'cancel_scheduled_post',
    {
      description: 'Cancel a scheduled post, transitioning it back to a draft.',
      inputSchema: cancelScheduledPostToolSchema,
    },
    async (args) => {
      const result = await apiRequest<{ post: PostDto }>(
        `/api/v1/posts/${encodeURIComponent(args.postId)}/cancel`,
        {
          method: 'POST',
          apiKey,
        },
      );
      return toToolResult(apiKey, result);
    },
  );

  server.registerTool(
    'delete_published_post',
    {
      description: 'Delete a published post remotely on X and soft-delete it locally.',
      inputSchema: deletePublishedPostToolSchema,
    },
    async (args) => {
      const result = await apiRequest<{ deleted: boolean }>(
        `/api/v1/posts/${encodeURIComponent(args.postId)}?deleteRemote=true`,
        {
          method: 'DELETE',
          apiKey,
        },
      );
      return toToolResult(apiKey, result);
    },
  );

  return server;
}
