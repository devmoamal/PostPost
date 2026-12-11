import { z } from 'zod';

export const accountsSearchSchema = z.object({
  connected: z.string().optional(),
  error: z.string().optional(),
});

export type AccountsSearchParams = z.infer<typeof accountsSearchSchema>;
