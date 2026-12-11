import { z } from 'zod';

export { createApiKeySchema, type CreateApiKeyInput } from '@postpost/shared';

export const apiKeyIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type ApiKeyIdParam = z.infer<typeof apiKeyIdParamSchema>;
