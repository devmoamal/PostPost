import { z } from 'zod';

export const composerSearchSchema = z.object({
  edit: z.string().uuid().optional().catch(undefined),
  schedule: z.string().optional().catch(undefined),
});

export type ComposerSearchParams = z.infer<typeof composerSearchSchema>;
