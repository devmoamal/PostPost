import { changePasswordSchema, loginSchema, registerSchema } from '@postpost/shared';
import { z } from 'zod';

export { changePasswordSchema, loginSchema, registerSchema };

export const authSearchSchema = z.object({
  redirect: z.string().optional(),
});

export type AuthSearchParams = z.infer<typeof authSearchSchema>;
