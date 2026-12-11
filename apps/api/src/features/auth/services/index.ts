import {
  AppMode,
  type AuthConfigDto,
  ErrorCode,
  type UserDto,
  UserRole,
} from '@postpost/shared';
import { getEnv } from '@/config/env.config';
import { getDb } from '@/db/index';
import { AuthMapper } from '@/features/auth/mappers/index';
import { authRepository } from '@/features/auth/repositories/index';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
} from '@/features/auth/schemas/index';
import { generateOpaqueToken, sha256Hex, timingSafeStringEqual } from '@/lib/crypto';
import { AppError } from '@/lib/errors';

interface PgErrorShape {
  code?: string;
  constraint_name?: string;
  constraint?: string;
  cause?: unknown;
}

function extractUniqueConstraint(err: unknown): { isUnique: boolean; constraintName?: string } {
  if (!err || typeof err !== 'object') {
    return { isUnique: false };
  }

  const candidate = err as PgErrorShape;
  if (candidate.code === '23505') {
    const constraintName = candidate.constraint_name ?? candidate.constraint;
    return constraintName !== undefined
      ? { isUnique: true, constraintName }
      : { isUnique: true };
  }

  if (candidate.cause && candidate.cause !== err) {
    return extractUniqueConstraint(candidate.cause);
  }

  return { isUnique: false };
}

function buildSessionExpiry(ttlDays: number): Date {
  return new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
}

export interface AuthSessionResult {
  user: UserDto;
  sessionToken: string;
  expiresAt: Date;
}

export const authService = {
  async getConfig(): Promise<AuthConfigDto> {
    const env = getEnv();
    const hasOwner = await authRepository.hasActiveOwner();
    const registrationOpen =
      env.APP_MODE === AppMode.SAAS
        ? env.ALLOW_REGISTRATION
        : !hasOwner || env.ALLOW_REGISTRATION;
    const setupTokenRequired =
      env.APP_MODE === AppMode.SELF_HOSTED && !hasOwner && Boolean(env.INITIAL_SETUP_TOKEN);

    return {
      appMode: env.APP_MODE,
      registrationOpen,
      hasOwner,
      setupTokenRequired,
      mcpPublicUrl: env.MCP_PUBLIC_URL,
    };
  },

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const env = getEnv();
    let assignedRole: UserRole = UserRole.MEMBER;

    if (env.APP_MODE === AppMode.SAAS) {
      if (!env.ALLOW_REGISTRATION) {
        throw new AppError(ErrorCode.REGISTRATION_DISABLED, 'Registration is disabled');
      }
      assignedRole = UserRole.MEMBER;
    } else {
      const hasOwner = await authRepository.hasActiveOwner();
      if (!hasOwner) {
        if (env.INITIAL_SETUP_TOKEN) {
          if (
            !input.setupToken ||
            !timingSafeStringEqual(input.setupToken, env.INITIAL_SETUP_TOKEN)
          ) {
            throw new AppError(ErrorCode.FORBIDDEN, 'Invalid or missing setup token');
          }
        }
        assignedRole = UserRole.OWNER;
      } else {
        if (!env.ALLOW_REGISTRATION) {
          throw new AppError(ErrorCode.REGISTRATION_DISABLED, 'Registration is disabled');
        }
        assignedRole = UserRole.MEMBER;
      }
    }

    const passwordHash = await Bun.password.hash(input.password, { algorithm: 'argon2id' });
    const sessionToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(sessionToken);
    const expiresAt = buildSessionExpiry(env.SESSION_TTL_DAYS);

    const db = getDb();
    try {
      const createdUser = await db.transaction(async (tx) => {
        const user = await authRepository.createUser(
          {
            email: input.email,
            passwordHash,
            name: input.name,
            role: assignedRole,
          },
          tx,
        );

        await authRepository.createSession(
          {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
          tx,
        );

        return user;
      });

      return {
        user: AuthMapper.toUserDto(createdUser),
        sessionToken,
        expiresAt,
      };
    } catch (err) {
      const pgUnique = extractUniqueConstraint(err);
      if (pgUnique.isUnique) {
        if (pgUnique.constraintName === 'users_single_owner_uidx') {
          throw new AppError(ErrorCode.REGISTRATION_DISABLED, 'Owner account already registered');
        }
        throw new AppError(ErrorCode.CONFLICT, 'An account with this email already exists');
      }
      throw err;
    }
  },

  async login(input: LoginInput): Promise<AuthSessionResult> {
    const env = getEnv();
    const user = await authRepository.findUserByEmail(input.email);
    if (!user) {
      throw new AppError(ErrorCode.UNAUTHORIZED, 'Invalid email or password');
    }

    const valid = await Bun.password.verify(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(ErrorCode.UNAUTHORIZED, 'Invalid email or password');
    }

    const sessionToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(sessionToken);
    const expiresAt = buildSessionExpiry(env.SESSION_TTL_DAYS);

    await authRepository.createSession({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    return {
      user: AuthMapper.toUserDto(user),
      sessionToken,
      expiresAt,
    };
  },

  async logout(rawSessionToken: string | undefined): Promise<void> {
    if (!rawSessionToken) {
      return;
    }
    await authRepository.deleteSessionByTokenHash(sha256Hex(rawSessionToken));
  },

  async changePassword(
    userId: string,
    currentSessionToken: string | undefined,
    input: ChangePasswordInput,
  ): Promise<void> {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new AppError(ErrorCode.UNAUTHORIZED, 'User not found');
    }

    const valid = await Bun.password.verify(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(ErrorCode.UNAUTHORIZED, 'Current password is incorrect');
    }

    const newHash = await Bun.password.hash(input.newPassword, { algorithm: 'argon2id' });
    const currentTokenHash = currentSessionToken ? sha256Hex(currentSessionToken) : '';

    const db = getDb();
    await db.transaction(async (tx) => {
      await authRepository.updatePasswordHash(user.id, newHash, tx);
      if (currentTokenHash) {
        await authRepository.deleteOtherUserSessions(user.id, currentTokenHash, tx);
      }
    });
  },

  async getMe(userId: string): Promise<UserDto> {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new AppError(ErrorCode.UNAUTHORIZED, 'User not found');
    }
    return AuthMapper.toUserDto(user);
  },
};
