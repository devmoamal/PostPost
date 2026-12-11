import { z } from 'zod';

export const accountIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const xCallbackQuerySchema = z.object({
  code: z.string().min(1).optional(),
  state: z.string().min(1).optional(),
  error: z.string().min(1).optional(),
  error_description: z.string().optional(),
});

export type AccountIdParam = z.infer<typeof accountIdParamSchema>;
export type XCallbackQuery = z.infer<typeof xCallbackQuerySchema>;
