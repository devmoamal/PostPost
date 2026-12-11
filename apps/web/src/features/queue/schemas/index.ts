import { z } from 'zod';

export const QUEUE_TAB_STATUSES = [
  'scheduled',
  'draft',
  'published',
  'failed',
] as const;

export const queueSearchSchema = z.object({
  status: z.enum(QUEUE_TAB_STATUSES).catch('scheduled').default('scheduled'),
  accountId: z.string().uuid().optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
});

export type QueueSearchParams = z.infer<typeof queueSearchSchema>;
