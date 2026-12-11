import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z
    .string()
    .trim()
    .optional()
    .default('')
    .transform((value) => value.replace(/\/+$/, '')),
});

const parsed = envSchema.safeParse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
});

if (!parsed.success) {
  throw new Error(
    `Invalid frontend environment configuration: ${parsed.error.message}`,
  );
}

export const envConfig = parsed.data;
