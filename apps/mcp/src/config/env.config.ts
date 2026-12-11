import { z } from 'zod';

const mcpEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MCP_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  API_INTERNAL_URL: z
    .string()
    .trim()
    .url('API_INTERNAL_URL must be a valid URL')
    .transform((value) => value.replace(/\/+$/, '')),
});

export type McpEnv = z.infer<typeof mcpEnvSchema>;

/**
 * Parses and validates MCP server environment variables with fail-fast Zod checks.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): McpEnv {
  const parsed = mcpEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid MCP environment configuration: ${formatted}`);
  }
  return parsed.data;
}

let cachedEnv: McpEnv | null = null;

export function getEnv(): McpEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
