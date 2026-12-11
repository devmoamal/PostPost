import type { ApiKeyScope, UserRole } from '@postpost/shared';

export type AuthMethod = 'session' | 'api_key';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface AppVariables {
  requestId: string;
  user: AuthUser | null;
  authMethod: AuthMethod | null;
  apiKeyScopes: ApiKeyScope[] | null;
}

export interface AppEnv {
  Variables: AppVariables;
}
