import { z } from 'zod';

export const composerSearchSchema = z.object({
  edit: z.string().uuid().optional(),
});

export type ComposerSearchParams = z.infer<typeof composerSearchSchema>;
